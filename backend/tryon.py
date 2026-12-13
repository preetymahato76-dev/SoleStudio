import os
import logging
import re
import base64
import io
import uuid
import asyncio
from datetime import datetime, timezone

import httpx
from PIL import Image, UnidentifiedImageError
from bson import ObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from database import db
from models import Product, out
from security import get_current_user
from storage import get_object, mime_for, new_path, put_object

router = APIRouter(prefix="/api/tryon", tags=["tryon"])
logger = logging.getLogger(__name__)

ALLOWED_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAX_PHOTO_BYTES = 10 * 1024 * 1024
TRYITON_URL = "https://tryiton.now/api/v1"
TRYITON_MAX_JSON_BYTES = 11 * 1024 * 1024
TRYITON_MAX_WAIT_SECONDS = 210


def _data_url(data: bytes) -> str:
    """Build a TryItOn data URL without logging or persisting the encoded image."""
    try:
        with Image.open(io.BytesIO(data)) as image:
            image.load()
            if image.mode not in ("RGB", "L"):
                image = image.convert("RGB")
            elif image.mode == "L":
                image = image.convert("RGB")
            image.thumbnail((2048, 2048))
            for quality in (88, 78, 68, 58, 48):
                output = io.BytesIO()
                image.save(output, format="JPEG", quality=quality, optimize=True)
                encoded = output.getvalue()
                if len(encoded) <= 4 * 1024 * 1024:
                    break
            return "data:image/jpeg;base64," + base64.b64encode(encoded).decode("ascii")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="One of the try-on images is invalid or unreadable. Please use a valid JPG, PNG, or WEBP image.") from exc


def _safe_tryiton_message(value: object) -> str:
    message = re.sub(r"[\r\n\t]+", " ", str(value or ""))
    key = os.environ.get("TRYITON_API_KEY")
    if key:
        message = message.replace(key, "[REDACTED]")
    message = re.sub(r"(?i)(bearer\s+)[^\s,;]+", r"\1[REDACTED]", message)
    return message[:600]


def _tryiton_error(status: int, error: object) -> HTTPException:
    if isinstance(error, dict):
        name = str(error.get("name") or "")
        message = _safe_tryiton_message(error.get("message"))
    else:
        name, message = "", _safe_tryiton_message(error)
    lowered = f"{name} {message}".lower()
    if status == 402 or "outofcredits" in lowered or "insufficientcredit" in lowered or "insufficient credit" in lowered:
        detail = "Try-on credits are exhausted. Add credits to the TryItOn account and try again."
    elif status == 413 or "payloadtoolarge" in lowered:
        detail = "The try-on images are too large for the provider. Please use smaller images."
    elif "imageloaderror" in lowered or "invalidimage" in lowered:
        detail = "TryItOn could not read one of the images. Please upload a clear JPG, PNG, or WEBP photo and try again."
    elif status in (401, 403):
        detail = "TryItOn rejected the server credentials. Check TRYITON_API_KEY in the backend environment."
    elif status == 429:
        detail = "TryItOn is rate limiting requests. Please wait a moment and try again."
    elif status in (200, 422):
        detail = f"TryItOn could not process these images: {message or 'The job failed.'}"
    elif status == 400:
        detail = "TryItOn rejected the request. Check the image files and try again."
    else:
        detail = "TryItOn could not complete this request. Please try again later."
    logger.warning("TryItOn request failed (status=%s, error=%s, message=%s)", status, name or "provider_error", message or "No provider message")
    return HTTPException(status_code=502, detail=detail)


def tryon_configured() -> bool:
    return bool(os.environ.get("TRYITON_API_KEY"))


def file_url(storage_path: str) -> str:
    return f"/api/files/{storage_path}"


async def _load_photo_bytes(file: UploadFile | None, photo_file_id: str | None, user_id: str) -> tuple[bytes, str, str | None]:
    """Returns (bytes, ext, file_id). When reusing, file_id is the existing record id."""
    if file is not None:
        data = await file.read()
        if len(data) > MAX_PHOTO_BYTES:
            raise HTTPException(status_code=413, detail="Photo is too large. Maximum size is 10 MB.")
        ctype = (file.content_type or "").split(";")[0].lower()
        if ctype not in ALLOWED_TYPES:
            raise HTTPException(status_code=415, detail="Only JPG, PNG or WEBP photos are supported.")
        ext = ALLOWED_TYPES[ctype]
        return data, ext, None
    if photo_file_id:
        rec = await db.files.find_one({"_id": photo_file_id, "user_id": user_id, "is_deleted": False})
        if not rec:
            raise HTTPException(status_code=404, detail="Original photo not found. Please upload it again.")
        data, _ = await get_object(rec["storage_path"])
        ext = rec["storage_path"].rsplit(".", 1)[-1]
        return data, ext, photo_file_id
    raise HTTPException(status_code=422, detail="Please upload a photo or capture one with your camera first.")


