function islands(canvas) {
  const m = miniature(canvas);
  if (!m) return null;
  const box = m.solid;
  const cream = "fff0ca",
    red = "ef4926",
    ink = "233955",
    pine = "137866";
  function island(x, z, size) {
    box(x, -0.1, z, size * 1.18, 0.14, size, "8edbcb", 10);
    box(x, 0, z, size, 0.33, size * 0.84, "e2a771", 9, 0.94);
    box(x, 0.32, z, size * 0.95, 0.19, size * 0.81, "93c452", 9, 0.94);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047,
        r = size * 0.29;
      const X = x + r * Math.cos(a),
        Z = z + r * Math.sin(a);
      box(X, 0.46, Z, 0.14, 0.5, 0.14, "744033");
      box(
        X,
        0.69,
        Z,
        0.81,
        1.1 + (i % 3) * 0.29,
        0.82,
        i % 2 ? pine : "275d58",
        7,
        0.01,
      );
    }
  }
  // Cut-away block and shore
  box(0, -1, 0, 14, 1, 10, "309dab");
  box(0, -1.25, 0, 14, 0.27, 10, "153d51");
  for (let i = 1; i < 96; i++)
    box(
      Math.sin(i * 39.2) * 6.45,
      0.004,
      Math.cos(i * 21.5) * 4.72,
      0.1 + (0.32 * (i % 4)) / 3,
      0.012,
      0.052,
      i % 2 ? "74dbd2" : "51babc",
    );
  island(3.4, -2, 5.1);
  island(-4.6, -2.5, 3.45);
  island(-5.65, 3.72, 2.5);
  const x = 3.25,
    z = -1.3;
  for (let k = 0; k < 5; k++)
    box(
      x,
      0.48 + k * 0.54,
      z,
      1.42 - 0.12 * k,
      0.55,
      1.42 - 0.12 * k,
      k % 2 ? red : cream,
      10,
      0.92,
    );
  box(x, 3.15, z, 1.41, 0.18, 1.41, ink, 10);
  box(x, 3.3, z, 0.84, 0.69, 0.84, "ffbe32", 8);
  for (let i = 0; i < 4; i++)
    box(
      x + Math.cos(i * 1.571) * 0.42,
      3.3,
      z + Math.sin(i * 1.571) * 0.42,
      0.078,
      0.71,
      0.078,
      ink,
    );
  box(x, 4, z, 1.44, 0.62, 1.44, red, 10, 0.05);
  box(x, 4.54, z, 0.075, 0.56, 0.075, ink);
  box(x + 0.29, 4.85, z, 0.52, 0.24, 0.04, red);
  box(-4.68, 0.48, -2.6, 1.25, 1.26, 1.51, cream);
  box(-4.68, 1.7, -2.6, 1.65, 0.84, 1.89, red, 4, 0.14);
  box(-4.68, 0.5, -1.83, 0.46, 0.85, 0.07, ink);
  for (let i = 0; i < 10; i++)
    box(5.3, 0.35, 0.15 + i * 0.25, 1, 0.15, 0.22, "d18d59");
  for (const p of [0.2, 1.2, 2.3])
    for (const k of [-1, 1]) box(5.3 + 0.5 * k, -0.1, p, 0.13, 0.92, 0.13, ink);
  for (let i = 0; i < 5; i++) {
    const x = -1.2 + i * 0.95;
    box(x, 0.03, -0.48, 0.18, 0.16, 0.18, cream, 8);
    box(x, 0.18, -0.48, 0.16, 0.22, 0.16, red, 8, 0.54);
  }
  // Shallow shoals and a low jetty on the far shore
  for (const [x, z, r] of [
    [2, -0.65, 0.58],
    [1.65, -1, 0.49],
    [4.04, 0.28, 0.67],
    [-3.32, -1.66, 0.62],
    [-3.71, -1.31, 0.39],
    [-4.31, 3.1, 0.46],
    [-4.13, 3.6, 0.57],
  ]) {
    box(x, 0, z, r * 1.36, 0.046, r * 1.2, "9be6d1", 7);
    box(x, 0.02, z, r, r * 0.55, r, "697582", 6, 0.58);
  }
  for (let i = 0; i < 6; i++)
    box(-4.68, 0.38, -1.74 + i * 0.24, 0.76, 0.09, 0.21, "d18d59");
  const base = m.bake();
  let yaw = 0.48,
    tilt = 0.49,
    zoom = 1,
    drag;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    if (canvas.dataset.mode !== "3d") return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, yaw, tilt];
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw = drag[2] - (e.clientX - drag[0]) * 0.01;
    tilt = Math.min(
      1.29,
      Math.max(0.24, drag[3] + (e.clientY - drag[1]) * 0.008),
    );
  });
  canvas.addEventListener("lostpointercapture", () => (drag = null));
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (canvas.dataset.mode === "3d") {
        e.preventDefault();
        zoom = Math.min(1.4, Math.max(0.82, zoom + e.deltaY * 0.001));
      }
    },
    { passive: false },
  );
  function draw(t, progress, iso) {
    const bx = -3.2 + progress * 1.85,
      bz = 1.32 + Math.sin(progress * 1.5) * 0.51;
    const boat = (dx, y, dz, w, h, d, color, n = 4, k = 1) =>
      box(bx + dx, y + 0.041 * Math.sin(t * 2), bz + dz, w, h, d, color, n, k);
    boat(0, 0.03, 0, 2.63, 0.34, 1, red, 8, 1.25);
    boat(0, 0.37, 0, 3.32, 0.17, 1.26, cream, 8);
    boat(-0.18, 0.54, 0, 2.08, 0.49, 0.89, ink);
    for (let i = 0; i < 6; i++)
      boat(-1.14 + i * 0.38, 0.53, 0, 0.088, 0.51, 0.96, cream);
    boat(-0.18, 1.04, 0, 2.4, 0.12, 1.16, cream);
    boat(-0.74, 1.16, 0, 0.49, 0.64, 0.49, red, 8);
    boat(-0.74, 1.78, 0, 0.52, 0.16, 0.52, ink, 8);
    boat(0.4, 1.16, 0, 0.77, 0.32, 0.8, "268691");
    boat(0.4, 1.48, 0, 0.93, 0.12, 0.98, "ffb52e");
    for (let k = 0; k < 6; k++)
      boat(
        -1.58 - k * 0.23,
        0.09,
        (k % 2 ? 1 : -1) * (0.19 + 0.07 * k),
        0.38,
        0.045,
        0.09,
        cream,
      );
    for (let i = 0; i < 3; i++) {
      const gx = -1.9 + 0.75 * i + 0.35 * Math.sin(t * 0.6),
        gy = 2.86 + Math.sin(i * 3.9) * 0.24,
        gz = -2 + i * 0.26;
      for (const s of [-1, 1]) {
        const wing = [
          gx + s * 0.29,
          gy + 0.13 + 0.07 * Math.sin(t * 4 + i),
          gz,
        ];
        m.triangle([gx, gy, gz], wing, [gx, gy, gz + 0.16], cream);
      }
    }
    const actor = m.bake(),
      all = new Float32Array(base.length + actor.length);
    all.set(base);
    all.set(actor, base.length);
    m.draw(
      all,
      iso
        ? { yaw: 0.7, tilt: 0.64, target: [0, 0.2, 0], halfHeight: 6.62 }
        : {
            yaw,
            tilt,
            target: [bx * 0.45, 1.54, 0.23],
            halfHeight: 4.45 * zoom,
            distance: 13.2,
          },
    );
  }
  return draw;
}
