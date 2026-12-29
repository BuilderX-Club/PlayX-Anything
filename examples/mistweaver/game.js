// Clear playfield, detailed perimeter. Palette and tile geometry come from the style library.
function garden(W, H, port) {
  const c = document.createElement("canvas"),
    w = (c.width = W / 2),
    h = (c.height = H / 2),
    d = c.getContext("2d");
  const S = mistStyles[0],
    pal = S.palette,
    [tw, th] = S.grid;
  const sin = Math.sin;
  let seed = 73;
  const rnd = (n = 1) => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * n;
    },
    one = (a) => a[Math.floor(rnd(a.length))];
  function b(x, y, a, z, f) {
    d.fillStyle = f;
    d.fillRect(Math.floor(x), Math.floor(y), Math.ceil(a), Math.ceil(z));
  }
  function disk(x, y, r, q, f) {
    for (let j = -q; j <= q; j++) {
      let a = Math.round(r * Math.sqrt(1 - (j * j) / (q * q)));
      b(x - a, y + j, 2 * a + 1, 1, f);
    }
  }
  const base = port ? 79 : 52,
    lo = h - (port ? 89 : 48);
  const shade = (x, y) => Math.min(x, w - x, y - base, lo - y);
  b(0, 0, w, h, "#77ae66");
  for (let row = 0; row < (h / th) * 2 + 2; row++)
    for (let col = -1; col < w / tw + 1; col++) {
      let x = col * tw + ((row % 2) * tw) / 2,
        y = (row * th) / 2;
      let i = shade(x, y) + 8 * sin(x / 50) + 6 * sin(y / 24) + rnd(14);
      let fill =
        i < 3
          ? one(["#428461", "#50935c"])
          : i < 24
            ? one(["#6fac61", "#7cb75f", "#73ae5a"])
            : one(["#a1ce6f", "#9dc965", "#a8d46c", "#afd672", "#93c665"]);
      for (let j = -th / 2; j < th / 2; j++) {
        let a = ((th / 2 - Math.abs(j)) * tw) / th;
        b(x - a, y + j, a * 2, 1, fill);
        b(x - a, y + j, 1, 1, "#23564830");
        b(x + a - 1, y + j, 1, 1, "#23564822");
      }
      if (rnd() < 0.245 && i > 14) {
        for (let k = 0; k < 2; k++) {
          let px = x + k * 3,
            py = y + Math.floor(rnd(4));
          b(px, py, 2, 2, "#59945c");
          b(px + k * 2 - 1, py - 2, 2, 2, "#71ac50");
          b(px + k * 2 - 1, py - 2, 2, 1, "#d1ed78");
        }
      }
      if (rnd() < 0.25) {
        b(x - 3, y + 4, 5, 1, "#cde67c");
        b(x + 2, y - 2, 2, 1, "#669e58");
      }
    }
  function bush(x, y, k, col) {
    const [a, l, m, f] = col;
    disk(x, y, k, k - 1, a);
    for (let n = 0; n < 9; n++) {
      let t = (n * 6.28) / 9,
        u = Math.round(x + Math.cos(t) * k * 0.71),
        v = Math.round(y + Math.sin(t) * k * 0.67),
        r = Math.max(3, (k * 0.48) | 0);
      disk(u, v, r + 1, r + 1, a);
      disk(u, v, r, r, l);
      disk(u - 1, v - 1, r - 1, Math.max(1, r - 2), v > y ? l : m);
    }
    disk(x, y - 1, k - 2, k - 2, m);
    disk(x - 1, y - 4, k - 3, Math.max(2, k - 5), f);
    for (let n = 0; n < k * 2; n++) {
      let a = rnd(6.28),
        q = rnd(k - 1),
        xx = x + Math.cos(a) * q,
        yy = y + Math.sin(a) * q;
      b(xx, yy, 2, 2, yy > y ? l : m);
      b(xx + 1, yy - 1, 2, 1, yy > y ? m : f);
    }
  }
  function tree(x, y, k, deep) {
    disk(x, y + 3, k + 6, 6, "#203b465f");
    b(x - 5, y - 31, 10, 32, "#28313c");
    b(x - 3, y - 27, 6, 28, "#7d4b44");
    b(x - 3, y - 26, 2, 25, "#c27d4f");
    b(x - 7, y, 14, 3, "#3e3339");
    b(x - 6, y, 5, 2, "#8d5742");
    const co = deep
      ? ["#10233a", "#17354a", "#1b4853", "#235960"]
      : one([
          [pal[0], pal[1], pal[2], pal[3]],
          ["#193648", "#215456", "#308567", "#52b774"],
          ["#143e3d", "#336447", "#60994b", "#91c85e"],
        ]);
    bush(x, y - k - 9, k, co);
    bush(x - k * 0.38, y - k - 3, (k * 0.62) | 0, co);
    bush(x + 3, y - k * 1.45 - 6, (k * 0.82) | 0, co);
  }
  function plants(x, y) {
    disk(x, y + 2, 10, 3, "#233d4485");
    for (let j = 0; j < 7; j++) {
      const a = -1.22 + j * 0.4,
        h = 5 + rnd(11),
        cc = one([pal[3], pal[4], "#54bc82", "#b8cc4e"]);
      for (let q = 0; q < h; q++) {
        let z = x + Math.sin(a) * q,
          Y = y - Math.cos(a) * q + q * q * 0.013,
          s = Math.ceil(Math.sin((q / h) * Math.PI) * 1.8);
        b(z - s - 1, Y, 2 * s + 3, 3, "#204642");
        b(z - s, Y, s * 2 + 1, 2, cc);
        b(z, Y, 1, 2, "#45865a");
      }
    }
  }
  function flowers(x, y) {
    plants(x, y);
    const c = one([
      ["#ab4b53", "#ff8352"],
      ["#625394", "#c491ff"],
      ["#cf722c", "#ffbe47"],
      ["#926770", "#fff5c2"],
    ]);
    for (let n = 0; n < 6; n++) {
      let px = x + rnd(18) - 9,
        py = y - rnd(12) - 3;
      disk(px, py, 3, 3, c[0]);
      b(px - 2, py - 1, 5, 3, c[1]);
      b(px - 1, py - 2, 3, 5, c[1]);
      b(px - 1, py - 1, 2, 2, "#fff68f");
    }
  }
  function rock(x, y) {
    disk(x, y, 9, 4, "#305647");
    disk(x - 1, y - 2, 7, 5, "#304455");
    disk(x - 1, y - 2, 6, 4, "#769392");
    disk(x - 2, y - 4, 4, 2, "#c5dab3");
    b(x + 1, y - 3, 3, 2, "#95bbaa");
  }
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < w + 20; x += 17 + rnd(19))
      tree(x, base - 22 + j * 13 + rnd(5), 13 + Math.floor(rnd(9)), j === 0);
  for (let j of [1, -1])
    for (let y = base + 4; y <= lo + 27; y += 23 + rnd(18))
      tree(j > 0 ? rnd(9) : w - rnd(8), y, 16 + Math.floor(rnd(5)), false);
  for (let x = 10; x < w; x += 5 + rnd(17))
    for (let a of [base + 7, lo + 3])
      one([plants, flowers, plants, rock])(x, a + rnd(8));
  for (let y = base + 5; y <= lo + 10; y += 7 + rnd(9))
    for (let x of [15, w - 15]) one([plants, rock, flowers])(x + rnd(8) - 4, y);
  for (const x of [34, w - 34])
    for (let y of [base + 23, lo - 5]) {
      disk(x, y, 14, 5, "#2c594d");
      b(x - 6, y - 22, 13, 24, "#243942");
      b(x - 5, y - 21, 11, 21, "#789288");
      b(x - 5, y - 21, 5, 19, "#a8bda0");
      for (let i of [0, -22]) {
        b(x - 8, y + i - 2, 17, 5, "#28414b");
        b(x - 7, y + i - 1, 15, 2, "#abc89c");
        b(x - 6, y + i - 1, 6, 1, "#fbefc2");
      }
      for (let j = -7; j <= 7; j++)
        b(
          x - Math.floor((7 - Math.abs(j)) * 0.6),
          y - 33 + j,
          1 + Math.floor((7 - Math.abs(j)) * 0.6) * 2,
          1,
          j < 0 ? "#ffef8c" : "#fea44d",
        );
      b(x - 1, y - 38, 2, 9, "#fffadc");
      flowers(x + 4, y + 3);
      plants(x - 9, y + 3);
    }
  for (let x = -2; x < w + 24; x += 18 + rnd(10))
    tree(x, lo + 36 + rnd(13), 16 + Math.floor(rnd(8)), true);
  return c;
}
// 雾海织星 · original artwork and combat for PlayX
function createGame({ ctx: g, input, sound, motion }) {
  const tau = 2 * Math.PI,
    cos = Math.cos,
    sin = Math.sin,
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    pick = (a) => a[Math.floor(Math.random() * a.length)],
    rnd = (a, b) => a + Math.random() * (b - a);
  let W = 960,
    H = 600,
    M = 480,
    C = 300,
    port = false,
    sky,
    floor,
    meadow,
    artT = 0;
  const gold = "#ffcf78",
    milk = "#fff2c8",
    pale = "#c7d8ee",
    ink = "#0d1028",
    mint = "#75ffe0",
    coral = "#ff7668",
    muted = "#9aa8cd",
    blue = "#76cfff";
  const box = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  function line(x, y, X, Y, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  function ring(x, y, r, c, w = 2, a = 0, b = tau) {
    if (r <= 0) return;
    g.beginPath();
    g.arc(x, y, r, a, b);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
  }
  function light(x, y, r, c, p = 1) {
    g.save();
    g.globalAlpha *= p;
    let d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, c);
    d.addColorStop(1, c + "00");
    box(x - r, y - r, r * 2, r * 2, d);
    g.restore();
  }
  function star(x, y, s, c) {
    box(x - s, y - 1, 2 * s, 2, c);
    box(x - 1, y - s, 2, s * 2, c);
    if (s >= 5) box(x - 2, y - 2, 4, 4, c);
  }
  function label(
    t,
    x,
    y,
    n = 16,
    col = milk,
    a = "center",
    weight = 700,
    bg = true,
    width = W,
  ) {
    g.font =
      weight +
      " " +
      n +
      "px 'PingFang SC','Microsoft YaHei',system-ui,sans-serif";
    g.textAlign = a;
    g.textBaseline = "middle";
    if (bg) {
      g.fillStyle = "#080a20";
      g.fillText(t, x, y + 2, width);
    }
    g.fillStyle = col;
    g.fillText(t, x, y, width);
  }
  function plate(x, y, w, h, c = "#151932", b = "#79618a") {
    box(x + 5, y, w - 10, h, b);
    box(x, y + 5, w, h - 10, b);
    box(x + 2, y + 2, w - 4, h - 4, b);
    box(x + 6, y + 2, w - 12, h - 4, c);
    box(x + 2, y + 6, w - 4, h - 12, c);
    box(x + 4, y + 4, w - 8, h - 8, c);
    box(x + 7, y + 3, w - 14, 2, "#ffffff15");
    box(x + 6, y + h - 7, w - 12, 4, "#05041838");
  }
  function scenery(arena) {
    const c = document.createElement("canvas"),
      u = (c.width = W / 2),
      v = (c.height = H / 2),
      d = c.getContext("2d"),
      cx = u / 2,
      cy = v / 2;
    let seed = 3825;
    function r(n = 1) {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * n;
    }
    function b(x, y, w, h, f) {
      d.fillStyle = f;
      d.fillRect(x | 0, y | 0, Math.ceil(w), Math.ceil(h));
    }
    function oval(x, y, w, h, f) {
      for (let j = -Math.floor(h); j <= h; j++) {
        let a = Math.sqrt(Math.max(0, 1 - (j * j) / (h * h))) * w;
        b(x - a, y + j, a * 2, 1, f);
      }
    }
    function grad(y, h, ...cols) {
      let a = d.createLinearGradient(0, y, 0, y + h);
      cols.forEach((f, i) => a.addColorStop(i / (cols.length - 1), f));
      return a;
    }
    function glow(x, y, s, col) {
      let a = d.createRadialGradient(x, y, 0, x, y, s);
      a.addColorStop(0, col);
      a.addColorStop(1, col + "00");
      b(x - s, y - s, s * 2, s * 2, a);
    }
    const sea = arena ? Math.floor(v * 0.34) : Math.floor(v * 0.563);
    b(
      0,
      0,
      u,
      sea,
      grad(
        0,
        sea,
        mistStyles[1].palette[0],
        "#222260",
        "#563b91",
        "#d873a1",
        "#ffb377",
      ),
    );
    for (let i = 0; i < 2000; i++) {
      let x = r(u),
        y = r(sea);
      if (r() < 0.6) y = sea * 0.2 + sin(x / 70) * 19 + r(35) - r(35);
      b(x, y, 1, 1, pickR(["#efc2fc44", "#92dbfe55", "#fff5cc22"]));
    }
    function pickR(l) {
      return l[Math.floor(r(l.length))];
    }
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < u; i++) {
        const y =
          sea * 0.34 +
          14 * sin(i * 0.022 + 0.5 * j) +
          20 * sin(i * 0.01) +
          j * 7;
        for (let k = 0; k < 20; k++)
          b(i, y - k, 1, 1, k < 3 ? "#7d94ff0d" : "#968afe06");
      }
    for (let j = 0; j < 145; j++) {
      let x = r(u),
        y = r(sea * 0.82);
      b(x, y, 1, 1, "#ffebd6");
      if (j % 10 === 0) {
        b(x - 2, y, 5, 1, "#b4dfffaf");
        b(x, y - 2, 1, 5, "#ffedf6");
        glow(x, y, 6, "#88baff");
      }
    }
    const mx = Math.floor(u * 0.745),
      my = Math.floor(sea * 0.39),
      mr = arena ? 18 : port ? 27 : 35;
    glow(mx, my, mr * 2.65, "#ffca9b");
    oval(mx, my, mr + 2, mr + 2, "#ffe7b24a");
    oval(mx, my, mr, mr, "#ffe4a0");
    oval(mx - 2, my - 2, mr - 2, mr - 2, "#fff6cf");
    for (let i = 0; i < 46; i++) {
      let a = r(tau),
        q = r(mr * 0.85);
      oval(mx + q * cos(a), my + q * sin(a), r(3) + 1, r(2) + 1, "#ffce894c");
    }
    for (let j = 0; j < 22; j++) {
      const x = r(u + 50) - 45,
        y = sea * (0.44 + r(0.47)),
        w = 14 + r(66),
        z = 2 + r(8);
      for (let i = 0; i < 10; i++) {
        let px = x + w * r();
        oval(px, y, w * 0.21, z * r() + 2, "#7856af");
      }
      b(x - w * 0.16, y, w * 1.35, z, "#9568b5");
      b(x + w * 0.15, y + z, w, 1, "#ffada2");
      b(x - 8, y + z + 3, w * 0.7, 1, "#f8a0b5");
    }
    for (let i = 0; i < 3; i++)
      for (let x = 0; x < u; x++) {
        const f =
          sea -
          9 +
          sin(x * 0.031 + i) * 9 +
          sin(x * 0.08 + i * 2) * 3 +
          sin(x * 0.16) * 2 -
          r(3) +
          i * 4;
        b(x, f, 1, sea - f + 2, ["#83589b", "#553d84", "#392c6c"][i]);
      }
    b(
      0,
      sea,
      u,
      v - sea,
      grad(sea, v - sea, "#c679a9", "#4959a6", "#253773", "#0a1434", "#09102a"),
    );
    for (let i = 0; i < 2500; i++) {
      const x = r(u),
        y = sea + r(v - sea);
      b(
        x,
        y,
        1 + r(10),
        1,
        pickR(["#37286455", "#537edf4a", "#ffb5ba33", "#528ac95c"]),
      );
    }
    for (let i = 0; i < 180; i++) {
      const y = r((v - sea) * 0.77);
      b(
        mx + (r() - 0.5) * (10 + y * 0.6) - 6,
        sea + y,
        r(12) + 1,
        1,
        y < 33 ? "#ffdfa4bd" : "#ffa8a974",
      );
    }
    function pine(x, y, h) {
      b(x - 1, y - h, 2, h, "#130f30");
      for (let j = 0; j < h * 0.83; j++) {
        let sz = j * 0.21 * (0.56 + (j % 7) / 14);
        b(x - sz, y - h + j, sz * 2 + 1, 1, "#141837");
        if (j % 4 === 0) b(x - sz, y - h + j, sz * 0.85 + 1, 1, "#384274");
      }
    }
    function cliff(x, y, w, h) {
      for (let i = -w; i < w; i++) {
        let z = y + (i / w) ** 2 * h * 0.64 + sin(i * 0.22) * 2 + r(2);
        b(x + i, z, 1, h, pickR(["#171837", "#181839", "#222047"]));
        b(x + i, z, 1, r(5) + 1, "#4d4572");
        b(x + i, z, 1, 1, "#ad688d");
      }
      for (let i = 0; i < 15; i++) {
        let off = (r() - 0.5) * w * 1.7;
        pine(x + off, y + (off / w) ** 2 * h * 0.64 + 4, 6 + r(23));
      }
    }
    cliff(13, sea - 19, arena ? 65 : 90, 54);
    cliff(u - 22, sea - 23, 71, 55);
    function tower(x, y, s) {
      d.save();
      d.translate(x, y);
      d.scale(s, s);
      for (let i = 0; i < 53; i++) {
        const w = 7 + Math.floor(i / 13);
        b(-w, i, w * 2, 1, "#1d183b");
        b(-w + 1, i, w * 0.55, 1, "#656099");
        b(-w + 1, i, 1, 1, "#f7a8a0");
        if (i % 8 === 0) b(-w, i, w * 2, 1, "#32244f");
      }
      for (let i = 0; i < 3; i++) {
        b(-3, 7 + i * 16, 3, 6, "#f48062");
        b(-3, 7 + i * 16, 2, 4, "#ffd77a");
      }
      b(-11, -1, 22, 4, "#292044");
      b(-10, -12, 20, 11, "#1a1436");
      b(-7, -11, 14, 9, "#ff9d45");
      b(-5, -10, 8, 6, "#fff9b4");
      for (let i = -7; i <= 7; i += 6) b(i, -11, 1, 9, "#a34e51");
      for (let i = 0; i < 14; i++) {
        b(-i, -26 + i, 2 * i + 1, 1, "#37244f");
        b(-i, -26 + i, i, 1, "#c45b65");
        b(-i, -26 + i, 2, 1, "#ffa568");
      }
      b(0, -34, 1, 11, "#211437");
      b(1, -33, 10, 4, "#ff5d58");
      b(9, -31, 5, 3, "#b63755");
      glow(0, -7, 23, "#ffb047");
      b(-3, -9, 6, 5, "#fff4a7");
      d.restore();
    }
    const tx = u - (port ? 23 : 47),
      ty = sea - (arena ? 48 : 70);
    for (let i = 0; i < 110; i++)
      b(tx - i, ty - 6 - i * 0.04, 1, 2 + i * 0.11, "#ffd5842c");
    tower(tx, ty, arena ? 0.54 : 0.95);
    for (let j = 0; j < 8; j++) {
      let x = 23 + j * 5,
        y = sea - 15 - r(9);
      b(x, y, 4, 9, "#44204b");
      b(x + 1, y + 2, 1, 3, "#ffaf64");
    }
    if (!arena) {
      cliff(0, v * 0.86, u * 0.41, 120);
      cliff(u, v * 0.86, u * 0.43, 125);
    }
    const start = arena ? (port ? 77 : 51) : Math.floor(v * 0.67),
      end = arena ? v - (port ? 84 : 45) : v + 10;
    const edge = (y) =>
      arena
        ? 9 + Math.max(0, 44 - (y - start), 36 - (end - y)) * 0.93
        : Math.max(-1, u * 0.24 - (y - start) * 1.24);
    d.save();
    d.beginPath();
    for (let y = start; y < end; y++)
      d.rect(Math.round(edge(y)), y, u - 2 * Math.round(edge(y)), 1);
    d.clip();
    b(0, start, u, v, "#14182e");
    for (let y = start; y < end; y += mistStyles[1].grid[1])
      for (let x = -20; x < u; x += mistStyles[1].grid[0]) {
        let a = x + ((y - start) % 24 ? 10 : 0);
        const q =
          Math.abs(a - cx) / cx +
          Math.abs(y - (start + end) / 2) / (end - start);
        b(a, y, 20, 11, pickR(["#303059", "#353460", "#34315c", "#343460"]));
        b(a, y, 20, 1, "#56517a");
        b(a, y + 10, 20, 1, "#232348");
        b(a, y, 1, 11, "#454071");
        for (let k = 0; k < 5; k++)
          b(a + r(17), y + r(10), r(3), 1, "#68649855");
        if (r() < 0.2) {
          b(a + 5, y, 1, 3, "#191a3a");
          b(a + 6, y + 3, 3, 1, "#191a3a");
        }
        b(a, y, 20, 11, "rgba(7,9,36," + Math.min(0.6, q * 0.3) + ")");
      }
    const oy = arena ? (start + end) / 2 : start + 9;
    for (let k of [30, 32, 43, 65, 68, 100])
      for (let i = 0; i < 600; i++) {
        const a = (i / 600) * tau;
        b(
          cx + cos(a) * k * 1.45,
          oy + sin(a) * k * 0.71,
          1,
          1,
          k === 65 ? "#9b789887" : "#8078b552",
        );
      }
    for (let i = 0; i < 8; i++) {
      let a = (tau * i) / 8;
      for (let j = 0; j < 64; j++) {
        const t = j / 64,
          x = cos(a) * 65 + (cos(a + Math.PI * 0.75) * 65 - cos(a) * 65) * t,
          y = sin(a) * 65 + (sin(a + Math.PI * 0.75) * 65 - sin(a) * 65) * t;
        b(cx + x * 1.45, oy + y * 0.71, 1, 1, "#8175946e");
      }
    }
    for (let y = start; y < end; y++) {
      for (let s of [-1, 1]) {
        const x = s < 0 ? edge(y) : u - edge(y) - 5;
        b(x, y, 5, 1, "#695375");
        b(x + 1, y, 2, 1, "#c98871");
        if (y % 16 < 2) b(x, y, 5, 1, "#302445");
      }
    }
    for (let y of [start, end - 4]) {
      b(0, y, u, 4, "#51436b");
      b(0, y, u, 1, "#bd7774");
      b(0, y + 2, u, 1, "#d99d75");
    }
    d.restore();
    if (arena)
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? u - 32 : 32,
          y = i < 2 ? start + 17 : end - 9;
        b(x - 8, y, 16, 4, "#100e27");
        b(x - 6, y - 14, 12, 14, "#494067");
        b(x - 3, y - 11, 4, 10, "#807090");
        b(x - 7, y - 16, 14, 4, "#17122b");
        b(x - 6, y - 17, 12, 2, "#d08756");
        glow(x, y - 18, 24, "#ff7b36");
        b(x - 3, y - 23, 6, 6, "#ff8139");
        b(x - 2, y - 26, 4, 7, "#ffdf6d");
        b(x - 1, y - 22, 2, 5, "#fffbd5");
      }
    return c;
  }

  const palette = {
    k: "#100e26",
    n: "#282452",
    b: "#433e86",
    v: "#7769c4",
    l: "#baafff",
    t: "#41b9bd",
    a: "#77ffe0",
    w: "#fff5d3",
    g: "#ffcf6c",
    o: "#ea7435",
    r: "#bc3844",
    p: "#ff7095",
    d: "#682959",
    f: "#435694",
    i: "#84c8ff",
  };
  const pix = {
    weaver: [
      "..........kkk.....",
      "........kkoogk....",
      ".......kogggok....",
      "......kogwwgrk....",
      ".....kgrkkkrgk....",
      "....korkvvlkrk....",
      "...kgrkvlllvbkk...",
      "..kgokvlbbbbvvbk..",
      "..kokvbnnnnnbbvk..",
      ".krkvnnkkkkknnbvk.",
      ".kkvbnkkkaakkknbk.",
      "..kbkkkaakkkaakkk.",
      "..knkkkwwkkkwwkk..",
      "...kbkkkkkkkkkk...",
      "....kroggggoork...",
      "...kngorrrroobkk..",
      "..kvnbokrkgkbnvvk.",
      "..klbkgkotgokbalk.",
      "...kkvbkgggkbkkk..",
      "....klbntatnbvk...",
      "...klvbntatnbvlk..",
      "..kvbnkngggnknbvk.",
      "..kkkkkkkkkkkkkkk.",
    ],
    blob: [
      "..kk...kk..",
      "..krkkkrk..",
      ".krpopopk..",
      ".kppgppoork",
      "kprrrrrrrrk",
      "krkkkrrkkkrk",
      "krrgkrrkgkrk",
      "kddrrgrrddk",
      ".kdddddddk.",
      "..kkk.kkk..",
    ],
    bat: [
      "k..........k",
      "kvk..kk..kvk",
      "klvkkvvkkvlk",
      "kbbvvvvvvbbk",
      ".kbnrnnrnbk.",
      "..kblgglbk..",
      "...knbbnk...",
      "....kppk....",
      ".....kk.....",
    ],
    mask: [
      "...k...k...",
      "..kgk.kgk..",
      ".kvgggggvk.",
      "kblwwgwwlbk",
      "kvwkwwwkwvk",
      ".kwrk. krwk.".replace(" ", ""),
      ".kllkkkllk.",
      "..kbvgvbk..",
      "..kbnwnbk..",
      ".kvnngnnvk.",
      "kbnkk. kknbk".replace(" ", ""),
      "kk.......kk",
    ],
    scribe: [
      ".....g.....",
      "....gkg....",
      "...gkpk g...".replace(" ", ""),
      "..kgvvvgk..",
      ".kvlllllvk.",
      "kvvnnpnnvvk",
      "kbnnpgp nnbk".replace(" ", ""),
      "knnkkwkknnk",
      ".knnkpknnk.",
      "..kbbpbbk..",
      "..kvngnvk..",
      ".kvnngnnvk.",
      "kblkbpbklbk",
      "kk.klnlk.kk",
      "...kk.kk...",
    ],
    boss: [
      "..kk...........kk..",
      "..kgk....k....kgk..",
      "..kowk..kgk..kwok..",
      "..kgobkkgwgkkbogk..",
      ".kkrovgwwwwwgvor kk.".replace(" ", ""),
      ".krdvllvvgvvllvdrk.",
      "kdbvvbbnngnnbbvvbdk",
      "kbvbbnnkpwpknnbbv bk".replace(" ", ""),
      "klbnnkkprwrpkknnblk",
      "kvnkkknnpppnnkkknvk",
      "kbnkgwgkkkkkgwgknbk",
      ".knnrooookoo oronnk.".replace(" ", ""),
      "..kbnkkngggnkknbk..",
      ".kgvnnkbprpbknnvgk.",
      "kgllvbkgwwwgkbvllgk",
      "krggoknnpwpnnkoggrk",
      ".krrknbgnpngbnkrrk.",
      "..kkvbknngnnkbvkk..",
      ".kvvkk.klplk.kkvvk.",
      "kkk....kkgkk....kkk",
    ],
  };
  const images = {};
  function sprite(id, x, y, s, tint = false) {
    const rows = pix[id],
      key = id + (tint ? "-white" : "");
    if (!images[key]) {
      const a = (images[key] = document.createElement("canvas"));
      a.width = Math.max(...rows.map((row) => row.length));
      a.height = rows.length;
      let c = a.getContext("2d");
      rows.forEach((row, j) =>
        [...row].forEach((z, i) => {
          if (palette[z]) {
            c.fillStyle = tint ? milk : palette[z];
            c.fillRect(i, j, 1, 1);
          }
        }),
      );
    }
    let a = images[key];
    g.drawImage(
      a,
      Math.floor(x - (a.width * s) / 2),
      Math.floor(y - (a.height * s) / 2),
      a.width * s,
      a.height * s,
    );
  }
  function shadow(x, y, w) {
    box(x - w * 0.45, y - 3, w * 0.9, 6, "#07091d88");
    box(x - w * 0.33, y - 5, w * 0.66, 10, "#07091d65");
  }
  function hero(x, y, s, t, moving = false, flip = false) {
    shadow(x, y + s * 12, s * 16);
    const a = y + Math.floor(s * 0.5 * sin(t * 4)),
      bob = moving ? cos(t * 17) * s : s * 0.15;
    g.save();
    g.translate(x, a);
    if (flip) g.scale(-1, 1);
    for (let j = 0; j < 2; j++) {
      const dx = (j ? 1 : -1) * 3 * s,
        dy = 10 * s + (j ? bob : -bob);
      box(dx - s * 2, dy, 4 * s, 3 * s, ink);
      box(dx - s, dy, s * 2, s * 1.5, "#bc674a");
    }
    for (let j = 17; j > 0; j--) {
      const dy = s * (3 - j * 0.16 + sin(j * 0.52 - t * 6) * 1.1);
      box(-(5 + j) * s, dy - s, s, s * 4, "#321434");
      box(-(5 + j) * s, dy, s, s * 2, j < 12 ? "#ef503f" : "#ff8842");
      box(-(5 + j) * s, dy, s, s * 0.55, gold);
    }
    sprite("weaver", 0, 0, s);
    box(8 * s, -3 * s, s * 1.8, 14 * s, ink);
    box(8.5 * s, -3 * s, 0.65 * s, 13 * s, "#e98c4d");
    const ox = s * 9,
      oy = -s * 4 + Math.floor(sin(t * 5) * s * 0.6);
    light(ox, oy, s * 7, "#ff9c46", 0.8);
    box(ox - 2 * s, oy - 2 * s, 4 * s, 4 * s, ink);
    box(ox - 1 * s, oy - 3 * s, s * 2, s * 6, "#ed924c");
    box(ox - 1.5 * s, oy - 1.5 * s, s * 3, s * 3, gold);
    star(ox, oy, s * 2, milk);
    g.restore();
  }
  function monster(e, t) {
    const { x, y, type: k } = e,
      s = k === 4 ? 4 : k === 3 ? 3 : 3;
    let p = y + sin(t * 5 + e.id) * 3;
    shadow(x, y + e.r * 0.87, e.r * 2.2);
    if (k === 1 || k === 4) {
      for (let j of [-1, 1]) {
        g.save();
        g.translate(x + j * s * 3, p);
        g.scale(j, 1);
        g.rotate(sin(t * (k === 4 ? 4 : 13)) * 0.55);
        for (let i = 0; i < 7; i++) {
          const h = 3 + (6 - i) * 0.9;
          box(s * i, -s * (4 + i * 0.55), s + 1, s * h, ink);
          box(
            s * i,
            -s * (3 + i * 0.55),
            s + 1,
            s * (h - 2),
            k === 1 ? "#8971ec" : "#c34569",
          );
          box(s * i, -s * (3 + i * 0.55), s + 1, s, "#ffac91");
        }
        g.restore();
      }
    }
    if (k === 3 || k === 4) {
      light(x, p, e.r * 1.8, "#be3b94", 0.65);
      ring(x, p, 1.08 * e.r, "#f188b4", 1.5);
      for (let j = 0; j < 4; j++)
        star(
          x + cos(t + (j * tau) / 4) * e.r * 1.14,
          p + sin(t + (j * tau) / 4) * e.r * 1.14,
          4,
          gold,
        );
    }
    sprite(["blob", "bat", "mask", "scribe", "boss"][k], x, p, s, e.flash > 0);
    if (e.ice > 0) ring(x, y, e.r, blue);
    if (e.fire > 0) star(x, y - e.r, 6, "#ff883b");
    if (e.hp < e.max && k !== 4) {
      box(x - 14, y - e.r - 8, 28, 4, ink);
      box(x - 14, y - e.r - 8, Math.max(0, e.hp / e.max) * 28, 3, coral);
    }
  }
  const langKey = "mistweaver.lang";
  const preferred = globalThis.location?.hash?.match(/^#(zh|en)$/)?.[1];
  function preferredLanguage() {
    if (preferred) return preferred;
    try {
      const pinned = localStorage.getItem(langKey);
      if (["zh", "en"].includes(pinned)) return pinned;
    } catch {}
    return /^zh/i.test(globalThis.navigator?.language || "") ? "zh" : "en";
  }
  let cn = preferredLanguage() === "zh";
  const say = (zh, en) => (cn ? zh : en);
  const names = () =>
    say(
      [
        ["炎", "霜", "雷", "星"],
        ["矢", "扇", "环", "陨"],
        ["裂变", "穿透", "回响", "汲取"],
      ],
      [
        ["Fire", "Frost", "Volt", "Star"],
        ["Bolt", "Fan", "Ring", "Meteor"],
        ["Burst", "Pierce", "Echo", "Drain"],
      ],
    );
  const descriptions = () =>
    say(
      [
        ["灼烧 2 秒", "减速 60%", "连锁邻敌", "牵引敌群"],
        ["高速重击", "扇形五发", "周身十二发", "落点爆炸"],
        ["命中时溅射", "穿过多个目标", "延迟再施放", "每击杀 6 次回复"],
      ],
      [
        ["Burn 2s", "Slow 60%", "Chain hit", "Pull foes"],
        ["Fast strike", "5 shots", "12 shots", "Area blast"],
        ["Splash hit", "Hit up to 5", "Cast again", "+5 HP / 6 kills"],
      ],
    );
  const hint = () =>
    say(
      "按回车开始，WASD 移动，E 编织，Q 切换，空格闪避，P 暂停",
      "Enter to start. WASD to move, E to weave, Q to swap, Space to dash, P to pause.",
    );
  const keeperName = () => say("无名守灯人", "Keeper");
  const loadoutName = (i) => (i ? say("乙", "B") : say("甲", "A"));
  const categories = () =>
    say(["元素", "形态", "附咒"], ["Element", "Shape", "Mod"]);
  function switchLanguage() {
    const anonymous = vault.user === keeperName();
    cn = !cn;
    perks = makePerks();
    if (anonymous) vault.user = keeperName();
    banner = null;
    leftToast = 0;
    document.documentElement.lang = say("zh-CN", "en");
    document.title = say("雾海织星", "Mistweaver");
    g.canvas.setAttribute("aria-label", document.title + " · " + hint());
    try {
      localStorage.setItem(langKey, say("zh", "en"));
    } catch {}
  }
  const colors = ["#ff8050", "#81e6ff", "#d297ff", "#72f2bd"];
  const icons = [
    [
      ".....x.",
      "...xx..",
      "..xxx.x",
      "x.xxxxx",
      "xxxxwxx",
      ".xxwwx.",
      "..xxx..",
    ],
    [
      "x..x..x",
      ".x.x.x.",
      "..xxx..",
      "xxxwxxx",
      "..xxx..",
      ".x.x.x.",
      "x..x..x",
    ],
    [
      "....xxx",
      "...xxx.",
      "..xxx..",
      ".xxwxx.",
      "...xx..",
      "..xx...",
      "..x....",
    ],
    [
      "...x...",
      "..xxx..",
      ".xxwxx.",
      "xxwwwxx",
      ".xxwxx.",
      "..xxx..",
      "...x...",
    ],
    [
      ".....xx",
      "....xxx",
      "...x.xx",
      "..x....",
      ".x.....",
      "xxx....",
      "xx.....",
    ],
    [
      "x..x..x",
      "xx.x.xx",
      ".x.x.x.",
      ".x.w.x.",
      "..x.x..",
      "...x...",
      "...x...",
    ],
    [
      "..xxx..",
      ".x...x.",
      "x.....x",
      "x..w..x",
      "x.....x",
      ".x...x.",
      "..xxx..",
    ],
    [
      "....x.x",
      "..x..xx",
      "..x.xx.",
      ".xxx...",
      "xxwxx..",
      "xxxxx..",
      ".xxx...",
    ],
    [
      "x..x..x",
      ".x.x.x.",
      ".......",
      "xx.w.xx",
      ".......",
      ".x.x.x.",
      "x..x..x",
    ],
    [
      "...x...",
      "..xxx..",
      ".x.x.x.",
      "...w...",
      "..xxx..",
      ".x.x.x.",
      "...x...",
    ],
    [
      "..xxxx.",
      ".x....x",
      "x.xxx.x",
      "x.x.w.x",
      "x..xx.x",
      ".x...x.",
      "..xxx..",
    ],
    [
      ".xx.xx.",
      "xxxxxxx",
      "xxxxwxx",
      ".xxxxx.",
      "..xxx..",
      "...x...",
      ".......",
    ],
  ];
  function rune(j, k, x, y, s, color) {
    const col = color || (j === 0 ? colors[k] : j === 1 ? gold : mint);
    icons[j * 4 + k].forEach((row, i) =>
      [...row].forEach((v, a) => {
        if (v !== ".")
          box(
            x + (a - 3.5) * s,
            y + (i - 3.5) * s,
            s,
            s,
            v === "w" ? milk : col,
          );
      }),
    );
  }
  function crystal(x, y, s, c) {
    for (let i = -s; i <= s; i += 2)
      box(
        x - (s - Math.abs(i)) * 0.68,
        y + i,
        (s - Math.abs(i)) * 1.36 + 1,
        2,
        i > 0 ? c : milk,
      );
  }

  // One spell interpreter for the keeper and the enemy. Shapes, elements and modifiers compose.
  const title = say("雾海织星", "Mistweaver"),
    saveKey = "mistweaver.v1",
    kOf = (a) => a.join(""),
    spellName = (a) =>
      names()[0][a[0]] +
      say("", " ") +
      names()[1][a[1]] +
      " · " +
      names()[2][a[2]];
  let vault = { user: keeperName(), pages: {}, best: 0, mute: false },
    persistent = true;
  const valid = (k) => /^[0-3]{3}$/.test(k);
  const clean = (s) =>
    Array.from(
      String(s)
        .trim()
        .replace(/[<>\x00-\x1f|]/g, ""),
    )
      .slice(0, 8)
      .join("");
  try {
    const d = JSON.parse(localStorage.getItem(saveKey));
    if (d?.user) {
      vault.user = d.defaultName ? keeperName() : clean(d.user);
      vault.mute = !!d.mute;
      vault.best = Number(d.best) || 0;
      for (const [k, v] of Object.entries(d.pages))
        if (valid(k) && typeof v === "string") vault.pages[k] = clean(v);
    }
  } catch {
    persistent = false;
  }
  function save() {
    try {
      localStorage.setItem(
        saveKey,
        JSON.stringify({ ...vault, defaultName: vault.user === keeperName() }),
      );
    } catch {
      persistent = false;
    }
  }
  const sfx = (n) => {
    if (!vault.mute) sound(n);
  };
  let state = "home",
    prev = "home",
    page = 0,
    chosen = null,
    editSlot = 0,
    recipe,
    buttons = [],
    stick = null,
    hop = { x: 1, y: 0 },
    toast = "",
    leftToast = 0;
  let P,
    F,
    shots,
    fx,
    words,
    ghosts,
    wave,
    points,
    total,
    timer,
    spawnT,
    count,
    serial,
    repeat,
    lastKey,
    thief,
    held,
    slot,
    loadout,
    skills,
    offers,
    clearT,
    inv,
    cool,
    shiver,
    casts,
    steals,
    newCount,
    killDrain,
    dayTime,
    revive;
  const msg = (s, t = 2) => {
    toast = s;
    leftToast = t;
  };
  const top = () => (port ? 175 : 120),
    bottom = () => H - (port ? 187 : 110);
  function fitPos(p) {
    p.y = clamp(p.y, top(), bottom());
    let edge = 42 + Math.max(0, 68 - (p.y - top()), 60 - (bottom() - p.y));
    p.x = clamp(p.x, edge, W - edge);
  }
  function layout(w, h) {
    const was = W,
      hh = H;
    port = w / h < 1.13;
    W = port ? 540 : 960;
    H = port
      ? Math.max(780, Math.min(1060, Math.round(((h / w) * 540) / 2) * 2))
      : 600;
    M = W / 2;
    C = H / 2;
    if (was !== W || hh !== H || !sky) {
      sky = scenery(false);
      floor = scenery(true);
      meadow = garden(W, H, port);
      if (P) {
        for (const p of [P, ...F, ...shots, ...ghosts, ...fx, ...words]) {
          p.x *= W / was;
          p.y *= H / hh;
          if (p === P || F.includes(p)) fitPos(p);
        }
      }
    }
    return { width: W, height: H };
  }
  function discover(a) {
    let k = kOf(a);
    if (!vault.pages[k]) {
      vault.pages[k] = vault.user;
      save();
      newCount++;
      msg(
        say("初刻  ✦  ", "New spell  ✦  ") +
          spellName(a) +
          "   /   " +
          vault.user,
      );
      sfx("win");
    }
  }
  function start() {
    P = {
      x: M,
      y: C,
      hp: 100,
      max: 100,
      spa: 1,
      power: 1,
      speed: 185,
      shield: 0,
      dash: 0,
      dir: 1,
      regen: 0,
      ward: 0,
      shatter: 1,
      cd: 2.4,
    };
    wave = 1;
    points = 0;
    total = 0;
    serial = 0;
    slot = 0;
    skills = [];
    casts = 0;
    steals = 0;
    newCount = 0;
    killDrain = 0;
    revive = 0;
    loadout = [
      [0, 1, 0],
      [1, 2, 1],
    ];
    hop = { x: 1, y: 0 };
    begin();
    sfx("book");
  }
  function begin() {
    state = "fight";
    F = [];
    shots = [];
    fx = [];
    words = [];
    ghosts = [];
    thief = null;
    repeat = 0;
    held = 0;
    lastKey = "";
    timer = 0;
    spawnT = 1;
    count = 0;
    inv = 0.9;
    cool = 0.25;
    shiver = 0;
    clearT = 0;
    stick = null;
    dayTime = 16 + Math.min(8, wave * 1.4);
    P.x = M;
    P.y = C;
    P.dash = 0;
    for (let i = 0; i < 7 + Math.min(5, wave); i++)
      spawn(
        (i * tau) / (7 + Math.min(5, wave)) + wave,
        i === 0 ? 3 : wave > 1 && i % 3 === 0 ? 2 : i % 2,
      );
    if (wave % 5 === 0) spawn(-Math.PI / 2, 4);
    msg(
      wave % 5 === 0
        ? say(
            "首领 · 夺光者   击破它的抄咒法阵",
            "Boss · Break the Light Thief's ward",
          )
        : wave === 1
          ? say(
              "移动躲避，自动施法   ·   点符文可暂停编织",
              "Auto-cast is on. Move to dodge. Tap a rune to weave.",
            )
          : say("第 ", "Wave ") +
            wave +
            say(" 潮   ·   ", "  ·  ") +
            [
              say("雾屿", "Fogbound Isle"),
              say("潮汐", "Rising Tide"),
              say("陨星", "Starfall"),
              say("蚀月", "Eclipse"),
              say("风暴", "Tempest"),
            ][(wave - 1) % 5],
      3,
    );
  }
  function spawn(a, k) {
    const e = {
      x: M + cos(a) * (M - 42),
      y: C + sin(a) * (bottom() - top()) * 0.5,
      type: k,
      id: serial++,
      r: [14, 14, 16, 19, 39][k],
      age: 0,
      cd: rnd(1.6, 3.4),
      flash: 0,
      ice: 0,
      fire: 0,
      push: 0,
      cast: 0,
    };
    fitPos(e);
    if (dist(e, P) < 132) {
      e.x = W - e.x;
      e.y = H - e.y;
      fitPos(e);
    }
    e.max = e.hp = [24, 17, 58, 68, 535][k] * (1 + (wave - 1) * 0.16);
    e.speed = [37, 61, 32, 27, 26][k] + Math.min(50, wave * 2.3);
    F.push(e);
  }
  function particles(x, y, col, n = 8, v = 92) {
    if (motion) n = 2;
    for (let i = 0; i < n && fx.length < 300; i++) {
      let a = rnd(0, tau),
        s = rnd(0.2, 1) * v;
      fx.push({
        x,
        y,
        dx: cos(a) * s,
        dy: sin(a) * s,
        col,
        life: rnd(0.15, 0.48),
        r: Math.random() > 0.6 ? 4 : 2,
      });
    }
  }
  function pulse(x, y, col, r) {
    fx.push({ x, y, dx: 0, dy: 0, col, life: 0.32, r, ring: true });
  }
  function floater(x, y, txt, col) {
    words.push({ x, y, txt, col, life: 0.69 });
  }
  function regain(n) {
    const d = Math.min(P.max - P.hp, n);
    if (d > 0) {
      P.hp += d;
      floater(P.x, P.y - 30, "+" + d, mint);
    }
  }
  function dash() {
    if (P.dash > 0) return;
    let offset = direction();
    if (!offset.x && !offset.y) offset = hop;
    for (let j = 0; j < 8; j++) {
      ghosts.push({ x: P.x, y: P.y, life: 0.32 - j * 0.026, face: P.dir });
      P.x += offset.x * 16;
      P.y += offset.y * 16;
      fitPos(P);
    }
    inv = 0.43;
    P.dash = P.cd;
    pulse(P.x, P.y, mint, 49);
    sfx("storm");
  }
  function hurt(n, a) {
    if (inv > 0 || state !== "fight") return;
    let v = Math.max(1, Math.round(n - P.ward));
    P.hp -= v;
    inv = 1.28;
    shiver = 0.2;
    P.x += cos(a) * 19;
    P.y += sin(a) * 19;
    fitPos(P);
    floater(P.x, P.y - 27, "−" + v, coral);
    particles(P.x, P.y, coral, 15);
    sfx("hurt");
    if (P.hp <= 0) {
      if (revive) {
        revive = 0;
        P.hp = Math.floor(P.max * 0.5);
        inv = 2.4;
        msg(
          say(
            "余烬复燃   ·   重获半数生命",
            "Rekindled  ·  Restored half your HP",
          ),
        );
        return;
      }
      P.hp = 0;
      state = "dead";
      record();
      stick = null;
      leftToast = 0;
    }
  }
  function record() {
    vault.best = Math.max(vault.best, wave);
    save();
  }
  function attack(e, dmg, a, aux = false) {
    if (e.hp <= 0) return;
    let [el, sh, mod] = a,
      mult = e === thief && kOf(a) === kOf(e.stolen) ? 0.35 : 1;
    if (!aux && ((el === 0 && e.ice > 0) || (el === 1 && e.fire > 0))) {
      mult *= 1.9 * P.shatter;
      e.fire = e.ice = 0;
      pulse(e.x, e.y, milk, 39);
      floater(e.x, e.y - 14, say("碎冰", "Shatter"), milk);
    }
    const d = Math.max(1, Math.round(dmg * mult));
    e.hp -= d;
    e.flash = 0.075;
    if (!aux) {
      floater(e.x, e.y - 20, "" + d, colors[el]);
      particles(e.x, e.y, colors[el], 5);
      if (el === 0) {
        if (e.fire <= 0) e.fireAt = 0.32;
        e.fire = 2;
      }
      if (el === 1) e.ice = 2;
      if (el === 2) {
        let z = F.filter((f) => f !== e && f.hp > 0 && dist(f, e) < 147).sort(
          (p, q) => dist(p, e) - dist(q, e),
        )[0];
        if (z) {
          fx.push({
            x: e.x,
            y: e.y,
            dx: 0,
            dy: 0,
            end: z,
            life: 0.21,
            col: colors[2],
          });
          attack(z, d * 0.75, a, true);
        }
      }
      if (el === 3) {
        for (let z of F)
          if (z !== e && dist(e, z) < 153) {
            let r = angle(z, e);
            z.x += cos(r) * 27;
            z.y += sin(r) * 27;
            fitPos(z);
          }
        pulse(e.x, e.y, mint, 70);
      }
      if (mod === 0) {
        pulse(e.x, e.y, colors[el], 58);
        for (let z of F)
          if (z !== e && dist(e, z) < 59) attack(z, d * 0.49, a, true);
      }
    }
    if (e.hp <= 0) {
      points += e.type === 4 ? 400 : e.type === 3 ? 45 : 15;
      total++;
      particles(e.x, e.y, colors[el], 16, 150);
      if (mod === 3 && ++killDrain % 6 === 0) regain(5);
      if (P.regen && total % 8 === 0) regain(P.regen);
      if (e === thief) {
        thief = null;
        repeat = 0;
        msg(
          say(
            "抄咒者已击破  ·  反制解除",
            "Scribe defeated  ·  Resistance gone",
          ),
          1.35,
        );
        sfx("win");
      }
    }
  }
  function volley(origin, target, a, red = false, copy = false) {
    const [el, sh, mod] = a,
      dir = angle(origin, target),
      q = [1, 5, 12, 1][sh],
      speed = red ? 130 : sh === 0 ? 487 : 336,
      base = red
        ? 8 + Math.min(wave, 12)
        : [42, 18, 22, 45][sh] *
          P.power *
          (mod === 2 ? 0.78 : 1) *
          (mod === 1 ? 1.12 : 1);
    if (mod === 2 && !copy)
      shots.push({
        x: origin.x,
        y: origin.y,
        delay: 0.24,
        echo: true,
        a,
        red,
        target: { x: target.x, y: target.y },
        life: 1,
      });
    for (let i = 0; i < q; i++) {
      const theta =
        dir + (sh === 1 ? (i - 2) * 0.205 : sh === 2 ? (i * tau) / q : 0);
      shots.push({
        x: sh === 3 ? target.x : origin.x,
        y: sh === 3 ? target.y : origin.y,
        dx: cos(theta) * speed,
        dy: sin(theta) * speed,
        theta,
        red,
        a,
        d: base,
        life: sh === 3 ? (red ? 0.96 : 0.35) : red ? 4 : 1.85,
        hit: [],
        r: sh === 3 ? 76 : sh === 0 ? 9 : 6,
        pierce: mod === 1 ? 5 : 1,
        meteor: sh === 3,
      });
    }
  }
  function cast() {
    const a = loadout[slot],
      target =
        thief && kOf(thief.stolen) !== kOf(a) && dist(P, thief) < 268
          ? thief
          : F.filter((f) => f.hp > 0).sort(
              (b, c) => dist(b, P) - dist(c, P),
            )[0];
    if (!target) return;
    casts++;
    discover(a);
    volley(P, target, a);
    cool = [0.45, 0.65, 0.75, 0.86][a[1]] / P.spa;
    if (casts % 2 === 1) sfx("storm");
    pulse(P.x, P.y + 12, colors[a[0]], 31);
    if (!thief) {
      if (lastKey !== kOf(a)) {
        lastKey = kOf(a);
        repeat = 0;
      }
      repeat++;
      if (repeat >= 6) {
        const list = F.filter((e) => e.hp > 0).sort(
          (x, y) => y.type - x.type || y.hp - x.hp,
        );
        thief = list[0];
        thief.stolen = a.slice();
        thief.cd = 0.94;
        steals++;
        thief.hp += 28 * wave;
        thief.max += 28 * wave;
        msg(
          say("敌人学会了", "Copied ") +
            spellName(a) +
            say("   ·   切换法术破防", "  ·  Swap spells now"),
          2.4,
        );
        sfx("cast");
        pulse(thief.x, thief.y, coral, 74);
      }
    }
  }
  function updateShots(dt) {
    const list = shots;
    shots = [];
    for (let p of list) {
      p.life -= dt;
      if (p.echo) {
        if ((p.delay -= dt) <= 0) volley(p, p.target, p.a, p.red, true);
        else shots.push(p);
        continue;
      }
      const col = p.red ? coral : colors[p.a[0]];
      if (p.meteor) {
        if (p.life <= 0) {
          pulse(p.x, p.y, col, p.r);
          particles(p.x, p.y, col, 21, 175);
          if (p.red) {
            if (dist(P, p) < p.r) hurt(p.d, angle(p, P));
          } else
            for (let z of F)
              if (dist(z, p) < p.r + z.r)
                attack(z, p.d * (p.a[2] === 1 ? 1.35 : 1), p.a);
        } else shots.push(p);
        continue;
      }
      p.x += dt * p.dx;
      p.y += dt * p.dy;
      if (p.red) {
        if (dist(P, p) < 13 + p.r) {
          if (inv <= 0) {
            if (p.a[0] === 1) held = 0.75;
            if (p.a[0] === 3) {
              P.x -= cos(p.theta) * 55;
              P.y -= sin(p.theta) * 55;
              fitPos(P);
            }
            if (p.a[2] === 3 && thief)
              thief.hp = Math.min(thief.max, thief.hp + 8);
          }
          hurt(p.d + (p.a[0] === 0 ? 2 : 0), p.theta);
          if (p.a[2] === 0) pulse(p.x, p.y, coral, 46);
          continue;
        }
      } else
        for (const z of F) {
          if (z.hp <= 0 || p.hit.includes(z.id) || dist(z, p) > z.r + p.r)
            continue;
          p.hit.push(z.id);
          attack(z, p.d, p.a);
          if (--p.pierce <= 0) break;
        }
      if (
        p.pierce > 0 &&
        p.life > 0 &&
        p.x > -12 &&
        p.x < W + 12 &&
        p.y > top() - 60 &&
        p.y < bottom() + 57
      )
        shots.push(p);
    }
  }
  const makePerks = () => [
    [
      say("烈日镜", "Sun Mirror"),
      say("法术伤害 +28%", "+28% spell damage"),
      () => (P.power *= 1.28),
    ],
    [
      say("潮汐钟", "Tide Clock"),
      say("施法速度 +22%", "+22% cast speed"),
      () => (P.spa = Math.min(3, P.spa * 1.22)),
    ],
    [
      say("永夜灯", "Nightlight"),
      say("生命上限 +25，回复 35", "+25 max HP, heal 35"),
      () => {
        P.max += 25;
        regain(35);
      },
    ],
    [
      say("风行靴", "Wind Boots"),
      say("移速 +18%，闪避更快", "+18% speed, faster dash"),
      () => {
        P.speed = Math.min(360, P.speed * 1.18);
        P.cd = Math.max(0.9, P.cd * 0.78);
      },
    ],
    [
      say("白鲸甲", "Whale Plate"),
      say("每次受伤减少 3 点", "Take 3 less damage"),
      () => (P.ward += 3),
    ],
    [
      say("虹吸壶", "Siphon"),
      say("每消灭 8 敌回复 4 点", "Heal 4 HP per 8 kills"),
      () => (P.regen += 4),
    ],
    [
      say("沸雪晶", "Icefire Gem"),
      say("冰火交替伤害 +80%", "+80% shatter damage"),
      () => (P.shatter *= 1.8),
    ],
    [
      say("不熄芯", "Ember Wick"),
      say("倒下时回半血一次", "Revive once at half HP"),
      () => (revive = 1),
    ],
  ];
  let perks = makePerks();
  function loot() {
    record();
    state = "loot";
    stick = null;
    leftToast = 0;
    offers = [];
    let choices = perks
      .map((_, i) => i)
      .filter(
        (i) =>
          !(
            (i === 7 && revive) ||
            (i === 1 && P.spa >= 3) ||
            (i === 4 && P.ward >= 9) ||
            (i === 3 && P.speed >= 360)
          ),
      );
    while (offers.length < 3)
      offers.push(
        choices.splice(Math.floor(Math.random() * choices.length), 1)[0],
      );
    sfx("win");
  }
  function choose(i) {
    skills.push(offers[i]);
    perks[offers[i]][2]();
    regain(10);
    wave++;
    begin();
  }
  function direction() {
    let x = +key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft"),
      y = +key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
    if (stick) {
      x = stick.dx;
      y = stick.dy;
    }
    let m = Math.hypot(x, y) || 1;
    return { x: x / m, y: y / m };
  }
  const key = (a, b) => input.keys.has(a) || input.keys.has(b);
  function tick(dt) {
    artT += dt;
    leftToast -= dt;
    if (state !== "fight") return;
    timer += dt;
    cool -= dt;
    inv -= dt;
    P.dash -= dt;
    held -= dt;
    shiver -= dt;
    let v = direction();
    P.walk = !!(v.x || v.y);
    if (P.walk) {
      hop = v;
      if (v.x) P.dir = Math.sign(v.x);
      P.x += v.x * P.speed * (held > 0 ? 0.45 : 1) * dt;
      P.y += v.y * P.speed * (held > 0 ? 0.45 : 1) * dt;
      fitPos(P);
    }
    if (timer < dayTime && (spawnT -= dt) <= 0) {
      spawnT = Math.max(0.45, 1.15 - wave * 0.07);
      for (
        let n = 0;
        n < Math.min(5, 1 + Math.floor(wave / 3) + (count % 3 === 0 ? 1 : 0)) &&
        F.length < 52;
        n++
      ) {
        let k =
          count % 8 === 5
            ? 3
            : wave >= 2 && Math.random() < 0.24
              ? 2
              : Math.random() < 0.37
                ? 1
                : 0;
        spawn(rnd(0, tau), k);
        count++;
      }
    }
    for (let e of F) {
      e.age += dt;
      e.cd -= dt;
      e.ice -= dt;
      e.fire -= dt;
      e.flash -= dt;
      if (e.fire > 0 && (e.fireAt -= dt) <= 0) {
        attack(e, 4 * P.power, [0, 0, 0], true);
        e.fireAt = 0.4;
      }
      if (e.hp <= 0) continue;
      const a = angle(e, P),
        D = dist(e, P),
        step = e.speed * (e.ice > 0 ? 0.4 : 1) * dt,
        aim = e === thief || e.type >= 3;
      if (!aim || D > 188) {
        const turn = e.type === 1 ? 0.56 * sin(e.age * 5) : 0;
        e.x += cos(a + turn) * step;
        e.y += sin(a + turn) * step;
      }
      if (aim && e.cd <= 0) {
        const red =
          e === thief ? e.stolen : e.type === 4 ? [0, 2, 0] : [2, 0, 0];
        volley(e, P, red, true);
        pulse(e.x, e.y, coral, e.r + 13);
        e.cd = e === thief ? 2 : e.type === 4 ? 2.25 : 3.3;
        if (e.type === 4) volley(e, P, [0, 3, 0], true);
      }
      if (D < e.r + 12) {
        hurt(e.type === 4 ? 22 : 11 + wave * 0.8, a);
        e.x -= cos(a) * 21;
        e.y -= sin(a) * 21;
      }
      for (let f of F)
        if (e.id > f.id) {
          let d = dist(e, f),
            q = (e.r + f.r - d) * 0.12;
          if (q > 0) {
            const u = angle(e, f);
            e.x -= cos(u) * q;
            e.y -= sin(u) * q;
            f.x += cos(u) * q;
            f.y += sin(u) * q;
          }
        }
      fitPos(e);
    }
    if (state !== "fight") return;
    if (cool <= 0) cast();
    updateShots(dt);
    F = F.filter((e) => e.hp > 0);
    for (let f of fx) {
      f.x += dt * f.dx;
      f.y += dt * f.dy;
      f.life -= dt;
    }
    fx = fx.filter((f) => f.life > 0);
    for (let w of words) {
      w.life -= dt;
      w.y -= dt * 43;
    }
    words = words.filter((w) => w.life > 0);
    ghosts = ghosts.filter((f) => (f.life -= dt) > 0);
    if (state === "fight" && timer >= dayTime && !F.length) {
      shots = [];
      if ((clearT += dt) > 0.36) loot();
    }
  }

  let banner;
  function logo() {
    if (!banner) {
      const c = (banner = document.createElement("canvas"));
      c.width = 250;
      c.height = 76;
      const h = c.getContext("2d");
      h.textAlign = "center";
      h.textBaseline = "middle";
      h.lineJoin = "round";
      h.font = "1000 48px 'Songti SC','STSong','Noto Serif CJK SC',serif";
      const gr = h.createLinearGradient(0, 12, 0, 59);
      gr.addColorStop(0, "#fffce3");
      gr.addColorStop(0.55, "#ffedac");
      gr.addColorStop(0.56, "#ffd579");
      gr.addColorStop(1, "#ffac57");
      if (!cn) {
        h.font = "1000 34px Georgia,serif";
        h.strokeStyle = "#11102e";
        h.lineWidth = 6;
        h.strokeText("MISTWEAVER", 125, 38, 228);
        h.strokeStyle = "#ae523a";
        h.lineWidth = 2;
        h.strokeText("MISTWEAVER", 125, 38, 228);
        h.fillStyle = gr;
        h.fillText("MISTWEAVER", 125, 36, 228);
      } else
        for (let i = 0; i < 4; i++) {
          let x = 41 + i * 56,
            y = i === 0 || i === 3 ? 36 : 32;
          h.strokeStyle = "#11102e";
          h.lineWidth = 6;
          h.strokeText(title[i], x, y + 2);
          h.strokeText(title[i], x, y - 1);
          h.strokeStyle = "#ae523a";
          h.lineWidth = 2;
          h.strokeText(title[i], x, y + 2);
          h.fillStyle = gr;
          h.fillText(title[i], x, y - 1);
        }
    }
    const y = port ? H * 0.19 : 124,
      w = port ? 464 : 520;
    g.drawImage(banner, M - w / 2, y - w * 0.15, w, w * 0.304);
    for (let j of [-1, 1]) {
      star(M + j * (w * 0.44), y - 39, 7, milk);
      star(M + j * (w * 0.4), y + 41, 4, gold);
      line(M + j * 124, y + 71, M + j * 174, y + 71, gold, 1);
      star(M + j * 178, y + 71, 4, gold);
    }
    label(
      say("M I S T W E A V E R", "S P E L L   •   L O O M"),
      M,
      y + 70,
      18,
      milk,
    );
  }
  function hot(x, y, w, h, fn) {
    buttons.push({ x, y, w, h, fn });
  }
  function button(x, y, w, h, str, fn, primary = false, n = 17, col) {
    plate(
      x,
      y,
      w,
      h,
      primary ? "#ffbd59" : "#191e3b",
      primary ? "#fff0a3" : "#887097",
    );
    if (primary) {
      box(x + 5, y + 5, w - 10, 3, "#ffdc7f");
      box(x + 6, y + h - 8, w - 12, 5, "#da6735");
      for (const dx of [12, w - 12]) star(x + dx, y + h / 2, 4, "#a64133");
    }
    label(
      str,
      x + w / 2,
      y + h / 2 - 1,
      n,
      col || (primary ? "#462035" : milk),
      "center",
      800,
      !primary,
      w - (primary ? 38 : 10),
    );
    hot(x, y, w, h, fn);
  }
  function mote(t, home) {
    for (let i = 0; i < (home ? 72 : 23); i++) {
      const x = (i * 113 + sin(i * 34 + t * 0.75) * 23 + W) % W,
        y = (H + i * 79 - ((t * 12) % H)) % H;
      g.globalAlpha = 0.45 + 0.42 * cos(t * 2 + i);
      if (i % 9 === 0) star(x, y, 4, milk);
      else box(x, y, 2, 3, i % 2 === 0 ? gold : mint);
    }
    g.globalAlpha = 1;
  }
  function home(t) {
    g.drawImage(sky, 0, 0, W, H);
    mote(t, true);
    const y = port ? H * 0.585 : 342,
      s = port ? 5 : 5;
    for (let j of [-1, 1]) {
      const x = M + j * (port ? 165 : 245);
      for (let z = 0; z < 4; z++)
        line(x, z + y + 60, x + j * 80, z + y + 90, "#100e2f", 2);
      for (let a = 0; a < 8; a++)
        box(x + j * a * 11, y + 57 + 4 * a, 4, 27, "#120f2a");
      plate(x - 16, y - 51, 32, 116, "#383257", "#17142e");
      box(x - 10, y - 44, 3, 98, "#ab7394");
      box(x - 2, y - 46, 12, 102, "#272044");
      box(x - 21, y + 49, 42, 13, "#1e1838");
      box(x - 19, y - 51, 38, 7, "#ffa955");
      box(x - 9, y - 91, 18, 41, "#281432");
      box(x - 18, y - 93, 36, 6, "#110e28");
      box(x - 14, y - 98, 28, 6, "#683553");
      box(x - 10, y - 104, 20, 7, "#1f1a38");
      box(x - 4, y - 111, 8, 8, "#e08652");
      box(x - 7, y - 86, 14, 27, "#ff803d");
      box(x - 6, y - 84, 11, 20, gold);
      box(x - 4, y - 82, 8, 14, milk);
      light(x, y - 74, 60, "#ff8136", 0.65 + 0.12 * sin(t * 5));
      star(x, y - 74, 10, milk);
      for (let n = 0; n < 3; n++) crystal(x, y - 16 + n * 18, 5, "#c07574");
    }
    const r = port ? 105 : 128;
    light(M, y + 7, 155, "#6760ff", 0.65);
    g.save();
    g.translate(M, y + 61);
    g.scale(1, 0.235);
    ring(0, 0, r, mint, 5);
    ring(0, 0, r + 18, "#72fff87a", 4);
    for (let i = 0; i < 16; i++)
      star(
        cos(t * 0.2 + (tau * i) / 16) * r,
        sin(t * 0.2 + (tau * i) / 16) * r,
        8,
        milk,
      );
    g.restore();
    for (let j = 0; j < 4; j++) {
      const a = (j - 1.5) * 0.87,
        x = M + sin(a) * r * 1.06,
        cy = y - 24 - cos(a) * 100 + sin(t * 2 + j * 3) * 5;
      light(x, cy, 43, colors[j], 0.66);
      g.save();
      g.translate(x, cy);
      g.rotate(Math.PI / 4);
      plate(-19, -19, 38, 38, ink, colors[j]);
      g.restore();
      rune(0, j, x, cy, 3.5);
    }
    hero(M + 10, y, s, t);
    logo();
    const startY = port ? Math.min(y + 91, H - 181) : 436;
    button(
      M - 136,
      startY,
      272,
      55,
      say("点亮星灯   ▶", "Light the lamp   ▶"),
      start,
      true,
      23,
    );
    button(
      M - 136,
      startY + 65,
      132,
      43,
      say("编织手册", "How to play"),
      () => help("home"),
      false,
      16,
    );
    button(
      M + 4,
      startY + 65,
      132,
      43,
      say("星谱  ", "Book  ") + Object.keys(vault.pages).length + "/64",
      () => book("home"),
      false,
      16,
    );
    button(W - 153, 17, 63, 36, say("EN", "中文"), switchLanguage, false, 14);
    button(
      W - 84,
      17,
      66,
      36,
      vault.mute ? say("静音", "Muted") : say("声音", "Sound"),
      mute,
      false,
      14,
    );
    if (vault.best)
      label(
        say("最远  ", "Best wave  ") + vault.best + say(" 潮", ""),
        23,
        35,
        16,
        gold,
        "left",
      );
    button(
      M - 131,
      port ? startY + 123 : H - 44,
      262,
      34,
      say("署名   ", "Signed by   ") + vault.user + "    ✎",
      rename,
      false,
      14,
      pale,
    );
  }
  function field(t) {
    g.drawImage(wave % 3 === 1 ? meadow : floor, 0, 0, W, H);
    mote(t, false);
    for (const s of shots) {
      if (s.echo) continue;
      let c = s.red ? "#ff413c" : colors[s.a[0]],
        x = s.x,
        y = s.y,
        r = s.r;
      if (s.meteor) {
        ring(x, y, r, c, 2);
        ring(x, y, r * (1 - s.life / (s.red ? 0.96 : 0.35)), c, 3);
        light(x, y, r, c, 0.34);
        star(x, y, 10, c);
        if (s.red) label("!", x, y - 25, 22, milk);
        continue;
      }
      light(x, y, r * 3.7, c, 0.71);
      ring(x, y, r + 1, s.red ? "#5a0a31" : "#2a1b46", 2);
      for (let j = 1; j <= 4; j++) {
        let u = x - cos(s.theta) * j * 8,
          v = y - sin(s.theta) * j * 8;
        box(
          u + sin(t * 15 + j) * 5,
          v + cos(t * 15 + j) * 5,
          4 - j * 0.4,
          4 - j * 0.4,
          j % 2 ? milk : c,
        );
      }
      for (let j = 4; j >= 0; j--) {
        let h = r * (1.55 - 0.23 * j);
        box(
          x - cos(s.theta) * j * 4 - h / 2,
          y - sin(s.theta) * j * 4 - h / 2,
          h,
          h,
          c,
        );
      }
      box(x - r * 0.5, y - r * 0.5, r, r, milk);
      if (s.red) {
        ring(x, y, r + 4, "#5f1036", 3);
        ring(x, y, r + 3, "#ff4344", 2);
        star(x, y, r - 1, milk);
      }
    }
    for (let e of F.sort((a, b) => a.y - b.y)) {
      if (e === thief) {
        ring(e.x, e.y, e.r + 8, coral, 3);
        label(say("抄咒者", "Scribe"), e.x, e.y - e.r - 23, 14, coral);
      }
      if ((e === thief || e.type >= 3) && e.cd < 0.62) {
        ring(e.x, e.y, e.r + e.cd * 35, "#ff686c", 2);
        star(e.x, e.y - e.r, 6, milk);
      }
      monster(e, t);
    }
    for (let f of ghosts) {
      g.globalAlpha = f.life * 1.6;
      hero(f.x, f.y, 2, t, false, f.face < 0);
    }
    g.globalAlpha = inv > 0 && Math.floor(inv * 15) % 2 ? 0.6 : 1;
    light(P.x, P.y, 49, colors[loadout[slot][0]], 0.33);
    hero(P.x, P.y, 2.6, t, P.walk, P.dir < 0);
    g.globalAlpha = 1;
    if (inv > 0) ring(P.x, P.y, 29, "#abfff0aa", 2);
    for (let f of fx) {
      g.globalAlpha = clamp(f.life * 4, 0, 1);
      if (f.end) {
        let x = (f.x + f.end.x) / 2 + 8,
          y = (f.y + f.end.y) / 2 - 9;
        line(f.x, f.y, x, y, f.col, 4);
        line(x, y, f.end.x, f.end.y, milk, 2);
      } else if (f.ring) ring(f.x, f.y, f.r * (1 - f.life / 0.32), f.col, 2);
      else box(f.x, f.y, f.r, f.r, f.col);
    }
    for (let w of words) {
      g.globalAlpha = Math.min(1, w.life * 3);
      g.font = "900 17px system-ui";
      g.lineWidth = 3;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.strokeStyle = ink;
      g.strokeText(w.txt, w.x, w.y);
      label(w.txt, w.x, w.y, 17, w.col, "center", 900, false);
    }
    g.globalAlpha = 1;
    if (shiver > 0 && !motion) {
      box(0, 0, W, H, "#e544381a");
    }
    if (stick) {
      ring(stick.x, stick.y, 42, "#fff6cf98", 2);
      ring(stick.x + stick.dx, stick.y + stick.dy, 15, milk, 5);
    }
  }
  function hud() {
    const a = loadout[slot],
      y = H - (port ? 155 : 83);
    plate(12, 12, port ? 181 : 226, 58);
    const w = port ? 150 : 195;
    box(27, 46, w, 10, "#4e2a4a");
    box(27, 46, (w * P.hp) / P.max, 10, "#ef565f");
    box(27, 46, (w * P.hp) / P.max, 3, "#ff9391");
    label("♥  " + P.hp + " / " + P.max, 27, 31, 16, "#ff9fa3", "left");
    label("✦ " + total, 12 + w, 31, 14, gold, "right");
    plate(
      M - (port ? 71 : 124),
      12,
      port ? 180 : 248,
      53,
      "#111832dc",
      "#806880",
    );
    label(
      say("第 ", "Wave ") +
        wave +
        say(" 潮   ·   ", "  ·  ") +
        (timer >= dayTime
          ? say("清场 ", "Left ") + F.length
          : Math.ceil(dayTime - timer) + say(" 秒", "s")),
      M + (port ? 18 : 0),
      32,
      port ? 17 : 21,
      milk,
      "center",
      700,
      true,
      port ? 169 : 234,
    );
    const bar = port ? 155 : 236;
    box(M - bar / 2 + (port ? 18 : 0), 53, bar, 5, "#17112f");
    box(
      M - bar / 2 + (port ? 18 : 0),
      53,
      bar * Math.min(1, timer / dayTime),
      5,
      gold,
    );
    button(
      W - 153,
      15,
      78,
      44,
      say("星谱", "Book"),
      () => book("fight"),
      false,
      16,
    );
    button(W - 68, 15, 55, 44, "Ⅱ", pause);
    const boss = F.find((e) => e.type === 4);
    if (boss) {
      box(M - 110, 68, 220, 10, ink);
      box(M - 108, 70, (boss.hp / boss.max) * 216, 6, coral);
    }
    const danger = thief != null;
    const wy = port ? 104 : 90;
    plate(M - 137, wy - 15, 274, 30, "#11152f", danger ? coral : "#705887");
    if (danger)
      label(
        say("敌已偷学 ", "Copied ") +
          spellName(thief.stolen) +
          say("   ×  抗性 65%", "  ·  65% resist"),
        M,
        wy,
        14,
        coral,
        "center",
        700,
        true,
        261,
      );
    else {
      label(
        say("敌方研习", "Learning"),
        M - 115,
        wy,
        14,
        repeat >= 4 ? coral : pale,
        "left",
      );
      for (let j = 0; j < 6; j++)
        box(
          M - 39 + j * 25,
          wy - 4,
          20,
          8,
          j < repeat ? (repeat >= 4 ? coral : gold) : "#404261",
        );
    }
    box(0, y - 9, W, H - y + 10, "#0a0d24fa");
    box(0, y - 9, W, 2, "#7e6397");
    if (!port) {
      label(
        say("编织  ", "Spell  ") + loadoutName(slot),
        24,
        y + 23,
        18,
        gold,
        "left",
      );
      label(say("E  编辑符文", "E  Edit runes"), 24, y + 49, 14, pale, "left");
    }
    const tw = port ? 155 : 146;
    for (let j = 0; j < 3; j++) {
      const x = (port ? 20 : 149) + j * (tw + 10),
        col = j === 0 ? colors[a[0]] : j === 1 ? gold : mint;
      plate(x, y, tw, 68, "#191d3e", col);
      rune(j, a[j], x + 29, y + 34, 4, col);
      label(categories()[j], x + 56, y + 19, 13, muted, "left");
      label(
        names()[j][a[j]],
        x + 56,
        y + 46,
        21,
        col,
        "left",
        700,
        true,
        tw - 65,
      );
      hot(x, y, tw, 68, forge);
    }
    let by = port ? y + 78 : y;
    const ax = port ? 20 : 639,
      aw = port ? 235 : 152;
    button(ax, by, aw, 66, "", swap);
    label(
      port ? say("换咒", "Swap") : say("Q  换咒", "Q  Swap"),
      ax + aw / 2,
      by + 19,
      14,
      pale,
    );
    label(
      spellName(loadout[1 - slot]),
      ax + aw / 2,
      by + 44,
      17,
      colors[loadout[1 - slot][0]],
      "center",
      700,
      true,
      aw - 12,
    );
    button(
      port ? 265 : 804,
      by,
      port ? 255 : 139,
      66,
      P.dash > 0
        ? say("冷却 ", "Ready in ") + P.dash.toFixed(1)
        : port
          ? say("闪避", "Dash")
          : say("空格  闪避", "Space  Dash"),
      dash,
      P.dash <= 0,
      17,
    );
  }
  function toastBar() {
    if (leftToast <= 0) return;
    const s = port ? 15 : 16,
      w = Math.min(W - 14, Math.max(245, toast.length * s + 35)),
      y = state === "fight" ? bottom() + 2 : H - 34;
    plate(M - w / 2, y - 17, w, 34, "#0e122dfa", "#86769b");
    label(toast, M, y, s, milk, "center", 700, true, w - 18);
  }

  function mute() {
    vault.mute = !vault.mute;
    save();
    sfx("hit");
  }
  function rename() {
    const s = prompt(
      say(
        "新发现会用这个名字署名，旧记录不变。最多 8 个字。",
        "Sign new spells with up to 8 characters. Existing credits stay unchanged.",
      ),
      vault.user,
    );
    if (s && clean(s)) {
      vault.user = clean(s);
      save();
      msg(say("新的署名  ·  ", "Signed by  ") + vault.user);
    }
  }
  function swap() {
    if (state !== "fight") return;
    slot = 1 - slot;
    msg(say("切换  ·  ", "Equipped  ") + spellName(loadout[slot]), 0.8);
    sfx("hit");
  }
  function forge() {
    if (state !== "fight") return;
    stick = null;
    state = "forge";
    editSlot = slot;
    recipe = loadout.map((a) => a.slice());
    leftToast = 0;
    sfx("book");
  }
  function apply() {
    loadout = recipe;
    slot = editSlot;
    discover(loadout[slot]);
    state = "fight";
    sfx("hit");
  }
  function pause() {
    state = "pause";
    leftToast = 0;
    stick = null;
  }
  function help(from) {
    state = "help";
    prev = from;
    leftToast = 0;
  }
  function book(from) {
    state = "book";
    prev = from;
    page = 0;
    chosen = null;
    stick = null;
    leftToast = 0;
    sfx("book");
  }
  function panel(w, h, name, sub) {
    const x = M - w / 2,
      y = C - h / 2;
    box(0, 0, W, H, "#06071fc5");
    plate(x, y, w, h, "#121730", "#bb8b68");
    plate(x + 6, y + 6, w - 12, h - 12, "#171b38", "#483964");
    for (let dx of [15, w - 15])
      for (let dy of [15, h - 15]) star(x + dx, y + dy, 6, gold);
    label(name, M, y + 39, 28, gold, "center", 700, true, w - 48);
    if (sub) label(sub, M, y + 77, 15, pale, "center", 700, true, w - 40);
    return y;
  }
  function workshop() {
    let a = recipe[editSlot],
      w = port ? 512 : 722,
      h = port ? 668 : 522,
      y = panel(
        w,
        h,
        say("织 星 台", "Spell Loom"),
        say(
          "选择三个符文，战斗已暂停。确认后立即刻入星谱。",
          "Paused. Choose three runes to add a spell to your book.",
        ),
      );
    for (let i = 0; i < 2; i++) {
      let x = M + (i - 1) * (w / 2 - 28) + 4;
      button(
        x,
        y + 101,
        w / 2 - 36,
        42,
        loadoutName(i) + "   " + spellName(recipe[i]),
        () => (editSlot = i),
        i === editSlot,
        16,
      );
    }
    let cw = port ? 112 : 142,
      dy = port ? 109 : 74;
    for (let j = 0; j < 3; j++) {
      let ty = y + (port ? 183 : 160) + dy * j;
      label(
        categories()[j],
        M - w / 2 + 25,
        ty + (port ? -18 : 30),
        15,
        gold,
        "left",
      );
      for (let k = 0; k < 4; k++) {
        let x = M - w / 2 + (port ? 22 : 90) + (cw + 7) * k,
          b = a[j] === k,
          col = j === 0 ? colors[k] : j === 1 ? gold : mint;
        plate(
          x,
          ty,
          cw,
          port ? 76 : 63,
          b ? "#37345b" : "#0e1430",
          b ? col : "#484367",
        );
        rune(j, k, x + 23, ty + 21, 3, col);
        label(
          names()[j][k],
          x + cw * 0.64,
          ty + 21,
          17,
          b ? milk : pale,
          "center",
          700,
          true,
          cw - 50,
        );
        label(
          descriptions()[j][k],
          x + cw / 2,
          ty + (port ? 54 : 46),
          port ? 12 : 13,
          b ? col : muted,
        );
        hot(x, ty, cw, port ? 76 : 63, () => {
          a[j] = k;
          sfx("hit");
        });
        if (b) star(x + cw - 8, ty + 7, 5, milk);
      }
    }
    let credited = vault.pages[kOf(a)];
    label(
      credited
        ? say("初刻者  ·  ", "Discovered by  ") + credited
        : say(
            "未收录   ✦   首次编织将署名 ",
            "New discovery  ✦  Credit goes to ",
          ) + vault.user,
      M,
      y + h - 108,
      16,
      credited ? pale : mint,
    );
    button(
      M - 217,
      y + h - 78,
      132,
      51,
      say("取消", "Cancel"),
      () => (state = "fight"),
    );
    button(
      M - 75,
      y + h - 78,
      292,
      51,
      say("编织并装备  ", "Weave and equip  ") + loadoutName(editSlot),
      apply,
      true,
      18,
    );
  }
  function codex() {
    const all = Object.keys(vault.pages).sort(),
      n = Math.max(1, Math.ceil(all.length / 6));
    let h = port ? 676 : 542,
      w = port ? 514 : 694,
      y = panel(
        w,
        h,
        say("守灯人的星谱   ", "Spellbook   ") + all.length + " / 64",
        persistent
          ? say(
              "初刻署名保存在本机 · 用星码与朋友交换发现",
              "Local discoveries. Share a spell code with a friend.",
            )
          : say(
              "本次浏览器无法持久保存，请记下星码",
              "Storage unavailable. Copy your codes before leaving.",
            ),
      );
    if (!all.length) {
      rune(0, 1, M, C - 29, 10, blue);
      label(
        say(
          "第一次施法后，星谱会记住你的名字。",
          "Cast your first spell to sign the book.",
        ),
        M,
        C + 49,
        18,
        pale,
      );
    }
    const list = all.slice(page * 6, page * 6 + 6);
    if (!list.includes(chosen)) chosen = list[0];
    for (let i = 0; i < list.length; i++) {
      const k = list[i],
        a = [...k].map(Number),
        x = M - w / 2 + 25,
        dy = y + 106 + i * (port ? 62 : 46);
      plate(
        x,
        dy,
        w - 50,
        port ? 55 : 41,
        chosen === k ? "#353660" : "#101631",
        chosen === k ? gold : "#343654",
      );
      for (let j = 0; j < 3; j++)
        rune(j, a[j], x + 22 + j * 32, dy + (port ? 27 : 20), 3);
      label(
        spellName(a),
        x + 120,
        dy + (port ? 27 : 20),
        16,
        colors[a[0]],
        "left",
        700,
        true,
        w - 342,
      );
      label(
        vault.pages[k],
        M + w / 2 - 43,
        dy + (port ? 27 : 20),
        15,
        milk,
        "right",
        700,
        true,
        130,
      );
      hot(x, dy, w - 50, port ? 55 : 41, () => (chosen = k));
    }
    let yy = y + h - 150;
    button(M - 120, yy, 44, 37, "＜", () => (page = (page + n - 1) % n));
    label(page + 1 + " / " + n, M, yy + 19, 15);
    button(M + 76, yy, 44, 37, "＞", () => (page = (page + 1) % n));
    let xx = M - 222;
    const options = [
      [say("返回", "Back"), () => (state = prev)],
      [say("读星码", "Import"), importCode],
      [
        say("分享", "Share"),
        () => {
          if (chosen)
            prompt(
              say(
                "复制星码给朋友，在星谱里选择「读星码」。",
                "Copy this code. Your friend can select Import in the spellbook.",
              ),
              "MW1|" + chosen + "|" + vault.pages[chosen],
            );
          else msg(say("先编织第一条法术", "Weave a spell first"));
        },
      ],
      [
        say("装备", "Equip"),
        () => {
          if (!chosen)
            return msg(say("星谱尚无收录", "No spells recorded yet"));
          if (prev === "home" || prev === "dead") start();
          loadout[slot] = [...chosen].map(Number);
          state = "fight";
          msg(
            say("装备了 ", "Equipped ") +
              vault.pages[chosen] +
              say(" 的 ", "'s ") +
              spellName(loadout[slot]),
          );
          sfx("win");
        },
      ],
    ];
    options.forEach(([s, f], i) =>
      button(xx + i * 113, y + h - 89, 105, 46, s, f, i === 3, 16),
    );
  }
  function importCode() {
    const code = prompt(
      say(
        "粘贴朋友发来的星码。只会收录本机尚未发现的法术。",
        "Paste a spell code. Existing local discoveries stay unchanged.",
      ),
    );
    if (!code) return;
    const [v, k, name, ...extra] = code.trim().split("|");
    if (v !== "MW1" || !valid(k) || !name || !clean(name) || extra.length)
      return msg(say("无法识别星码", "Invalid spell code"));
    const old = !!vault.pages[k];
    if (!old) {
      vault.pages[k] = clean(name);
      save();
    }
    page = Math.floor(Object.keys(vault.pages).sort().indexOf(k) / 6);
    chosen = k;
    msg(
      old
        ? say(
            "已收录，保留原有署名",
            "Already discovered. Original credit kept.",
          )
        : say("已收录 ", "Added ") +
            vault.pages[k] +
            say(" 的法术", "'s spell"),
    );
  }
  function helpPanel() {
    const h = port ? 656 : 520,
      y = panel(
        port ? 516 : 694,
        h,
        say("守灯手册", "Keeper's Guide"),
        say(
          "守住观星台。每五潮迎战夺光者，胜利后可继续挑战。",
          "Defend the tower. A boss arrives every fifth wave.",
        ),
      );
    const rows = [
      [
        say("移动与闪避", "Move and dodge"),
        say(
          "自动攻击最近的敌人。拖动或用 WASD 移动，",
          "You auto-cast at foes. Drag or use WASD to move.",
        ),
        say(
          "按空格或点闪避，沿移动方向短暂无敌。",
          "Press Space or tap Dash to dodge an attack.",
        ),
      ],
      [
        say("编织法术", "Weave spells"),
        say(
          "点底部符文或按 E，自选元素、形态和附咒。",
          "Tap a rune or press E to combine three runes.",
        ),
        say(
          "用 Q 换招。霜与炎交替命中可触发碎冰。",
          "Q swaps spells. Alternate frost and fire to shatter.",
        ),
      ],
      [
        say("识破抄咒", "Counter a scribe"),
        say(
          "同一招连续施放 6 次，敌人就能复制并抵抗它。",
          "Cast a spell six times and a foe learns to resist it.",
        ),
        say(
          "避开红弹，换招击破带红圈的抄咒者。",
          "Dodge red shots. Swap spells to beat the scribe.",
        ),
      ],
      [
        say("记录与成长", "Keep a record"),
        say(
          "清场后选一件遗物。战败时遗物清空，星谱保留。",
          "Earn relics each wave. Only your book survives.",
        ),
        say(
          "点星谱分享署名星码。按 P 暂停，按 M 切换声音。",
          "Share codes in Book. P pauses, M mutes.",
        ),
      ],
    ];
    rows.forEach(([s, a, b], i) => {
      let x = M - (port ? 225 : 296),
        dy = y + 118 + i * (port ? 118 : 79);
      rune(0, i, x + 13, dy, 3);
      label(s, x + 42, dy, 18, gold, "left");
      label(
        a,
        x + 42,
        dy + 27,
        port ? 15 : 16,
        pale,
        "left",
        700,
        true,
        port ? 405 : 550,
      );
      label(
        b,
        x + 42,
        dy + 49,
        port ? 15 : 16,
        pale,
        "left",
        700,
        true,
        port ? 405 : 550,
      );
    });
    button(
      M - 109,
      y + h - 69,
      218,
      45,
      say("明白了", "Got it"),
      () => (state = prev),
      true,
    );
  }
  function award() {
    const h = port ? 632 : 434,
      w = port ? 510 : 794,
      y = panel(
        w,
        h,
        wave % 5 === 0
          ? say("夺光者陨落", "Light Thief defeated")
          : say("第 ", "Wave ") + wave + say(" 潮  ·  天光暂歇", " cleared"),
        say(
          "选择一件遗物，回复 10 点生命，进入下一潮。",
          "Pick a relic and recover 10 HP before the next wave.",
        ),
      );
    offers.forEach((k, i) => {
      const x = port ? M - 216 : M - 360 + i * 245,
        ty = port ? y + 112 + i * 140 : y + 111,
        c = [mint, gold, "#efadff"][i];
      plate(x, ty, port ? 432 : 230, port ? 122 : 217, "#202345", c);
      const ic = x + (port ? 60 : 115),
        iy = ty + (port ? 60 : 65);
      light(ic, iy, 54, c, 0.33);
      rune(1 + (k % 2), Math.floor(k / 2), ic, iy, 7, c);
      const tx = x + (port ? 256 : 115);
      label(i + 1 + "   " + perks[k][0], tx, ty + (port ? 42 : 130), 21, c);
      label(
        perks[k][1],
        tx,
        ty + (port ? 81 : 174),
        15,
        milk,
        "center",
        700,
        true,
        port ? 288 : 216,
      );
      hot(x, ty, port ? 432 : 230, port ? 122 : 217, () => choose(i));
    });
    label(
      say("生命 ", "HP ") +
        P.hp +
        " / " +
        P.max +
        say("     ·     已持有 ", "     ·     ") +
        skills.length +
        say(" 件遗物", " relics"),
      M,
      y + h - 49,
      16,
      pale,
    );
  }
  function overlay() {
    if (state === "forge") workshop();
    if (state === "book") codex();
    if (state === "help") helpPanel();
    if (state === "loot") award();
    if (state === "pause") {
      let y = panel(
        480,
        405,
        say("暂停守夜", "Paused"),
        say("第 ", "Wave ") +
          wave +
          say(" 潮   ·   ", "  ·  ") +
          total +
          say(" 击破   ·   ", " kills   ·   ") +
          skills.length +
          say(" 件遗物", " relics"),
      );
      label(
        say("伤害 ×", "Damage ×") +
          P.power.toFixed(2) +
          say("    施法 ×", "    Cast ×") +
          P.spa.toFixed(2) +
          say("    护甲 ", "    Armor ") +
          P.ward,
        M,
        y + 118,
        16,
        mint,
      );
      button(
        M - 172,
        y + 155,
        344,
        50,
        say("继续战斗", "Resume"),
        () => (state = "fight"),
        true,
      );
      button(
        M + 141,
        y + 24,
        64,
        32,
        say("EN", "中文"),
        switchLanguage,
        false,
        14,
      );
      button(M - 172, y + 219, 165, 45, say("手册", "Guide"), () =>
        help("pause"),
      );
      button(
        M + 7,
        y + 219,
        165,
        45,
        vault.mute ? say("打开音效", "Sound on") : say("关闭音效", "Mute"),
        mute,
      );
      button(M - 172, y + 277, 165, 45, say("星谱", "Book"), () =>
        book("pause"),
      );
      button(M + 7, y + 277, 165, 45, say("更改署名", "Rename"), rename);
      button(
        M - 172,
        y + 335,
        344,
        43,
        say("结束本局并返回", "End run"),
        reset,
      );
    }
    if (state === "dead") {
      const y = panel(
        480,
        424,
        say("星灯熄灭", "Lights out"),
        say("守到了第 ", "Wave ") +
          wave +
          say(" 潮    ·    本机最远 ", "    ·    Best wave ") +
          vault.best +
          say(" 潮", ""),
      );
      label("✦   " + points + "   ✦", M, y + 139, 38, gold);
      label(
        say("击破 ", "Kills ") +
          total +
          say("    施法 ", "    Casts ") +
          casts +
          say("    被偷学 ", "    Copies ") +
          steals +
          say(" 次", ""),
        M,
        y + 196,
        18,
        pale,
      );
      label(
        say("本局初刻 ", "Discovered ") +
          newCount +
          say(" 条   ·   星谱共 ", "   ·   Book ") +
          Object.keys(vault.pages).length +
          " / 64",
        M,
        y + 234,
        17,
        mint,
      );
      button(
        M - 175,
        y + 276,
        350,
        52,
        say("再守一夜", "Try again"),
        start,
        true,
        21,
      );
      button(M - 175, y + 344, 167, 44, say("返回灯塔", "Home"), reset);
      button(M + 8, y + 344, 167, 44, say("星谱", "Book"), () => book("dead"));
    }
  }
  function draw() {
    buttons = [];
    g.imageSmoothingEnabled = false;
    const t = motion ? 0 : state === "home" ? performance.now() / 1000 : artT;
    if (
      state === "home" ||
      !P ||
      ((state === "help" || state === "book") && prev === "home")
    )
      home(t);
    else {
      g.save();
      if (shiver > 0 && !motion) g.translate(Math.sin(artT * 130) * 4, 0);
      field(t);
      g.restore();
      hud();
    }
    if (!["home", "fight"].includes(state)) {
      buttons = [];
      overlay();
    }
    toastBar();
  }
  function reset() {
    if (P) record();
    state = "home";
    P = null;
    stick = null;
    leftToast = 0;
  }
  function action(e, k) {
    if (e === "cancel" || e === "up") {
      stick = null;
      return;
    }
    if (e === "drag" && stick && state === "fight") {
      const x = input.x - stick.x,
        y = input.y - stick.y,
        h = Math.hypot(x, y),
        z = Math.min(1, 41 / Math.max(1, h));
      stick.dx = h < 4 ? 0 : x * z;
      stick.dy = h < 4 ? 0 : y * z;
      return;
    }
    if (e === "down") {
      for (const b of buttons.slice().reverse())
        if (
          input.x >= b.x &&
          input.x < b.x + b.w &&
          input.y >= b.y &&
          input.y < b.y + b.h
        ) {
          b.fn();
          return;
        }
      if (state === "fight") {
        stick = { x: input.x, y: input.y, dx: 0, dy: 0 };
      }
    }
    if (e !== "key") return;
    if (k === "KeyL") {
      switchLanguage();
      return;
    }
    if (k === "KeyM") {
      mute();
      return;
    }
    if (state === "home") {
      if (k === "Enter" || k === "Space") start();
      if (k === "KeyB") book("home");
      return;
    }
    if (state === "loot") {
      if (/^Digit[123]$/.test(k)) choose(Number(k.slice(-1)) - 1);
      return;
    }
    if (state === "dead") {
      if (k === "Enter") start();
      return;
    }
    if (state === "forge") {
      if (k === "Enter") apply();
      else if (k === "Escape" || k === "KeyE") state = "fight";
      return;
    }
    if (state === "book" || state === "help") {
      if (k === "Escape" || k === "KeyB") state = prev;
      return;
    }
    if (k === "Escape" || k === "KeyP") {
      if (state === "fight") pause();
      else state = "fight";
      return;
    }
    if (state !== "fight") return;
    if (k === "KeyB") book("fight");
    if (k === "KeyE") forge();
    if (k === "KeyQ") swap();
    if (k === "Space") dash();
  }
  return {
    title,
    hint: hint(),
    lang: say("zh-CN", "en"),
    width: W,
    height: H,
    layout,
    reset,
    action,
    draw,
    tick,
    status: () =>
      [
        state,
        wave || 0,
        P?.hp || 0,
        loadout ? kOf(loadout[slot]) : "-",
        total || 0,
        "learn",
        repeat || 0,
        "copies",
        steals || 0,
        "pages",
        Object.keys(vault.pages).length,
      ].join(" "),
  };
}
