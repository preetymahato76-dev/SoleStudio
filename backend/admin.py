from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from database import db
from models import Product, out
from security import get_admin_user
from storage import mime_for, new_path, put_object

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(get_admin_user)])


class ProductIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    brand: str = Field(min_length=1, max_length=50)
    gender: str = Field(pattern="^(men|women)$")
    category: str = Field(min_length=2, max_length=30)
    price: int = Field(gt=0)
    compare_at: Optional[int] = None
    sizes: list[str]
    colors: list[dict]
    images: list[str]
    description: str = ""
    features: list[str] = []
    stock: int = Field(ge=0, default=0)
    is_new: bool = False
    is_trending: bool = False
    is_best_seller: bool = False
    rating: float = Field(default=4.2, ge=0, le=5)
    num_reviews: int = Field(default=0, ge=0)


class ProductUpdateIn(ProductIn):
    pass


class OrderStatusIn(BaseModel):
    status: Literal["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]


@router.get("/stats")
async def stats():
    now = datetime.now(timezone.utc)
    paid_orders = await db.orders.find({"payment_status": "paid"}).to_list(1000)
    revenue = sum(o.get("total", 0) for o in paid_orders)

    customers_count = await db.users.count_documents({"role": "customer"})
    products_count = await db.products.count_documents({})
    tryons_count = await db.tryon_sessions.count_documents({})
    all_orders = await db.orders.find({}).to_list(1000)

    sales_by_day = []
    for i in range(13, -1, -1):
        day = (now - timedelta(days=i)).date()
        day_str = day.isoformat()
        day_orders = [o for o in paid_orders if o.get("created_at") and o["created_at"].date() == day]
        sales_by_day.append({
            "date": day.strftime("%d %b"),
            "revenue": sum(o.get("total", 0) for o in day_orders),
            "orders": len(day_orders),
        })

    status_counts: dict = {}
    for o in all_orders:
        status_counts[o["status"]] = status_counts.get(o["status"], 0) + 1

    top: dict = {}
    for o in paid_orders:
        for item in o.get("items", []):
            key = item["product_id"]
            agg = top.setdefault(key, {"name": item["name"], "units": 0, "revenue": 0})
            agg["units"] += item["qty"]
            agg["revenue"] += item["line_total"]
    top_products = sorted(top.values(), key=lambda x: -x["units"])[:5]

    recent = sorted(all_orders, key=lambda o: o.get("created_at", now), reverse=True)[:8]
    from orders import order_out
    return {
        "revenue": revenue,
        "orders_count": len(all_orders),
        "customers_count": customers_count,
        "products_count": products_count,
        "tryons_count": tryons_count,
        "sales_by_day": sales_by_day,
        "orders_by_status": [{"status": s, "count": c} for s, c in status_counts.items()],
        "top_products": top_products,
        "recent_orders": [order_out(o) for o in recent],
    }


@router.get("/products")
async def admin_products(skip: int = 0, limit: int = 60, q: str | None = None):
    query = {}
    if q:
        import re
        escaped = re.escape(q.strip())
        query = {"$or": [{"name": {"$regex": escaped, "$options": "i"}}, {"brand": {"$regex": escaped, "$options": "i"}}]}
    total = await db.products.count_documents(query)
    docs = await db.products.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"items": [Product.from_mongo(d).model_dump(mode="json") for d in docs], "total": total}


@router.post("/products")
async def create_product(req: ProductIn):
    doc = Product(
        **req.model_dump(),
        created_at=datetime.now(timezone.utc),
    ).to_mongo()
    res = await db.products.insert_one(doc)
    saved = await db.products.find_one({"_id": res.inserted_id})
    return {"product": Product.from_mongo(saved).model_dump(mode="json")}


@router.put("/products/{product_id}")
async def update_product(product_id: str, req: ProductUpdateIn):
    doc = await db.products.find_one({"_id": product_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    updates = req.model_dump()
    await db.products.update_one({"_id": product_id}, {"$set": updates})
    saved = await db.products.find_one({"_id": product_id})
    return {"product": Product.from_mongo(saved).model_dump(mode="json")}


@router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    doc = await db.products.find_one({"_id": product_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    await db.products.delete_one({"_id": product_id})
    await db.carts.update_many({}, {"$pull": {"items": {"product_id": product_id}}})
    return {"ok": True}


@router.post("/uploads")
async def admin_upload(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 10 MB)")
    ctype = (file.content_type or "").split(";")[0].lower()
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}.get(ctype)
    if not ext:
        raise HTTPException(status_code=415, detail="Only JPG, PNG or WEBP images are supported")
    path = new_path("products", ext)
    await put_object(path, data, ctype)
    await db.files.insert_one({
        "storage_path": path, "original_filename": file.filename, "content_type": ctype,
        "size": len(data), "user_id": None, "visibility": "public", "is_deleted": False,
        "created_at": datetime.now(timezone.utc),
    })
    return {"url": f"/api/files/{path}"}


@router.get("/orders")
async def admin_orders(
    status_filter: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
):
    query = {"status": status_filter} if status_filter else {}
    total = await db.orders.count_documents(query)
    docs = await db.orders.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    from orders import order_out
    return {"orders": [order_out(d) for d in docs], "total": total, "skip": skip, "limit": limit}


@router.put("/orders/{order_id}")
async def admin_update_order(order_id: str, req: OrderStatusIn):
    doc = await db.orders.find_one({"_id": order_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    if doc["status"] != req.status:
        if req.status == "cancelled" and doc["status"] in {"shipped", "delivered"}:
            raise HTTPException(status_code=409, detail="A shipped or delivered order cannot be cancelled.")
        update = {"status": req.status}
        if req.status == "cancelled" and doc.get("payment_status") == "paid":
            update["payment_status"] = "refunded"
        now = datetime.now(timezone.utc)
        result = await db.orders.update_one(
            {"_id": order_id, "status": doc["status"]},
            {
                "$set": update,
                "$push": {"status_history": {"status": req.status, "at": now}},
            },
        )
        if result.matched_count != 1:
            raise HTTPException(status_code=409, detail="The order changed. Refresh it and try again.")
        if req.status == "cancelled" and doc["status"] in {"pending", "confirmed", "processing"}:
            for item in doc.get("items", []):
                await db.products.update_one({"_id": item["product_id"]}, {"$inc": {"stock": item["qty"]}})
    saved = await db.orders.find_one({"_id": order_id})
    from orders import order_out
    return {"order": order_out(saved)}


@router.get("/customers")
async def admin_customers():
    users = await db.users.find({"role": "customer"}).to_list(500)
    pipeline = [{"$match": {"payment_status": "paid"}}, {"$unwind": "$items"}, {"$group": {"_id": "$user_id", "orders": {"$addToSet": "$_id"}, "spent": {"$sum": "$total"}}}]
    agg = {a["_id"]: a for a in await db.orders.aggregate(pipeline).to_list(100)}
    result = []
    for u in users:
        a = agg.get(u["_id"], {})
        result.append({
            "id": u["_id"], "name": u.get("name", ""), "email": u.get("email", ""),
            "orders_count": len(a.get("orders", [])), "total_spent": a.get("spent", 0),
            "created_at": u.get("created_at"),
        })
    return {"customers": result}
