import asyncio
import os
import sys
import unittest
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace

# Importing the ASGI app creates a lazy Motor client but no connection. Keep the
# test isolated from developer and deployment credentials and skip app lifespan.
os.environ["MONGO_URL"] = "mongodb://127.0.0.1:27017"
os.environ["DB_NAME"] = "solestudio_order_tests"
os.environ["JWT_SECRET"] = "order-tests-only-key-with-at-least-32-bytes"

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import admin
import cart_wishlist
import orders
import payments
import security
import server
import httpx


class FakeCursor:
    def __init__(self, docs):
        self.docs = docs

    def sort(self, key, direction=1):
        self.docs.sort(key=lambda item: item.get(key), reverse=direction < 0)
        return self

    def skip(self, count):
        self.docs = self.docs[count:]
        return self

    def limit(self, count):
        self.docs = self.docs[:count]
        return self

    async def to_list(self, length):
        return deepcopy(self.docs[:length])


class FakeCollection:
    def __init__(self, docs=()):
        self.docs = [deepcopy(doc) for doc in docs]

    @staticmethod
    def _matches(doc, query):
        for key, expected in query.items():
            actual = doc.get(key)
            if isinstance(expected, dict):
                if "$gte" in expected and (actual is None or actual < expected["$gte"]):
                    return False
                if "$in" in expected and actual not in expected["$in"]:
                    return False
                if "$ne" in expected and actual == expected["$ne"]:
                    return False
            elif actual != expected:
                return False
        return True

    async def find_one(self, query):
        return deepcopy(next((doc for doc in self.docs if self._matches(doc, query)), None))

    async def count_documents(self, query):
        return sum(1 for doc in self.docs if self._matches(doc, query))

    def find(self, query):
        return FakeCursor([deepcopy(doc) for doc in self.docs if self._matches(doc, query)])

    async def insert_one(self, doc):
        self.docs.append(deepcopy(doc))
        return SimpleNamespace(inserted_id=doc.get("_id"))

    async def update_one(self, query, update, upsert=False):
        doc = next((item for item in self.docs if self._matches(item, query)), None)
        if doc is None and upsert:
            doc = {key: value for key, value in query.items() if not isinstance(value, dict)}
            self.docs.append(doc)
        if doc is None:
            return SimpleNamespace(matched_count=0, modified_count=0)
        for key, value in update.get("$set", {}).items():
            doc[key] = deepcopy(value)
        for key, value in update.get("$inc", {}).items():
            doc[key] = doc.get(key, 0) + value
        for key, value in update.get("$push", {}).items():
            doc.setdefault(key, []).append(deepcopy(value))
        return SimpleNamespace(matched_count=1, modified_count=1)

    async def delete_one(self, query):
        before = len(self.docs)
        self.docs[:] = [doc for doc in self.docs if not self._matches(doc, query)]
        return SimpleNamespace(deleted_count=before - len(self.docs))


