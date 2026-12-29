import { spawnSync } from "node:child_process";

// The controlled animation advances three 60 Hz ticks per gameplay frame.
function preview(shots, gameplay = false) {
  if (shots.length < 2) return;
  const r = spawnSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      gameplay ? "20" : "1/2",
      "-vcodec",
      gameplay ? "mjpeg" : "png",
      "-i",
      "pipe:0",
      "-vf",
      "scale=trunc(iw/2)*2:trunc(ih/2)*2" + (gameplay ? "" : ",fps=24"),
      "-an",
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-movflags",
      "frag_keyframe+empty_moov",
      "-f",
      "mp4",
      "pipe:1",
    ],
    { input: Buffer.concat(shots), timeout: 30000, maxBuffer: 16000000 },
  );
  if (r.status === 0 && r.stdout.length) return r.stdout;
}
// Pick moments after input. Creators can override these with named captures.
export function moments(steps) {
  const start = steps.findIndex((s) =>
    [
      "click",
      "tap",
      "key",
      "down",
      "up",
      "touch",
      "swipe",
      "trail",
      "drag",
    ].some((k) => k in s),
  );
  const choices = steps.flatMap((s, i) =>
    i > start && ("expect" in s || "tick" in s || "wait" in s) ? [i + 1] : [],
  );
  return new Set(
    [0, 0.35, 0.68].map((f) => choices[Math.floor(choices.length * f)]),
  );
}

export async function promoKit(
  browser,
  { frames, title, description, language, reel },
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
  const files = {};
  shots.forEach((data, i) => (files["screen-" + (i + 1) + ".png"] = data));
  const ctx = await browser.newContext({ offline: true });
  try {
    const page = await ctx.newPage();
    const result = await page.evaluate(
      async ({ label, hook, shots, zh }) => {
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
            for (const ch of text) {
              g.font = "600 " + size + "px system-ui, sans-serif";
              if (g.measureText(row + ch).width > max) {
                if (++i === count) {
                  row = row.slice(0, -1) + "…";
                  break;
                }
                line(row, y, size, ink, max, 600);
                row = "";
                y += size * 1.38;
              }
              row += ch;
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
          const box = tall ? [60, 430, 960, 1360] : [535, 42, 623, 546];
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
        shots: shots.map(
          (b) => "data:image/png;base64," + b.toString("base64"),
        ),
      },
    );
    for (const [k, v] of Object.entries(result))
      files[k] = Buffer.from(v, "base64");
  } finally {
    await ctx.close();
  }
  const trailer =
    reel?.frames.length && reel.frames.some((f) => !f.equals(reel.frames[0]))
      ? preview(reel.frames, true)
      : null;
  if (trailer) files["trailer.mp4"] = trailer;
  const clip = trailer ? null : preview(shots);
  if (clip) files["slideshow.mp4"] = clip;
  files["post.txt"] = [
    label,
    hook,
    meta.controls,
    zh ? "试玩链接：{{URL}}" : "Play: {{URL}}",
  ]
    .filter(Boolean)
    .join("\n");
  files["manifest.json"] = JSON.stringify(
    {
      sha256,
      preview: trailer ? "gameplay" : clip ? "slideshow" : "skipped",
      timeline: trailer
        ? { fps: 20, clockHz: 60, holdFrames: 8, cuts: reel.cuts }
        : undefined,
      title: label,
      hook,
      shots: meta.shots ?? Object.keys(frames),
      files: Object.keys(files),
    },
    null,
    2,
  );
  return files;
}
