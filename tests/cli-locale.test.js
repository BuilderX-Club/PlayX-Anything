import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parseLocale } from "../src/locale.js";
import { reviewPlan } from "../src/offline.js";

function cli(args, lang = "", expected = 0) {
  const p = spawnSync(process.execPath, ["cli.js", ...args], {
    encoding: "utf8",
    env: { ...process.env, PLAYX_LANG: lang },
    timeout: 14000,
  });
  assert.equal(p.status, expected, p.error?.message ?? p.stderr);
  return p;
}
function tmp(t) {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync(path.join("out", "cli-language-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("CLI defaults to English, honors a locale override and leaves literal arguments alone", () => {
  assert.deepEqual(parseLocale(["styles", "--", "--lang", "zh"], {}), {
    lang: "en",
    args: ["styles", "--lang", "zh"],
  });
  assert.deepEqual(
    parseLocale(
      ["--lang=zh-CN", "model", "a.json", "b.glb", "m", "--instances"],
      { PLAYX_LANG: "en" },
    ),
    { lang: "zh", args: ["model", "a.json", "b.glb", "m", "--instances"] },
  );
  const help = cli(["--help"]).stdout;
  assert.match(help, /Interface language/);
  assert.match(help, /playx blender <input\.glb\|input\.blend>/);
  assert.match(help, /playx model .*--instances/);
  assert.match(cli(["help"], "zh").stdout, /工作台/);
  assert.equal(cli(["--help", "--lang", "en"], "zh").stdout, help);
  for (const args of [["--lang"], ["--lang", "xx"], ["--lang=zh", "--lang=en"]])
    assert.match(cli(args, "", 2).stderr, /en.*zh|only once/);
});
test("Style search accepts both languages independent of the chosen brief language", () => {
  const [en] = JSON.parse(cli(["styles", "海岛林地"]).stdout);
  const [zh] = JSON.parse(
    cli(["--lang", "zh", "styles", "pixel", "forest"]).stdout,
  );
  assert.equal(en.id, "garden-pixel");
  assert.equal(zh.id, en.id);
  assert.equal(zh.label, "海岛林地");
  assert.equal(
    JSON.parse(cli(["styles", "像素", "forest"]).stdout)[0].id,
    en.id,
  );
  assert.notEqual(en.label, zh.label);
  assert.notEqual(en.layout, zh.layout);
  assert.deepEqual(en.palette, zh.palette);
  assert.equal("zh" in en, false);
  assert.match(cli(["styles", "not-a-style"], "zh", 2).stderr, /没有匹配/);
});
test("User paths, status and issue codes stay intact in localized offline checks", (t) => {
  const dir = tmp(t),
    file = path.join(dir, "我的游戏.html");
  fs.writeFileSync(
    file,
    '<canvas></canvas><img src="花.png"><script>fetch("abc")</script>',
  );
  const en = JSON.parse(cli(["check", file], "en", 1).stdout);
  const zh = JSON.parse(cli(["check", file, "--lang=zh"], "en", 1).stdout);
  assert.equal(en.status, "blocked");
  assert.deepEqual(
    en.issues.map((q) => q.code),
    ["missing", "network"],
  );
  assert.deepEqual(
    zh.issues.map(({ code, file }) => ({ code, file })),
    en.issues.map(({ code, file }) => ({ code, file })),
  );
  assert.match(en.issues[0].detail, /Missing file 花.png/);
  assert.match(zh.issues[0].detail, /缺少文件 花.png/);
  assert.match(zh.issues[1].detail, /第 1 行使用 fetch/);
  assert.throws(() => reviewPlan({ steps: [] }, "zh"), /离线测试/);
  fs.writeFileSync(file, "<canvas></canvas>");
  for (const lang of ["zh", "en"])
    cli(["pack", file, path.join(dir, lang)], lang);
  assert(
    fs
      .readFileSync(path.join(dir, "zh/game.zip"))
      .equals(fs.readFileSync(path.join(dir, "en/game.zip"))),
  );
});
test("Installer, authoring and local MCP configuration receive the selected language", (t) => {
  const dir = tmp(t);
  assert.match(cli(["init", dir, "--dry-run"], "zh").stdout, /预演/);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.match(
    cli(["init", dir, "--agent", "XYZ"], "zh", 2).stderr,
    /未知.*XYZ/,
  );
  assert.match(
    cli(["starter", "invalid", path.join(dir, "game.json")], "zh", 2).stderr,
    /模板/,
  );
  assert.match(cli(["sound"], "zh", 2).stderr, /素材命令/);
  const absent = path.join(dir, "缺失.html");
  assert.match(
    cli(["check", absent], "zh", 2).stderr,
    /ENOENT.*找不到.*缺失.html/,
  );
  const source = path.join(dir, "user.playx.json");
  cli(["starter", "grind", source], "zh");
  const project = JSON.parse(fs.readFileSync(source, "utf8"));
  assert.equal(project.settings.lang, "zh");
  project.title = "My city · 重庆";
  fs.writeFileSync(source, JSON.stringify(project));
  const en = path.join(dir, "english.html"),
    zh = path.join(dir, "chinese.html");
  cli(["remix", source, en], "en");
  cli(["remix", source, zh], "zh");
  assert.equal(fs.readFileSync(en, "utf8"), fs.readFileSync(zh, "utf8"));
  assert(!fs.readFileSync(en, "utf8").includes("PLAYX_DRAFT_V1"));
  assert(fs.readFileSync(en, "utf8").includes(project.title));
  assert.equal(
    JSON.parse(cli(["mcp-config", dir], "zh").stdout).mcpServers.playx.env
      .PLAYX_LANG,
    "zh",
  );
});
