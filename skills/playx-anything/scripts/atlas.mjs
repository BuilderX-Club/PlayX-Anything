// A build-time inspection aid. Never import the decoder or the art source into the player.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
export function islands(
  alpha,
  width,
  height,
  { threshold = 32, minArea = 32 } = {},
) {
  const n = width * height;
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    n > 16777216 ||
    alpha.length !== n ||
    !Number.isInteger(threshold) ||
    threshold < 1 ||
    threshold > 255 ||
    !Number.isInteger(minArea) ||
    minArea < 1
  )
    throw RangeError("Invalid alpha plane or limits");
  const seen = new Uint8Array(n),
    stack = new Uint32Array(n),
    items = [];
  let noise = 0;
  for (let i = 0; i < n; i++) {
    if (seen[i] || alpha[i] < threshold) continue;
    let x0 = width,
      y0 = height,
      x1 = 0,
      y1 = 0,
      area = 0,
      count = 1;
    stack[0] = i;
    seen[i] = 1;
    while (count) {
      const pos = stack[--count],
        x = pos % width,
        y = Math.floor(pos / width);
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      y0 = Math.min(y, y0);
      y1 = Math.max(y, y1);
      area++;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(y + 1, height - 1); yy++)
        for (
          let xx = Math.max(0, x - 1);
          xx <= Math.min(x + 1, width - 1);
          xx++
        ) {
          const k = yy * width + xx;
          if (!seen[k] && alpha[k] >= threshold) {
            stack[count++] = k;
            seen[k] = 1;
          }
        }
    }
    if (area < minArea) {
      noise += area;
      continue;
    }
    const box = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
    items.push({
      box,
      area,
      edge: x0 === 0 || y0 === 0 || x1 === width - 1 || y1 === height - 1,
    });
  }
  return { width, height, threshold, noise, items };
}
export function inspectAtlas(file, options) {
  const source = path.resolve(file);
  const bytes = fs.readFileSync(source);
  if (!(
    bytes.toString("ascii", 1, 4) === "PNG" ||
    (bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP")
  ))
    throw Error("Expected local PNG or WebP");
  function decode(tool, args, maxBuffer) {
    const r = spawnSync(
      tool,
      ["-v", "error", "-protocol_whitelist", "file", "-i", source, ...args],
      { maxBuffer, timeout: 15000 },
    );
    if (r.status !== 0)
      throw r.error || Error(String(r.stderr) || tool + " failed");
    return r.stdout;
  }
  const [w, h] = String(
    decode(
      "ffprobe",
      ["-show_entries", "stream=width,height", "-of", "csv=p=0"],
      8192,
    ),
  )
    .trim()
    .split(",")
    .map(Number);
  if (!Number.isSafeInteger(w * h) || w * h < 1 || w * h > 16777216)
    throw RangeError("Expected a sheet up to 16 megapixels");
  const plane = decode(
    "ffmpeg",
    [
      "-vf",
      "format=rgba,alphaextract",
      "-frames:v",
      "1",
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    w * h + 4096,
  );
  return islands(plane, w, h, options);
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [file, min = "32", threshold = "32"] = process.argv.slice(2);
  if (!file)
    throw Error(
      "atlas.mjs <sheet.png|sheet.webp> [min-area] [alpha-threshold]",
    );
  console.log(
    JSON.stringify(
      inspectAtlas(file, { threshold: +threshold, minArea: +min }),
      null,
      2,
    ),
  );
}
