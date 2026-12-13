import asyncio
import logging
import os
from contextlib import suppress

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from database import client, ensure_indexes
import admin
import auth
import cart_wishlist
import misc
import orders
import payments
import products
import tryon
from seed_data import seed_products
from security import seed_admin
from storage import init_storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("solestudio")

app = FastAPI(title="SoleStudio API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

for router in (auth.router, products.router, cart_wishlist.router, orders.router,
               tryon.router, payments.router, admin.router, misc.router):
    app.include_router(router)


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    try:
        await seed_products()
        await seed_admin()
    except Exception as exc:
        logger.error("startup seed failed: %s", exc)
    try:
        await asyncio.to_thread(init_storage)
        logger.info("Object storage initialized")
    except Exception as exc:
        logger.error("Storage init failed: %s", exc)


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()

