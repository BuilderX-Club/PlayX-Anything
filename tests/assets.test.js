import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { describe, listAssets } from "../dist/assets.js";
import { compileGame, createProject, sourceArchive } from "../dist/author.js";

const texture = "examples/canopy-lock/valley/tex/";
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
// One second of silence, 8 kHz mono 8-bit.
const silence = () => {
  const b = Buffer.alloc(44 + 8000, 128);
  b.write("RIFF", 0);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(8000, 28);
  b.write("data", 36);
  b.writeUInt32LE(8000, 40);
  return b;
};
function temp(t) {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync("out/assets-");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("Headers give size, transparency and length without decoding", () => {
  const read = (f) => describe(f, fs.readFileSync(f));
  assert.deepEqual(read(texture + "fern.webp"), { size: [768, 768], alpha: true });
  assert.deepEqual(read(texture + "bark.webp"), {
    size: [640, 640],
    alpha: false,
  });
  assert.deepEqual(describe("a.png", pixel), { size: [1, 1], alpha: true });
  assert.equal(describe("a.wav", silence()).seconds, 1);
  assert.deepEqual(
    describe("a.svg", Buffer.from('<svg viewBox="0 0 24 32"></svg>')).size,
    [24, 32],
  );
  // Start of image, an application block, then the frame header.
  const jpg = Buffer.from("ffd8ffe00004aabbffc00011080078005003", "hex");
  assert.deepEqual(describe("a.jpg", Buffer.concat([jpg, Buffer.alloc(12)])).size, [
    80, 120,
  ]);
  assert.deepEqual(describe("broken.png", Buffer.from("x")), {});
});
test("The inventory separates used, spare, repeated and uncredited files", async (t) => {
  const dir = path.join(temp(t), "game");
  createProject(dir);
  fs.mkdirSync(path.join(dir, "art"));
  for (const f of ["art/hero.png", "art/copy.png"])
    fs.writeFileSync(path.join(dir, f), pixel);
  fs.writeFileSync(path.join(dir, "ring.wav"), silence());
  // A finished release beside the source is output, not material.
  fs.mkdirSync(path.join(dir, "v1"));
  fs.writeFileSync(path.join(dir, "v1/game.zip"), "");
  fs.writeFileSync(path.join(dir, "v1/share.png"), pixel);
  const game = path.join(dir, "game.ts");
  fs.writeFileSync(
    game,
    fs
      .readFileSync(game, "utf8")
      .replace(
        'import Phaser from "phaser";',
        'import Phaser from "phaser";\nimport hero from "./art/hero.png";',
      )
      .replace(
        "  create() {",
        '  preload() {\n    this.load.image("hero", hero);\n  }\n  create() {',
      ),
  );
  const first = await listAssets(game);
  assert.equal(first.found, 3);
  assert.deepEqual(
    first.used.map((a) => a.file),
    ["art/hero.png"],
  );
  assert.deepEqual(
    first.unused.map((a) => a.file),
    ["art/copy.png", "ring.wav"],
  );
  assert.equal(first.used[0].same, "art/copy.png");
  assert.equal(first.uncredited.length, 3);
  fs.writeFileSync(
    path.join(dir, "CREDITS.md"),
    "art/ drawn for this game, CC BY 4.0, Lin\nring.wav recorded by Lin, CC0\n",
  );
  assert.deepEqual((await listAssets(game)).uncredited, []);
  assert.equal((await listAssets(dir)).assets.length, 3);
});
test("Imported fonts and sounds travel inside the player and its source", async (t) => {
  const root = temp(t),
    font = Buffer.from("wOF2\xff\0font", "latin1"),
    ring = Buffer.from("ID3\xff\0ring", "latin1");
  for (const canvas of [false, true]) {
    const dir = path.join(root, canvas ? "canvas" : "scene"),
      entry = path.join(dir, "game.ts");
    createProject(dir, canvas);
    fs.writeFileSync(path.join(dir, "title.woff2"), font);
    fs.writeFileSync(path.join(dir, "ring.mp3"), ring);
    const use = `import font from "./title.woff2";\nimport ring from "./ring.mp3";\nObject.assign(document.body.dataset, { font, ring });\n`;
    fs.writeFileSync(entry, use + fs.readFileSync(entry, "utf8"));
    const game = await compileGame(entry);
    assert(
      game.html.includes("data:font/woff2;base64," + font.toString("base64")),
    );
    assert(
      game.html.includes("data:audio/mpeg;base64," + ring.toString("base64")),
    );
    const plan = JSON.parse(fs.readFileSync(path.join(dir, "offline.json")));
    const files = unzipSync(sourceArchive(game, plan));
    assert(files["title.woff2"] && files["ring.mp3"]);
  }
});
test("Credits travel in the player and the source, and a moved copy matches", async (t) => {
  const root = temp(t);
  for (const canvas of [false, true]) {
    const dir = path.join(root, canvas ? "canvas" : "scene");
    createProject(dir, canvas);
    const entry = path.join(dir, "game.ts"),
      before = await compileGame(entry);
    assert(!before.html.includes("\nCredits\n"));
    fs.writeFileSync(path.join(dir, "CREDITS.md"), "Moon photo by Ada, CC0\n");
    const game = await compileGame(entry);
    assert(game.html.includes("\nCredits\nMoon photo by Ada, CC0\n-->"));
    const plan = JSON.parse(fs.readFileSync(path.join(dir, "offline.json")));
    const files = unzipSync(sourceArchive(game, plan));
    const moved = path.join(root, "moved-" + canvas);
    for (const [name, data] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(moved, name)), { recursive: true });
      fs.writeFileSync(path.join(moved, name), data);
    }
    assert.equal((await compileGame(path.join(moved, "game.ts"))).html, game.html);
    fs.writeFileSync(path.join(dir, "CREDITS.md"), "x --> y");
    await assert.rejects(compileGame(entry), /CREDITS\.md/);
  }
});
