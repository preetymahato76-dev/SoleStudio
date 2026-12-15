import os
import logging
from dotenv import load_dotenv

load_dotenv()

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("email", ASCENDING)], name="email", unique=True),
    ],
    "products": [
        IndexModel([("gender", ASCENDING)], name="gender"),
        IndexModel([("category", ASCENDING)], name="category"),
        IndexModel([("brand", ASCENDING)], name="brand"),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
    ],
    "carts": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "wishlists": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "orders": [
        IndexModel([("user_id", ASCENDING)], name="user_id"),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created_desc"),
    ],
    "tryon_sessions": [
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
    ],
    "files": [IndexModel([("storage_path", ASCENDING)], name="storage_path", unique=True)],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "password_reset_tokens": [
        IndexModel([("expires_at", ASCENDING)], name="expires_at", expireAfterSeconds=0),
    ],
    "contact_messages": [IndexModel([("created_at", DESCENDING)], name="created_desc")],
}

async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error(
                    "ensure_indexes(%s.%s) failed (%s)",
                    collection,
                    model.document["name"],
                    type(exc).__name__,
                )
