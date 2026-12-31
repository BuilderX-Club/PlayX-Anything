import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
// Execute the real rule implementation without Phaser, a canvas, or a second copy of the rules.
const compiled = buildSync({
  entryPoints: ["examples/pond-lights/rules.ts"],
  write: false,
  bundle: true,
  format: "esm",
  platform: "node",
});
const { Pond, levels, has, count } = await import(
  "data:text/javascript;base64," +
    Buffer.from(compiled.outputFiles[0].contents).toString("base64")
);

test("Every reachable pond position has an honest hint, including dead ends", () => {
  for (let level = 0; level < levels.length; level++) {
    const b = new Pond(level);
    let won = 0,
      stuck = 0;
    function walk(p) {
      const options = b.choices(p),
        hint = b.solve(p);
      if (b.board[p.at] === "X") {
        assert.equal(count(p.lights), b.target);
        assert.equal(options.length, 0);
        assert.deepEqual(hint, []);
        won++;
        return true;
      }
      if (!options.length) stuck++;
      const winners = [];
      for (const k of options) {
        const jumps = b.move(p, k);
        const end = jumps.at(-1);
        assert.equal(count(end.sunk), count(p.sunk) + jumps.length);
        assert(!has(end.sunk, end.at));
        assert.equal(end.lights & p.lights, p.lights);
        if (walk(end)) winners.push(k);
      }
      if (winners.length) assert(winners.includes(hint[0]));
      else assert.equal(hint, null);
      return winners.length > 0;
    }
    assert(walk(b.start));
    assert(stuck > 0);
    console.log("Pond", level + 1, { won, stuck });
  }
});
test("No row wrapping. Automatic currents are atomic, and submerged leaves require the drop", () => {
  const b = new Pond(1),
    start = Object.freeze({ ...b.start });
  assert.equal(b.move({ ...start, at: 3 }, 4), null);
  assert.deepEqual(
    b.move(start, 13).map((p) => p.at),
    [13, 14],
  );
  assert.equal(b.move({ ...start, sunk: 1 << 14 }, 13), null);
  const c = new Pond(2);
  assert(!c.move({ ...c.start, at: 9 }, 5));
  assert(c.move({ ...c.start, at: 9, bridge: true }, 5));
  assert(!c.move({ ...c.start, at: 10 }, 11));
});
test("Each win needs the new level rule. No idle success, and multiple plausible first actions", () => {
  for (let i = 0; i < levels.length; i++) {
    const b = new Pond(i);
    assert.equal(b.status(b.start), "play");
    assert(b.choices(b.start).length >= 2);
    let p = b.start;
    const visited = [];
    for (const id of b.solve()) {
      const path = b.move(p, id);
      for (const q of path) visited.push(b.board[q.at]);
      p = path.at(-1);
    }
    if (i > 0) assert(visited.some((x) => "^v<>".includes(x)));
    if (i === 2)
      assert(
        visited.includes("B") && visited.indexOf("b") > visited.indexOf("B"),
      );
    assert.equal(b.status(p), "won");
  }
});