async def _save_file(data: bytes, ext: str, folder: str, user_id: str, content_type: str) -> dict:
    path = new_path(folder, ext)
    await put_object(path, data, content_type)
    rec = {
        "_id": str(uuid.uuid4()),
        "storage_path": path, "original_filename": f"{folder}-{uuid.uuid4().hex[:8]}.{ext}",
        "content_type": content_type, "size": len(data), "user_id": user_id,
        "visibility": "private", "is_deleted": False, "created_at": datetime.now(timezone.utc),
    }
    await db.files.insert_one(rec)
    return rec


async def _shoe_image_bytes(product: Product) -> tuple[bytes, str]:
    src = product.images[0] if product.images else None
    if not src:
        raise HTTPException(status_code=422, detail="This product has no imagery to try on.")
    if src.startswith("/api/files/"):
        rel = src[len("/api/files/"):]
        rec = await db.files.find_one({"storage_path": rel, "is_deleted": False})
        if not rec:
            raise HTTPException(status_code=404, detail="Product image file missing.")
        data, _ = await get_object(rel)
        return data, rec.get("content_type") or "image/jpeg"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(src)
        resp.raise_for_status()
    content_type = (resp.headers.get("content-type") or "image/jpeg").split(";", 1)[0].lower()
    return resp.content, content_type


@router.get("/config")
async def config():
    return {
        "configured": tryon_configured(),
        "message": None if tryon_configured() else
        "AI try-on is not configured: TRYITON_API_KEY is missing from the backend environment.",
        "model": "TryItOn Fashion API" if tryon_configured() else None,
        "realtime_overlay": False,
    }


