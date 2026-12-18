import { formatMoneyFromCents, parsePriceToCents } from "../cart.js";
import { apiRequest } from "../api.js";
import { button, element, paragraph } from "../dom.js";
import { productArt } from "../product-art.js";
import {
  emptyState,
  pageHeading,
  productCard,
  productImage,
  showError,
} from "./common.js";

const SKELETON_COUNT = 6;
const CATEGORY_ORDER = [
  "Drinkware",
  "Apparel",
  "Stationery",
  "Accessories",
  "Other",
];

function skeletonGrid() {
  const grid = element("div", { className: "product-grid" });
  for (let index = 0; index < SKELETON_COUNT; index += 1) {
    grid.append(
      element("div", { className: "skeleton-card" }, [
        element("div", { className: "skeleton-tile" }),
        element("div", { className: "skeleton-line short" }),
        element("div", { className: "skeleton-line" }),
      ]),
    );
  }
  return grid;
}

function matchesSearch(product, query) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return (
    product.name.toLowerCase().includes(needle) ||
    String(product.description ?? "").toLowerCase().includes(needle)
  );
}

function applyFilters(products, query, category) {
  return products.filter(
    (product) =>
      matchesSearch(product, query) &&
      (category === "All essentials" ||
        productArt(product.name).category === category),
  );
}

function bundleBlock(products, context) {
  const mug = products.find((product) => productArt(product.name).key === "mug");
  const notebook = products.find(
    (product) => productArt(product.name).key === "notebook",
  );
  if (!mug || !notebook) return null;

  const total =
    parsePriceToCents(mug.price) + parsePriceToCents(notebook.price);

  const addBoth = button("Add both");
  addBoth.addEventListener("click", () => {
    context.addProduct(mug.id, 1);
    context.addProduct(notebook.id, 1);
    context.setStatus(`${mug.name} and ${notebook.name} added to cart.`);
  });

  return element("div", { className: "desk-bundle" }, [
    element("h3", { text: "Desk bundle" }),
    element("div", { className: "bundle-thumbs" }, [
      productImage(mug, "bundle-thumb"),
      element("span", { className: "bundle-plus", text: "+" }),
      productImage(notebook, "bundle-thumb"),
    ]),
    paragraph(`${mug.name} + ${notebook.name}`),
    element("span", {
      className: "bundle-price",
      text: formatMoneyFromCents(total),
    }),
    addBoth,
  ]);
}

function featuredBlock(products, context) {
  const picks = products
    .slice()
    .sort((a, b) => a.id - b.id)
    .filter((product) => {
      const key = productArt(product.name).key;
      return key !== "mug" && key !== "notebook";
    })
    .slice(0, 3);
  if (picks.length === 0) return null;

  const list = element("ul", { className: "featured-list" });
  for (const product of picks) {
    const addButton = button("Add", "button small");
    addButton.addEventListener("click", () => {
      context.addProduct(product.id, 1);
      context.setStatus(`${product.name} added to cart.`);
    });
    list.append(
      element("li", { className: "featured-row" }, [
        productImage(product, "featured-thumb"),
        element("div", { className: "featured-meta" }, [
          paragraph(product.name, "featured-name"),
          paragraph(context.formatPrice(product.price), "featured-price"),
        ]),
        addButton,
      ]),
    );
  }

  return element("div", {}, [
    element("h3", { text: "Featured picks" }),
    list,
  ]);
}

function sidebar(products, context) {
  const children = [element("h2", { text: "Desk picks" })];
  const bundle = bundleBlock(products, context);
  if (bundle) children.push(bundle);
  const featured = featuredBlock(products, context);
  if (featured) children.push(featured);
  children.push(
    paragraph(
      "This is a demo shop. Orders are saved, but nothing is charged or shipped.",
      "sidebar-notice",
    ),
  );
  return element("aside", { className: "shop-sidebar" }, [
    element("div", { className: "sidebar-card" }, children),
  ]);
}

export async function renderProducts(container, context) {
  container.replaceChildren();
  container.setAttribute("aria-busy", "true");
  const layout = element("div", { className: "shop-layout" });
  const mainColumn = element("div", {});
  const content = element("div", {});
  mainColumn.append(
    pageHeading("Everyday things for your desk and your day."),
    paragraph(
      "A small demo shop. Add what you like and place an order in a minute.",
      "section-intro",
    ),
    content,
  );
  content.append(skeletonGrid());
  layout.append(mainColumn);
  container.append(layout);
  const loadingText = element("p", {
    text: "Loading products",
    className: "visually-hidden",
  });
  container.append(loadingText);

  try {
    const products = await apiRequest("/products");
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");
    loadingText.remove();
    content.replaceChildren();

    if (products.length === 0) {
      content.append(emptyState("No products are available yet."));
      return;
    }

    const present = new Set(
      products.map((product) => productArt(product.name).category),
    );
    const categories = ["All essentials"].concat(
      CATEGORY_ORDER.filter((category) => present.has(category)),
    );

    let activeCategory = "All essentials";
    const grid = element("div", { className: "product-grid" });
    const liveRegion = element("p", { className: "visually-hidden" });
    liveRegion.setAttribute("aria-live", "polite");

    const pills = element("div", { className: "category-pills" });
    pills.setAttribute("role", "group");
    pills.setAttribute("aria-label", "Product categories");

    function paint() {
      const query = context.getSearchQuery();
      const visible = applyFilters(products, query, activeCategory);
      grid.replaceChildren();
      if (visible.length === 0) {
        grid.append(noMatches(pills));
      } else {
        for (const product of visible) {
          grid.append(productCard(product, context));
        }
      }
      liveRegion.textContent = `Showing ${visible.length} of ${products.length} products`;
    }

    function noMatches(pillsNode) {
      const clearButton = button("Clear filters", "button secondary");
      clearButton.addEventListener("click", () => {
        activeCategory = "All essentials";
        context.setSearchQuery("");
        for (const pill of pillsNode.querySelectorAll("button")) {
          pill.setAttribute(
            "aria-pressed",
            String(pill.dataset.category === "All essentials"),
          );
        }
        paint();
      });
      return element("div", { className: "empty-state" }, [
        paragraph("No products match your search."),
        clearButton,
      ]);
    }

    for (const category of categories) {
      const pill = button(category, "category-pill");
      pill.dataset.category = category;
      pill.setAttribute(
        "aria-pressed",
        String(category === "All essentials"),
      );
      pill.addEventListener("click", () => {
        activeCategory = category;
        for (const other of pills.querySelectorAll("button")) {
          other.setAttribute(
            "aria-pressed",
            String(other.dataset.category === category),
          );
        }
        paint();
      });
      pills.append(pill);
    }

    content.append(pills, grid, liveRegion);
    layout.append(sidebar(products, context));
    paint();

    context.onSearchChange(() => {
      if (context.isCurrent()) paint();
    });
  } catch (error) {
    if (!context.isCurrent()) return;
    container.setAttribute("aria-busy", "false");
    loadingText.remove();
    content.replaceChildren();
    showError(
      container,
      error,
      () => renderProducts(container, context),
      context,
    );
  }
}
