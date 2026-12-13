import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt as pyjwt
from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.params import Depends
from pydantic import BaseModel, EmailStr, Field
from pymongo.errors import DuplicateKeyError

from database import db
from models import PyObjectId, out
from security import (clear_auth_cookies, create_access_token, create_refresh_token,
                      get_current_user, get_jwt_secret, hash_password, set_auth_cookies,
                      verify_password)

router = APIRouter(prefix="/api/auth", tags=["auth"])

MAX_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=100)
    confirm_password: str = Field(min_length=8, max_length=100)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=100)
    remember: bool = False


class ForgotRequest(BaseModel):
    email: EmailStr


class ResetRequest(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=100)


async def _register_user(name: str, email: str, password: str, response: Response) -> dict:
    email = email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="An account with this email already exists. Try logging in.")
    user_doc = {
        "_id": str(__import__("uuid").uuid4()),
        "name": name.strip(),
        "email": email,
        "password_hash": hash_password(password),
        "role": "customer",
        "phone": "",
        "photo_url": None,
        "created_at": datetime.now(timezone.utc),
    }
    try:
        await db.users.insert_one(user_doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Try logging in.") from None
    access = create_access_token(user_doc["_id"], email)
    refresh = create_refresh_token(user_doc["_id"])
    set_auth_cookies(response, access, refresh, remember=False)
    return {"id": user_doc["_id"], "name": user_doc["name"], "email": email, "role": "customer", "phone": "", "photo_url": None}


@router.post("/register")
async def register(req: RegisterRequest, response: Response):
    if req.password != req.confirm_password:
        raise HTTPException(status_code=422, detail="Passwords do not match")
    user = await _register_user(req.name, req.email, req.password, response)
    return {"user": user, "message": "Account created successfully"}


@router.post("/login")
async def login(req: LoginRequest, request: Request, response: Response):
    email = req.email.lower().strip()
    identifier = f"{request.client.host if request.client else 'unknown'}:{email}"
    now = datetime.now(timezone.utc)

    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("locked_until") and attempt["locked_until"] > now:
        minutes = int((attempt["locked_until"] - now).total_seconds() // 60) + 1
        raise HTTPException(status_code=429, detail=f"Too many failed attempts. Try again in {minutes} minute(s).")

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user.get("password_hash", "")):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"fails": 1}, "$set": {"updated_at": now}},
            upsert=True,
        )
        if attempt and attempt.get("fails", 0) + 1 >= MAX_ATTEMPTS:
            await db.login_attempts.update_one(
                {"identifier": identifier},
                {"$set": {"locked_until": now + timedelta(minutes=LOCKOUT_MINUTES), "fails": 0}},
            )
            raise HTTPException(status_code=429, detail="Too many failed attempts. Account locked for 15 minutes.")
        raise HTTPException(status_code=401, detail="Invalid email or password")

    await db.login_attempts.delete_one({"identifier": identifier})
    access = create_access_token(user["_id"], email)
    refresh = create_refresh_token(user["_id"])
    set_auth_cookies(response, access, refresh, remember=req.remember)
    return {
        "user": {
            "id": user["_id"], "name": user.get("name", ""), "email": email,
            "role": user.get("role", "customer"), "phone": user.get("phone", ""),
            "photo_url": user.get("photo_url"),
        },
        "message": "Logged in successfully",
    }


@router.post("/logout")
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"ok": True}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return {"user": user}


@router.post("/refresh")
async def refresh(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = pyjwt.decode(token, get_jwt_secret(), algorithms=["HS256"])
        if payload.get("type") != "refresh":
            raise pyjwt.InvalidTokenError()
    except (pyjwt.ExpiredSignatureError, pyjwt.InvalidTokenError):
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
    user = await db.users.find_one({"_id": payload["sub"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    access = create_access_token(user["_id"], user["email"])
    set_auth_cookies(response, access, token, remember=True)
    return {"ok": True}


@router.post("/forgot-password")
async def forgot_password(req: ForgotRequest):
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if user:
        token = secrets.token_urlsafe(32)
        await db.password_reset_tokens.insert_one({
            "_id": token,
            "email": email,
            "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
            "used": False,
        })
        print(f"[PASSWORD RESET] Reset link for {email}: /reset-password?token={token} (valid 1 hour)")
    return {"ok": True, "message": "If an account exists for that email, a reset link has been sent."}


@router.post("/reset-password")
async def reset_password(req: ResetRequest, response: Response):
    doc = await db.password_reset_tokens.find_one({"_id": req.token, "used": False})
    if not doc or doc.get("expires_at", datetime.now(timezone.utc)) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired.")
    await db.users.update_one(
        {"email": doc["email"]},
        {"$set": {"password_hash": hash_password(req.password)}},
    )
    await db.password_reset_tokens.update_one({"_id": req.token}, {"$set": {"used": True}})
    return {"ok": True, "message": "Password updated. You can now log in with your new password."}
