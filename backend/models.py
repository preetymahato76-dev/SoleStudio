import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field
from bson import ObjectId


class PyObjectId(str):
    """String id that coerces MongoDB's ObjectId to str."""

    @classmethod
    def __get_pydantic_core_schema__(cls, source_type, handler):
        from pydantic_core import core_schema

        return core_schema.no_info_plain_validator_function(cls._coerce, serialization=core_schema.to_string_ser_schema())

    @classmethod
    def _coerce(cls, v):
        if isinstance(v, ObjectId):
            return str(v)
        return str(v) if v is not None else v


class BaseDocument(BaseModel):
    """Base Mongo document: maps _id <-> id, generates ids on write."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    def to_mongo(self) -> dict:
        d = self.model_dump(by_alias=True)
        if not d.get("_id"):
            d["_id"] = str(uuid.uuid4())
        return d

    @classmethod
    def from_mongo(cls, doc: dict):
        return cls(**doc)


def out(model: BaseModel) -> dict:
    """Serialize a document model to a JSON-safe dict for API responses."""
    return model.model_dump(mode="json")


class Product(BaseDocument):
    name: str
    brand: str
    gender: str
    category: str
    price: int
    compare_at: Optional[int] = None
    sizes: list[str] = []
    colors: list[dict] = []
    images: list[str] = []
    description: str = ""
    features: list[str] = []
    rating: float = 4.2
    num_reviews: int = 0
    stock: int = 0
    is_new: bool = False
    is_trending: bool = False
    is_best_seller: bool = False
    created_at: Optional[datetime] = None

