import { withLicense } from "./attribution.mjs";
import { realpathSync } from "node:fs";
import { createVolume, encodeStrip } from "ply2d";
import {
  rotZXY,
  mulVec3,
  createStage,
  makeLight,
  applyOutlines,
  drawVolumeInverse,
} from "ply2d";
// Rotate about the centre of the volume, including the translation into camera space.
function renderSpriteSheet(vol, { directions }) {
  const half = Math.ceil(Math.hypot(vol.w, vol.l) / 2 + vol.h / 2) + 4;
  const height = half * 2,
    width = height * directions,
    stage = createStage(height, height);
  const data = new Uint8ClampedArray(width * height * 4),
    pixels = new Uint32Array(data.buffer);
  const light = makeLight([-0.52, -0.4, 0.75], 0.64);
  for (let i = 0; i < directions; i++) {
    const M = rotZXY((i * 2 * Math.PI) / directions, 0, 0);
    const [bx, by, bz] = mulVec3(
      M,
      (1 - vol.w) / 2,
      (1 - vol.l) / 2,
      (1 - vol.h) / 2,
    );
    stage.clear(0);
    drawVolumeInverse(
      stage,
      vol,
      { M, bx, by, bz, partId: 1 },
      { originX: half, originY: half, light, squash: 0.64, lift: 1 },
    );
    applyOutlines(stage);
    for (let y = 0; y < height; y++)
      pixels.set(
        stage.buf32.subarray(y * height, (y + 1) * height),
        width * y + i * height,
      );
  }
  return { width, height, data, directions };
}
import {
  carveFourViews,
  decodePng,
  encodePng,
  loadVolume,
} from "ply2d/importers";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
function check(v, msg) {
  if (!v) throw Error(msg);
}
const int = (v, min = 1, max = 128) =>
  Number.isInteger(v) && v >= min && v <= max;
