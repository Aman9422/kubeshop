import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { productArt } from "../public/js/product-art.js";

const publicDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
);

const cases = [
  ["Ceramic Mug", "mug.svg", "tone-tangerine", "mug", "Drinkware"],
  ["Coffee cup", "mug.svg", "tone-tangerine", "mug", "Drinkware"],
  ["Cotton T-Shirt", "shirt.svg", "tone-sky", "shirt", "Apparel"],
  ["Plain tee", "shirt.svg", "tone-sky", "shirt", "Apparel"],
  ["Canvas Tote Bag", "tote.svg", "tone-mint", "tote", "Accessories"],
  ["Tote", "tote.svg", "tone-mint", "tote", "Accessories"],
  ["A5 Notebook", "notebook.svg", "tone-sun", "notebook", "Stationery"],
  ["Daily journal", "notebook.svg", "tone-sun", "notebook", "Stationery"],
  ["Notepad", "notebook.svg", "tone-sun", "notebook", "Stationery"],
  ["Steel Water Bottle", "bottle.svg", "tone-lilac", "bottle", "Drinkware"],
  ["Insulated flask", "bottle.svg", "tone-lilac", "bottle", "Drinkware"],
  ["Wireless Mouse", "mouse.svg", "tone-pink", "mouse", "Accessories"],
];

test("maps every keyword to file, tone, key, and category", () => {
  for (const [name, file, tone, key, category] of cases) {
    assert.deepEqual(productArt(name), {
      key,
      svg: `/img/products/${file}`,
      photo: `/img/photos/${key}.jpg`,
      tone,
      category,
    });
  }
});

test("matching is case-insensitive", () => {
  assert.deepEqual(productArt("CERAMIC MUG"), {
    key: "mug",
    svg: "/img/products/mug.svg",
    photo: "/img/photos/mug.jpg",
    tone: "tone-tangerine",
    category: "Drinkware",
  });
  assert.deepEqual(productArt("Wireless MOUSE"), {
    key: "mouse",
    svg: "/img/products/mouse.svg",
    photo: "/img/photos/mouse.jpg",
    tone: "tone-pink",
    category: "Accessories",
  });
});

test("falls back to the generic package for unknown names", () => {
  for (const name of ["Ergonomic Keyboard", "", undefined]) {
    assert.deepEqual(productArt(name), {
      key: "generic",
      svg: "/img/products/generic.svg",
      photo: null,
      tone: "tone-lilac",
      category: "Other",
    });
  }
});

test("tone depends on product type, not on any id", () => {
  assert.equal(productArt("Mug").tone, productArt("mug").tone);
  assert.equal(productArt("Mug 42").tone, "tone-tangerine");
});

test("every returned svg exists under public/img/products", () => {
  const names = [
    "mug",
    "cup",
    "shirt",
    "tee",
    "tote",
    "bag",
    "notebook",
    "journal",
    "notepad",
    "bottle",
    "flask",
    "mouse",
    "something else entirely",
  ];
  for (const name of names) {
    const { svg } = productArt(name);
    const file = path.join(publicDir, "img", "products", path.basename(svg));
    assert.ok(existsSync(file), `missing art file for "${name}": ${file}`);
  }
});

test("every non-null photo path exists under public/img/photos", () => {
  for (const [name] of cases) {
    const { photo } = productArt(name);
    assert.ok(photo, `expected a photo for "${name}"`);
    const file = path.join(publicDir, photo.replace(/^\//, ""));
    assert.ok(existsSync(file), `missing photo for "${name}": ${file}`);
  }
});

test("every photo file under public/img/photos is under 150,000 bytes", () => {
  const photosDir = path.join(publicDir, "img", "photos");
  const photos = readdirSync(photosDir).filter((name) => /\.jpe?g$/i.test(name));
  assert.ok(photos.length > 0, "expected at least one photo file");
  for (const name of photos) {
    const size = statSync(path.join(photosDir, name)).size;
    assert.ok(size < 150000, `${name} is ${size} bytes (limit 150000)`);
  }
});
