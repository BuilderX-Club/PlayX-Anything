import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
const lab = vm.runInNewContext(
  fs.readFileSync("examples/moonhouse.js", "utf8") + ";wingLab()",
);
test("All 81 crosses preserve total mass and symmetry", () => {
  for (let x = 0; x < 9; x++)
    for (let y = 0; y < 9; y++) {
      const a = x.toString(3).padStart(2, "0"),
        b = y.toString(3).padStart(2, "0");
      const dist = lab.combine(a, b);
      assert.equal(
        dist.reduce((n, [, k]) => n + k, 0),
        16,
      );
      assert.deepEqual(dist, lab.combine(b, a));
    }
  assert.equal(lab.combine("11", "11").length, 9);
  assert.deepEqual(Object.fromEntries(lab.combine("22", "00")), { 11: 16 });
  assert.equal(lab.pair(lab.orders[3], "11", "11").chance, 2);
});
test("Selection across generations is necessary for the last two orders", () => {
  for (const [i, o] of lab.orders.entries()) {
    let best = 0;
    for (let j = 0; j < 4; j++)
      for (let k = j + 1; k < 4; k++)
        best = Math.max(best, lab.pair(o, o.stock[j], o.stock[k]).chance);
    if (i > 0) assert(best < o.min);
    else assert.equal(best, 16);
  }
  const a = lab.orders[3];
  assert.equal(lab.pair(a, "00", "20").chance, 16);
});
test("Dual commissions constrain the same forecast and require keeping outcomes across rounds", () => {
  function shortest(o, stock, turn) {
    let best = Infinity;
    for (let i = 0; i < stock.length; i++)
      for (let j = i + 1; j < stock.length; j++) {
        const r = lab.pair(o, stock[i], stock[j]);
        if (r.chance >= o.min && r.other >= o.second[2]) return turn;
        if (turn < o.limit)
          for (const [id] of r.outcomes)
            best = Math.min(best, shortest(o, [...stock, id], turn + 1));
      }
    return best;
  }
  assert.deepEqual(
    Array.from(lab.collections, (o) => shortest(o, o.stock, 1)),
    [1, 1, 2, 3],
  );
});

test("Moonhouse: changing wing elevation preserves pigment and exactly six S markers", () => {
  const pose = vm.runInNewContext(
    fs.readFileSync("examples/moonhouse.js", "utf8") + ";specimenPose",
  );
  for (let color = 0; color < 3; color++)
    for (let spot = 0; spot < 3; spot++)
      for (const lifted of [false, true]) {
        const q = pose(String(color) + spot, lifted);
        assert.equal(q.box[0], color * 512);
        assert.equal(q.marks.length, spot ? 6 : 0);
        for (const [u, v, r] of q.marks) {
          assert(
            u * q.box[2] > r &&
              v * q.box[3] > r &&
              (1 - u) * q.box[2] > r &&
              (1 - v) * q.box[3] > r,
          );
        }
      }
});
