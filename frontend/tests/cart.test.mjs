import assert from "node:assert/strict";
import test from "node:test";

import {
  CART_STORAGE_KEY,
  addCartItem,
  cartAriaLabel,
  cartItemCount,
  clampQuantity,
  formatCents,
  formatMoney,
  formatMoneyFromCents,
  lineTotalCents,
  loadCart,
  normalizeCart,
  parsePriceToCents,
  removeCartItem,
  saveCart,
  subtotalCents,
  updateCartItem,
} from "../public/js/cart.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

test("parses string prices into integer cents and formats them", () => {
  assert.equal(parsePriceToCents("9.50"), 950);
  assert.equal(parsePriceToCents("0.01"), 1);
  assert.equal(formatCents(950), "9.50");
  assert.equal(formatMoney("19.99"), "$19.99");
  assert.equal(formatMoneyFromCents(1200), "$12.00");
});

test("calculates line totals and subtotals without floating point", () => {
  assert.equal(lineTotalCents("9.50", 3), 2850);
  assert.equal(
    subtotalCents([
      { price: "9.50", quantity: 3 },
      { price: "19.99", quantity: 2 },
      { price: "0.10", quantity: 3 },
    ]),
    6878,
  );
  assert.equal(formatMoneyFromCents(6878), "$68.78");
});

test("clamps quantities to the supported range", () => {
  assert.equal(clampQuantity("0"), 1);
  assert.equal(clampQuantity("100"), 99);
  assert.equal(clampQuantity("not-a-number"), 1);
  assert.equal(clampQuantity("7"), 7);
});

test("normalizes stored carts and merges duplicate product ids", () => {
  assert.deepEqual(
    normalizeCart([
      { product_id: 2, quantity: 2 },
      { product_id: 2, quantity: 98 },
      { product_id: 3, quantity: 0 },
      { product_id: -1, quantity: 4 },
      { product_id: "4", quantity: 2 },
    ]),
    [
      { product_id: 2, quantity: 99 },
      { product_id: 3, quantity: 1 },
    ],
  );
});

test("adds, updates, removes, and counts cart items", () => {
  let items = addCartItem([], 7, 2);
  items = addCartItem(items, 7, 3);
  items = addCartItem(items, 8, 1);
  assert.deepEqual(items, [
    { product_id: 7, quantity: 5 },
    { product_id: 8, quantity: 1 },
  ]);

  items = updateCartItem(items, 7, 100);
  assert.equal(items[0].quantity, 99);
  assert.equal(cartItemCount(items), 100);

  items = removeCartItem(items, 7);
  assert.deepEqual(items, [{ product_id: 8, quantity: 1 }]);
});

test("loads a valid cart from storage", () => {
  const storage = memoryStorage({
    [CART_STORAGE_KEY]: JSON.stringify([{ product_id: 7, quantity: 2 }]),
  });
  assert.deepEqual(loadCart(storage), [{ product_id: 7, quantity: 2 }]);
});

test("resets corrupt or unavailable cart storage to an empty cart", () => {
  const corrupt = memoryStorage({ [CART_STORAGE_KEY]: "{not-json" });
  assert.deepEqual(loadCart(corrupt), []);

  const unavailable = {
    getItem() {
      throw new Error("storage denied");
    },
  };
  assert.deepEqual(loadCart(unavailable), []);
});

test("saves only product ids and quantities", () => {
  const storage = memoryStorage();
  saveCart(storage, [
    { product_id: 7, quantity: 2, name: "Mug", price: "9.50" },
  ]);
  assert.deepEqual(JSON.parse(storage.getItem(CART_STORAGE_KEY)), [
    { product_id: 7, quantity: 2 },
  ]);
});

test("does not throw when storage writes fail", () => {
  const unavailable = {
    setItem() {
      throw new Error("storage denied");
    },
  };
  assert.doesNotThrow(() =>
    saveCart(unavailable, [{ product_id: 7, quantity: 2 }]),
  );
});

test("labels the cart link with singular and plural counts", () => {
  assert.equal(cartAriaLabel(0), "Cart, 0 items");
  assert.equal(cartAriaLabel(1), "Cart, 1 item");
  assert.equal(cartAriaLabel(3), "Cart, 3 items");
  assert.equal(cartAriaLabel(undefined), "Cart, 0 items");
});
