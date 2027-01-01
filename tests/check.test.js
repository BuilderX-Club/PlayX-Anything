import test from "node:test";
import assert from "node:assert/strict";
import { bytes, inspect, readInput } from "../src/core.js";
import { prepare } from "../platforms/domiyou/draft.js";
import { zipSync } from "fflate";
test("Repair wrapping folder and normalize single HTML, export locally only", () => {
  const r = inspect(
    readInput(
      "a.zip",
      zipSync({ "folder/game.html": bytes("<canvas></canvas>") }),
    ),
  );
  assert.equal(r.report.notes.length, 2);
  assert.equal(prepare(r, "game").manifest.publicationUrl, null);
  assert.equal(readInput("a.zip", r.archive)[0][0], "index.html");
});
test("Offline rules reject common incompatible inputs", () => {
  for (const [content, code] of [
    ['<script>fetch("x")</script>', "network"],
    ['<img src="x.png">', "missing"],
    ['<script src="https://example.org/x.js"></script>', "url"],
    ["<iframe></iframe>", "tag"],
    ["text", "canvas"],
  ]) {
    const r = inspect([["index.html", bytes(content)]]);
    assert(r.report.issues.some((q) => q.code === code));
    assert.throws(() => prepare(r, "game"));
  }
  assert.throws(() => inspect([["../x", bytes("x")]]));
  assert.throws(() =>
    inspect([
      ["x", bytes("")],
      ["X", bytes("")],
    ]),
  );
});
test("Only a declared scene may pass 8 MB, and it still has a limit", () => {
  const mark = '<meta name="playx:kind" content="scene">';
  const page = (megabytes, head = "") => [
    "index.html",
    bytes(head + "<canvas></canvas><!--" + "x".repeat(megabytes * 1e6) + "-->"),
  ];
  const plain = inspect([page(9)]).report;
  assert.deepEqual(
    plain.issues.map((i) => i.code),
    ["size"],
  );
  assert.match(plain.issues[0].detail, /exceeds 8 MB.*playx:kind.*24 MB/);
  const scene = inspect([page(20, mark)]);
  assert(scene.archive);
  assert.equal(scene.report.profile, "playx-offline-scene-v0");
  assert.match(scene.report.notes[0], /real phone/);
  assert.match(
    inspect([page(25, mark)]).report.issues[0].detail,
    /exceeds 24 MB/,
  );
  // The mark counts in the entry only, and a small scene needs no reminder.
  const nested = inspect([page(9), ["about.html", bytes(mark)]]).report;
  assert.equal(nested.profile, "playx-offline-canvas-v0");
  assert.equal(nested.status, "blocked");
  assert.deepEqual(inspect([page(1, mark)]).report.notes, []);
  assert.throws(() => readInput("a.html", page(33, mark)[1]), /32 MB/);
});
test("Classic scripts parse, real syntax errors fail, and escapes cannot skip checks", () => {
  const classic = inspect([
    [
      "index.html",
      bytes(
        '<canvas></canvas><script>with (Math) { var x = round(1.5); }</script>',
      ),
    ],
  ]);
  assert.equal(classic.report.status, "checked");
  const broken = inspect([
    ["index.html", bytes("<canvas></canvas><script>const = ;</script>")],
  ]);
  assert(broken.report.issues.some((q) => q.code === "syntax"));
  for (const source of [
    'window["\\x66etch"]("x")',
    'window["fet\\\nch"]("x")',
  ]) {
    const r = inspect([
      ["index.html", bytes("<canvas></canvas><script>" + source + "</script>")],
    ]);
    assert(
      r.report.issues.some((q) => q.code === "network"),
      source,
    );
  }
});
test("CSS url endings, global location calls, legacy MIME types and path conflicts are checked", () => {
  const ok = inspect([
    [
      "index.html",
      bytes('<canvas></canvas><style>@import url("a.css");</style>'),
    ],
    ["a.css", bytes("body{}")],
  ]);
  assert.equal(ok.report.status, "checked");
  for (const style of [
    "body{background:url(https://example.org/a.png",
    'body{background:url("https://example.org/a.png',
  ]) {
    const r = inspect([
      ["index.html", bytes("<canvas></canvas><style>" + style + "</style>")],
    ]);
    assert(
      r.report.issues.some((q) => q.code === "url"),
      style,
    );
  }
  const inline = inspect([
    [
      "index.html",
      bytes(
        '<canvas></canvas><div style="background:url(https://example.org/a.png"></div>',
      ),
    ],
  ]);
  assert(inline.report.issues.some((q) => q.code === "url"));
  const nav = inspect([
    [
      "index.html",
      bytes(
        '<canvas></canvas><script>window.location.assign("https://example.org")</script>',
      ),
    ],
  ]);
  assert(nav.report.issues.some((q) => q.code === "navigation"));
  const own = inspect([
    [
      "index.html",
      bytes(
        '<canvas></canvas><script>const hero={location:{replace(a,b){}}};hero.location.replace("a","b")</script>',
      ),
    ],
  ]);
  assert.equal(own.report.status, "checked");
  const check = (source, type = "") =>
    inspect([
      [
        "index.html",
        bytes(`<canvas></canvas><script${type}>${source}</script>`),
      ],
    ]).report;
  // A policy cannot stop a page from leaving, so every way to name the window counts.
  for (const source of [
    'window.top.location.href="https://example.org"',
    'window.parent.location="https://example.org"',
    'window.top.location.assign("https://example.org")',
    'document.defaultView.location="https://example.org"',
    'const w=window;w.location="https://example.org"',
    'onclick=(e)=>{e.view.location="https://example.org"}',
  ])
    assert(
      check(source).issues.some((q) => q.code === "navigation"),
      source,
    );
  const walk = 'class Hero{go(){this.location.replace("cave","inn")}}';
  assert.equal(check(walk).status, "checked");
  // A module is strict. What only an old script may say does not run there.
  const old = "with(Math){round(1)}";
  assert.equal(check(old).status, "checked");
  assert.equal(check(old, ' type="module"').issues[0].code, "syntax");
  const mime = inspect([
    [
      "index.html",
      bytes(
        '<canvas></canvas><script type="text/ecmascript">fetch("x")</script>',
      ),
    ],
  ]);
  assert(mime.report.issues.some((q) => q.code === "network"));
  const conflict = inspect([
    ["index.html", bytes("<canvas></canvas>")],
    ["a", bytes("1")],
    ["a/b", bytes("2")],
  ]);
  assert(conflict.report.issues.some((q) => q.code === "path"));
  assert.equal(conflict.archive, null);
});
