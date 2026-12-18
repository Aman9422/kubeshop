import { apiRequest } from "./api.js";
import { clearToken, getCurrentUser } from "./auth.js";
import {
  addCartItem,
  cartAriaLabel,
  cartItemCount,
  formatMoney,
  removeCartItem,
  updateCartItem,
} from "./cart.js";
import { clear, element, paragraph } from "./dom.js";
import {
  consumeAuthNotice,
  consumeReturnTo,
  expireSession,
  hasToken,
  restoreSession,
  setAuthNavigation,
} from "./session.js";
import {
  getCart,
  getSearchQuery,
  initializeCart,
  onSearchChange,
  setSearchQuery,
  updateCart,
} from "./state.js";
import { initializeTheme } from "./theme.js";
import { pageHeading } from "./views/common.js";
import { renderAuth } from "./views/auth-view.js";
import { renderCart } from "./views/cart-view.js";
import { checkout } from "./views/checkout.js";
import { renderOrders } from "./views/orders-view.js";
import { renderProductDetail } from "./views/product-detail.js";
import { renderProducts } from "./views/products.js";

const app = document.querySelector("#app");
const statusRegion = document.querySelector("#status");
const cartLink = document.querySelector("#cart-link");
const cartCount = document.querySelector("#cart-count");
const ordersNavItem = document.querySelector("#orders-nav-item");
const ordersLink = document.querySelector("#orders-link");
const ordersCount = document.querySelector("#orders-count");
const loginLink = document.querySelector("#login-link");
const logoutButton = document.querySelector("#logout-button");
const accountAvatar = document.querySelector("#account-avatar");
const accountEmail = document.querySelector("#account-email");
const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-input");
const themeToggle = document.querySelector("#theme-toggle");

const STATUS_TIMEOUT_MS = 4000;

let routeGeneration = 0;
let lastOrder = null;
let statusTimer = 0;
let firstRoute = true;
let orderCount = 0;

function setStatus(message, isError = false) {
  window.clearTimeout(statusTimer);
  statusRegion.textContent = message;
  statusRegion.classList.toggle("is-error", isError);
  if (message && !isError) {
    statusTimer = window.setTimeout(() => {
      statusRegion.textContent = "";
      statusRegion.classList.remove("is-error");
    }, STATUS_TIMEOUT_MS);
  }
}

function updateTitle(title) {
  document.title = `${title} | Kubeshop`;
}

function currentHash() {
  return window.location.hash || "#/";
}

function navigate(hash) {
  if (currentHash() === hash) {
    renderRoute();
  } else {
    window.location.hash = hash;
  }
}

function renderHeader() {
  const user = getCurrentUser();
  const loggedIn = hasToken() && user !== null;
  const count = cartItemCount(getCart());

  cartLink.setAttribute("aria-label", cartAriaLabel(count));
  cartCount.textContent = String(count);
  cartCount.hidden = count === 0;

  ordersNavItem.hidden = !loggedIn;
  ordersCount.textContent = String(orderCount);
  ordersCount.hidden = !loggedIn || orderCount === 0;
  ordersLink.setAttribute(
    "aria-label",
    loggedIn && orderCount > 0
      ? `My orders, ${orderCount} ${orderCount === 1 ? "order" : "orders"}`
      : "My orders",
  );
  loginLink.hidden = loggedIn;
  accountAvatar.hidden = !loggedIn;
  accountEmail.hidden = !loggedIn;
  logoutButton.hidden = !loggedIn;
  if (loggedIn) {
    accountAvatar.textContent = user.email.charAt(0).toUpperCase();
    accountEmail.textContent = user.email;
    logoutButton.textContent = "Log out";
    logoutButton.setAttribute("aria-label", `Log out (${user.email})`);
  } else {
    accountAvatar.textContent = "";
    accountEmail.textContent = "";
    logoutButton.textContent = "";
    logoutButton.setAttribute("aria-label", "Log out");
  }
}

function popCartBadge() {
  cartCount.classList.remove("is-popping");
  void cartCount.offsetWidth;
  cartCount.classList.add("is-popping");
}

async function refreshOrdersCount() {
  if (!hasToken() || getCurrentUser() === null) {
    orderCount = 0;
    renderHeader();
    return;
  }
  try {
    const orders = await apiRequest("/orders");
    const stillLoggedIn = hasToken() && getCurrentUser() !== null;
    orderCount = stillLoggedIn && Array.isArray(orders) ? orders.length : 0;
  } catch {
    orderCount = 0;
  }
  renderHeader();
}

function showConfirmation(order) {
  lastOrder = order;
  refreshOrdersCount();
  window.location.hash = "#/confirmation";
}

