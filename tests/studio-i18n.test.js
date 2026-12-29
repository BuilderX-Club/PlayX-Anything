import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { workspace } from "../studio/project.js";
import { mediaTools } from "../studio/media.js";
import {
  localizeStyle,
  styleMatches,
  browserLanguage,
} from "../studio/i18n.js";
const catalog = JSON.parse(fs.readFileSync("studio/catalog.json"));
const styles = JSON.parse(
  fs.readFileSync("skills/playx-anything/assets/styles.json"),
);

test("Style cards share IDs, palette and geometry while queries work in both languages", () => {
  for (const item of styles) {
    const en = localizeStyle(item),
      zh = localizeStyle(item, "zh");
    assert(styleMatches(item, zh.label + " " + en.camera));
    assert(styleMatches(item, zh.tags[0] + " " + en.medium));
    assert(styleMatches(item, en.label.toUpperCase()));
    assert(!("zh" in en) && !("zh" in zh));
    for (const field of ["id", "palette", "grid", "canvas", "proof"])
      assert.deepEqual(en[field], zh[field]);
    for (const field of [
      "label",
      "layout",
      "shape",
      "motion",
      "fx",
      "check",
      "tags",
    ]) {
      assert.doesNotMatch(String(en[field]), /\p{Script=Han}/u);
      assert.match(String(zh[field]), /\p{Script=Han}/u);
    }
  }
});

test("Old drafts and media survive editor language changes without changing the exported game", () => {
  const en = workspace(catalog),
    zh = workspace(catalog, "zh");
  for (const item of catalog) {
    const id = item.id;
    assert.equal(en.create(id).settings.lang, "en");
    assert.equal(zh.create(id).settings.lang, "zh");
    const p = zh.create(id);
    p.brief = "保留角色名字";
    p.selectedEvent = "success";
    p.artDirection = "moon-pixel";
    const src = "/*PLAYX_DRAFT_V1*/{}";
    assert.deepEqual(en.validate(p), p);
    assert.equal(en.render(p, src), zh.render(p, src));
  }
  assert.throws(() => zh.validate(null), /项目文件/);
  assert.throws(() => en.validate(null), /PlayX project/);
  assert.throws(() => mediaTools({}, "zh").clips({}), /骨骼/);
  assert.throws(() => mediaTools({}).clips({}), /skeleton/);
});

test("UI language respects explicit links, local preference, browser locale and English fallback", () => {
  const read = (hash, saved, language) =>
    vm.runInNewContext("(" + browserLanguage.toString() + ")()", {
      location: { hash },
      navigator: { language },
      localStorage: {
        getItem() {
          if (saved === null) throw Error("Storage disabled");
          return saved;
        },
      },
    });
  assert.equal(read("#en", "zh", "zh-CN"), "en");
  assert.equal(read("#zh", "en", "en-US"), "zh");
  assert.equal(read("", "zh", "en-US"), "zh");
  assert.equal(read("", null, "zh-Hans-CN"), "zh");
  assert.equal(read("", "invalid", "es"), "en");
});
