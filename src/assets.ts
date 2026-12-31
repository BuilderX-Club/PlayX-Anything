// List the pictures, sounds and models a project already has before anyone draws or
// generates another. Reads headers only and never changes a file.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { compileGame } from "./author.js";

const kinds: Record<string, string> = {
  png: "image",
  webp: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  svg: "image",
  wav: "sound",
  mp3: "sound",
  ogg: "sound",
  m4a: "sound",
  glb: "model",
  gltf: "model",
};
export type Asset = {
  file: string;
  kind: string;
  bytes: number;
  size?: [number, number];
  alpha?: boolean;
  seconds?: number;
  same?: string;
};
export function describe(file: string, b: Buffer): Partial<Asset> {
  const ext = path.extname(file).slice(1).toLowerCase();
  try {
    if (ext === "png")
      return {
        size: [b.readUInt32BE(16), b.readUInt32BE(20)],
        alpha: [4, 6].includes(b[25]) || b.subarray(0, 4096).includes("tRNS"),
      };
    if (ext === "webp") {
      const form = b.toString("latin1", 12, 16);
      if (form === "VP8X")
        return {
          size: [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1],
          alpha: !!(b[20] & 16),
        };
      if (form === "VP8L") {
        const bits = b.readUInt32LE(21);
        return {
          size: [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1],
          alpha: !!((bits >> 28) & 1),
        };
      }
      return {
        size: [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff],
        alpha: false,
      };
    }
    if (ext === "jpg" || ext === "jpeg")
      for (let i = 2; i < b.length - 9; i += 2 + b.readUInt16BE(i + 2)) {
        const mark = b[i + 1];
        // Any start-of-frame except the three table markers in the same range.
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark))
          return {
            size: [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)],
            alpha: false,
          };
      }
    if (ext === "gif") return { size: [b.readUInt16LE(6), b.readUInt16LE(8)] };
    if (ext === "svg") {
      const box = b
        .toString("utf8")
        .match(/viewBox\s*=\s*["']\s*\S+\s+\S+\s+([\d.]+)\s+([\d.]+)/);
      return box ? { size: [+box[1], +box[2]], alpha: true } : { alpha: true };
    }
    if (ext === "wav") {
      const at = b.indexOf("data");
      return at < 0
        ? {}
        : {
            seconds: Number(
              (b.readUInt32LE(at + 4) / b.readUInt32LE(28)).toFixed(2),
            ),
          };
    }
  } catch {
    // A truncated file is still worth listing. It just has no known size.
  }
  return {};
}
function walk(dir: string, out: string[] = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || ["node_modules", "vendor"].includes(e.name))
      continue;
    const file = path.join(dir, e.name);
    // A release folder holds copies and promo cards, not sources.
    if (e.isDirectory()) {
      if (!fs.existsSync(path.join(file, "game.zip"))) walk(file, out);
    } else if (e.isFile()) out.push(file);
  }
  return out;
}
export async function listAssets(target: string) {
  const typed = target.endsWith(".ts");
  const root = typed ? path.dirname(target) : target;
  const files = walk(root).sort();
  const credits = files
    .filter((f) => /^(credits|notice|license|attribution)/i.test(path.basename(f)))
    .filter((f) => fs.statSync(f).size < 1e6)
    .map((f) => fs.readFileSync(f, "utf8"))
    .join("\n");
  const seen = new Map<string, string>();
  const assets: Asset[] = [];
  for (const f of files) {
    const kind = kinds[path.extname(f).slice(1).toLowerCase()];
    if (!kind) continue;
    const data = fs.readFileSync(f),
      file = path.relative(root, f).split(path.sep).join("/"),
      hash = createHash("sha256").update(data).digest("hex");
    assets.push({
      file,
      kind,
      bytes: data.length,
      ...describe(f, data),
      ...(seen.has(hash) ? { same: seen.get(hash) } : {}),
    });
    if (!seen.has(hash)) seen.set(hash, file);
  }
  const used = typed
    ? new Set(
        [...(await compileGame(target)).files].map((f) =>
          path
            .relative(fs.realpathSync(root), f)
            .split(path.sep)
            .join("/"),
        ),
      )
    : undefined;
  // Credit one file by name, or a whole folder as "textures/".
  const credited = (file: string) =>
    credits.includes(path.posix.basename(file)) ||
    (file.includes("/") && credits.includes(path.posix.dirname(file) + "/"));
  const uncredited = assets
    .filter((a) => !credited(a.file))
    .map((a) => a.file);
  return {
    found: assets.length,
    bytes: assets.reduce((n, a) => n + a.bytes, 0),
    ...(used
      ? {
          used: assets.filter((a) => used.has(a.file)),
          unused: assets.filter((a) => !used.has(a.file)),
        }
      : { assets }),
    uncredited,
  };
}
