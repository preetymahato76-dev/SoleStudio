"""Persistent object storage backed by the app's MongoDB Atlas database."""

import asyncio
import re
import uuid
from pathlib import Path

from gridfs.errors import NoFile
from motor.motor_asyncio import AsyncIOMotorGridFSBucket

from database import db

BACKEND_DIR = Path(__file__).resolve().parent
UPLOAD_ROOT = BACKEND_DIR / "uploads"
APP_NAME = "solestudio"

MIME_TYPES = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "gif": "image/gif",
    "webp": "image/webp",
    "pdf": "application/pdf",
}

_SAFE_SEGMENT = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
_WINDOWS_RESERVED_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    *(f"COM{number}" for number in range(1, 10)),
    *(f"LPT{number}" for number in range(1, 10)),
}


def _storage_root() -> Path:
    UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
    root = UPLOAD_ROOT.resolve()
    # Keep the configured storage directory itself inside the backend folder,
    # even if someone replaces backend/uploads with a symlink.
    if root.parent != BACKEND_DIR or root.name != "uploads":
        raise ValueError("Local storage directory must be backend/uploads.")
    return root


def _safe_parts(path: str) -> tuple[str, ...]:
    if not isinstance(path, str) or not path or "\\" in path or "\x00" in path:
        raise ValueError("Invalid storage path.")
    parts = tuple(path.split("/"))
    if any(
        part in {"", ".", ".."}
        or not _SAFE_SEGMENT.fullmatch(part)
        or part.split(".", 1)[0].upper() in _WINDOWS_RESERVED_NAMES
        for part in parts
    ):
        raise ValueError("Invalid storage path.")
    return parts


def _object_path(path: str) -> Path:
    root = _storage_root()
    target = root.joinpath(*_safe_parts(path)).resolve()
    try:
        target.relative_to(root)
    except ValueError as exc:
        raise ValueError("Storage path must remain inside backend/uploads.") from exc
    return target


async def init_storage(force: bool = False) -> str:
    """Return the persistent MongoDB GridFS bucket used for uploaded objects."""
    del force  # Kept for compatibility with the previous storage adapter.
    return "solestudio_objects"


def _bucket() -> AsyncIOMotorGridFSBucket:
    return AsyncIOMotorGridFSBucket(db, bucket_name="solestudio_objects")


async def put_object(path: str, data: bytes, content_type: str) -> dict:
    """Save object bytes to MongoDB GridFS so they survive Render restarts."""
    await _bucket().upload_from_stream(
        path,
        data,
        metadata={"content_type": content_type or mime_for(path.rsplit(".", 1)[-1])},
    )
    return {
        "path": path,
        "size": len(data),
        "content_type": content_type or mime_for(path.rsplit(".", 1)[-1]),
    }


async def get_object(path: str) -> tuple[bytes, str]:
    """Read from GridFS, falling back to legacy local files during migration."""
    try:
        stream = await _bucket().open_download_stream_by_name(path)
        data = await stream.read()
        metadata = stream.metadata or {}
        return data, metadata.get("content_type") or mime_for(path.rsplit(".", 1)[-1])
    except NoFile:
        # Older deployments stored file bytes under backend/uploads. Keep them
        # readable while the current instance still has those legacy objects.
        return await asyncio.to_thread(_get_legacy_local_object, path)


def _get_legacy_local_object(path: str) -> tuple[bytes, str]:
    target = _object_path(path)
    return target.read_bytes(), mime_for(target.suffix.lstrip("."))


def new_path(folder: str, ext: str) -> str:
    """Create a safe, portable relative object path for a new upload."""
    extension = ext.lstrip(".").lower()
    relative_path = f"{APP_NAME}/{folder}/{uuid.uuid4()}.{extension}"
    _safe_parts(relative_path)
    return relative_path


def mime_for(ext: str) -> str:
    return MIME_TYPES.get(ext.lower().lstrip("."), "application/octet-stream")
