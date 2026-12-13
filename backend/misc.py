from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import Response as FastAPIResponse
from pydantic import BaseModel, EmailStr, Field

from database import db
from security import get_current_user
from storage import get_object

router = APIRouter(prefix="/api", tags=["misc"])


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=10, max_length=2000)


class NewsletterIn(BaseModel):
    email: EmailStr


class ProfileUpdateIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(default="", max_length=15)


class AddressIn(BaseModel):
    label: str = Field(default="Home", max_length=30)
    full_name: str = Field(min_length=2, max_length=80)
    line1: str = Field(min_length=5, max_length=160)
    city: str = Field(min_length=2, max_length=60)
    state: str = Field(min_length=2, max_length=60)
    pin: str = Field(min_length=5, max_length=10)
    phone: str = Field(min_length=8, max_length=15)


def address_out(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]), "label": doc.get("label", "Home"), "full_name": doc.get("full_name", ""),
        "line1": doc.get("line1", ""), "city": doc.get("city", ""), "state": doc.get("state", ""),
        "pin": doc.get("pin", ""), "phone": doc.get("phone", ""), "created_at": doc.get("created_at"),
    }


@router.post("/contact")
async def contact(req: ContactIn):
    await db.contact_messages.insert_one({**req.model_dump(), "created_at": datetime.now(timezone.utc)})
    return {"ok": True, "message": "Thanks for reaching out — our team replies within one working day."}


@router.post("/newsletter")
async def newsletter(req: NewsletterIn):
    await db.newsletter_subscribers.update_one(
        {"email": req.email.lower()},
        {"$set": {"email": req.email.lower(), "created_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return {"ok": True, "message": "You're on the list! Welcome to SoleStudio."}


@router.get("/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    addresses = await db.addresses.find({"user_id": user["id"]}).sort("created_at", -1).to_list(20)
    return {"user": user, "addresses": [address_out(a) for a in addresses]}


@router.put("/profile")
async def update_profile(req: ProfileUpdateIn, user: dict = Depends(get_current_user)):
    await db.users.update_one({"_id": user["id"]}, {"$set": {"name": req.name.strip(), "phone": req.phone}})
    saved = await db.users.find_one({"_id": user["id"]})
    return {"user": {"id": saved["_id"], "name": saved.get("name", ""), "email": saved["email"],
                     "role": saved.get("role", "customer"), "phone": saved.get("phone", ""),
                     "photo_url": saved.get("photo_url")}}


@router.post("/profile/photo")
async def upload_photo(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    from tryon import ALLOWED_TYPES, MAX_PHOTO_BYTES, _save_file
    data = await file.read()
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=413, detail="Image too large (max 10 MB)")
    ctype = (file.content_type or "").split(";")[0].lower()
    if ctype not in ALLOWED_TYPES:
        raise HTTPException(status_code=415, detail="Only JPG, PNG or WEBP images are supported")
    ext = ALLOWED_TYPES[ctype]
    rec = await _save_file(data, ext, "avatars", user["id"], ctype)
    photo_url = f"/api/files/{rec['storage_path']}"
    await db.users.update_one({"_id": user["id"]}, {"$set": {"photo_url": photo_url}})
    return {"photo_url": photo_url}


@router.get("/addresses")
async def list_addresses(user: dict = Depends(get_current_user)):
    addresses = await db.addresses.find({"user_id": user["id"]}).sort("created_at", -1).to_list(20)
    return {"addresses": [address_out(a) for a in addresses]}


@router.post("/addresses")
async def add_address(req: AddressIn, user: dict = Depends(get_current_user)):
    res = await db.addresses.insert_one({**req.model_dump(), "user_id": user["id"], "created_at": datetime.now(timezone.utc)})
    saved = await db.addresses.find_one({"_id": res.inserted_id})
    return {"address": address_out(saved)}


@router.delete("/addresses/{address_id}")
async def delete_address(address_id: str, user: dict = Depends(get_current_user)):
    await db.addresses.delete_one({"_id": ObjectId(address_id), "user_id": user["id"]})
    return {"ok": True}


@router.get("/files/{file_path:path}")
async def serve_file(file_path: str, request: Request, token: str | None = Query(None)):
    rec = await db.files.find_one({"storage_path": file_path, "is_deleted": False})
    if not rec:
        raise HTTPException(status_code=404, detail="File not found")
    if rec.get("visibility") != "public":
        try:
            user = await get_current_user(request)
            if rec.get("user_id") and rec["user_id"] != user["id"] and user.get("role") != "admin":
                raise HTTPException(status_code=403, detail="You don't have access to this file")
        except HTTPException as exc:
            if exc.status_code in (401, 403):
                raise
    data, content_type = await get_object(file_path)
    headers = {"Cache-Control": "private, max-age=3600"}
    return FastAPIResponse(content=data, media_type=rec.get("content_type") or content_type, headers=headers)
