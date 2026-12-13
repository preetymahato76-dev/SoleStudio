import os
import logging
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import HTTPException, Request, status

from database import db

JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except ValueError:
        return False

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str, days: int = 7) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=days), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(response, access_token: str, refresh_token: str, remember: bool = False) -> None:
    access_max_age = 7 * 24 * 3600 if remember else 900
    refresh_max_age = 30 * 24 * 3600 if remember else 7 * 24 * 3600
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="none", max_age=access_max_age, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="none", max_age=refresh_max_age, path="/")

def clear_auth_cookies(response) -> None:
    response.delete_cookie(key="access_token", path="/", secure=True, httponly=True, samesite="none")
    response.delete_cookie(key="refresh_token", path="/", secure=True, httponly=True, samesite="none")

def _token_from_request(request: Request) -> str | None:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    return token or None

def _user_payload(user: dict) -> dict:
    return {
        "id": user["_id"],
        "name": user.get("name", ""),
        "email": user.get("email", ""),
        "role": user.get("role", "customer"),
        "phone": user.get("phone", ""),
        "photo_url": user.get("photo_url"),
        "created_at": user.get("created_at"),
    }

async def get_current_user(request: Request) -> dict:
    token = _token_from_request(request)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise jwt.InvalidTokenError("Invalid token type")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = await db.users.find_one({"_id": payload["sub"]})
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return _user_payload(user)

async def get_admin_user(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user

async def seed_admin() -> None:
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@solestudio.com").lower()
    existing = await db.users.find_one({"email": admin_email})
    if existing is None and not os.environ.get("ADMIN_PASSWORD"):
        logging.getLogger(__name__).warning("ADMIN_PASSWORD is unset; skipping initial admin account creation")
    elif existing is None:
        admin_password = os.environ["ADMIN_PASSWORD"]
        await db.users.insert_one({
            "_id": str(__import__("uuid").uuid4()),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Studio Admin",
            "role": "admin",
            "phone": "",
            "photo_url": None,
            "created_at": datetime.now(timezone.utc),
        })
        logging.getLogger(__name__).info("Seeded initial admin account")
