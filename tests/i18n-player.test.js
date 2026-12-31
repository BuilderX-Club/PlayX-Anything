import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { buildSync } from "esbuild";
import { selectPromoLanguage, validatePromo } from "../src/plan.js";
import { writePost } from "../src/cloudflare.js";

// Validate the bundled TypeScript, without starting a browser or importing the renderer.
function load(entry, scope = {}) {
  const output = buildSync({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "cjs",
    target: "es2021",
    alias: { "playx/language": path.resolve("runtime/language.ts") },
  });
  const module = { exports: {} };
  vm.runInNewContext(output.outputFiles[0].text, {
    module,
    exports: module.exports,
    URLSearchParams,
    ...scope,
  });
  return module.exports;
}
const { chooseLanguage, validateTranslations } = load("runtime/language.ts");
test("Player chooses URL, saved, first supported browser locale or authored fallback", () => {
  assert.equal(chooseLanguage("EN-gb", "zh", ["zh"]), "en");
  assert.equal(chooseLanguage("de", "zh-Hans", ["en"]), "zh");
  assert.equal(chooseLanguage(null, null, ["fr-FR", "en_US", "zh"]), "en");
  assert.equal(chooseLanguage(null, null, ["enough"]), "zh");
  assert.equal(chooseLanguage(null, null, [], "en"), "en");
});
test("Translation contracts reject missing, stale, empty or mismatched interpolation tokens", () => {
  const zh = { count: "第 {i} 章，共 {n} 章" };
  for (const en of [
    {},
    { count: " " },
    { count: "{i} of {n}", extra: "old" },
    { count: "{i} of {total}" },
    { count: "{i} of {i}" },
  ])
    assert.throws(() => validateTranslations({ zh, en }));
  validateTranslations({ zh, en: { count: "{n} chapters. Now at {i}." } });
});
test("A live language switch re-renders the same state and degrades without storage", () => {
  const root = { documentElement: {} };
  const listeners = new Set();
  const button = {
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
    setAttribute: () => {},
    blur() {},
  };
  const scope = {
    window: { location: { search: "", hash: "#en" } },
    localStorage: {
      getItem() {
        throw Error("blocked");
      },
      setItem() {
        throw Error("blocked");
      },
    },
    document: root,
    navigator: { languages: ["zh"] },
  };
  const { createLanguage } = load("runtime/language.ts", scope);
  const ui = createLanguage("sample", {
    zh: { score: "已送达 {n} 封" },
    en: { score: "Delivered {n} letters" },
  });
  let label = "";
  const stop = ui.bind(button, () => {
    label = ui.t("score", { n: 2 });
  });
  assert.equal(label, "Delivered 2 letters");
  assert.equal(root.documentElement.lang, "en");
  assert.equal(button.textContent, "中文");
  for (const fn of listeners) fn({ detail: 0 });
  assert.equal(label, "已送达 2 封");
  assert.equal(root.documentElement.lang, "zh-CN");
  assert.equal(button.textContent, "EN");
  assert.throws(() => ui.t("score"), /parameter/);
  stop();
  assert.equal(listeners.size, 0);
});
test("Default Phaser examples have matching player and promo copy with one language-neutral replay", () => {
  for (const [id, key] of [
    ["pond-lights", "pondCopy"],
    ["cloud-post", "cloudCopy"],
  ]) {
    const plan = JSON.parse(
      fs.readFileSync("examples/" + id + "/offline.json"),
    );
    const copies = load("examples/" + id + "/messages.ts")[key];
    validateTranslations(copies);
    assert(validatePromo(plan));
    assert.equal(selectPromoLanguage(plan, "zh-CN"), plan);
    const en = selectPromoLanguage(plan, "en-US");
    assert(validatePromo(en));
    assert.equal(en.promo.title, copies.en.title);
    assert.equal(plan.promo.title, copies.zh.title);
    assert.equal(en.promo.lang, "en");
    assert.equal(plan.promo.lang, "zh");
    assert.equal(en.steps, plan.steps);
    assert.equal(en.promo.shots, plan.promo.shots);
    assert.deepEqual(selectPromoLanguage(en, "zh"), plan);
    for (const value of Object.values(copies.en))
      assert.doesNotMatch(value, /\p{Script=Han}/u);
  }
});
test("Reject partial promo packs and misspelled or unavailable player languages", () => {
  const plan = JSON.parse(fs.readFileSync("examples/pond-lights/offline.json"));
  for (const en of [
    {},
    { title: "Pond Lights", hook: "Play", controls: " " },
    { title: "Pond Lights", hook: "{unbound}", controls: "Play" },
  ]) {
    assert(
      !validatePromo({
        ...plan,
        promo: { ...plan.promo, translations: { en } },
      }),
    );
  }
  assert.throws(() => selectPromoLanguage(plan, "fr"));
  assert.throws(
    () => selectPromoLanguage({ promo: { lang: "zh" } }, "en"),
    /Missing/,
  );
});
test("Shared player links include only a matching trusted language hash", (t) => {
  fs.mkdirSync("out", { recursive: true });
  const folder = fs.mkdtempSync("out/locale-post-");
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.mkdirSync(path.join(folder, "promo"));
  fs.writeFileSync(path.join(folder, "promo/post.txt"), "Pond Lights");
  for (const [id, hash, result] of [
    ["en", "#en", "#en"],
    ["wrong", "#zh", ""],
    ["bad", "#anything", ""],
  ]) {
    fs.writeFileSync(
      path.join(folder, "promo/manifest.json"),
      JSON.stringify({ lang: "en", playerHash: hash, sha256: "test" }),
    );
    const dest = writePost(folder, id, "https://example.invalid", "test");
    assert.equal(
      fs.readFileSync(dest, "utf8"),
      "Pond Lights\nPlay: https://example.invalid" + result + "\n",
    );
  }
});
test("Back to fork chooses the latest recoverable decision and always leaves the live history intact", () => {
  const { Pond, solvableFork, levels } = load("examples/pond-lights/rules.ts");
  for (let i = 0; i < levels.length; i++) {
    const b = new Pond(i);
    function walk(p, history) {
      if (b.status(p) === "stuck") {
        const index = solvableFork(b, history);
        assert(index >= 0);
        assert(b.solve(history[index]));
        assert(b.choices(history[index]).length > 1);
        for (const skipped of history.slice(index + 1))
          assert(!b.solve(skipped));
        return;
      }
      for (const k of b.choices(p))
        walk(b.move(p, k).at(-1), Object.freeze([...history, p]));
    }
    walk(b.start, []);
  }
});

test("Game preferences survive reload, remain scoped by ID and yield to explicit links", () => {
  const saved = new Map();
  const scope = {
    window: { location: { search: "", hash: "" } },
    localStorage: {
      getItem: (k) => saved.get(k),
      setItem: (k, v) => saved.set(k, v),
    },
    document: { documentElement: {} },
    navigator: { languages: ["zh-CN"] },
  };
  const { createLanguage } = load("runtime/language.ts", scope);
  const words = { zh: { title: "小船" }, en: { title: "Boat" } };
  createLanguage("a", words).set("en");
  assert.equal(createLanguage("a", words).lang, "en");
  assert.equal(createLanguage("b", words).lang, "zh");
  scope.window.location.hash = "#zh";
  assert.equal(createLanguage("a", words).lang, "zh");
  scope.window.location.search = "?lang=en";
  assert.equal(createLanguage("a", words).lang, "en");
});
test("Every pond has matching authored rules in both languages", () => {
  const { levels } = load("examples/pond-lights/rules.ts");
  for (const { name, rule, en } of levels) {
    validateTranslations({ zh: { name, rule }, en });
    assert.doesNotMatch(en.name + en.rule, /\p{Script=Han}/u);
  }
});
