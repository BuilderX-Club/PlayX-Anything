// Canvas ink plates, cached patterns and pose timing. Coordinates are logical pixels.
function inkStudio(
  ctx,
  { paper = "#fff1cc", ink = "#232035", seed = 19 } = {},
) {
  const memo = new Map();
  const cache = (key, make) => {
    if (!memo.has(key)) memo.set(key, make());
    return memo.get(key);
  };
  function plate(key, w, h, draw) {
    return cache("p" + key + ":" + w + ":" + h, () => {
      const layer = document.createElement("canvas");
      layer.width = w;
      layer.height = h;
      draw(layer.getContext("2d"), w, h);
      return layer;
    });
  }
  function tile(key, w, h, draw) {
    return cache("t" + key, () =>
      ctx.createPattern(plate("t" + key, w, h, draw), "repeat"),
    );
  }
  // Coverage is always measured in ink area. Text and interactive marks stay on their own plate.
  function dither(coverage, pixel = 2, fg = ink, bg = paper) {
    const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const threshold = Math.round(16 * coverage);
    return tile(
      [threshold, pixel, fg, bg].join(":"),
      4 * pixel,
      4 * pixel,
      (c, w, h) => {
        if (bg) {
          c.fillStyle = bg;
          c.fillRect(0, 0, w, h);
        }
        c.fillStyle = fg;
        order.forEach((v, i) => {
          if (v < threshold)
            c.fillRect(
              (i % 4) * pixel,
              Math.floor(i / 4) * pixel,
              pixel,
              pixel,
            );
        });
      },
    );
  }
  function dots(color, step = 7, radius = 1.5) {
    return tile([color, step, radius].join(":"), step * 2, step * 2, (c) => {
      c.fillStyle = color;
      for (const y of [0.5, 1.5])
        for (const x of [0.5, 1.5]) {
          c.beginPath();
          c.arc(x * step, y * step, radius, 0, Math.PI * 2);
          c.fill();
        }
      for (let i = 0; i <= 2; i++)
        for (let j = 0; j <= 2; j++) {
          c.beginPath();
          c.arc(i * step, j * step, radius, 0, Math.PI * 2);
          c.fill();
        }
    });
  }
  function grain(x, y, w, h, opacity = 0.19) {
    let r = seed >>> 0;
    const rand = () => {
      r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
      return r / 4294967296;
    };
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = tile("grain" + seed, 149, 149, (c) => {
      for (let i = 0; i < 6400; i++) {
        c.fillStyle = rand() < 0.46 ? paper : ink;
        c.fillRect(rand() * 149, rand() * 149, 1 + rand(), 1);
      }
    });
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function print(
    shape,
    color,
    { stroke = ink, weight = 3, under, register = [3, 3], screen } = {},
  ) {
    const p = typeof shape === "string" ? new Path2D(shape) : shape;
    ctx.save();
    if (under) {
      ctx.save();
      ctx.translate(...register);
      ctx.fillStyle = under;
      ctx.fill(p);
      ctx.restore();
    }
    if (color) {
      ctx.fillStyle = color;
      ctx.fill(p);
    }
    if (screen) {
      ctx.save();
      ctx.clip(p);
      ctx.fillStyle = screen;
      ctx.fill(p);
      ctx.restore();
    }
    if (stroke && weight) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.lineJoin = "round";
      ctx.stroke(p);
    }
    ctx.restore();
  }
  function burst(x, y, rx, ry, n = 14, phase = 0) {
    const p = new Path2D();
    for (let i = 0; i < 2 * n; i++) {
      const a = phase + (i * Math.PI) / n,
        r = i % 2 ? 0.68 : 1;
      p[i ? "lineTo" : "moveTo"](
        x + r * rx * Math.cos(a),
        y + r * ry * Math.sin(a),
      );
    }
    p.closePath();
    return p;
  }
  function pose(frames, seconds, loop = false) {
    const total = frames.reduce((s, [ms]) => s + ms, 0);
    let time = loop ? (seconds * 1000) % total : seconds * 1000;
    for (const [ms, name] of frames) {
      if (time < ms) return name;
      time -= ms;
    }
    return frames.at(-1)[1];
  }
  return {
    plate,
    dither,
    dots,
    grain,
    print,
    burst,
    pose,
    clear: () => memo.clear(),
  };
}
