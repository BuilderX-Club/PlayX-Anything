import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { compile } from "../skills/playx-anything/scripts/playx.mjs";
import { seal } from "../src/offline.js";
import { inspect, readInput, bytes, text } from "../src/core.js";

const license = fs.readFileSync("LICENSE", "utf8");
const notice = fs.readFileSync("NOTICE", "utf8");
function check(html) {
  assert(html.includes(license));
  assert(html.includes(notice));
  assert.match(html, /SPDX-License-Identifier: Apache-2\.0/);
}
test("The package and independently installable Skill ship identical Apache terms", () => {
  for (const name of ["LICENSE", "NOTICE", "package.json"]) {
    const copy = fs.readFileSync("skills/playx-anything/" + name, "utf8");
    if (name === "package.json") {
      assert.equal(JSON.parse(copy).license, "Apache-2.0");
      assert.equal(JSON.parse(fs.readFileSync(name)).license, "Apache-2.0");
    } else assert.equal(copy, fs.readFileSync(name, "utf8"));
  }
});
test("Single-file builders and shipped examples retain attribution inside offline ZIPs", () => {
  const source = fs.readFileSync("examples/cable.js", "utf8");
  const spatial = {
    title: "Lab",
    scene: {
      size: [9, 9],
      start: [0, 3],
      objectives: [{ title: "Visit", id: "visit", kind: "reach", at: [0, 0] }],
    },
  };
  for (const html of [
    canvasGame(source),
    canvasGame(source, "paper", true),
    compile(spatial),
    fs.readFileSync("examples/flight/index.html", "utf8"),
    fs.readFileSync("examples/harbor/index.html", "utf8"),
  ]) {
    check(html);
    const sealed = seal(inspect([["index.html", bytes(html)]]));
    check(text(readInput("game.zip", sealed.archive)[0][1]));
  }
  check(compile(spatial, { review: true }));
  check(fs.readFileSync("examples/arcade.html", "utf8"));
});
test("Wrapping an unrelated game does not impose the PlayX license", () => {
  const other = seal(inspect([["index.html", bytes("<canvas></canvas>")]]));
  assert(!text(other.files.get("index.html")).includes(license));
});
