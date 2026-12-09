import { test } from "node:test";
import assert from "node:assert/strict";
import { navigationSection, workspaceEntry } from "../lib/workspace-navigation";
import { NAV } from "../lib/presentation";

test("session resolution gates both the landing page and demo workspace", () => {
  assert.equal(workspaceEntry(false, false, false), "loading");
  assert.equal(workspaceEntry(false, false, true), "loading");
  assert.equal(workspaceEntry(true, false, false), "landing");
  assert.equal(workspaceEntry(true, true, false), "workspace");
  assert.equal(workspaceEntry(true, false, true), "workspace");
});

test("all existing destinations stay reachable through grouped navigation", () => {
  assert.equal(navigationSection("Bank accounts"), "Accounts");
  assert.equal(navigationSection("Credit cards"), "Accounts");
  assert.equal(navigationSection("Review inbox"), "Review");
  assert.equal(navigationSection("Duplicates"), "Review");
  assert.equal(navigationSection("Connections"), "Settings");
  for (const item of NAV) assert.equal(navigationSection(item.tab), item.name);
  assert.equal(new Set(NAV.map((item) => item.name)).size, NAV.length);
});
