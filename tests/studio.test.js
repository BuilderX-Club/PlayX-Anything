import { test } from "node:test";
import assert from "node:assert/strict";
import { workspace } from "../studio/project.js";
import { catalog, template, studioBuild } from "../studio/build.js";
import { inspect, bytes } from "../src/core.js";
import fs from "node:fs";
const api = workspace(catalog);
test("The catalog, builder and checked-in offline studio agree", () => {
  assert.equal(new Set(catalog.map((c) => c.id)).size, catalog.length);
  assert.equal(studioBuild(), fs.readFileSync("studio/index.html", "utf8"));
  for (const card of catalog) {
    const p = api.create(card.id);
    assert.deepEqual(api.validate(p), p);
    const source = template(card.id);
    const html = api.render(p, source);
    assert(!html.includes("/*PLAYX_DRAFT_V1*/"));
    assert.match(html, /SPDX-License-Identifier: Apache-2.0/);
    assert.equal(
      inspect([["index.html", bytes(html)]]).report.status,
      "checked",
    );
    assert.equal(api.render(api.create(card.id), source), html);
  }
});
test("Reject changed schemas, unsupported styles and out-of-range settings", () => {
  const p = api.create("grind");
  for (const patch of [
    { revision: 2 },
    { template: "other" },
    { format: "future" },
    { look: "not-found" },
    { settings: { ...p.settings, interval: 200 } },
    { settings: { ...p.settings, lives: 2.5 } },
    { settings: { ...p.settings, newKey: 1 } },
  ]) {
    assert.throws(() => api.validate({ ...p, ...patch }));
  }
});
test("User data is escaped and private notes stay in the project", () => {
  const p = api.create("rush");
  p.brief = "private_note_do_not_include";
  p.title = '</script><script>alert("no")</script>';
  const html = api.render(p, template("rush"));
  assert(!html.includes(p.brief));
  assert.equal((html.match(/<\/script>/gi) || []).length, 1);
  assert(!html.includes(p.title));
  assert.throws(() => api.render(p, "broken"));
});
