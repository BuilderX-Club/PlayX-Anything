// Build-time only. Trim transparent gutters within artist-defined cells, preserving source coordinates.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
export function cells(
  rgba: Uint8Array,
  w: number,
  h: number,
  cols: number,
  rows: number,
) {
  if (
    ![cols, rows, w, h].every((n) => Number.isSafeInteger(n) && n > 0) ||
    cols * rows > 256 ||
    rgba.length !== w * h * 4
  )
    throw Error("Invalid sheet dimensions");
  return Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols,
      y = Math.floor(i / cols),
      l = Math.round((w * x) / cols),
      t = Math.round((h * y) / rows),
      r = Math.round((w * (x + 1)) / cols),
      b = Math.round((h * (y + 1)) / rows);
    let left = r,
      right = l,
      top = b,
      bottom = t;
    for (let v = t; v < b; v++)
      for (let u = l; u < r; u++)
        if (rgba[(v * w + u) * 4 + 3] >= 48) {
          left = Math.min(left, u);
          right = Math.max(right, u);
          top = Math.min(top, v);
          bottom = Math.max(bottom, v);
        }
    if (left > right || top > bottom) throw Error("Empty frame " + i);
    return [left, top, right - left + 1, bottom - top + 1] as const;
  });
}
export function atlas([
  file,
  output,
  cols,
  rows,
  anchorsFile,
  ...extra
]: string[]) {
  if (!file || !output || extra.length || !rows || fs.existsSync(output))
    throw Error(
      "atlas <transparent.png> <new-folder> <columns> <rows> [anchors.json]",
    );
  const png = fs.readFileSync(file);
  if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw Error("Use PNG");
  const w = png.readUInt32BE(16),
    h = png.readUInt32BE(20);
  if (w * h > 16777216) throw Error("Sheet too large");
  function convert(args: string[]) {
    const p = spawnSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-f",
        "png_pipe",
        "-i",
        "pipe:0",
        "-frames:v",
        "1",
        ...args,
        "pipe:1",
      ],
      { input: png, timeout: 30000, maxBuffer: 80_000_000 },
    );
    if (p.status || p.error || !p.stdout.length)
      throw Error(
        "FFmpeg required for sprite conversion: " +
          p.stderr?.toString().slice(0, 200),
      );
    return p.stdout;
  }
  const frames = cells(
    convert(["-pix_fmt", "rgba", "-f", "rawvideo"]),
    w,
    h,
    Number(cols),
    Number(rows),
  );
  const points: unknown = anchorsFile
    ? JSON.parse(fs.readFileSync(anchorsFile, "utf8"))
    : null;
  const anchors = normalizeAnchors(frames, points);
  const webp = convert(["-c:v", "libwebp", "-quality", "94", "-f", "webp"]);
  fs.mkdirSync(output);
  fs.writeFileSync(path.join(output, "sheet.webp"), webp);
  fs.writeFileSync(
    path.join(output, "frames.ts"),
    'import url from "./sheet.webp";\nexport default {url, frames:' +
      JSON.stringify(frames) +
      ",anchors:" +
      JSON.stringify(anchors) +
      "} as const;\n",
  );
  const report = {
    source: createHash("sha256").update(png).digest("hex"),
    w,
    h,
    cols: Number(cols),
    rows: Number(rows),
    frames,
    anchors,
    bytes: webp.length,
  };
  fs.writeFileSync(
    path.join(output, "packing.json"),
    JSON.stringify(report, null, 2),
  );
  return report;
}

export function normalizeAnchors(
  frames: readonly (readonly number[])[],
  points: unknown,
) {
  if (points === null) return frames.map(() => [0.5, 1]);
  if (!Array.isArray(points) || points.length !== frames.length)
    throw Error("One source pixel anchor per frame");
  return frames.map(([x, y, w, h], i) => {
    const p = points[i];
    if (
      !Array.isArray(p) ||
      p.length !== 2 ||
      !p.every(Number.isFinite) ||
      p[0] < x ||
      p[0] > x + w ||
      p[1] < y ||
      p[1] > y + h
    )
      throw Error("Anchor outside trim " + i);
    return [(p[0] - x) / w, (p[1] - y) / h];
  });
}
