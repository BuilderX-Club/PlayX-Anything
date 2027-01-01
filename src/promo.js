import { inputOps } from "./plan.js";
import { pictures } from "../skills/playx-anything/scripts/evidence.mjs";
import { spawnSync } from "node:child_process";

// Frames arrive on stdin. A file is laid out so that it starts playing before it has
// loaded. A pipe cannot be rewound, so it gets fragments.
export const encoder = ({ rate, codec, out = "pipe:1", filter = "" }) => [
  "-loglevel",
  "error",
  "-f",
  "image2pipe",
  "-framerate",
  String(rate),
  "-vcodec",
  codec,
  "-i",
  "pipe:0",
  "-vf",
  "scale=trunc(iw/2)*2:trunc(ih/2)*2" + filter,
  "-an",
  "-pix_fmt",
  "yuv420p",
  "-c:v",
  "libx264",
  "-preset",
  "veryfast",
  "-movflags",
  out === "pipe:1" ? "frag_keyframe+empty_moov" : "+faststart",
  "-f",
  "mp4",
  out,
];
// The controlled animation advances three 60 Hz ticks per gameplay frame.
function preview(shots, gameplay = false) {
  if (shots.length < 2) return;
  const r = spawnSync(
    "ffmpeg",
    encoder(
      gameplay
        ? { rate: 20, codec: "mjpeg" }
        : { rate: "1/2", codec: "png", filter: ",fps=24" },
    ),
    { input: Buffer.concat(shots), timeout: 30000, maxBuffer: 16000000 },
  );
  if (r.status === 0 && r.stdout.length) return r.stdout;
}
// Pick moments after input. Creators can override these with named captures.
export function moments(steps) {
  const start = steps.findIndex((s) => inputOps.some((k) => k in s));
  const choices = steps.flatMap((s, i) =>
    i > start && ["expect", "tick", "wait", "film"].some((k) => k in s)
      ? [i + 1]
      : [],
  );
  return new Set(
    [0, 0.35, 0.68].map((f) => choices[Math.floor(choices.length * f)]),
  );
}

export function heroFor(keys, plan) {
  if (plan.promo?.hero) return plan.promo.hero;
  const start = plan.steps.findIndex((s) => inputOps.some((k) => k in s));
  const gameplay = keys.filter(
    (name) => plan.steps.findIndex((s) => pictures(s).includes(name)) > start,
  );
  return (
    gameplay.find(
      (name) =>
        !/^(cover|start|intro|menu|title|ready|win|lose|end|fail)$/i.test(name),
    ) ??
    gameplay[0] ??
    keys[0]
  );
}

// Share of pixels that visibly differ from the first picture, and whether each
// picture is one flat colour. A name such as "start" proves nothing by itself.
export async function differences(page, shots) {
  return page.evaluate(
    async (list) => {
      const c = document.createElement("canvas"),
        g = c.getContext("2d", { willReadFrequently: true });
      let base;
      const out = [];
      for (const src of list) {
        const img = new Image();
        img.src = src;
        await img.decode();
        c.width = img.width;
        c.height = img.height;
        g.drawImage(img, 0, 0);
        const { data } = g.getImageData(0, 0, c.width, c.height);
        base ??= data;
        let moved = 0,
          varied = 0;
        const total = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          const far = (a, j) =>
            Math.max(
              Math.abs(data[i] - a[j]),
              Math.abs(data[i + 1] - a[j + 1]),
              Math.abs(data[i + 2] - a[j + 2]),
            ) > 24;
          if (base.length !== data.length || far(base, i)) moved++;
          if (far(data, 0)) varied++;
        }
        out.push({ change: moved / total, blank: varied / total < 0.001 });
      }
      return out;
    },
    shots.map(
      (b) =>
        `data:image/${b[0] === 0x89 ? "png" : "jpeg"};base64,` +
        b.toString("base64"),
    ),
  );
}

