export const CART_STORAGE_KEY = "kubeshop.cart.v1";
export const CURRENCY_SYMBOL = "$";
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

export function clampQuantity(value) {
  const quantity = Number.parseInt(value, 10);
  if (!Number.isFinite(quantity)) return MIN_QUANTITY;
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, quantity));
}

export function parsePriceToCents(price) {
  const match = /^(\d+)\.(\d{2})$/.exec(String(price));
  if (!match) throw new Error("Invalid price returned by the server.");
  return Number(match[1]) * 100 + Number(match[2]);
}

export function formatCents(cents) {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

export function formatMoney(price) {
  return `${CURRENCY_SYMBOL}${formatCents(parsePriceToCents(price))}`;
}

export function formatMoneyFromCents(cents) {
  return `${CURRENCY_SYMBOL}${formatCents(cents)}`;
}

export function lineTotalCents(unitPrice, quantity) {
  return parsePriceToCents(unitPrice) * clampQuantity(quantity);
}

export function subtotalCents(items) {
  return items.reduce(
    (total, item) => total + lineTotalCents(item.price, item.quantity),
    0,
  );
}

export function normalizeCart(value) {
  if (!Array.isArray(value)) return [];
  const quantities = new Map();

  for (const entry of value) {
    if (!entry || !Number.isInteger(entry.product_id) || entry.product_id < 1) {
      continue;
    }
    const quantity = clampQuantity(entry.quantity);
    const combined = (quantities.get(entry.product_id) || 0) + quantity;
    quantities.set(entry.product_id, Math.min(MAX_QUANTITY, combined));
  }

  return Array.from(quantities, ([product_id, quantity]) => ({
    product_id,
    quantity,
  }));
}

export function loadCart(storage) {
  try {
    const saved = storage.getItem(CART_STORAGE_KEY);
    return saved === null ? [] : normalizeCart(JSON.parse(saved));
  } catch {
    return [];
  }
}

export function saveCart(storage, items) {
  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(normalizeCart(items)));
  } catch {
    // The in-memory cart remains usable when storage is unavailable.
  }
}

export function addCartItem(items, productId, quantity = 1) {
  const id = Number(productId);
  if (!Number.isInteger(id) || id < 1) return normalizeCart(items);

  const normalized = normalizeCart(items);
  const existing = normalized.find((item) => item.product_id === id);
  if (existing) {
    existing.quantity = clampQuantity(existing.quantity + clampQuantity(quantity));
  } else {
    normalized.push({ product_id: id, quantity: clampQuantity(quantity) });
  }
  return normalized;
}

export function updateCartItem(items, productId, quantity) {
  const id = Number(productId);
  return normalizeCart(items).map((item) =>
    item.product_id === id
      ? { ...item, quantity: clampQuantity(quantity) }
      : item,
  );
}

export function removeCartItem(items, productId) {
  const id = Number(productId);
  return normalizeCart(items).filter((item) => item.product_id !== id);
}

export function cartItemCount(items) {
  return normalizeCart(items).reduce((total, item) => total + item.quantity, 0);
}

export function cartAriaLabel(count) {
  const quantity = Number.isInteger(count) && count > 0 ? count : 0;
  return `Cart, ${quantity} ${quantity === 1 ? "item" : "items"}`;
}
