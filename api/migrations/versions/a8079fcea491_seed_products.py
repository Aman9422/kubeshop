"""seed products

Revision ID: a8079fcea491
Revises: d27c7773c986
Create Date: 2026-12-12 13:38:58.843386

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from decimal import Decimal

# revision identifiers, used by Alembic.
revision: str = 'a8079fcea491'
down_revision: Union[str, Sequence[str], None] = 'd27c7773c986'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


products = sa.table(
    "products",
    sa.column("name", sa.String),
    sa.column("description", sa.String),
    sa.column("price", sa.Numeric),
)

DEMO_PRODUCTS = [
    {"name": "Ceramic Mug", "description": "350 ml ceramic mug, dishwasher safe.", "price": Decimal("9.50")},
    {"name": "Cotton T-Shirt", "description": "Plain cotton t-shirt, regular fit.", "price": Decimal("19.99")},
    {"name": "Canvas Tote Bag", "description": "Sturdy canvas bag for everyday shopping.", "price": Decimal("12.00")},
    {"name": "A5 Notebook", "description": "Dotted A5 notebook with 120 pages.", "price": Decimal("6.25")},
    {"name": "Steel Water Bottle", "description": "750 ml insulated stainless steel bottle.", "price": Decimal("15.75")},
    {"name": "Wireless Mouse", "description": "Compact wireless mouse with USB receiver.", "price": Decimal("14.99")},
]


def upgrade() -> None:
    op.bulk_insert(products, DEMO_PRODUCTS)


def downgrade() -> None:
    names = [p["name"] for p in DEMO_PRODUCTS]
    op.execute(products.delete().where(products.c.name.in_(names)))