export async function promoKit(
  browser,
  { frames, title, description, language, reel, artwork, opening },
  plan,
  sha256,
) {
  const meta = plan.promo ?? {};
  const zh = (meta.lang || language || "").startsWith("zh");
  const label = String(meta.title || title || "PlayX")
    .trim()
    .slice(0, 80);
  const hook = String(
    meta.hook || description || (zh ? "来试试这款小游戏" : "Play this game"),
  )
    .trim()
    .slice(0, 160);
  const shots = meta.shots?.length
    ? meta.shots.map((k) => {
        if (!Object.hasOwn(frames, k))
          throw Error("Missing promo capture / 未找到宣发截图 " + k);
        return frames[k];
      })
    : Object.values(frames);
  const names = meta.shots ?? Object.keys(frames);
  let hero = heroFor(names, plan);
  if (!hero || !frames[hero]) throw Error("No gameplay frame");
  const files = {};
  shots.forEach((data, i) => (files["screen-" + (i + 1) + ".png"] = data));
  const theme = meta.theme;
  if (
    theme?.artwork &&
    !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(artwork)
  )
    throw Error("Missing embedded img[data-playx-cover]");
  let intro;
  const picture = {};
  const ctx = await browser.newContext({ offline: true });
  try {
    const page = await ctx.newPage();
    if (opening) {
      const [, ...seen] = await differences(page, [
        opening,
        ...names.map((k) => frames[k]),
      ]);
      const change = (k) => seen[names.indexOf(k)]?.change ?? 0;
      // An opening card can survive the first input. Take the frame that moved
      // most instead, unless the creator chose the picture.
      if (!plan.promo?.hero && change(hero) < 0.005)
        hero = names.reduce((a, b) => (change(b) > change(a) ? b : a), hero);
      picture.hero = Number(change(hero).toFixed(4));
    }
    const clip = reel?.frames;
    if (clip?.length > 1) {
      const at = [...Array(8)].map((_, i) =>
        Math.round((i / 7) * (clip.length - 1)),
      );
      const seen = await differences(
        page,
        at.map((i) => clip[i]),
      );
      picture.clip = {
        turn: Number(Math.max(...seen.map((s) => s.change)).toFixed(4)),
        blankStart: seen[0].blank,
        blankEnd: seen.at(-1).blank,
      };
    }
    const featured = [frames[hero], ...shots.slice(names.indexOf(hero) + 1)];
    const result = await page.evaluate(
      async ({
        label,
        hook,
        shots,
        zh,
        controls,
        words,
        theme,
        artwork,
        width,
        height,
      }) => {
        const images = await Promise.all(
          shots.map(async (src) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            return img;
          }),
        );
        const c = document.createElement("canvas"),
          g = c.getContext("2d");
        if (theme) {
          let art = images[0];
          if (theme.artwork) {
            art = new Image();
            art.src = artwork;
            await art.decode();
          }
          const gold = theme.accent,
            ink = theme.ink;
          function paint(pic, x, y, w, h) {
            const ratio = Math.max(w / pic.width, h / pic.height);
            const sw = w / ratio,
              sh = h / ratio;
            g.drawImage(
              pic,
              (pic.width - sw) * 0.6,
              (pic.height - sh) * 0.34,
              sw,
              sh,
              x,
              y,
              w,
              h,
            );
          }
          function type(s, x, y, size, max, color = gold, serif = false) {
            g.font =
              "bold " +
              size +
              "px " +
              (serif ? 'Georgia,"Songti SC",serif' : "system-ui");
            g.fillStyle = color;
            g.fillText(s, x, y, max);
          }
          function canvas(w, h) {
            c.width = w;
            c.height = h;
            g.fillStyle = ink;
            g.fillRect(0, 0, w, h);
          }
          function wide(w, h, video = false) {
            canvas(w, h);
            const k = w / 1200;
            g.save();
            g.scale(k, h / 630);
            paint(art, 0, 0, 1200, 630);
            const shade = g.createLinearGradient(0, 0, 640, 0);
            shade.addColorStop(0, ink + "ef");
            shade.addColorStop(0.62, ink + "ce");
            shade.addColorStop(1, ink + "00");
            g.fillStyle = shade;
            g.fillRect(0, 0, 640, 630);
            g.strokeStyle = gold;
            g.lineWidth = 2;
            g.strokeRect(20, 20, 1160, 590);
            type(
              "✦    " + (zh ? "独立游戏" : "PLAYX ORIGINAL"),
              68,
              video ? 192 : 130,
              20,
              335,
            );
            type(
              label,
              62,
              video ? 318 : 240,
              zh ? 90 : 62,
              zh ? 370 : 429,
              gold,
              true,
            );
            type(hook, 68, video ? 384 : 298, 27, 396, "#fff7e1");
            if (!video) {
              const tile = images[0],
                scale = Math.min(315 / tile.width, 205 / tile.height),
                a = tile.width * scale,
                b = tile.height * scale;
              g.drawImage(tile, 68, 338, a, b);
              g.strokeRect(68, 338, a, b);
              type(zh ? "实机画面" : "GAMEPLAY", 68, 572, 17, 365);
            }
            g.restore();
            return c
              .toDataURL(video ? "image/jpeg" : "image/png", 0.94)
              .split(",")[1];
          }
          const share = wide(1200, 630);
          const cover = wide(1600, 900, true);
          const intro = wide(width, height, true);
          canvas(1080, 1920);
          paint(art, 0, 0, 1080, 985);
          const wash = g.createLinearGradient(0, 660, 0, 986);
          wash.addColorStop(0, ink + "00");
          wash.addColorStop(1, ink);
          g.fillStyle = wash;
          g.fillRect(0, 660, 1080, 327);
          g.textAlign = "center";
          type(label, 540, 934, 128, 940, gold, true);
          type(hook, 540, 1024, 49, 940, "#fff7df");
          const a = images[0],
            s = Math.min(954 / a.width, 577 / a.height);
          g.drawImage(
            a,
            540 - (a.width * s) / 2,
            1392 - (a.height * s) / 2,
            a.width * s,
            a.height * s,
          );
          g.strokeStyle = gold;
          g.lineWidth = 3;
          g.strokeRect(
            540 - (a.width * s) / 2,
            1392 - (a.height * s) / 2,
            a.width * s,
            a.height * s,
          );
          g.strokeRect(21, 21, 1038, 1878);
          type(
            "✦   " + (zh ? "实机画面" : "GAMEPLAY") + "   ✦",
            540,
            1754,
            31,
            960,
          );
          type(controls || hook, 540, 1830, 38, 953, "#fff7df");
          return {
            "share.png": share,
            "story.png": c.toDataURL().split(",")[1],
            "cover.jpg": cover,
            intro,
          };
        }
        function card(w, h, img) {
          c.width = w;
          c.height = h;
          const tall = h > w;
          g.fillStyle = "#101222";
          g.fillRect(0, 0, w, h);
          const x = tall ? 65 : 56;
          const ink = "#f9f8f1",
            lime = "#d3ff69";
          function line(text, y, size, color, max, weight = 700) {
            g.fillStyle = color;
            g.font = weight + " " + size + "px system-ui, sans-serif";
            g.fillText(text, x, y, max);
          }
          function lines(text, y, size, max, count) {
            let row = "",
              i = 0;
            for (const ch of words ? (text.match(/\s+|\S+/g) ?? []) : text) {
              g.font = "600 " + size + "px system-ui, sans-serif";
              if (
                g.measureText(row + ch).width > max &&
                (words ? !!row : !/[，。！？、,.!?]/.test(ch))
              ) {
                if (++i === count) {
                  row = (words ? row.trimEnd() : row.slice(0, -1)) + "…";
                  break;
                }
                line(row, y, size, ink, max, 600);
                row = "";
                y += size * 1.38;
              }
              if (!words || row || ch.trim()) row += ch;
            }
            line(row, y, size, ink, max, 600);
          }
          line("PLAYX   /   ARCADE", tall ? 85 : 74, tall ? 32 : 23, lime, 420);
          const max = tall ? 950 : 447;
          line(label, tall ? 212 : 245, tall ? 88 : 59, ink, max);
          lines(hook, tall ? 291 : 318, tall ? 38 : 28, max, 3);
          line(
            zh ? "实机画面   /   立即试玩" : "GAMEPLAY   /   PLAY NOW",
            h - 55,
            tall ? 30 : 21,
            lime,
            max,
          );
          if (controls)
            lines(controls, tall ? 1710 : 455, tall ? 32 : 21, max, 2);
          const box = tall ? [60, 445, 960, 1170] : [535, 42, 623, 546];
          if (tall && img.width > img.height && images.length > 1) {
            for (let i = 0; i < 2; i++) {
              const p = images[i],
                s = Math.min(960 / p.width, 565 / p.height);
              g.drawImage(
                p,
                (w - p.width * s) / 2,
                box[1] + i * 590 + (565 - p.height * s) / 2,
                p.width * s,
                p.height * s,
              );
            }
            return c.toDataURL().split(",")[1];
          }
          const list =
            img.width / img.height < 0.65 && !tall && images.length > 1
              ? [img, images[(images.indexOf(img) + 1) % images.length]]
              : [img];
          const cell = box[2] / list.length;
          list.forEach((pic, i) => {
            const scale = Math.min(
              (cell - 18) / pic.width,
              box[3] / pic.height,
            );
            const dw = pic.width * scale,
              dh = pic.height * scale;
            g.drawImage(
              pic,
              box[0] + cell * i + (cell - dw) / 2,
              box[1] + (box[3] - dh) / 2,
              dw,
              dh,
            );
          });
          return c.toDataURL().split(",")[1];
        }
        const output = {
          "share.png": card(1200, 630, images[0]),
          "story.png": card(1080, 1920, images[0]),
        };
        return output;
      },
      {
        label,
        hook,
        zh,
        theme,
        artwork,
        width: plan.size?.[0] ?? 896,
        height: plan.size?.[1] ?? 540,
        words: !!meta.translations && !zh,
        controls: meta.controls,
        shots: featured.map(
          (b) => "data:image/png;base64," + b.toString("base64"),
        ),
      },
    );
    for (const [k, v] of Object.entries(result))
      if (k === "intro") intro = Buffer.from(v, "base64");
      else files[k] = Buffer.from(v, "base64");
  } finally {
    await ctx.close();
  }
  const trailer =
    reel?.frames.length && reel.frames.some((f) => !f.equals(reel.frames[0]))
      ? preview(
          intro
            ? [
                ...Array(23).fill(intro),
                ...reel.frames,
                ...Array(30).fill(intro),
              ]
            : reel.frames,
          true,
        )
      : null;
  if (trailer) files["trailer.mp4"] = trailer;
  const clip = trailer ? null : preview(shots);
  if (clip) files["slideshow.mp4"] = clip;
  files["post.txt"] = [label, hook, meta.controls].filter(Boolean).join("\n");
  files["manifest.json"] = JSON.stringify(
    {
      sha256,
      preview: trailer ? "gameplay" : clip ? "slideshow" : "skipped",
      timeline: trailer
        ? {
            fps: 20,
            clockHz: 60,
            holdFrames: 8,
            cuts: reel.cuts,
            ...(intro ? { introFrames: 23, endFrames: 30 } : {}),
          }
        : undefined,
      title: label,
      hook,
      lang: zh ? "zh" : "en",
      playerHash: meta.translations ? "#" + meta.lang : undefined,
      hero,
      picture,
      theme,
      controls: meta.controls,
      shots: names,
      files: Object.keys(files),
    },
    null,
    2,
  );
  return files;
}
