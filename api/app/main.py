from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from contextlib import asynccontextmanager
import os
from app.config import get_settings
from sqlalchemy.orm import Session, selectinload

from decimal import Decimal
from app import models
from app.db import get_db
from app.schemas import Credentials, OrderIn, OrderOut, ProductOut, TokenOut, UserOut
from app.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

@asynccontextmanager
async def lifespan(_: FastAPI):
    get_settings()  # fail fast: crash at startup if required settings are missing
    yield

APP_VERSION = os.getenv("APP_VERSION", "dev")

app = FastAPI(title="kubeshop API", lifespan=lifespan)
bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> models.User:
    user_id = decode_access_token(creds.credentials) if creds else None
    user = db.get(models.User, user_id) if user_id is not None else None
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="invalid or missing token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@app.get("/api/v1/healthz")
def healthz():
    return {"status": "ok", "version": APP_VERSION}


@app.get("/api/v1/readyz")
def readyz(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(status_code=503, detail="database unavailable")
    return {"status": "ready"}


@app.get("/api/v1/products", response_model=list[ProductOut])
def list_products(db: Session = Depends(get_db)):
    return db.scalars(select(models.Product).order_by(models.Product.id)).all()


@app.get("/api/v1/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.get(models.Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="product not found")
    return product


@app.post("/api/v1/auth/register", response_model=UserOut, status_code=201)
def register(body: Credentials, db: Session = Depends(get_db)):
    if db.scalar(select(models.User).where(models.User.email == body.email)):
        raise HTTPException(status_code=409, detail="email already registered")
    user = models.User(email=body.email, password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="email already registered")
    db.refresh(user)
    return user


@app.post("/api/v1/auth/login", response_model=TokenOut)
def login(body: Credentials, db: Session = Depends(get_db)):
    user = db.scalar(select(models.User).where(models.User.email == body.email))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="invalid email or password")
    return TokenOut(access_token=create_access_token(user.id))


@app.get("/api/v1/auth/me", response_model=UserOut)
def me(current_user: models.User = Depends(get_current_user)):
    return current_user


@app.post("/api/v1/orders", response_model=OrderOut, status_code=201)
def create_order(
    body: OrderIn,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    quantities: dict[int, int] = {}
    for item in body.items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity
    if any(qty > 99 for qty in quantities.values()):
        raise HTTPException(status_code=422, detail="quantity per product must be at most 99")

    products = db.scalars(
        select(models.Product).where(models.Product.id.in_(quantities))
    ).all()
    found = {product.id: product for product in products}
    missing = sorted(set(quantities) - set(found))
    if missing:
        raise HTTPException(status_code=422, detail=f"unknown product ids: {missing}")

    order = models.Order(user_id=current_user.id, total=Decimal("0"))
    total = Decimal("0")
    for product_id, qty in quantities.items():
        product = found[product_id]
        order.items.append(
            models.OrderItem(
                product_id=product_id, quantity=qty, unit_price=product.price
            )
        )
        total += product.price * qty
    order.total = total

    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@app.get("/api/v1/orders", response_model=list[OrderOut])
def list_orders(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    stmt = (
        select(models.Order)
        .where(models.Order.user_id == current_user.id)
        .options(selectinload(models.Order.items))
        .order_by(models.Order.id.desc())
    )
    return db.scalars(stmt).all()