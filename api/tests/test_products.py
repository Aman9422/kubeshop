from decimal import Decimal

from app import models
from app.db import get_db
from app.main import app


def add_products(db):
    db.add_all(
        [
            models.Product(name="Mug", description="Ceramic mug", price=Decimal("9.50")),
            models.Product(name="Shirt", description="Cotton shirt", price=Decimal("19.99")),
        ]
    )
    db.commit()


def test_healthz(client):
    response = client.get("/api/v1/healthz")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["version"] == "dev"


def test_readyz_ok(client):
    response = client.get("/api/v1/readyz")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_readyz_503_when_db_down(client):
    class BrokenSession:
        def execute(self, *args, **kwargs):
            raise RuntimeError("db down")

    def broken():
        yield BrokenSession()

    app.dependency_overrides[get_db] = broken
    response = client.get("/api/v1/readyz")
    assert response.status_code == 503


def test_list_products_empty(client):
    response = client.get("/api/v1/products")
    assert response.status_code == 200
    assert response.json() == []


def test_list_and_get_product(client, db_session):
    add_products(db_session)
    listing = client.get("/api/v1/products").json()
    assert [p["name"] for p in listing] == ["Mug", "Shirt"]

    detail = client.get(f"/api/v1/products/{listing[1]['id']}").json()
    assert detail["name"] == "Shirt"
    assert Decimal(detail["price"]) == Decimal("19.99")


def test_get_product_404(client):
    response = client.get("/api/v1/products/9999")
    assert response.status_code == 404