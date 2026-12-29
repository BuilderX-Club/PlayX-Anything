import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const rules = vm.runInNewContext(
  fs.readFileSync("examples/ledger.js", "utf8") + ";ledgerRules",
);
function run(line, j = 0) {
  const g = rules(j);
  for (const x of line) g.vote(+x - 1);
  return g.s;
}
test("Lagged policy settles a prior rate, including the eighth vote", () => {
  const a = run("2"),
    b = run("0");
  assert.equal(a.prices, b.prices);
  assert.equal(a.unemployment, b.unemployment);
  const high = run("21"),
    low = run("01");
  assert(high.prices < low.prices);
  assert(high.unemployment > low.unemployment);
  const x = run("21001222"),
    y = run("21001221");
  assert.equal(x.history.length, 9);
  assert.equal(x.history[7].prices, y.history[7].prices);
  assert.notEqual(x.history[8].prices, y.history[8].prices);
});
test("Both seasons admit wins while fixed rates miss the target", () => {
  for (const [i, str] of ["21001222", "12112000"].entries()) {
    assert.equal(run(str, i).phase, "won");
    assert.equal(run("11111111", i).phase, "lost");
  }
  assert.equal(run("0000000").i, 3);
});

test("Guidance affects the current period and contradicting the signal weakens its next effect", () => {
  const honest = rules(),
    broken = rules();
  honest.guide();
  broken.guide();
  const now = honest.preview(3);
  assert(now.prices < rules().preview(3).prices);
  honest.vote(1);
  broken.vote(-1);
  assert.equal(broken.s.prices, now.prices);
  assert.equal(honest.s.trust, 2);
  assert.equal(broken.s.trust, 1);
  honest.guide();
  broken.guide();
  assert(honest.preview(3).prices < broken.preview(3).prices);
  broken.vote(1);
  assert.equal(broken.s.trust, 2);
});

const { councilPerformance, councilVotePose, pressFrames } = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    "\n" +
    fs.readFileSync("examples/ledger.js", "utf8") +
    ";({councilPerformance,councilVotePose,pressFrames})",
);
test("Ledger · nonuniform holds, interruption and terminal poses", () => {
  const perf = councilPerformance(false);
  assert.equal(perf.current().name, "look");
  perf.play("tight");
  perf.tick(13 / 60);
  assert.equal(perf.current().name, "speak");
  perf.tick(1 / 60);
  assert.equal(perf.current().name, "insist");
  perf.play("concern");
  perf.tick(8 / 60);
  assert.equal(perf.current().name, "concern");
  perf.play("won");
  perf.tick(0.36);
  assert.equal(perf.current().name, "celebrate");
  perf.tick(90);
  assert.equal(perf.current().name, "celebrate");
  perf.play("lost");
  perf.tick(0.35);
  assert.equal(perf.current().name, "bow");
  perf.play("desk");
  assert.equal(perf.current().name, "look");
});
test("Ledger · reduced motion still communicates intent and loss of trust", () => {
  const perf = councilPerformance(true);
  for (const [name, frame] of [
    ["ease", "speak"],
    ["tight", "insist"],
    ["hold", "pause"],
    ["concern", "concern"],
    ["won", "celebrate"],
    ["lost", "bow"],
  ]) {
    perf.play(name);
    perf.tick(2);
    assert.equal(perf.current().name, frame);
  }
  const g = rules();
  g.guide();
  g.vote(-1);
  assert.equal(councilVotePose(g.s, -1, 2), "concern");
  assert.equal(councilVotePose(run("21001222"), 1, 2), "won");
  assert.equal(councilVotePose(run("11111111"), 0, 2), "lost");
});
test("Ledger · authored crops stay within the original atlas, with a shared waist", () => {
  const b = fs.readFileSync(
    "skills/playx-anything/assets/landscapes/ledger-cast.webp",
  );
  assert.equal(b.toString("ascii", 12, 16), "VP8X");
  assert(b[20] & 16);
  const W = b.readUIntLE(24, 3) + 1,
    H = b.readUIntLE(27, 3) + 1;
  assert.equal(pressFrames.length, 9);
  for (const [
    i,
    {
      box: [x, y, w, h],
      root: [rx, ry],
    },
  ] of pressFrames.entries()) {
    assert(x >= 0 && y >= 0 && x + w <= W && y + h <= H);
    assert(rx > x && rx < x + w && ry <= y + h && ry >= y + h - 4);
    for (const {
      box: [X, Y, A, B],
    } of pressFrames.slice(0, i))
      assert(x + w <= X || X + A <= x || y + h <= Y || Y + B <= y);
  }
});