function color(s) {
  check(/^#[0-9a-f]{6}$/i.test(s), "Expected #rrggbb");
  return s
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
}
function volume(spec) {
  check(
    spec.size?.length === 3 && spec.size.every((n) => int(n)),
    "Expected three dimensions 1..128",
  );
  const model = createVolume(...spec.size);
  for (const [kind, tint, ...points] of spec.shapes) {
    const op = {
      box: "fillBox",
      sphere: "fillSphere",
      cylinder: "fillCylinder",
    }[kind];
    check(
      ["box", "sphere", "cylinder"].includes(kind) &&
        points.length === { box: 6, sphere: 4, cylinder: 5 }[kind] &&
        points.every((n) => int(n, 0, 127)),
      "Invalid shape",
    );
    const [x, y, z, u, v, w] = points;
    const [W, L, H] = spec.size;
    if (kind === "box")
      check(
        x <= u && y <= v && z <= w && u < W && v < L && w < H,
        "Box outside volume",
      );
    else {
      const r = kind === "sphere" ? u : v;
      check(
        x - r >= 0 &&
          y - r >= 0 &&
          x + r < W &&
          y + r < L &&
          (kind === "sphere" ? z - r >= 0 && z + r < H : z <= u && u < H),
        "Round shape outside volume",
      );
    }
    model[op](...points, color(spec.palette?.[tint] ?? tint));
  }
  return model.build();
}
function flat({ frames, palette }) {
  const height = frames[0]?.length,
    w = frames[0]?.[0]?.length;
  check(
    int(height, 1, 256) && int(w, 1, 256) && int(frames.length, 1, 64),
    "Invalid pixel frames",
  );
  const width = w * frames.length,
    data = new Uint8ClampedArray(width * height * 4);
  frames.forEach((frame, f) => {
    check(frame.length === height, "Inconsistent frame height");
    frame.forEach((row, y) => {
      check(
        typeof row === "string" && row.length === w,
        "Inconsistent frame width",
      );
      for (let x = 0; x < w; x++)
        if (row[x] !== ".")
          data.set(
            [...color(palette[row[x]]), 255],
            4 * (y * width + f * w + x),
          );
    });
  });
  return { width, height, data };
}
export async function generate(spec, dir = ".") {
  let sheet, strip, model;
  const local = (file) => {
    check(
      typeof file === "string" &&
        !path.isAbsolute(file) &&
        !file.split(/[\\/]/).includes(".."),
      "Use a local asset",
    );
    return new Uint8Array(read(path.join(dir, file)));
  };
  if (spec.images) {
    check(
      Array.isArray(spec.images) && int(spec.images.length, 1, 64),
      "Use 1..64 local frames",
    );
    for (const [i, name] of spec.images.entries()) {
      const im = await decodePng(local(name)),
        w = im.width,
        h = im.height;
      check(int(w, 1, 256) && int(h, 1, 256), "Frame exceeds 256px");
      if (!i)
        sheet = {
          width: w * spec.images.length,
          height: h,
          data: new Uint8ClampedArray(w * h * spec.images.length * 4),
        };
      check(
        w * spec.images.length === sheet.width && h === sheet.height,
        "Frame size mismatch",
      );
      for (let y = 0; y < h; y++)
        sheet.data.set(
          im.data.subarray(y * w * 4, (y + 1) * w * 4),
          4 * (y * sheet.width + i * w),
        );
    }
  } else if (spec.frames) sheet = flat(spec);
  else {
    if (spec.views) {
      const views = {};
      for (const k of ["top", "side", "front", "back"]) {
        const v = await decodePng(local(spec.views[k]));
        check(
          int(v.width) &&
            int(v.height) &&
            v.data.some((x, i) => i % 4 === 3 && x < 128),
          "Expected transparent, tightly cropped views <=128px",
        );
        views[k] = v;
      }
      const { top, side, front, back } = views;
      check(
        side.width === top.height &&
          [front, back].every(
            (v) => v.width === top.width && v.height === side.height,
          ),
        "Views are not aligned",
      );
      model = carveFourViews(views, { round: !!spec.round });
    } else if (spec.file) {
      const format = {
        ".png": "strip",
        ".obj": "obj",
        ".glb": "glb",
        ".vox": "vox",
        ".aseprite": "aseprite",
      }[path.extname(spec.file).toLowerCase()];
      check(
        format && (format !== "strip" || int(spec.slices)),
        "Unsupported input or missing slice count",
      );
      model = await loadVolume(local(spec.file), {
        format,
        slices: spec.slices,
      });
    } else model = volume(spec);
    check(
      [model.w, model.l, model.h].every((n) => int(n)),
      "Reduce model to <=128 per axis",
    );
    check(int(spec.directions ?? 16, 1, 64), "Invalid direction count");
    strip = await encodePng(encodeStrip(model).slices);
    sheet = renderSpriteSheet(model, { directions: spec.directions ?? 16 });
  }
  const count = spec.images?.length ?? spec.frames?.length ?? sheet.directions,
    w = sheet.width / count,
    h = sheet.height;
  const bounds = Array.from({ length: count }, (_, i) => {
    let l = w,
      r = -1,
      t = h,
      b = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (sheet.data[4 * (sheet.width * y + i * w + x) + 3]) {
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
        }
    check(r >= 0, "Empty frame " + i);
    return [l, t, r, b];
  });
  const timing = spec.ms ?? Array(count).fill(120);
  check(
    Array.isArray(timing) &&
      timing.length === count &&
      timing.every((n) => int(n, 16, 5000)),
    "Invalid frame timing",
  );
  const anchor = spec.anchor ?? [Math.floor(w / 2), Math.floor(h / 2)];
  check(
    Array.isArray(anchor) &&
      anchor.length === 2 &&
      int(anchor[0], 0, w) &&
      int(anchor[1], 0, h),
    "Invalid anchor",
  );
  const edges = bounds.flatMap(([l, t, r, b], i) =>
    l === 0 || t === 0 || r === w - 1 || b === h - 1 ? [i] : [],
  );
  const manifest = {
    edgeContactFrames: edges,
    type: model ? "turntable" : "animation",
    width: w,
    height: h,
    count,
    anchor,
    ms: timing,
    bounds,
    slices: model?.h,
  };
  const png = await encodePng(sheet);
  const preview = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>PlayX · Sprite review</title>
 <style>body{margin:4vw;background:#10142a;color:white;font:16px system-ui}canvas,img{image-rendering:pixelated;background:repeating-conic-gradient(#272f4b 0 25%,#1e2540 0 50%) 0/24px 24px;max-width:100%}canvas{display:block;width:min(65vw,400px);margin:auto}section{text-align:center;padding:24px}button,input{vertical-align:middle}img{width:100%;display:block}</style>
 <h2>PlayX-Anything　 /　 ${manifest.type}　·　${w} × ${h}</h2><canvas width="${w}" height="${h}"></canvas>
 <section><button>Pause / Play</button> <input type="range" min="0" max="${count - 1}" value="0"><output></output></section>
 <img alt="Full sheet" src="data:image/png;base64,${Buffer.from(png).toString("base64")}">
 <script>const ctx=document.querySelector('canvas').getContext('2d'),img=document.querySelector('img'),slider=document.querySelector('input'),ms=${JSON.stringify(timing)};
 let n=0,run=true;function paint(){ctx.clearRect(0,0,${w},${h});ctx.drawImage(img,n*${w},0,${w},${h},0,0,${w},${h});slider.value=n;document.querySelector('output').value=' '+(n+1)+' / '+ms.length}
 function tick(){if(run){paint();n=(n+1)%ms.length}setTimeout(tick,ms[(n+ms.length-1)%ms.length])}
 slider.oninput=()=>{run=false;n=+slider.value;paint()};document.querySelector('button').onclick=()=>run=!run;img.decode().then(tick)</script>`;
  return { manifest, png, strip, preview: withLicense(preview) };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const [, , src, out] = process.argv;
  if (!src || !out) throw Error("art.mjs <recipe.json> <new-output-directory>");
  const { manifest, png, strip, preview } = await generate(
    JSON.parse(read(src, "utf8")),
    path.dirname(src),
  );
  mkdirSync(out);
  for (const [f, v] of Object.entries({
    "sheet.png": png,
    "slices.png": strip,
    "sprite.json": JSON.stringify(manifest, null, 2),
    "preview.html": preview,
  }))
    if (v) writeFileSync(path.join(out, f), v);
  console.log(
    out,
    manifest.type,
    manifest.count + " frames",
    png.length + " bytes",
  );
}
