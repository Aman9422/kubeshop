import { ApiError, apiRequest } from "../api.js";
import { formatMoney, formatMoneyFromCents, lineTotalCents } from "../cart.js";
import { element, paragraph } from "../dom.js";
import { emptyState, pageHeading, productImage, showError } from "./common.js";

export async function renderOrders(container, context) {
  container.replaceChildren();
  container.append(pageHeading("Your orders"));
  container.setAttribute("aria-busy", "true");

  try {
    const [orders, products] = await Promise.all([
      apiRequest("/orders"),
      apiRequest("/products"),
    ]);
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");

    const productNames = new Map(
      products.map((product) => [product.id, product.name]),
    );

    if (orders.length === 0) {
      container.append(emptyState("You have not placed any orders yet."));
      return;
    }

    const list = element("div", { className: "orders-list" });
    for (const order of orders) {
      list.append(orderCard(order, productNames));
    }
    container.append(list);
  } catch (error) {
    if (!context.isCurrent()) return;
    if (error instanceof ApiError && error.status === 401) {
      context.expireSession("#/orders");
      return;
    }
    container.setAttribute("aria-busy", "false");
    showError(container, error, () => renderOrders(container, context), context);
  }
}

function orderCard(order, productNames) {
  const items = element("ul", { className: "order-items" });
  for (const item of order.items) {
    const name = productNames.get(item.product_id) || `Product #${item.product_id}`;
    items.append(
      element("li", { className: "order-item" }, [
        productImage(name, "order-thumb"),
        element("div", { className: "order-item-meta" }, [
          paragraph(name, "display-font"),
          paragraph(
            `qty ${item.quantity} x ${formatMoney(item.unit_price)}`,
            "order-item-qty",
          ),
        ]),
        element("span", {
          className: "order-item-total",
          text: formatMoneyFromCents(
            lineTotalCents(item.unit_price, item.quantity),
          ),
        }),
      ]),
    );
  }

  return element("article", { className: "order-card" }, [
    element("div", { className: "order-heading" }, [
      element("h2", { text: `Order #${order.id}` }),
      paragraph(formatOrderDate(order.created_at), "order-date"),
    ]),
    items,
    element("hr", { className: "order-rule" }),
    element("p", { className: "order-total-row" }, [
      element("span", { text: "Total" }),
      element("span", { text: formatMoney(order.total) }),
    ]),
  ]);
}

function formatOrderDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
