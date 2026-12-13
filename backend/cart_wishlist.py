from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from database import db
from models import Product, out
from security import get_current_user

router = APIRouter(prefix="/api", tags=["cart-wishlist"])

COUPONS = {"SOLE10": 10, "TRYON15": 15}
FREE_DELIVERY_OVER = 2999
DELIVERY_FEE = 99


class CartItemIn(BaseModel):
    product_id: str
    size: str
    color: str
    qty: int = Field(default=1, ge=1, le=10)


class CartUpdateIn(BaseModel):
    product_id: str
    size: str
    color: str
    qty: int = Field(ge=0, le=10)


class CouponIn(BaseModel):
    code: str


class MergeIn(BaseModel):
    items: list[CartItemIn]


def compute_totals(subtotal: float, coupon_code: Optional[str]) -> dict:
    discount = 0.0
    if coupon_code and coupon_code in COUPONS:
        discount = round(subtotal * COUPONS[coupon_code] / 100, 2)
    delivery = 0 if subtotal >= FREE_DELIVERY_OVER else DELIVERY_FEE
    return {
        "subtotal": round(subtotal, 2),
        "discount": discount,
        "coupon_code": coupon_code,
        "delivery": delivery,
        "total": round(max(subtotal - discount, 0) + delivery, 2),
    }


async def get_cart_doc(user_id: str) -> dict:
    cart = await db.carts.find_one({"user_id": user_id})
    if not cart:
        cart = {"_id": user_id, "user_id": user_id, "items": [], "coupon": None}
    return cart


async def cart_response(user_id: str) -> dict:
    cart = await get_cart_doc(user_id)
    items, subtotal = [], 0.0
    for raw in cart.get("items", []):
        pdoc = await db.products.find_one({"_id": raw["product_id"]})
        if not pdoc:
            continue
        p = Product.from_mongo(pdoc)
        line_total = p.price * raw["qty"]
        subtotal += line_total
        items.append({
            "product_id": raw["product_id"], "name": p.name, "brand": p.brand,
            "image": p.images[0] if p.images else None, "price": p.price, "stock": p.stock,
            "size": raw["size"], "color": raw["color"], "qty": raw["qty"], "line_total": line_total,
        })
    totals = compute_totals(subtotal, cart.get("coupon"))
    return {"items": items, **totals}


async def save_cart(user_id: str, items: list, coupon: Optional[str]) -> None:
    await db.carts.update_one(
        {"user_id": user_id},
        {"$set": {"user_id": user_id, "items": items, "coupon": coupon}},
        upsert=True,
    )


@router.get("/cart")
async def get_cart(user: dict = Depends(get_current_user)):
    return await cart_response(user["id"])


@router.post("/cart/items")
async def add_cart_item(req: CartItemIn, user: dict = Depends(get_current_user)):
    pdoc = await db.products.find_one({"_id": req.product_id})
    if not pdoc:
        raise HTTPException(status_code=404, detail="Product not found")
    if pdoc["stock"] <= 0:
        raise HTTPException(status_code=400, detail="This style is currently out of stock")
    if req.size not in pdoc["sizes"]:
        raise HTTPException(status_code=400, detail="Please choose an available size")
    cart = await get_cart_doc(user["id"])
    items = cart.get("items", [])
    for item in items:
        if item["product_id"] == req.product_id and item["size"] == req.size and item["color"] == req.color:
            item["qty"] = min(item["qty"] + req.qty, 10)
            break
    else:
        items.append(req.model_dump())
    await save_cart(user["id"], items, cart.get("coupon"))
    return await cart_response(user["id"])


@router.patch("/cart/items")
async def update_cart_item(req: CartUpdateIn, user: dict = Depends(get_current_user)):
    cart = await get_cart_doc(user["id"])
    items = cart.get("items", [])
    updated = []
    for item in items:
        if item["product_id"] == req.product_id and item["size"] == req.size and item["color"] == req.color:
            if req.qty > 0:
                item["qty"] = req.qty
                updated.append(item)
        else:
            updated.append(item)
    await save_cart(user["id"], updated, cart.get("coupon"))
    return await cart_response(user["id"])


@router.delete("/cart/items/{product_id}")
async def delete_cart_item(product_id: str, size: str, color: str, user: dict = Depends(get_current_user)):
    cart = await get_cart_doc(user["id"])
    items = [i for i in cart.get("items", [])
             if not (i["product_id"] == product_id and i["size"] == size and i["color"] == color)]
    await save_cart(user["id"], items, cart.get("coupon"))
    return await cart_response(user["id"])


@router.post("/cart/coupon")
async def apply_coupon(req: CouponIn, user: dict = Depends(get_current_user)):
    code = req.code.strip().upper()
    if code not in COUPONS:
        raise HTTPException(status_code=400, detail="Invalid coupon code")
    cart = await get_cart_doc(user["id"])
    await save_cart(user["id"], cart.get("items", []), code)
    return await cart_response(user["id"])


@router.delete("/cart/coupon")
async def remove_coupon(user: dict = Depends(get_current_user)):
    cart = await get_cart_doc(user["id"])
    await save_cart(user["id"], cart.get("items", []), None)
    return await cart_response(user["id"])


@router.post("/cart/merge")
async def merge_cart(req: MergeIn, user: dict = Depends(get_current_user)):
    cart = await get_cart_doc(user["id"])
    items = cart.get("items", [])
    for incoming in req.items:
        pdoc = await db.products.find_one({"_id": incoming.product_id})
        if not pdoc:
            continue
        for item in items:
            if (item["product_id"], item["size"], item["color"]) == (incoming.product_id, incoming.size, incoming.color):
                item["qty"] = min(item["qty"] + incoming.qty, 10)
                break
        else:
            items.append(incoming.model_dump())
    await save_cart(user["id"], items, cart.get("coupon"))
    return await cart_response(user["id"])


# ------------------------- WISHLIST -------------------------

@router.get("/wishlist")
async def get_wishlist(user: dict = Depends(get_current_user)):
    wl = await db.wishlists.find_one({"user_id": user["id"]})
    ids = wl.get("product_ids", []) if wl else []
    docs = await db.products.find({"_id": {"$in": ids}}).to_list(len(ids) or 1)
    by_id = {d["_id"]: d for d in docs}
    ordered = [by_id[i] for i in ids if i in by_id]
    return {"product_ids": ids, "items": [Product.from_mongo(d).model_dump(mode="json") for d in ordered]}


@router.post("/wishlist/{product_id}")
async def toggle_wishlist(product_id: str, user: dict = Depends(get_current_user)):
    pdoc = await db.products.find_one({"_id": product_id})
    if not pdoc:
        raise HTTPException(status_code=404, detail="Product not found")
    wl = await db.wishlists.find_one({"user_id": user["id"]})
    ids = wl.get("product_ids", []) if wl else []
    ids = ids + [product_id] if product_id not in ids else [i for i in ids if i != product_id]
    await db.wishlists.update_one({"user_id": user["id"]}, {"$set": {"user_id": user["id"], "product_ids": ids}}, upsert=True)
    return {"product_ids": ids, "in_wishlist": product_id in ids}
