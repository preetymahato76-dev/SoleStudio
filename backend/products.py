import re
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from database import db
from models import Product, out
from seed_data import CATEGORY_IMAGES

router = APIRouter(prefix="/api/products", tags=["products"])

SORTS = {
    "featured": [("is_best_seller", -1), ("rating", -1)],
    "price_asc": [("price", 1)],
    "price_desc": [("price", -1)],
    "newest": [("created_at", -1)],
    "popular": [("num_reviews", -1)],
    "rating": [("rating", -1)],
}


@router.get("")
async def list_products(
    gender: Optional[str] = Query(None, pattern="^(men|women)$"),
    category: Optional[str] = None,
    brand: Optional[str] = None,
    min_price: Optional[int] = Query(None, ge=0),
    max_price: Optional[int] = Query(None, ge=0),
    size: Optional[str] = None,
    color: Optional[str] = None,
    min_rating: Optional[float] = Query(None, ge=0, le=5),
    in_stock: Optional[bool] = None,
    q: Optional[str] = None,
    sort: str = Query("featured"),
    skip: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=60),
):
    query: dict = {}
    if gender:
        query["gender"] = gender
    if category:
        query["category"] = category.lower()
    if brand:
        query["brand"] = brand
    price_clause: dict = {}
    if min_price is not None:
        price_clause["$gte"] = min_price
    if max_price is not None:
        price_clause["$lte"] = max_price
    if price_clause:
        query["price"] = price_clause
    if size:
        query["sizes"] = size
    if color:
        query["colors.name"] = re.compile(f"^{re.escape(color)}$", re.IGNORECASE)
    if min_rating is not None:
        query["rating"] = {"$gte": min_rating}
    if in_stock:
        query["stock"] = {"$gt": 0}
    if q:
        escaped = re.escape(q.strip())
        query["$or"] = [
            {"name": {"$regex": escaped, "$options": "i"}},
            {"brand": {"$regex": escaped, "$options": "i"}},
            {"category": {"$regex": escaped, "$options": "i"}},
        ]

    order = SORTS.get(sort, SORTS["featured"])
    total = await db.products.count_documents(query)
    docs = await db.products.find(query).sort(order).skip(skip).limit(limit).to_list(limit)
    items = [Product.from_mongo(d).model_dump(mode="json") for d in docs]
    return {"items": items, "total": total}


@router.get("/meta")
async def products_meta():
    brands = await db.products.distinct("brand")
    categories = await db.products.distinct("category")
    genders = ["men", "women"]
    sizes = ["4", "5", "6", "7", "8", "9", "10", "11", "12"]
    colors_raw = await db.products.distinct("colors")
    seen: dict = {}
    for c in colors_raw:
        if c and c.get("name") and c["name"].lower() not in seen:
            seen[c["name"].lower()] = {"name": c["name"], "hex": c.get("hex", "#999999")}
    pipeline = [{"$group": {"_id": None, "min": {"$min": "$price"}, "max": {"$max": "$price"}}}]
    ranges = await db.products.aggregate(pipeline).to_list(1)
    price_range = {"min": ranges[0]["min"] if ranges else 0, "max": ranges[0]["max"] if ranges else 10000}
    return {
        "brands": sorted(brands), "categories": sorted(categories), "genders": genders,
        "sizes": sizes, "colors": list(seen.values()), "price_range": price_range,
        "category_images": CATEGORY_IMAGES,
    }


@router.get("/featured")
async def featured():
    async def pick(query: dict, limit: int, sort=None):
        cursor = db.products.find(query)
        if sort:
            cursor = cursor.sort(sort)
        docs = await cursor.limit(limit).to_list(limit)
        return [Product.from_mongo(d).model_dump(mode="json") for d in docs]

    trending = await pick({"is_trending": True}, 8)
    new_arrivals = await pick({}, 8, [("created_at", -1)])
    best_sellers = await pick({"is_best_seller": True}, 8)
    return {"trending": trending, "new_arrivals": new_arrivals, "best_sellers": best_sellers}


@router.get("/{product_id}")
async def get_product(product_id: str):
    doc = await db.products.find_one({"_id": product_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"product": Product.from_mongo(doc).model_dump(mode="json")}


@router.get("/{product_id}/related")
async def related_products(product_id: str):
    doc = await db.products.find_one({"_id": product_id})
    if not doc:
        return {"items": []}
    docs = await db.products.find({
        "_id": {"$ne": product_id},
        "$or": [{"category": doc["category"]}, {"brand": doc["brand"]}],
    }).limit(4).to_list(4)
    return {"items": [Product.from_mongo(d).model_dump(mode="json") for d in docs]}
