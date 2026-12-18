const STORAGE_KEY = "kubeshop.theme";
const SVG_NS = "http://www.w3.org/2000/svg";
const THEME_COLORS = { light: "#F5F3EF", dark: "#171412" };

let memoryTheme = null;
let toggleButton = null;

function storedTheme() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark") return value;
  } catch {
    // Storage may be unavailable; fall through to the in-memory value.
  }
  return memoryTheme;
}

function osTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function svgNode(tag, attributes) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  return node;
}

function svgIcon(className, children) {
  const svg = svgNode("svg", {
    viewBox: "0 0 24 24",
    width: "24",
    height: "24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    class: className,
    "aria-hidden": "true",
  });
  svg.append(...children);
  return svg;
}

function sunIcon() {
  return svgIcon("theme-icon-sun", [
    svgNode("circle", { cx: "12", cy: "12", r: "4" }),
    svgNode("path", {
      d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    }),
  ]);
}

function moonIcon() {
  return svgIcon("theme-icon-moon", [
    svgNode("path", {
      d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
    }),
  ]);
}

function updateThemeColor(theme) {
  const color = THEME_COLORS[theme];
  for (const id of ["theme-color-light", "theme-color-dark"]) {
    const meta = document.getElementById(id);
    if (meta) meta.setAttribute("content", color);
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (toggleButton) {
    toggleButton.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
    );
  }
  updateThemeColor(theme);
}

export function currentTheme() {
  return storedTheme() || osTheme();
}

export function initializeTheme(button) {
  toggleButton = button;
  toggleButton.append(sunIcon(), moonIcon());
  applyTheme(currentTheme());

  toggleButton.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    memoryTheme = next;
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The in-memory value keeps the toggle working for this session.
    }
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", (event) => {
      if (storedTheme()) return;
      applyTheme(event.matches ? "dark" : "light");
    });
}
