import * as THREE from "three";

// Deterministic PRNG for procedural botanical & PBR surface synthesis (100% offline, 0 external assets)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createNaturalBarkTextures() {
  const w = 512,
    h = 512;
  const albC = document.createElement("canvas");
  albC.width = w;
  albC.height = h;
  const ctx = albC.getContext("2d");

  const bmpC = document.createElement("canvas");
  bmpC.width = w;
  bmpC.height = h;
  const bctx = bmpC.getContext("2d");

  const imgA = ctx.createImageData(w, h);
  const imgB = bctx.createImageData(w, h);
  const dA = imgA.data;
  const dB = imgB.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;

      // Multi-octave fibrous rainforest bark furrows + gnarl warp
      const warp = 0.045 * Math.sin(v * Math.PI * 6.0) + 0.02 * Math.cos(v * Math.PI * 14.0 + u * Math.PI * 4.0);
      const uf = u + warp;
      const furrow1 = Math.sin(uf * Math.PI * 28.0 + 0.6 * Math.sin(v * Math.PI * 8.0));
      const furrow2 = 0.55 * Math.sin(uf * Math.PI * 62.0 - 0.8 * Math.cos(v * Math.PI * 18.0));
      const grain = 0.25 * Math.sin(uf * Math.PI * 140.0 + v * Math.PI * 44.0);
      const height = Math.max(0, Math.min(1, 0.52 + 0.26 * furrow1 + 0.14 * furrow2 + 0.07 * grain));

      // Damp olive-emerald bryophyte moss growing preferentially along upper bark face (u near 0.25..0.75) & crevices
      const dorsalMask = 0.5 + 0.5 * Math.sin(u * Math.PI * 2.0);
      const mossNoise =
        0.5 +
        0.3 * Math.sin(u * Math.PI * 10.0 + v * Math.PI * 12.0) +
        0.2 * Math.cos(u * Math.PI * 26.0 - v * Math.PI * 22.0);
      const moss = Math.max(0, Math.min(1, (dorsalMask * 0.72 + (1 - height) * 0.45) * mossNoise - 0.24)) * 1.45;
      const mossW = Math.max(0, Math.min(0.82, moss));

      // Pale sage-silver crustose lichen flecks
      const lichenRaw = Math.sin(u * Math.PI * 34.0 + 1.3) * Math.cos(v * Math.PI * 30.0 - 0.7);
      const lichenW = lichenRaw > 0.76 ? (lichenRaw - 0.76) * 2.4 : 0.0;

      // Base weathered tropical hardwood umber-ash
      let r = 54 + height * 56;
      let g = 41 + height * 43;
      let b = 30 + height * 31;

      // Blend damp forest bryophyte moss
      r = r * (1 - mossW) + (52 + height * 28) * mossW;
      g = g * (1 - mossW) + (84 + height * 38) * mossW;
      b = b * (1 - mossW) + (44 + height * 20) * mossW;

      // Blend crustose lichen
      r = r * (1 - lichenW) + 148 * lichenW;
      g = g * (1 - lichenW) + 158 * lichenW;
      b = b * (1 - lichenW) + 132 * lichenW;

      dA[idx] = Math.min(255, Math.max(0, r));
      dA[idx + 1] = Math.min(255, Math.max(0, g));
      dA[idx + 2] = Math.min(255, Math.max(0, b));
      dA[idx + 3] = 255;

      const bh = Math.min(255, Math.max(0, height * 225 + mossW * 24));
      dB[idx] = dB[idx + 1] = dB[idx + 2] = bh;
      dB[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgA, 0, 0);
  bctx.putImageData(imgB, 0, 0);

  const albedo = new THREE.CanvasTexture(albC);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;

  const bump = new THREE.CanvasTexture(bmpC);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 4;
  return { albedo, bump };
}

