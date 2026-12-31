import fs from "node:fs";
import { createHash } from "node:crypto";
const [file, zip] = process.argv.slice(2);
const sha256 = createHash("sha256").update(fs.readFileSync(zip)).digest("hex");
const rows = fs
  .readFileSync(file, "utf8")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
if (!rows.length || rows.some((r) => r.sha256 !== sha256))
  throw Error("Only one matching release per run");
for (let i = 1; i < rows.length; i++)
  if (rows[i].ms < rows[i - 1].ms)
    throw Error("More than one session in trace");
const sample = rows.filter((x) => x.kind === "sample");
const groups = [...new Set(sample.map((x) => x.viewport.join("x")))];
const metrics = groups.map((viewport) => {
  const part = sample.filter((x) => x.viewport.join("x") === viewport);
  const a = part.flatMap((x) => x.frames).sort((a, b) => a - b);
  return {
    viewport,
    intervals: a.length,
    seconds: +(a.reduce((a, b) => a + b) / 1000).toFixed(2),
    medianMs: a[Math.ceil(a.length * 0.5) - 1],
    p95Ms: a[Math.ceil(a.length * 0.95) - 1],
    maxMs: a.at(-1),
    over33ms: a.filter((t) => t > 33.4).length,
    peak: Math.max(...part.map((x) => x.maxPeak)),
  };
});
const events = rows.filter((r) => r.kind === "state");
const muted = sample.filter((s) => s.muted === "true");
console.log(
  JSON.stringify(
    {
      sha256,
      measurement:
        "Outer browser requestAnimationFrame intervals, includes idle time. Audio peaks from Web Audio graph only.",
      metrics,
      layouts: rows
        .filter((x) => x.kind === "layout")
        .map(({ viewport, rotatedFrame, angle, canvas, screen }) => ({
          viewport,
          rotatedFrame,
          angle,
          canvas,
          screen,
        })),
      orientationErrors: rows
        .filter((x) => x.kind === "orientation-error")
        .map((r) => r.name),
      touchDowns: rows.filter(
        (x) => x.kind === "pointerdown" && x.pointer === "touch" && x.trusted,
      ).length,
      errors: rows.filter((r) => r.kind === "error").length,
      mutedSamples: muted.length,
      mutedPeak: muted.length ? Math.max(...muted.map((s) => s.maxPeak)) : null,
      states: events.map((r) => [r.ms, r.state, r.muted, r.audio]),
    },
    null,
    2,
  ),
);
