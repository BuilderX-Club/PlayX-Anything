// Local-only adaptation of the supplied switcher. No URL fetches in the build or player.
// Usage: node media.mjs <reference.html> <folder containing still.webp and motion.mp4> <output>
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const [input, dir, dest] = process.argv.slice(2);
const source = fs.readFileSync(input, "utf8");
const data = JSON.parse(source.match(/const T=(\{.*?\});/)[1]);
const frames = Array.from({ length: 72 }, (_, i) =>
  Math.round((i * (data.f.length - 1)) / 71),
);
const indexes = frames.map((i) => data.f[i]);
fs.mkdirSync(dest, { recursive: true });
const proc = [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  "-i",
  path.join(dir, "motion.mp4"),
  "-an",
  "-vf",
  "select='" +
    indexes.map((i) => "eq(n," + i + ")").join("+") +
    "',crop=1920:660:0:190,scale=896:308:flags=lanczos,tile=4x6",
  "-fps_mode",
  "vfr",
  "-c:v",
  "libwebp",
  "-quality",
  "80",
  path.join(dest, "walk-%d.webp"),
];
execFileSync("ffmpeg", proc);
const image = (f, mime = "webp") =>
  "data:image/" + mime + ";base64," + fs.readFileSync(f, "base64");
const asset = {
  still: image(path.join(dir, "still.webp")),
  mask: source.match(/const MASK='([^']+)'/)[1],
  frames,
  positions: frames.map((i) => [data.o[i], data.n[i]]),
  sheets: [1, 2, 3].map((n) => image(path.join(dest, "walk-" + n + ".webp"))),
};
fs.writeFileSync(path.join(dest, "plate.json"), JSON.stringify(asset));
