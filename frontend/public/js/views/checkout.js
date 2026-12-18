import { ApiError, apiRequest } from "../api.js";
import { getCurrentUser } from "../auth.js";

function checkoutErrorMessage(error) {
  return error instanceof ApiError
    ? error.message
    : "Checkout failed. Please try again.";
}

export async function checkout(checkoutButton, cartItems, context) {
  if (checkoutButton.disabled) return;

  if (!context.hasToken()) {
    if (getCurrentUser()) {
      context.expireSession("#/cart");
    } else {
      context.requireLogin("#/cart", "Please log in to checkout.");
    }
    return;
  }

  checkoutButton.disabled = true;
  context.setStatus("Placing your order…");

  const items = cartItems.map((item) => ({
    product_id: item.product_id,
    quantity: item.quantity,
  }));

  try {
    const order = await apiRequest("/orders", {
      method: "POST",
      body: JSON.stringify({ items }),
    });
    context.clearCart();
    context.showConfirmation(order);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      context.expireSession("#/cart");
      return;
    }
    context.setStatus(checkoutErrorMessage(error), true);
  } finally {
    checkoutButton.disabled = false;
  }
}
