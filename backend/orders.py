from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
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
        "status_history": doc.get("status_history", [{"status": doc["status"], "at": doc.get("created_at")}]),
        "payment_id": doc.get("payment_id"), "provider": doc.get("provider", "test"),
        "address": doc.get("address"), "created_at": doc.get("created_at"),
        "paid_at": doc.get("paid_at"),
    }


CANCELLABLE = {"pending", "confirmed"}


async def _restore_stock(reserved: list[tuple[str, int]]) -> None:
    for product_id, quantity in reversed(reserved):
        await db.products.update_one({"_id": product_id}, {"$inc": {"stock": quantity}})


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
            raise HTTPException(status_code=409, detail="A product in your cart is no longer available. Please update your cart.")
        p = Product.from_mongo(pdoc)
        quantity = raw.get("qty", 0)
        if not isinstance(quantity, int) or quantity < 1 or quantity > 10:
            raise HTTPException(status_code=400, detail="A cart item has an invalid quantity.")
        if raw.get("size") not in p.sizes:
            raise HTTPException(status_code=409, detail=f"{p.name} no longer has the selected size. Please update your cart.")
        if not any(c.get("name") == raw.get("color") for c in p.colors):
            raise HTTPException(status_code=409, detail=f"{p.name} no longer has the selected color. Please update your cart.")
        if p.stock < quantity:
            raise HTTPException(status_code=409, detail=f"Only {p.stock} unit(s) of {p.name} remain in stock.")
        line = p.price * quantity
        subtotal += line
        items.append({
            "product_id": raw["product_id"], "name": p.name, "brand": p.brand,
            "image": p.images[0] if p.images else None, "price": p.price,
            "size": raw["size"], "color": raw["color"], "qty": quantity, "line_total": line,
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
        "status_history": [{"status": "pending", "at": now}],
        "payment_status": "pending",
        "provider": "test",
        "address": req.address.model_dump(),
        "created_at": now,
        "paid_at": None,
    }
    reserved: list[tuple[str, int]] = []
    for item in items:
        result = await db.products.update_one(
            {"_id": item["product_id"], "stock": {"$gte": item["qty"]}},
            {"$inc": {"stock": -item["qty"]}},
        )
        if result.matched_count != 1:
            await _restore_stock(reserved)
            raise HTTPException(status_code=409, detail=f"Stock for {item['name']} changed. Please review your cart.")
        reserved.append((item["product_id"], item["qty"]))

    try:
        await db.orders.insert_one(order_doc)
    except Exception:
        await _restore_stock(reserved)
        raise HTTPException(status_code=503, detail="Your order could not be saved. Please try again.") from None
    order_id = order_doc["_id"]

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
async def my_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    user: dict = Depends(get_current_user),
):
    query = {"user_id": user["id"]}
    total = await db.orders.count_documents(query)
    docs = await db.orders.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"orders": [order_out(d) for d in docs], "total": total, "skip": skip, "limit": limit}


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
    now = datetime.now(timezone.utc)
    result = await db.orders.update_one(
        {"_id": order_id, "user_id": user["id"], "status": {"$in": list(CANCELLABLE)}},
        {
            "$set": {"status": "cancelled", "payment_status": "refunded" if doc["payment_status"] == "paid" else doc["payment_status"]},
            "$push": {"status_history": {"status": "cancelled", "at": now}},
        },
    )
    if result.matched_count != 1:
        raise HTTPException(status_code=409, detail="This order can no longer be cancelled.")
    for item in doc["items"]:
        await db.products.update_one({"_id": item["product_id"]}, {"$inc": {"stock": item["qty"]}})
    saved = await db.orders.find_one({"_id": order_id})
    return {"order": order_out(saved)}