function renderConfirmation() {
  updateTitle("Order placed");
  if (!lastOrder) {
    window.location.hash = "#/orders";
    return;
  }

  const check = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  check.setAttribute("viewBox", "0 0 24 24");
  check.setAttribute("class", "confirmation-check");
  check.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m4 12.5 5 5L20 6.5");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2.5");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  check.append(path);

  app.append(
    element("div", { className: "confirmation" }, [
      element("span", { className: "ok-chip" }, [
        check,
        element("span", { text: "Order placed" }),
      ]),
      pageHeading("Order placed"),
      paragraph(`Order #${lastOrder.id} is saved.`),
      paragraph(`Total: ${formatMoney(lastOrder.total)}`, "price"),
      paragraph("This is a demo, so nothing was charged."),
      element("div", { className: "confirmation-actions" }, [
        element("a", {
          href: "#/orders",
          text: "View your orders",
          className: "button",
        }),
        element("a", {
          href: "#/",
          text: "Keep shopping",
          className: "button secondary",
        }),
      ]),
    ]),
  );
}

function createContext(generation) {
  return {
    getCart,
    getSearchQuery,
    setSearchQuery,
    onSearchChange,
    formatPrice: formatMoney,
    isCurrent: () => generation === routeGeneration,
    setStatus,
    addProduct(productId, quantity) {
      updateCart((items) => addCartItem(items, productId, quantity));
      renderHeader();
      popCartBadge();
    },
    removeProduct(productId) {
      updateCart((items) => removeCartItem(items, productId));
      renderHeader();
    },
    changeQuantity(productId, quantity) {
      updateCart((items) => updateCartItem(items, productId, quantity));
      renderHeader();
    },
    clearCart() {
      updateCart(() => []);
      renderHeader();
    },
    refresh() {
      navigate(currentHash());
    },
    checkout(checkoutButton, items) {
      checkout(checkoutButton, items, this);
    },
    hasToken,
    requireLogin(target, message) {
      setAuthNavigation(target, message);
      navigate("#/login");
    },
    expireSession(target) {
      expireSession(target);
      orderCount = 0;
      renderHeader();
      navigate("#/login");
    },
    consumeAuthNotice,
    consumeReturnTo,
    onAuthChange() {
      renderHeader();
      refreshOrdersCount();
    },
    showConfirmation,
  };
}

function renderNotFound() {
  updateTitle("Not found");
  app.append(
    pageHeading("Page not found"),
    paragraph("The page you requested does not exist."),
    element("a", {
      href: "#/",
      text: "Back to shop",
      className: "button secondary",
    }),
  );
}

function focusPageHeading() {
  const headingNode = app.querySelector("h1");
  if (!headingNode) return;
  if (!headingNode.hasAttribute("tabindex")) headingNode.tabIndex = -1;
  headingNode.focus({ preventScroll: true });
  headingNode.addEventListener(
    "blur",
    () => headingNode.removeAttribute("tabindex"),
    { once: true },
  );
}

function renderRoute() {
  routeGeneration += 1;
  const generation = routeGeneration;
  const context = createContext(generation);
  const hash = currentHash();

  window.clearTimeout(statusTimer);
  setStatus("");
  clear(app);

  if (hash === "#/") {
    updateTitle("Shop");
    renderProducts(app, context);
  } else if (hash === "#/cart") {
    updateTitle("Cart");
    renderCart(app, context);
  } else if (hash === "#/login") {
    updateTitle("Account");
    renderAuth(app, context);
  } else if (hash === "#/confirmation") {
    renderConfirmation();
  } else if (hash === "#/orders") {
    if (!hasToken()) {
      context.requireLogin("#/orders", "Please log in to view your orders.");
      return;
    }
    updateTitle("Orders");
    renderOrders(app, context);
  } else {
    const productMatch = /^#\/product\/([^/]+)$/.exec(hash);
    if (productMatch) {
      let productId;
      try {
        productId = decodeURIComponent(productMatch[1]);
      } catch {
        renderNotFound();
        return;
      }
      if (!/^[1-9]\d*$/.test(productId)) {
        renderNotFound();
        return;
      }
      updateTitle("Product");
      renderProductDetail(app, productId, context);
    } else {
      renderNotFound();
    }
  }

  if (firstRoute) {
    firstRoute = false;
    return;
  }
  window.scrollTo(0, 0);
  focusPageHeading();
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
});

searchInput.addEventListener("input", () => {
  const query = searchInput.value;
  setSearchQuery(query);
  if (currentHash() !== "#/") {
    window.location.hash = "#/";
  }
});

onSearchChange((query) => {
  if (searchInput.value !== query) searchInput.value = query;
});

logoutButton.addEventListener("click", () => {
  clearToken();
  orderCount = 0;
  renderHeader();
  navigate("#/");
});

window.addEventListener("hashchange", renderRoute);

async function start() {
  initializeTheme(themeToggle);
  initializeCart();
  renderHeader();
  renderRoute();

  try {
    await restoreSession();
  } finally {
    renderHeader();
  }
  refreshOrdersCount();
}

start();
