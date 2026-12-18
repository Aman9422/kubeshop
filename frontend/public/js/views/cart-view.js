import { apiRequest } from "../api.js";
import {
  formatMoney,
  formatMoneyFromCents,
  lineTotalCents,
  subtotalCents,
} from "../cart.js";
import { button, element, paragraph } from "../dom.js";
import {
  emptyState,
  pageHeading,
  productImage,
  quantityStepper,
  showError,
} from "./common.js";

let productById = new Map();
const rowByProductId = new Map();

function cartSubtotal() {
  return subtotalCents(
    [...productById.entries()]
      .filter(([id]) => rowByProductId.has(id))
      .map(([id, product]) => {
        const row = rowByProductId.get(id);
        return { price: product.price, quantity: Number(row.input.value) };
      }),
  );
}

function renderSubtotal() {
  const node = document.querySelector("#cart-subtotal");
  if (node) node.textContent = formatMoneyFromCents(cartSubtotal());
}

function updateRow(productId) {
  const entry = rowByProductId.get(productId);
  const product = productById.get(productId);
  if (!entry || !product) return;
  entry.input.value = String(entry.quantity);
  entry.lineTotal.textContent = formatMoneyFromCents(
    lineTotalCents(product.price, entry.quantity),
  );
  renderSubtotal();
}

function removeRow(productId, context, container) {
  const entry = rowByProductId.get(productId);
  if (!entry) return;
  const nextRow = entry.element.nextElementSibling;
  const previousRow = entry.element.previousElementSibling;
  entry.element.remove();
  rowByProductId.delete(productId);
  context.removeProduct(productId);
  context.setStatus(`${entry.name} removed from cart.`);

  if (rowByProductId.size === 0) {
    container.replaceChildren(pageHeading("Your cart"));
    container.append(emptyState("Your cart is empty.", "Shop products"));
    container.querySelector("h1").focus();
    return;
  }
  const target = nextRow || previousRow;
  target.querySelector(".text-button").focus();
  renderSubtotal();
}

function cartRow(item, context, container) {
  const product = item.product;
  const entry = { name: product.name, quantity: item.quantity };

  const { input, wrapper } = quantityStepper({
    id: `cart-quantity-${product.id}`,
    name: product.name,
    value: item.quantity,
    onChange: (quantity) => {
      entry.quantity = quantity;
      context.changeQuantity(product.id, quantity);
      updateRow(product.id);
    },
  });
  entry.input = input;

  const lineTotal = paragraph(
    formatMoneyFromCents(lineTotalCents(product.price, item.quantity)),
    "cart-line-total",
  );
  entry.lineTotal = lineTotal;

  const removeButton = button("Remove", "text-button");
  removeButton.addEventListener("click", () => {
    removeRow(product.id, context, container);
  });

  entry.element = element("article", { className: "cart-row" }, [
    productImage(product, "cart-thumb"),
    element("div", { className: "cart-product" }, [
      element("a", {
        href: `#/product/${product.id}`,
        text: product.name,
        className: "product-link",
      }),
      paragraph(`Unit price: ${formatMoney(product.price)}`, "muted"),
      wrapper,
    ]),
    element("div", {}, [lineTotal, removeButton]),
  ]);

  rowByProductId.set(product.id, entry);
  return entry.element;
}

export async function renderCart(container, context) {
  container.replaceChildren();
  container.append(pageHeading("Your cart"));
  container.setAttribute("aria-busy", "true");

  try {
    const cartItems = context.getCart();
    const products = cartItems.length > 0 ? await apiRequest("/products") : [];
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");

    productById = new Map(products.map((product) => [product.id, product]));
    rowByProductId.clear();

    const missing = cartItems.filter((item) => !productById.has(item.product_id));
    for (const item of missing) context.removeProduct(item.product_id);

    const availableItems = context
      .getCart()
      .map((item) => ({ ...item, product: productById.get(item.product_id) }))
      .filter((item) => item.product);

    if (missing.length > 0) {
      container.append(
        paragraph(
          "Some products are no longer available and were removed from your cart.",
          "notice",
        ),
      );
      context.setStatus(
        "Unavailable products were removed from your cart.",
        true,
      );
    }

    if (availableItems.length === 0) {
      container.append(emptyState("Your cart is empty.", "Shop products"));
      return;
    }

    const list = element("div", { className: "cart-list" });
    for (const item of availableItems) {
      list.append(cartRow(item, context, container));
    }

    const checkoutButton = button("Place order");
    checkoutButton.addEventListener("click", () => {
      const items = [...rowByProductId.entries()].map(([id, entry]) => ({
        product_id: id,
        quantity: entry.quantity,
        product: productById.get(id),
      }));
      context.checkout(checkoutButton, items);
    });

    const summary = element("aside", { className: "order-summary" }, [
      element("h2", { text: "Order summary" }),
      element("div", { className: "summary-row" }, [
        element("span", { text: "Subtotal" }),
        element("span", {
          text: formatMoneyFromCents(cartSubtotal()),
          id: "cart-subtotal",
        }),
      ]),
      paragraph("No payment is taken in this demo.", "muted"),
      checkoutButton,
    ]);

    container.append(
      element("div", { className: "cart-layout" }, [list, summary]),
    );
  } catch (error) {
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");
    showError(container, error, () => renderCart(container, context), context);
  }
}
