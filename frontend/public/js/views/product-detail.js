import { ApiError, apiRequest } from "../api.js";
import { clampQuantity } from "../cart.js";
import { button, element, paragraph } from "../dom.js";
import { productArt } from "../product-art.js";
import {
  pageHeading,
  productImage,
  quantityStepper,
  showError,
} from "./common.js";

export async function renderProductDetail(container, productId, context) {
  container.replaceChildren();
  const title = pageHeading("Product");
  container.append(title);
  container.setAttribute("aria-busy", "true");

  try {
    const product = await apiRequest(
      `/products/${encodeURIComponent(productId)}`,
    );
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");
    title.textContent = product.name;

    const { input, wrapper } = quantityStepper({
      id: "product-quantity",
      name: product.name,
      value: 1,
      onChange: () => {},
    });

    const addButton = button("Add to cart");
    addButton.addEventListener("click", () => {
      const quantity = clampQuantity(input.value);
      input.value = String(quantity);
      context.addProduct(product.id, quantity);
      context.setStatus(`${quantity} x ${product.name} added to cart.`);
    });

    container.append(
      element("div", { className: "detail-layout" }, [
        element("div", { className: "detail-media" }, [
          productImage(product),
        ]),
        element("div", { className: "detail-copy" }, [
          element("span", {
            className: "category-chip",
            text: productArt(product.name).category,
          }),
          paragraph(product.description),
          paragraph(context.formatPrice(product.price), "price"),
          wrapper,
          addButton,
        ]),
      ]),
    );
  } catch (error) {
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");
    if (error instanceof ApiError && error.status === 404) {
      container.replaceChildren(
        pageHeading("We can't find that product."),
        element("a", {
          href: "#/",
          text: "Back to shop",
          className: "button secondary",
        }),
      );
      context.setStatus("We can't find that product.", true);
      return;
    }
    title.remove();
    showError(
      container,
      error,
      () => renderProductDetail(container, productId, context),
      context,
    );
  }
}
