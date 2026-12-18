import { loadCart, saveCart } from "./cart.js";

let cartItems = [];
let searchQuery = "";
const searchListeners = new Set();

export function getSearchQuery() {
  return searchQuery;
}

export function setSearchQuery(value) {
  searchQuery = String(value ?? "");
  for (const listener of searchListeners) listener(searchQuery);
}

export function onSearchChange(listener) {
  searchListeners.add(listener);
  return () => searchListeners.delete(listener);
}

export function initializeCart() {
  try {
    cartItems = loadCart(window.localStorage);
  } catch {
    cartItems = [];
  }
}

export function getCart() {
  return cartItems.map((item) => ({ ...item }));
}

export function updateCart(update) {
  cartItems = update(getCart());
  try {
    saveCart(window.localStorage, cartItems);
  } catch {
    // saveCart also protects storage operations; this keeps memory working.
  }
}