@router.post("/generate")
async def generate(
    product_id: str = Form(...),
    color: str | None = Form(None),
    photo_file_id: str | None = Form(None),
    photo: UploadFile | None = File(None),
    user: dict = Depends(get_current_user),
):
    if not tryon_configured():
        raise HTTPException(status_code=503, detail=(
            "AI try-on is not configured: TRYITON_API_KEY is missing from the backend environment."
        ))

    pdoc = await db.products.find_one({"_id": product_id})
    if not pdoc:
        raise HTTPException(status_code=404, detail="Product not found")
    product = Product.from_mongo(pdoc)
    chosen_color = color or (product.colors[0]["name"] if product.colors else "")

    photo_bytes, photo_ext, reused_file_id = await _load_photo_bytes(photo, photo_file_id, user["id"])

    if reused_file_id is None:
        rec = await _save_file(photo_bytes, photo_ext, "uploads", user["id"], f"image/{'jpeg' if photo_ext == 'jpg' else photo_ext}")
        photo_file_id = rec["_id"]

    try:
        shoe_bytes, shoe_content_type = await _shoe_image_bytes(product)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Could not load the product image for try-on. Please try again.")

    try:
        model_data_url = _data_url(photo_bytes)
        garment_data_url = _data_url(shoe_bytes)
        if len(model_data_url) + len(garment_data_url) > TRYITON_MAX_JSON_BYTES:
            raise HTTPException(status_code=413, detail="The try-on images are too large for the provider. Please use smaller images.")

        api_key = os.environ["TRYITON_API_KEY"]
        headers = {"Authorization": f"Bearer {api_key}"}
        payload = {
            "model_image": model_data_url,
            "garment_image": garment_data_url,
            "category": "footwear",
            "num_samples": 1,
        }
        timeout = httpx.Timeout(25.0, connect=10.0)
        started = asyncio.get_running_loop().time()
        async with httpx.AsyncClient(timeout=timeout) as client:
            submit = await client.post(f"{TRYITON_URL}/tryon/fashion", headers=headers, json=payload)
            if submit.status_code >= 400:
                try:
                    submit_data = submit.json()
                    error = submit_data.get("error", submit_data)
                except (ValueError, AttributeError):
                    error = submit.reason_phrase
                raise _tryiton_error(submit.status_code, error)
            try:
                job_id = submit.json().get("jobId")
            except (ValueError, AttributeError):
                job_id = None
            if not job_id:
                raise HTTPException(status_code=502, detail="TryItOn accepted the request but returned no job ID.")

            while asyncio.get_running_loop().time() - started < TRYITON_MAX_WAIT_SECONDS:
                await asyncio.sleep(2)
                status_response = await client.get(f"{TRYITON_URL}/status/{job_id}", headers=headers)
                if status_response.status_code >= 400:
                    try:
                        status_data = status_response.json()
                        error = status_data.get("error", status_data)
                    except (ValueError, AttributeError):
                        error = status_response.reason_phrase
                    raise _tryiton_error(status_response.status_code, error)
                try:
                    job = status_response.json()
                except ValueError as exc:
                    raise HTTPException(status_code=502, detail="TryItOn returned an unreadable job status.") from exc
                state = str(job.get("status", "")).lower()
                if state == "failed":
                    raise _tryiton_error(422, job.get("error") or "Try-on image processing failed.")
                if state == "completed":
                    output = job.get("output") or []
                    if not output or not isinstance(output[0], str):
                        raise HTTPException(status_code=502, detail="TryItOn completed without returning a result image.")
                    image_response = await client.get(output[0])
                    image_response.raise_for_status()
                    result_content_type = image_response.headers.get("content-type", "image/png").split(";", 1)[0].lower()
                    if result_content_type not in ALLOWED_TYPES or not image_response.content:
                        raise HTTPException(status_code=502, detail="TryItOn returned an unsupported or empty result image.")
                    result_ext = ALLOWED_TYPES[result_content_type]
                    result_bytes = image_response.content
                    break
                if state not in ("processing", "queued", "pending"):
                    raise HTTPException(status_code=502, detail="TryItOn returned an unknown job status.")
            else:
                raise HTTPException(status_code=504, detail="Try-on is taking longer than expected. Please try again later.")
    except HTTPException:
        raise
    except httpx.TimeoutException as exc:
        logger.warning("TryItOn request timed out (%s)", type(exc).__name__)
        raise HTTPException(status_code=504, detail="TryItOn timed out while processing the try-on. Please try again.") from None
    except httpx.HTTPStatusError as exc:
        raise _tryiton_error(exc.response.status_code, exc.response.reason_phrase) from None
    except httpx.HTTPError as exc:
        logger.warning("TryItOn network error (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Could not connect to TryItOn. Please try again later.") from None
    except Exception as exc:
        logger.error("Unexpected TryItOn integration error (%s)", type(exc).__name__)
        raise HTTPException(status_code=502, detail="TryItOn could not complete the try-on. Please try again later.") from None

    rec = await _save_file(result_bytes, result_ext, "generated", user["id"], result_content_type)

    session_doc = {
        "user_id": user["id"],
        "photo_file_id": photo_file_id,
        "photo_path": (await db.files.find_one({"_id": photo_file_id}))["storage_path"],
        "result_path": rec["storage_path"],
        "product_id": product.id,
        "product_name": product.name,
        "product_brand": product.brand,
        "product_image": product.images[0] if product.images else None,
        "color": chosen_color,
        "status": "completed",
        "created_at": datetime.now(timezone.utc),
    }
    res = await db.tryon_sessions.insert_one(session_doc)
    saved = await db.tryon_sessions.find_one({"_id": res.inserted_id})
    return {"session": session_out(saved)}


def session_out(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "photo_url": file_url(doc["photo_path"]),
        "result_url": file_url(doc["result_path"]),
        "photo_file_id": str(doc["photo_file_id"]) if doc.get("photo_file_id") else None,
        "product_id": doc.get("product_id"),
        "product_name": doc.get("product_name"),
        "product_brand": doc.get("product_brand"),
        "product_image": doc.get("product_image"),
        "color": doc.get("color"),
        "status": doc.get("status"),
        "created_at": doc.get("created_at"),
    }


@router.get("/sessions")
async def my_sessions(user: dict = Depends(get_current_user)):
    docs = await db.tryon_sessions.find({"user_id": user["id"]}).sort("created_at", -1).to_list(60)
    return {"sessions": [session_out(d) for d in docs]}


@router.get("/sessions/{session_id}")
async def get_session(session_id: str, user: dict = Depends(get_current_user)):
    doc = await db.tryon_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Try-on session not found")
    return {"session": session_out(doc)}


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, user: dict = Depends(get_current_user)):
    doc = await db.tryon_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Try-on session not found")
    await db.tryon_sessions.delete_one({"_id": doc["_id"], "user_id": user["id"]})
    await db.files.update_many(
        {"storage_path": {"$in": [doc["photo_path"], doc["result_path"]]}},
        {"$set": {"is_deleted": True}},
    )
    return {"ok": True}
