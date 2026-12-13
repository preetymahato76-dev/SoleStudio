from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field

from database import db
from models import Product, out
from cart_wishlist import get_cart_doc, compute_totals, save_cart
from security import get_current_user

router = APIRouter(prefix="/api/orders", tags=["orders"])


class AddressIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    phone: str = Field(min_length=8, max_length=15)
    line1: str = Field(min_length=5, max_length=160)
    city: str = Field(min_length=2, max_length=60)
    state: str = Field(min_length=2, max_length=60)
    pin: str = Field(min_length=5, max_length=10)


class CreateOrderIn(BaseModel):
    address: AddressIn
    save_address: bool = False


def order_out(doc: dict) -> dict:
    return {
        "id": doc["_id"], "user_id": doc["user_id"], "items": doc["items"],
        "subtotal": doc["subtotal"], "discount": doc["discount"], "coupon_code": doc.get("coupon_code"),
        "delivery": doc["delivery"], "total": doc["total"],
        "status": doc["status"], "payment_status": doc["payment_status"],
        "payment_id": doc.get("payment_id"), "provider": doc.get("provider", "test"),
        "address": doc.get("address"), "created_at": doc.get("created_at"),
        "paid_at": doc.get("paid_at"),
    }


CANCELLABLE = {"pending", "confirmed"}


@router.post("")
async def create_order(req: CreateOrderIn, user: dict = Depends(get_current_user)):
    cart = await get_cart_doc(user["id"])
    raw_items = cart.get("items", [])
    if not raw_items:
        raise HTTPException(status_code=400, detail="Your cart is empty")

    items, subtotal = [], 0.0
    for raw in raw_items:
        pdoc = await db.products.find_one({"_id": raw["product_id"]})
        if not pdoc:
            continue
        p = Product.from_mongo(pdoc)
        line = p.price * raw["qty"]
        subtotal += line
        items.append({
            "product_id": raw["product_id"], "name": p.name, "brand": p.brand,
            "image": p.images[0] if p.images else None, "price": p.price,
            "size": raw["size"], "color": raw["color"], "qty": raw["qty"], "line_total": line,
        })
    if not items:
        raise HTTPException(status_code=400, detail="Your cart is empty")

    totals = compute_totals(subtotal, cart.get("coupon"))
    now = datetime.now(timezone.utc)
    order_doc = {
        "_id": str(uuid.uuid4()),
        "user_id": user["id"],
        "items": items,
        "subtotal": totals["subtotal"], "discount": totals["discount"],
        "coupon_code": totals["coupon_code"], "delivery": totals["delivery"], "total": totals["total"],
        "status": "pending",
        "payment_status": "pending",
        "provider": "test",
        "address": req.address.model_dump(),
        "created_at": now,
        "paid_at": None,
    }
    doc = {**order_doc}
    res = await db.orders.insert_one(doc)
    order_id = doc["_id"]

    for raw, item in zip(raw_items, items):
        await db.products.update_one(
            {"_id": item["product_id"], "stock": {"$gte": raw["qty"]}},
            {"$inc": {"stock": -raw["qty"]}},
        )

    if req.save_address:
        await db.addresses.update_one(
            {"user_id": user["id"], "line1": req.address.line1},
            {"$set": {**req.address.model_dump(), "user_id": user["id"], "created_at": now}},
            upsert=True,
        )

    await save_cart(user["id"], [], cart.get("coupon"))
    saved = await db.orders.find_one({"_id": order_id})
    return {"order": order_out(saved)}


@router.get("")
async def my_orders(user: dict = Depends(get_current_user)):
    docs = await db.orders.find({"user_id": user["id"]}).sort("created_at", -1).to_list(100)
    return {"orders": [order_out(d) for d in docs]}


@router.get("/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    doc = await db.orders.find_one({"_id": order_id, "user_id": user["id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"order": order_out(doc)}


@router.post("/{order_id}/cancel")
async def cancel_order(order_id: str, user: dict = Depends(get_current_user)):
    doc = await db.orders.find_one({"_id": order_id, "user_id": user["id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    if doc["status"] not in CANCELLABLE:
        raise HTTPException(status_code=400, detail=f"Orders that are {doc['status']} can no longer be cancelled")
    await db.orders.update_one(
        {"_id": order_id},
        {"$set": {"status": "cancelled", "payment_status": "refunded" if doc["payment_status"] == "paid" else doc["payment_status"]}},
    )
    for item in doc["items"]:
        await db.products.update_one({"_id": item["product_id"]}, {"$inc": {"stock": item["qty"]}})
    saved = await db.orders.find_one({"_id": order_id})
    return {"order": order_out(saved)}