class OrderManagementTests(unittest.TestCase):
    def setUp(self):
        self.db = SimpleNamespace(
            users=FakeCollection([
                {"_id": "customer-1", "name": "Customer One", "email": "one@example.com", "role": "customer"},
                {"_id": "customer-2", "name": "Customer Two", "email": "two@example.com", "role": "customer"},
                {"_id": "admin-1", "name": "Admin", "email": "admin@example.com", "role": "admin"},
            ]),
            carts=FakeCollection([{
                "_id": "customer-1", "user_id": "customer-1", "coupon": "SOLE10",
                "items": [{"product_id": "shoe-1", "size": "8", "color": "Black", "qty": 2}],
            }]),
            products=FakeCollection([{
                "_id": "shoe-1", "name": "Test Runner", "brand": "Sole",
                "gender": "men", "category": "sneakers", "price": 1200,
                "sizes": ["8"], "colors": [{"name": "Black", "hex": "#000000"}],
                "images": ["https://example.com/shoe.jpg"], "stock": 5,
            }]),
            orders=FakeCollection(),
            addresses=FakeCollection(),
            login_attempts=FakeCollection(),
        )
        for module in (admin, cart_wishlist, orders, payments, security):
            module.db = self.db

    def token(self, user_id, email):
        return security.create_access_token(user_id, email)

    def run_api(self, operation):
        async def run():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=server.app),
                base_url="http://testserver",
                headers={"Authorization": f"Bearer {self.token('customer-1', 'one@example.com')}"},
            ) as client:
                return await operation(client)
        return asyncio.run(run())

    def test_create_persists_backend_priced_order_and_history(self):
        async def scenario(client):
            response = await client.post("/api/orders", json={
                "address": {
                    "full_name": "Customer One", "email": "one@example.com", "phone": "9876543210",
                    "line1": "12 Market Road", "city": "Delhi", "state": "Delhi", "pin": "110001",
                },
                "save_address": True,
                "total": 1,
            })
            self.assertEqual(response.status_code, 200, response.text)
            order = response.json()["order"]
            self.assertNotEqual(order["id"], "")
            self.assertEqual(order["items"][0]["price"], 1200)
            self.assertEqual(order["subtotal"], 2400)
            self.assertEqual(order["discount"], 240)
            self.assertEqual(order["total"], 2259)
            self.assertEqual(order["status"], "pending")
            self.assertEqual(len(self.db.orders.docs), 1)
            self.assertEqual(self.db.products.docs[0]["stock"], 3)
            self.assertEqual(self.db.carts.docs[0]["items"], [])
            self.assertEqual(len(self.db.addresses.docs), 1)

            self.db.carts.docs[0]["items"] = [{"product_id": "shoe-1", "size": "8", "color": "Black", "qty": 1}]
            newer = await client.post("/api/orders", json={
                "address": {
                    "full_name": "Customer One", "email": "one@example.com", "phone": "9876543210",
                    "line1": "12 Market Road", "city": "Delhi", "state": "Delhi", "pin": "110001",
                },
            })
            self.assertEqual(newer.status_code, 200, newer.text)
            newer_id = newer.json()["order"]["id"]
            self.assertNotEqual(newer_id, order["id"])
            listing = await client.get("/api/orders")
            self.assertEqual(listing.status_code, 200)
            self.assertEqual([item["id"] for item in listing.json()["orders"]], [newer_id, order["id"]])
            detail = await client.get(f"/api/orders/{order['id']}")
            self.assertEqual(detail.status_code, 200)
            self.assertEqual(detail.json()["order"]["status_history"][0]["status"], "pending")
            return order["id"]
        self.run_api(scenario)

    def test_customer_ownership_and_admin_status_updates(self):
        order_doc = {
            "_id": "existing-order", "user_id": "customer-1", "items": [],
            "subtotal": 0, "discount": 0, "delivery": 0, "total": 0,
            "status": "pending", "payment_status": "pending", "provider": "test",
            "address": {}, "created_at": security.datetime.now(security.timezone.utc),
            "status_history": [{"status": "pending", "at": security.datetime.now(security.timezone.utc)}],
        }
        self.db.orders.docs.append(deepcopy(order_doc))

        async def scenario(client):
            own = await client.get("/api/orders/existing-order")
            self.assertEqual(own.status_code, 200)
            other_token = self.token("customer-2", "two@example.com")
            other = await client.get("/api/orders/existing-order", headers={"Authorization": f"Bearer {other_token}"})
            self.assertEqual(other.status_code, 404)
            denied = await client.get("/api/admin/orders")
            self.assertEqual(denied.status_code, 403)
            denied_update = await client.put("/api/admin/orders/existing-order", json={"status": "shipped"})
            self.assertEqual(denied_update.status_code, 403)

            admin_token = self.token("admin-1", "admin@example.com")
            updated = await client.put("/api/admin/orders/existing-order", json={"status": "processing"}, headers={"Authorization": f"Bearer {admin_token}"})
            self.assertEqual(updated.status_code, 200, updated.text)
            self.assertEqual(updated.json()["order"]["status"], "processing")
            self.assertEqual(updated.json()["order"]["status_history"][-1]["status"], "processing")
            listed = await client.get("/api/admin/orders", headers={"Authorization": f"Bearer {admin_token}"})
            self.assertEqual(listed.status_code, 200)
            self.assertEqual(listed.json()["total"], 1)
            return True
        self.run_api(scenario)


if __name__ == "__main__":
    unittest.main()
