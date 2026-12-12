from datetime import datetime, timedelta, timezone

import jwt

from app.config import get_settings

PASSWORD = "correct-horse-battery"


def register(client, email="a@example.com", password=PASSWORD):
    return client.post("/api/v1/auth/register", json={"email": email, "password": password})


def login(client, email="a@example.com", password=PASSWORD):
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def test_register_returns_user_without_password(client):
    response = register(client)
    assert response.status_code == 201
    assert set(response.json()) == {"id", "email"}


def test_register_duplicate_email_conflict_case_insensitive(client):
    assert register(client, "a@example.com").status_code == 201
    assert register(client, "A@Example.com").status_code == 409


def test_register_rejects_short_password(client):
    assert register(client, password="short").status_code == 422


def test_register_rejects_password_over_72_bytes(client):
    assert register(client, password="é" * 40).status_code == 422


def test_login_success_and_me(client):
    register(client)
    response = login(client)
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "a@example.com"


def test_login_wrong_password(client):
    register(client)
    assert login(client, password="wrong-password-123").status_code == 401


def test_login_unknown_email_same_error_as_wrong_password(client):
    register(client)
    unknown = login(client, email="nobody@example.com")
    wrong = login(client, password="wrong-password-123")
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()


def test_me_requires_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_rejects_garbage_token(client):
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401


def test_me_rejects_expired_token(client):
    register(client)
    settings = get_settings()
    token = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_me_rejects_token_signed_with_wrong_secret(client):
    register(client)
    token = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "x" * 40,
        algorithm="HS256",
    )
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401