export function createBotanicalLeafTexture(variant = "fern") {
  const w = 256,
    h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  const rng = mulberry32(variant === "fern" ? 9101 : 4407);

  if (variant === "fern") {
    // Central woody rachis stem
    const gradStem = ctx.createLinearGradient(0, h, 0, 0);
    gradStem.addColorStop(0, "#3b4f2a");
    gradStem.addColorStop(1, "#62853f");
    ctx.strokeStyle = gradStem;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.98);
    ctx.quadraticCurveTo(w * 0.51, h * 0.5, w * 0.5, h * 0.03);
    ctx.stroke();

    // 22 pairs of natural pinnate rainforest fern pinnae with mid-veins
    const pairs = 22;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1);
      const y = h * (0.92 - t * 0.85);
      const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96);
      const len = w * (0.08 + 0.39 * env);
      const wid = 8.5 * (0.45 + 0.65 * env);

      for (const sgn of [-1, 1]) {
        const tipX = w * 0.5 + sgn * len;
        const tipY = y - len * 0.24;
        const gLeaf = ctx.createLinearGradient(w * 0.5, y, tipX, tipY);
        const shade = 0.9 + 0.18 * rng();
        gLeaf.addColorStop(0, `rgb(${Math.round(38 * shade)},${Math.round(74 * shade)},${Math.round(40 * shade)})`);
        gLeaf.addColorStop(0.65, `rgb(${Math.round(58 * shade)},${Math.round(104 * shade)},${Math.round(50 * shade)})`);
        gLeaf.addColorStop(1, `rgb(${Math.round(82 * shade)},${Math.round(126 * shade)},${Math.round(58 * shade)})`);
        ctx.fillStyle = gLeaf;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y - wid * 0.42);
        ctx.quadraticCurveTo(w * 0.5 + sgn * len * 0.55, y - wid - len * 0.14, tipX, tipY);
        ctx.quadraticCurveTo(w * 0.5 + sgn * len * 0.52, y + wid * 0.68 - len * 0.08, w * 0.5, y + wid * 0.42);
        ctx.closePath();
        ctx.fill();

        // Subtle pinna midrib
        ctx.strokeStyle = "rgba(136,172,96,0.45)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
      }
    }
  } else {
    // Broad tropical split-leaf philodendron / monstera / bromeliad blade with lateral venation
    const gBlade = ctx.createLinearGradient(0, h, w, 0);
    gBlade.addColorStop(0, "#244729");
    gBlade.addColorStop(0.5, "#3a6b3b");
    gBlade.addColorStop(1, "#558a48");
    ctx.fillStyle = gBlade;

    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.96);
    ctx.bezierCurveTo(w * 0.06, h * 0.78, w * 0.04, h * 0.30, w * 0.5, h * 0.03);
    ctx.bezierCurveTo(w * 0.96, h * 0.30, w * 0.94, h * 0.78, w * 0.5, h * 0.96);
    ctx.closePath();
    ctx.fill();

    // Natural fenestration splits (cutouts) along margins
    ctx.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 5; k++) {
      const y = h * (0.24 + k * 0.13);
      for (const sgn of [-1, 1]) {
        if ((k + (sgn > 0 ? 1 : 0)) % 2 === 0) continue;
        ctx.beginPath();
        ctx.moveTo(w * (0.5 + sgn * 0.48), y - 10);
        ctx.quadraticCurveTo(w * (0.5 + sgn * 0.18), y + 4, w * (0.5 + sgn * 0.48), y + 15);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = "source-over";

    // Prominent midrib & secondary lateral veins
    ctx.strokeStyle = "rgba(138,176,104,0.58)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.96);
    ctx.lineTo(w * 0.5, h * 0.04);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    for (let k = 0; k < 11; k++) {
      const y = h * (0.86 - k * 0.072);
      const span = Math.sin(((k + 1) / 12) * Math.PI) * w * 0.39;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y);
        ctx.quadraticCurveTo(w * 0.5 + sgn * span * 0.6, y - 12, w * 0.5 + sgn * span, y - 28);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createInsectWingTexture() {
  const w = 256,
    h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  // Gossamer chitin wing membrane with subtle iridescent amber- pearl tint
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "rgba(232, 238, 226, 0.52)");
  g.addColorStop(0.6, "rgba(210, 228, 218, 0.38)");
  g.addColorStop(1, "rgba(195, 215, 205, 0.24)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(6, h * 0.52);
  ctx.bezierCurveTo(w * 0.28, h * 0.06, w * 0.88, h * 0.08, w - 8, h * 0.46);
  ctx.bezierCurveTo(w * 0.86, h * 0.92, w * 0.30, h * 0.88, 6, h * 0.52);
  ctx.closePath();
  ctx.fill();

  // Dark chitin wing venation network & pterostigma spot
  ctx.strokeStyle = "rgba(58, 52, 42, 0.62)";
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.lineWidth = 1.2;
  for (const vy of [0.28, 0.46, 0.64]) {
    ctx.beginPath();
    ctx.moveTo(10, h * 0.52);
    ctx.quadraticCurveTo(w * 0.52, h * vy, w - 16, h * (vy + 0.05));
    ctx.stroke();
  }
  for (let k = 1; k <= 7; k++) {
    const x = w * (0.2 + k * 0.095);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.18);
    ctx.lineTo(x - 6, h * 0.78);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(74, 58, 36, 0.72)";
  ctx.fillRect(w * 0.74, h * 0.14, 18, 7);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRainforestSkyTexture() {
  const w = 32,
    h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, h);
  // Naturalistic misty montane cloud-forest sky dome (zenith -> canopy mist -> deep forest floor)
  g.addColorStop(0.0, "#cfd9cb");
  g.addColorStop(0.32, "#b8c7b3");
  g.addColorStop(0.52, "#8ea38e");
  g.addColorStop(0.68, "#4c6451");
  g.addColorStop(1.0, "#1a2820");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
