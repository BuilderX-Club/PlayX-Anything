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
