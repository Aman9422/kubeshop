from decimal import Decimal

from app import models

PASSWORD = "correct-horse-battery"


def auth_headers(client, email="a@example.com"):
    client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
    token = client.post(
        "/api/v1/auth/login", json={"email": email, "password": PASSWORD}
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def make_products(db):
    mug = models.Product(name="Mug", description="Ceramic mug", price=Decimal("9.50"))
    shirt = models.Product(name="Shirt", description="Cotton shirt", price=Decimal("19.99"))
    db.add_all([mug, shirt])
    db.commit()
    return mug.id, shirt.id


def test_create_order_computes_total_on_server(client, db_session):
    mug_id, shirt_id = make_products(db_session)
    headers = auth_headers(client)
    response = client.post(
        "/api/v1/orders",
        headers=headers,
        json={"items": [
            {"product_id": mug_id, "quantity": 2},
            {"product_id": shirt_id, "quantity": 1},
        ]},
    )
    assert response.status_code == 201
    body = response.json()
    assert Decimal(body["total"]) == Decimal("38.99")
    prices = {i["product_id"]: Decimal(i["unit_price"]) for i in body["items"]}
    assert prices == {mug_id: Decimal("9.50"), shirt_id: Decimal("19.99")}


def test_client_supplied_price_is_ignored(client, db_session):
    mug_id, _ = make_products(db_session)
    response = client.post(
        "/api/v1/orders",
        headers=auth_headers(client),
        json={"items": [{"product_id": mug_id, "quantity": 1, "price": "0.01"}]},
    )
    assert response.status_code == 201
    assert Decimal(response.json()["total"]) == Decimal("9.50")


def test_create_order_requires_auth(client, db_session):
    mug_id, _ = make_products(db_session)
    response = client.post(
        "/api/v1/orders", json={"items": [{"product_id": mug_id, "quantity": 1}]}
    )
    assert response.status_code == 401


def test_list_orders_requires_auth(client):
    assert client.get("/api/v1/orders").status_code == 401


def test_create_order_unknown_product(client, db_session):
    make_products(db_session)
    response = client.post(
        "/api/v1/orders",
        headers=auth_headers(client),
        json={"items": [{"product_id": 9999, "quantity": 1}]},
    )
    assert response.status_code == 422


def test_create_order_rejects_empty_items(client):
    response = client.post(
        "/api/v1/orders", headers=auth_headers(client), json={"items": []}
    )
    assert response.status_code == 422


def test_create_order_rejects_bad_quantity(client, db_session):
    mug_id, _ = make_products(db_session)
    headers = auth_headers(client)
    for quantity in (0, 100):
        response = client.post(
            "/api/v1/orders",
            headers=headers,
            json={"items": [{"product_id": mug_id, "quantity": quantity}]},
        )
        assert response.status_code == 422


def test_duplicate_items_are_merged(client, db_session):
    mug_id, _ = make_products(db_session)
    response = client.post(
        "/api/v1/orders",
        headers=auth_headers(client),
        json={"items": [
            {"product_id": mug_id, "quantity": 2},
            {"product_id": mug_id, "quantity": 3},
        ]},
    )
    assert response.status_code == 201
    body = response.json()
    assert len(body["items"]) == 1
    assert body["items"][0]["quantity"] == 5
    assert Decimal(body["total"]) == Decimal("47.50")


def test_merged_quantity_over_limit(client, db_session):
    mug_id, _ = make_products(db_session)
    response = client.post(
        "/api/v1/orders",
        headers=auth_headers(client),
        json={"items": [
            {"product_id": mug_id, "quantity": 60},
            {"product_id": mug_id, "quantity": 60},
        ]},
    )
    assert response.status_code == 422


def test_order_keeps_price_after_product_changes(client, db_session):
    mug_id, _ = make_products(db_session)
    headers = auth_headers(client)
    client.post(
        "/api/v1/orders",
        headers=headers,
        json={"items": [{"product_id": mug_id, "quantity": 1}]},
    )
    db_session.get(models.Product, mug_id).price = Decimal("99.00")
    db_session.commit()

    orders = client.get("/api/v1/orders", headers=headers).json()
    assert len(orders) == 1
    assert Decimal(orders[0]["total"]) == Decimal("9.50")
    assert Decimal(orders[0]["items"][0]["unit_price"]) == Decimal("9.50")


def test_users_only_see_their_own_orders(client, db_session):
    mug_id, _ = make_products(db_session)
    headers_a = auth_headers(client, "a@example.com")
    headers_b = auth_headers(client, "b@example.com")
    client.post(
        "/api/v1/orders",
        headers=headers_a,
        json={"items": [{"product_id": mug_id, "quantity": 1}]},
    )
    assert len(client.get("/api/v1/orders", headers=headers_a).json()) == 1
    assert client.get("/api/v1/orders", headers=headers_b).json() == []