import logging
import os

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

FRONTEND_ORIGIN = "https://solestudio-frontend.onrender.com"
configured_frontend_origin = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
allowed_origins = list(dict.fromkeys(
    origin for origin in (FRONTEND_ORIGIN, configured_frontend_origin, "http://localhost:3000") if origin
))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Accept", "Authorization", "Content-Type", "Origin", "X-Requested-With"],
)

for router in (auth.router, products.router, cart_wishlist.router, orders.router,
               tryon.router, payments.router, admin.router, misc.router):
    app.include_router(router)


@app.on_event("startup")
async def startup():
    try:
        if not os.environ.get("JWT_SECRET"):
            raise RuntimeError("JWT_SECRET is required")
        await client.admin.command("ping")
        await ensure_indexes()
        await seed_products()
        await seed_admin()
    except Exception as exc:
        # Avoid logging connection strings or other driver details that may
        # contain deployment configuration. The type is enough to identify
        # the failing stage in Render logs.
        logger.error("MongoDB startup initialization failed (%s)", type(exc).__name__)
        raise
    try:
        await init_storage()
        logger.info("MongoDB object storage initialized")
    except Exception as exc:
        logger.error("MongoDB object storage initialization failed (%s)", type(exc).__name__)
        raise


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

