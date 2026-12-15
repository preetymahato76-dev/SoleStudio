import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database import db
from security import get_current_user

router = APIRouter(prefix="/api/payments", tags=["payments"])


class CheckoutIn(BaseModel):
    order_id: str


def provider() -> str:
    return os.environ.get("PAYMENTS_PROVIDER", "test")


@router.post("/checkout")
async def create_payment(req: CheckoutIn, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"_id": req.order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order["status"] == "cancelled":
        raise HTTPException(status_code=409, detail="A cancelled order cannot be paid.")
    if order["payment_status"] == "paid":
        raise HTTPException(status_code=400, detail="This order is already paid")

    if provider() == "test":
        payment_id = f"TEST-{order['_id'][:8].upper()}"
        now = datetime.now(timezone.utc)
        await db.orders.update_one(
            {"_id": order["_id"], "payment_status": {"$ne": "paid"}},
            {
                "$set": {"payment_status": "paid", "status": "confirmed", "payment_id": payment_id, "paid_at": now},
                "$push": {"status_history": {"status": "confirmed", "at": now}},
            },
        )
        saved = await db.orders.find_one({"_id": order["_id"]})
        from orders import order_out
        return {"mode": "test", "test": True, "payment_id": payment_id, "order": order_out(saved),
                "message": "Test checkout complete — no real payment was processed."}

    if provider() == "stripe":
        if not os.environ.get("STRIPE_SECRET_KEY"):
            raise HTTPException(status_code=503, detail=(
                "Stripe is not configured: STRIPE_SECRET_KEY is missing in the environment. "
                "SoleStudio never fakes a payment — add your Stripe keys to enable real checkout."
            ))
        raise HTTPException(status_code=503, detail="Stripe checkout is not yet wired for this environment.")

    raise HTTPException(status_code=503, detail=f"Unsupported payment provider: {provider()}")


@router.get("/status/{order_id}")
async def payment_status(order_id: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"_id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"order_id": order_id, "payment_status": order["payment_status"], "status": order["status"], "mode": provider()}
