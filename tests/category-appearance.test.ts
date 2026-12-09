import { test } from "node:test";
import assert from "node:assert/strict";
import { categories } from "../lib/domain";
import { categoryAppearance } from "../lib/category-appearance";

test("every built-in category has a distinct pictogram and colour", () => {
  const styles = categories.map(categoryAppearance);
  assert.ok(styles.every((style) => style.icon));
  assert.equal(
    new Set(styles.map((style) => style.icon)).size,
    categories.length,
  );
  assert.equal(
    new Set(styles.map((style) => style.color)).size,
    categories.length,
  );
});

test("category identity is stable across capitalization, whitespace and presentation aliases", () => {
  assert.deepEqual(
    categoryAppearance("  FOOD  &   dining "),
    categoryAppearance("Food & dining"),
  );
  assert.deepEqual(
    categoryAppearance("Insurance"),
    categoryAppearance("Policy"),
  );
  assert.ok(categoryAppearance("Games").icon);
  assert.notEqual(
    categoryAppearance("Games").icon,
    categoryAppearance("Entertainment").icon,
  );
  assert.notEqual(
    categoryAppearance("Groceries").icon,
    categoryAppearance("Shopping").icon,
  );
});

test("custom labels get deterministic monograms and safe palette colours", () => {
  assert.deepEqual(
    categoryAppearance("Pet care"),
    categoryAppearance("  PET   CARE "),
  );
  assert.equal(categoryAppearance("Pet care").initials, "PC");
  assert.equal(categoryAppearance("Weekend").initials, "WE");
  for (const label of ["", "---", "constructor", "__proto__", "日本 語"]) {
    const style = categoryAppearance(label);
    assert.equal(style.icon, null);
    assert.match(style.color, /^#[0-9a-f]{6}$/);
    assert.ok(style.initials);
  }
});
