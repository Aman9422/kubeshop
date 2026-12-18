import { ApiError } from "../api.js";
import { clampQuantity } from "../cart.js";
import { button, element, heading, paragraph } from "../dom.js";
import { productArt } from "../product-art.js";

export function pageHeading(text) {
  const title = heading(1, text);
  title.tabIndex = -1;
  title.addEventListener(
    "blur",
    () => {
      title.removeAttribute("tabindex");
    },
    { once: true },
  );
  return title;
}

export function showLoading(container, message) {
  container.setAttribute("aria-busy", "true");
  container.append(paragraph(message, "loading-note"));
}

export function showError(container, error, retry, context) {
  container.setAttribute("aria-busy", "false");
  const message =
    error instanceof ApiError
      ? error.message
      : "Something went wrong. Please try again.";
  const retryButton = button("Retry", "button secondary");
  retryButton.addEventListener("click", retry);
  const block = element("div", { className: "error-block" }, [
    paragraph(message, "error-message"),
    retryButton,
  ]);
  container.append(block);
  context.setStatus(message, true);
}

function illustrationImage(art) {
  return element("img", {
    attributes: {
      src: art.svg,
      alt: "",
      width: "240",
      height: "240",
      loading: "lazy",
    },
  });
}

export function productImage(product, className = "product-media") {
  const name = typeof product === "string" ? product : product.name;
  const art = productArt(name);
  const frame = element("div", { className });

  if (art.photo) {
    const image = element("img", {
      attributes: {
        src: art.photo,
        alt: "",
        width: "800",
        height: "600",
        loading: "lazy",
      },
    });
    image.addEventListener(
      "error",
      () => {
        frame.className = `${className} is-illustration ${art.tone}`;
        frame.replaceChildren(illustrationImage(art));
      },
      { once: true },
    );
    frame.append(image);
  } else {
    frame.className = `${className} is-illustration ${art.tone}`;
    frame.append(illustrationImage(art));
  }
  return frame;
}

export function productCard(product, context) {
  const title = heading(2);
  const link = element("a", {
    href: `#/product/${encodeURIComponent(String(product.id))}`,
    text: product.name,
    className: "product-link",
  });
  title.append(link);

  const addButton = button("Add to cart");
  addButton.addEventListener("click", () => {
    context.addProduct(product.id, 1);
    context.setStatus(`${product.name} added to cart.`);
  });

  return element("article", { className: "product-card" }, [
    productImage(product),
    element("div", { className: "product-card-body" }, [
      element("div", { className: "product-card-row" }, [
        title,
        element("span", {
          className: "category-chip",
          text: productArt(product.name).category,
        }),
      ]),
      paragraph(product.description, "product-description"),
      element("div", { className: "product-card-bottom" }, [
        paragraph(context.formatPrice(product.price), "price"),
        addButton,
      ]),
    ]),
  ]);
}

export function quantityStepper({ id, name, value = 1, onChange }) {
  const input = element("input", {
    id,
    type: "number",
    value: clampQuantity(value),
    attributes: {
      min: "1",
      max: "99",
      step: "1",
      inputmode: "numeric",
      "aria-label": `Quantity of ${name}`,
    },
  });

  const decrease = button("-", "stepper-button");
  decrease.setAttribute("aria-label", `Decrease quantity of ${name}`);
  const increase = button("+", "stepper-button");
  increase.setAttribute("aria-label", `Increase quantity of ${name}`);

  function commit(nextValue) {
    const quantity = clampQuantity(nextValue);
    input.value = String(quantity);
    onChange(quantity);
  }

  decrease.addEventListener("click", () => commit(Number(input.value) - 1));
  increase.addEventListener("click", () => commit(Number(input.value) + 1));
  input.addEventListener("change", () => commit(input.value));

  const wrapper = element("div", { className: "quantity-stepper" }, [
    decrease,
    input,
    increase,
  ]);
  return { input, wrapper };
}

export function emptyState(message, linkText = "Browse products") {
  return element("div", { className: "empty-state" }, [
    paragraph(message),
    element("a", { href: "#/", text: linkText, className: "button secondary" }),
  ]);
}
