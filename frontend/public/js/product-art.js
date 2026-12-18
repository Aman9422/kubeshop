const ART_BASE = "/img/products/";
const PHOTO_BASE = "/img/photos/";

// Category is a presentation-layer mapping, not API data.
const CATEGORY_BY_KEY = {
  mug: "Drinkware",
  bottle: "Drinkware",
  shirt: "Apparel",
  notebook: "Stationery",
  tote: "Accessories",
  mouse: "Accessories",
  generic: "Other",
};

const PHOTOS = {
  mug: "mug.jpg",
  shirt: "shirt.jpg",
  tote: "tote.jpg",
  notebook: "notebook.jpg",
  bottle: "bottle.jpg",
  mouse: "mouse.jpg",
};

const ART_RULES = [
  { key: "mug", pattern: /\b(mug|cup)\b/, file: "mug.svg", tone: "tone-tangerine" },
  { key: "shirt", pattern: /\b(shirt|tee)\b/, file: "shirt.svg", tone: "tone-sky" },
  { key: "tote", pattern: /\b(tote|bag)\b/, file: "tote.svg", tone: "tone-mint" },
  {
    key: "notebook",
    pattern: /\b(notebook|journal|notepad)\b/,
    file: "notebook.svg",
    tone: "tone-sun",
  },
  {
    key: "bottle",
    pattern: /\b(bottle|flask)\b/,
    file: "bottle.svg",
    tone: "tone-lilac",
  },
  { key: "mouse", pattern: /\bmouse\b/, file: "mouse.svg", tone: "tone-pink" },
];

const FALLBACK = {
  key: "generic",
  file: "generic.svg",
  tone: "tone-lilac",
};

export function productArt(name) {
  const value = String(name ?? "").toLowerCase();
  const match = ART_RULES.find((rule) => rule.pattern.test(value)) || FALLBACK;
  const photoFile = PHOTOS[match.key] || null;
  return {
    key: match.key,
    svg: `${ART_BASE}${match.file}`,
    photo: photoFile ? `${PHOTO_BASE}${photoFile}` : null,
    tone: match.tone,
    category: CATEGORY_BY_KEY[match.key],
  };
}
