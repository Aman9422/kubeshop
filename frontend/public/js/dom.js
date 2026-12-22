export function element(tagName, options = {}, children = []) {
  const node = document.createElement(tagName);

  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = String(options.text);
  if (options.type) node.type = options.type;
  if (options.id) node.id = options.id;
  if (options.htmlFor) node.htmlFor = options.htmlFor;
  if (options.href !== undefined) node.setAttribute("href", String(options.href));
  if (options.value !== undefined) node.value = String(options.value);
  if (options.hidden !== undefined) node.hidden = options.hidden;
  if (options.disabled !== undefined) node.disabled = options.disabled;

  for (const [name, value] of Object.entries(options.attributes || {})) {
    node.setAttribute(name, String(value));
  }
  for (const child of children) {
    if (child) node.append(child);
  }
  return node;
}

export function button(label, className = "button") {
  return element("button", {
    text: label,
    type: "button",
    className,
  });
}

export function clear(node) {
  node.replaceChildren();
}

export function heading(level, text) {
  return element(`h${level}`, { text });
}

export function paragraph(text, className) {
  return element("p", { text, className });
}


export function unsafeSetHtml(element, html) {
  element.innerHTML = html;
}