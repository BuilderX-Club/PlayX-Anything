import * as THREE from "three";
import {
  createNaturalBarkTextures,
  createBotanicalLeafTexture,
  createInsectWingTexture,
  createRainforestSkyTexture,
} from "./textures.js";

// ---------------------------------------------------------------------------
// 1. Expansive 24-Meter 3D Winding Cloud-Forest Canopy Highway Curve
// ---------------------------------------------------------------------------
// Genuine 3D spatial trajectory winding across 3 giant emergent trees in (X, Y, Z)!
const HIGHWAY_WAYPOINTS = [
  new THREE.Vector3(-1.8, 0.15, 0.65),
  new THREE.Vector3(0.0, 0.32, 0.25),
  new THREE.Vector3(2.1, 0.62, -0.55),
  new THREE.Vector3(4.3, 0.96, 0.15),
  new THREE.Vector3(6.2, 1.22, 0.85), // Zone 1 -> Gap 1 (s ~ 7.6..9.1 m)
  new THREE.Vector3(7.9, 1.44, 0.52),
  new THREE.Vector3(9.8, 1.86, -0.68),
  new THREE.Vector3(11.9, 2.28, -1.25),
  new THREE.Vector3(14.1, 2.62, -0.35), // Zone 2 -> Gap 2 (s ~ 15.8..17.3 m)
  new THREE.Vector3(15.9, 2.88, 0.42),
  new THREE.Vector3(17.9, 3.32, 1.15),
  new THREE.Vector3(19.8, 3.72, 0.48),
  new THREE.Vector3(21.6, 3.98, -0.15), // Zone 3 Sun-Orchid Sanctuary Crown!
];

export const TOTAL_PATH_METERS = 24.0;
export const BRIDGE_GAPS = [
  { id: "rattan_1", sStart: 7.55, sEnd: 9.15, reqPrey: 2 },
  { id: "rattan_2", sStart: 15.75, sEnd: 17.35, reqPrey: 6 },
];

export function createCanopyEcosystem(scene) {
  const barkTex = createNaturalBarkTextures();
  const fernTex = createBotanicalLeafTexture("fern");
  const broadTex = createBotanicalLeafTexture("broad");
  const wingTex = createInsectWingTexture();
  const skyTex = createRainforestSkyTexture();

  // Atmospheric montane cloud-forest sky dome + exponential depth fog
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(72, 24, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false }),
  );
  scene.add(skyDome);
  scene.fog = new THREE.FogExp2(0x8fa38f, 0.036);

  const world = new THREE.Group();
  scene.add(world);

  const highwayCurve = new THREE.CatmullRomCurve3(HIGHWAY_WAYPOINTS, false, "catmullrom", 0.45);

  function branchRadiusAt(s) {
    const u = Math.max(0, Math.min(1, s / TOTAL_PATH_METERS));
    return 0.072 - 0.014 * u + 0.008 * Math.sin(s * 1.3);
  }

  function sampleBranchFrame(s) {
    const u = Math.max(0.0005, Math.min(0.9995, s / TOTAL_PATH_METERS));
    const center = highwayCurve.getPointAt(u);
    const tangent = highwayCurve.getTangentAt(u).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
    const radius = branchRadiusAt(s);
    const surface = center.clone().addScaledVector(normal, radius - 0.006);
    return { s, u, center, tangent, right, normal, radius, surface };
  }

  // Materials — Realistic Weathered Rainforest Hardwood, Mossy Lianas & Botanical Leaves
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.albedo,
    bumpMap: barkTex.bump,
    bumpScale: 0.026,
    roughness: 0.89,
    metalness: 0.0,
  });

  const trunkBarkTex = barkTex.albedo.clone();
  trunkBarkTex.needsUpdate = true;
  trunkBarkTex.repeat.set(4, 10);
  const trunkBumpTex = barkTex.bump.clone();
  trunkBumpTex.needsUpdate = true;
  trunkBumpTex.repeat.set(4, 10);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: trunkBarkTex,
    bumpMap: trunkBumpTex,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0.0,
  });

  const fernMat = new THREE.MeshStandardMaterial({
    map: fernTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.66,
    metalness: 0.0,
  });
  const broadLeafMat = new THREE.MeshStandardMaterial({
    map: broadTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.54,
    metalness: 0.0,
  });

  // Build Solid Continuous 3D Branch Spans (broken naturally at the two Rattan Gaps!)
  function addGnarledLimbSpan(s0, s1, radialSegs = 16) {
    const steps = Math.max(12, Math.round((s1 - s0) * 5));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = s0 + ((s1 - s0) * i) / steps;
      pts.push(sampleBranchFrame(s).center);
    }
    const subCurve = new THREE.CatmullRomCurve3(pts);
    const rAvg = branchRadiusAt((s0 + s1) * 0.5);
    const geo = new THREE.TubeGeometry(subCurve, steps * 2, rAvg, radialSegs, false);
    // Natural organic gnarl taper & bark irregularity
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const tu = uv.getX(i);
      const tv = uv.getY(i);
      uv.setXY(i, tu * (s1 - s0) * 0.85, tv * 1.5);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);

    // Add natural broken bark stubs at chasm ends
    for (const sEnd of [s0, s1]) {
      if (sEnd <= 0.1 || sEnd >= TOTAL_PATH_METERS - 0.1) continue;
      const fr = sampleBranchFrame(sEnd);
      const stub = new THREE.Mesh(new THREE.ConeGeometry(fr.radius * 0.92, 0.22, 10), barkMat);
      stub.position.copy(fr.center);
      const dir = sEnd === s1 ? fr.tangent : fr.tangent.clone().negate();
      stub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      world.add(stub);
    }
  }

  addGnarledLimbSpan(0.0, BRIDGE_GAPS[0].sStart);
  addGnarledLimbSpan(BRIDGE_GAPS[0].sEnd, BRIDGE_GAPS[1].sStart);
  addGnarledLimbSpan(BRIDGE_GAPS[1].sEnd, TOTAL_PATH_METERS);

  // -------------------------------------------------------------------------
  // 2. Massive Emergent Cloud-Forest Tree Trunks, Offshoot Limbs & Deep Forest
  // -------------------------------------------------------------------------
  const EMERGENT_TREES = [
    { x: -2.2, z: 0.9, rTop: 0.62, rBot: 1.05, h: 28, leanX: 0.04, leanZ: -0.03 },
    { x: 6.9, z: 1.45, rTop: 0.56, rBot: 0.96, h: 30, leanX: -0.03, leanZ: -0.04 },
    { x: 15.0, z: -0.95, rTop: 0.54, rBot: 0.92, h: 32, leanX: 0.03, leanZ: 0.04 },
    { x: 22.1, z: -0.45, rTop: 0.65, rBot: 1.12, h: 34, leanX: -0.04, leanZ: 0.02 },
    // Deep background & midground rainforest silhouettes creating vast multi-plane 3D parallax!
    { x: 2.5, z: -5.8, rTop: 0.72, rBot: 1.25, h: 36, leanX: 0.02, leanZ: 0.01 },
    { x: 10.5, z: -7.2, rTop: 0.85, rBot: 1.42, h: 38, leanX: -0.03, leanZ: 0.02 },
    { x: 18.5, z: -6.2, rTop: 0.76, rBot: 1.28, h: 36, leanX: 0.02, leanZ: -0.02 },
    { x: 4.2, z: 4.8, rTop: 0.55, rBot: 0.95, h: 30, leanX: -0.02, leanZ: 0.03 },
    { x: 13.4, z: 5.2, rTop: 0.62, rBot: 1.08, h: 32, leanX: 0.03, leanZ: -0.02 },
    { x: -6.5, z: -4.5, rTop: 0.80, rBot: 1.35, h: 34, leanX: 0.03, leanZ: 0.02 },
    { x: 26.8, z: -4.2, rTop: 0.84, rBot: 1.40, h: 36, leanX: -0.02, leanZ: -0.02 },
  ];

  // Shared Curved Botanical Frond Geometry (arched 3D leaf blade, NOT flat quads or cartoon spheres!)
  function makeArchedLeafGeo(width, length, arch = 0.22) {
    const geo = new THREE.PlaneGeometry(width, length, 3, 7);
    geo.translate(0, length * 0.48, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / Math.max(0.01, length);
      const x = pos.getX(i);
      pos.setZ(i, -arch * length * y * y - Math.abs(x) * 0.18);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const fernBladeGeo = makeArchedLeafGeo(0.36, 0.78, 0.28);
  const broadBladeGeo = makeArchedLeafGeo(0.42, 0.64, 0.19);
  const canopyBoughLeafGeo = makeArchedLeafGeo(1.4, 2.2, 0.24);

  const swayingFoliage = [];

  function spawnEpiphyteRosette(origin, normal, scale = 1.0, isFern = true) {
    const g = new THREE.Group();
    g.position.copy(origin);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const count = isFern ? 7 : 5;
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + (k % 2) * 0.25;
      const blade = new THREE.Mesh(isFern ? fernBladeGeo : broadBladeGeo, isFern ? fernMat : broadLeafMat);
      blade.scale.setScalar(scale * (0.82 + 0.28 * ((k * 37) % 5) * 0.2));
      blade.rotation.y = ang;
      blade.rotation.x = isFern ? 0.58 + (k % 3) * 0.14 : 0.45 + (k % 2) * 0.18;
      blade.castShadow = true;
      g.add(blade);
    }
    world.add(g);
    swayingFoliage.push({ obj: g, baseRotZ: g.rotation.z, phase: origin.x * 0.7 + origin.z });
  }

  for (const tr of EMERGENT_TREES) {
    const tGeo = new THREE.CylinderGeometry(tr.rTop, tr.rBot, tr.h, 18, 6);
    const tMesh = new THREE.Mesh(tGeo, trunkMat);
    tMesh.position.set(tr.x, tr.h * 0.5 - 11.0, tr.z);
    tMesh.rotation.set(tr.leanZ, (tr.x * 1.3) % 6.28, tr.leanX);
    tMesh.receiveShadow = true;
    world.add(tMesh);

    // High overhead leafy canopy crown sprays on every emergent trunk
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2 + tr.x;
      const crownLeaf = new THREE.Mesh(canopyBoughLeafGeo, c % 2 === 0 ? fernMat : broadLeafMat);
      crownLeaf.position.set(tr.x + Math.cos(ca) * tr.rTop * 0.8, 5.2 + (c % 3) * 1.1, tr.z + Math.sin(ca) * tr.rTop * 0.8);
      crownLeaf.rotation.y = ca;
      crownLeaf.rotation.x = 0.72;
      crownLeaf.scale.setScalar(1.4 + (c % 2) * 0.4);
      world.add(crownLeaf);
    }
  }

  // Offshoot lateral branches, mossy knots & epiphytic fern/monstera clusters along the 24m highway!
  for (let s = 0.7; s < TOTAL_PATH_METERS - 0.6; s += 1.35) {
    if (BRIDGE_GAPS.some((g) => s > g.sStart - 0.25 && s < g.sEnd + 0.25)) continue;
    const fr = sampleBranchFrame(s);
    const side = Math.sin(s * 3.7) >= 0 ? 1 : -1;

    // Secondary forked lateral offshoot bough extending into 3D space!
    if (Math.cos(s * 2.1) > -0.25) {
      const p0 = fr.center.clone();
      const outDir = fr.right
        .clone()
        .multiplyScalar(side * 0.85)
        .addScaledVector(fr.tangent, 0.45)
        .addScaledVector(fr.normal, 0.24)
        .normalize();
      const p1 = p0.clone().addScaledVector(outDir, 0.85);
      const p2 = p1.clone().addScaledVector(outDir, 0.95).add(new THREE.Vector3(0, 0.22, side * 0.25));
      const offGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, p2]), 12, fr.radius * 0.48, 10, false);
      const offMesh = new THREE.Mesh(offGeo, barkMat);
      offMesh.castShadow = true;
      world.add(offMesh);
      spawnEpiphyteRosette(p1, fr.normal, 0.78, s % 2.7 < 1.35);
      spawnEpiphyteRosette(p2, new THREE.Vector3(0, 1, 0), 0.95, true);
    }

    // Epiphytic moss & bromeliad/fern clusters cradling the far (-right) side of the main limb so camera sightline stays unobstructed!
    if (Math.sin(s * 5.1) > 0.22) {
      const farSide = -1;
      const sideOrigin = fr.center
        .clone()
        .addScaledVector(fr.right, farSide * fr.radius * 0.92)
        .addScaledVector(fr.normal, fr.radius * 0.15);
      const sideNorm = fr.normal.clone().multiplyScalar(0.55).addScaledVector(fr.right, farSide * 0.82).normalize();
      spawnEpiphyteRosette(sideOrigin, sideNorm, 0.44, s % 2 < 1);
    }
  }

  // Hanging Woody Rainforest Lianas (Catenary vines draped across 3D midground & background)
  const lianaMat = new THREE.MeshStandardMaterial({
    map: barkTex.albedo,
    roughness: 0.86,
    color: 0x6f7a58,
  });
  for (const [x0, y0, z0, x1, y1, z1, sag] of [
    [-0.5, 4.5, -1.8, 5.5, 3.8, -2.4, 1.9],
    [4.2, 5.2, 1.9, 9.5, 4.6, 1.4, 2.2],
    [8.0, 5.6, -2.5, 14.8, 5.0, -1.9, 2.4],
    [13.5, 6.2, 1.8, 19.6, 5.8, 2.1, 2.1],
    [16.2, 6.4, -2.2, 22.4, 5.6, -1.2, 1.8],
  ]) {
    const mid = new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5 - sag, (z0 + z1) * 0.5);
    const lGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(x0, y0, z0), mid, new THREE.Vector3(x1, y1, z1)]),
      20,
      0.026,
      8,
      false,
    );
    world.add(new THREE.Mesh(lGeo, lianaMat));
  }

  // Diagonal Dappled Canopy Sun-Shafts (Tyndall forest light beams) & Drifting Forest Pollen Motes
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xf4f2dc,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (const [bx, by, bz, scale] of [
    [1.8, 3.8, -1.2, 1.0],
    [8.6, 4.5, -0.8, 1.25],
    [15.4, 5.2, 0.3, 1.15],
    [21.4, 5.6, -0.2, 1.35],
  ]) {
    const bGeo = new THREE.CylinderGeometry(0.35 * scale, 1.25 * scale, 9.5, 14, 1, true);
    const beam = new THREE.Mesh(bGeo, beamMat);
    beam.position.set(bx, by, bz);
    beam.rotation.set(0.18, 0.2, -0.32);
    world.add(beam);
  }

  const moteCount = 260;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -2 + ((i * 73) % 260) * 0.1;
    motePos[i * 3 + 1] = -0.5 + ((i * 41) % 60) * 0.1;
    motePos[i * 3 + 2] = -3.5 + ((i * 29) % 70) * 0.1;
  }
  const moteCanvas = document.createElement("canvas");
  moteCanvas.width = moteCanvas.height = 32;
  const mctx = moteCanvas.getContext("2d");
  const mg = mctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  mg.addColorStop(0, "rgba(246, 242, 214, 0.95)");
  mg.addColorStop(0.45, "rgba(232, 236, 204, 0.45)");
  mg.addColorStop(1, "rgba(220, 230, 200, 0.0)");
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 32, 32);
  const moteTex = new THREE.CanvasTexture(moteCanvas);

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: moteTex,
      size: 0.045,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  world.add(motes);

  // -------------------------------------------------------------------------
  // 3. Naturalistic Interactive Canopy Elements (Rattan Vine Shoots, Knot Anchors,
  //    Dew Calyxes, Resin Pods & Epiphytic Sun-Orchid Sanctuary)
  // -------------------------------------------------------------------------
  const rattanBridges = BRIDGE_GAPS.map((gap) => {
    const f0 = sampleBranchFrame(gap.sStart);
    const f1 = sampleBranchFrame(gap.sEnd);
    const spanVec = f1.center.clone().sub(f0.center);
    const spanLen = spanVec.length();

    const pivot = new THREE.Group();
    pivot.position.copy(f0.center);
    // Align local +X along the gap span vector (f0 -> f1) and local +Y along f0.normal!
    const xDir = spanVec.clone().normalize();
    const zDir = new THREE.Vector3().crossVectors(xDir, f0.normal).normalize();
    const yDir = new THREE.Vector3().crossVectors(zDir, xDir).normalize();
    pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xDir, yDir, zDir));
    world.add(pivot);

    const hinge = new THREE.Group();
    // Starts arched upward ~53 deg right above chasm edge so tendril hangs clearly in camera view!
    hinge.rotation.z = 0.92;
    pivot.add(hinge);

    const shootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spanLen * 0.36, 0.04, 0.02),
      new THREE.Vector3(spanLen * 0.72, 0.03, -0.02),
      new THREE.Vector3(spanLen * 1.03, 0.0, 0),
    ]);
    const rattanMesh = new THREE.Mesh(new THREE.TubeGeometry(shootCurve, 18, 0.042, 12, false), lianaMat);
    rattanMesh.castShadow = true;
    rattanMesh.receiveShadow = true;
    hinge.add(rattanMesh);

    // Naturalistic coiled tendril & young leaf cluster at mid-upper rattan shoot (ergonomic grapple point!)
    const tendrilPts = [];
    for (let k = 0; k <= 18; k++) {
      const t = k / 18;
      const a = t * Math.PI * 3.2;
      const r = 0.082 * (1 - t * 0.65);
      tendrilPts.push(new THREE.Vector3(spanLen * 0.58 + Math.cos(a) * r, 0.04 + Math.sin(a) * r, (t - 0.5) * 0.04));
    }
    const tendrilMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tendrilPts), 20, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x6f8f4a, roughness: 0.62 }),
    );
    hinge.add(tendrilMesh);

    for (let k = 0; k < 3; k++) {
      const lf = new THREE.Mesh(fernBladeGeo, fernMat);
      lf.scale.setScalar(0.38);
      lf.position.set(spanLen * (0.45 + k * 0.24), 0.03, 0);
      lf.rotation.set(0.6, k * 2.1, 0.4);
      hinge.add(lf);
    }

    const tipLocal = new THREE.Vector3(spanLen * 0.58, 0.05, 0);
    return {
      ...gap,
      pivot,
      hinge,
      tipLocal,
      lowered: false,
      anim: 0,
      getTipWorld: () => hinge.localToWorld(tipLocal.clone()),
    };
  });

  // Natural Epiphytic Sun-Orchid Sanctuary at Crown Summit (s = 22.8 m)
  const goalFrame = sampleBranchFrame(22.85);
  const orchidSanctuary = new THREE.Group();
  orchidSanctuary.position.copy(goalFrame.surface);
  orchidSanctuary.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), goalFrame.normal);
  // Nest of broad bromeliad leaves cradling multi-layered botanical Cattleya/Dendrobium sun-orchids
  for (let k = 0; k < 8; k++) {
    const lf = new THREE.Mesh(broadBladeGeo, broadLeafMat);
    lf.scale.setScalar(0.58);
    lf.rotation.y = (k / 8) * Math.PI * 2;
    lf.rotation.x = 0.68;
    orchidSanctuary.add(lf);
  }
  const sepalMat = new THREE.MeshStandardMaterial({
    color: 0xe8b84b,
    emissive: 0x2e1f04,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const labellumMat = new THREE.MeshStandardMaterial({
    color: 0xc9522e,
    emissive: 0x290a03,
    roughness: 0.38,
  });
  for (let fl = 0; fl < 3; fl++) {
    const fg = new THREE.Group();
    const fa = (fl / 3) * Math.PI * 2 + 0.4;
    fg.position.set(Math.cos(fa) * 0.07, 0.07 + fl * 0.025, Math.sin(fa) * 0.07);
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const pet = new THREE.Mesh(broadBladeGeo, sepalMat);
      pet.scale.set(0.18, 0.16, 0.16);
      pet.rotation.y = pa;
      pet.rotation.x = 0.65;
      fg.add(pet);
    }
    const lip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), labellumMat);
    lip.scale.set(1.2, 0.7, 1.5);
    lip.position.y = 0.015;
    fg.add(lip);
    orchidSanctuary.add(fg);
  }
  world.add(orchidSanctuary);

  // -------------------------------------------------------------------------
  // 4. Naturalistic Articulated 3D Arboreal Insects & Ecological Props
  // -------------------------------------------------------------------------
  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTex,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.18,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x261f18, roughness: 0.55 });

  function buildArticulatedInsect(species) {
    const root = new THREE.Group();
    const isDamselfly = species === "damselfly";
    const isHornet = species === "hornet";

    // Naturalistic biological chitin materials (iridescent bronze-olive beetle/cicada, emerald damselfly, banded chestnut hornet)
    const thoraxMat = new THREE.MeshStandardMaterial({
      color: isHornet ? 0x4a2414 : isDamselfly ? 0x1d6e5f : 0x5f7332,
      roughness: isDamselfly ? 0.26 : 0.34,
      metalness: isDamselfly ? 0.38 : 0.22,
    });
    const abdomenMat = new THREE.MeshStandardMaterial({
      color: isHornet ? 0xc47422 : isDamselfly ? 0x268a77 : 0x8f772e,
      roughness: 0.32,
      metalness: isDamselfly ? 0.32 : 0.16,
    });
    const darkBandMat = new THREE.MeshStandardMaterial({ color: 0x231811, roughness: 0.4 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.12 });

    // Head + dual compound eyes + slender antennae
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), thoraxMat);
    head.position.set(0.028, 0.003, 0);
    root.add(head);
    for (const sgn of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), eyeMat);
      eye.position.set(0.035, 0.006, sgn * 0.009);
      root.add(eye);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.0016, 0.026, 5), legMat);
      ant.position.set(0.044, 0.013, sgn * 0.008);
      ant.rotation.set(sgn * 0.3, 0, -0.85);
      root.add(ant);
    }

    // Sculpted chitin thorax
    const thx = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), thoraxMat);
    thx.scale.set(1.35, 0.95, 0.92);
    root.add(thx);

    // Tapered segmented abdomen (elongated 5-segment tail on damselfly; banded wasp gaster on hornet!)
    if (isDamselfly) {
      for (let seg = 0; seg < 5; seg++) {
        const sg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055 * (1 - seg * 0.08), 0.0065 * (1 - seg * 0.08), 0.026, 8),
          seg % 2 === 0 ? abdomenMat : thoraxMat,
        );
        sg.rotation.z = Math.PI / 2;
        sg.position.set(-0.032 - seg * 0.024, -0.003 - seg * 0.0015, 0);
        root.add(sg);
      }
    } else {
      const abd = new THREE.Mesh(new THREE.SphereGeometry(isHornet ? 0.026 : 0.023, 12, 10), abdomenMat);
      abd.scale.set(isHornet ? 1.55 : 1.35, 0.85, 0.88);
      abd.position.set(-0.040, -0.004, 0);
      root.add(abd);
      if (isHornet) {
        // Naturalistic dark Vespa chitin tergite bands + rear stinger tip
        for (const bx of [-0.028, -0.044, -0.058]) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.007, 12), darkBandMat);
          ring.rotation.z = Math.PI / 2;
          ring.position.set(bx, -0.004, 0);
          root.add(ring);
        }
        const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.018, 6), darkBandMat);
        stinger.rotation.z = Math.PI / 2;
        stinger.position.set(-0.082, -0.006, 0);
        root.add(stinger);
      }
    }

    // 6 slender jointed insect legs tucked beneath thorax
    for (let l = 0; l < 3; l++) {
      for (const sgn of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.001, 0.032, 5), legMat);
        leg.position.set(0.012 - l * 0.013, -0.019, sgn * 0.014);
        leg.rotation.set(sgn * 0.55, 0, (l - 1) * 0.35);
        root.add(leg);
      }
    }

    // 4 articulated gossamer veined wings (forewings + hindwings)
    const wings = [];
    const wLen = isDamselfly ? 0.095 : isHornet ? 0.078 : 0.068;
    const wWid = isDamselfly ? 0.028 : 0.032;
    const wGeo = new THREE.PlaneGeometry(wLen, wWid);
    wGeo.translate(wLen * 0.46, 0, 0);

    for (const [pairIdx, xOff, scale] of [
      [0, 0.006, 1.0],
      [1, -0.008, 0.84],
    ]) {
      for (const sgn of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set(xOff, 0.014, sgn * 0.008);
        const wm = new THREE.Mesh(wGeo, wingMat);
        wm.scale.set(scale, sgn * scale, 1);
        wm.rotation.y = sgn > 0 ? -Math.PI / 2 + 0.18 - pairIdx * 0.22 : Math.PI / 2 - 0.18 + pairIdx * 0.22;
        pivot.add(wm);
        root.add(pivot);
        wings.push({ pivot, sgn, pairIdx });
      }
    }
    root.userData.wings = wings;
    root.scale.setScalar(1.22);
    return root;
  }

  // Build Natural Ecological Props: Bark-Knot Grapple Anchors, Morning-Dew Calyxes & Amber Resin Blisters
  function buildEcologicalProp(kind) {
    const g = new THREE.Group();
    if (kind === "knot_anchor") {
      // Gnarled mossy bough burl / vine loop for tongue-grapple traversal!
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.022, 10, 18), barkMat);
      g.add(knot);
      const mossCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c8548, roughness: 0.82 }),
      );
      mossCap.position.y = 0.025;
      g.add(mossCap);
    } else if (kind === "dew_calyx") {
      // Translucent morning-dew nectar blossom calyx (restores stamina & lures damselflies!)
      for (let k = 0; k < 4; k++) {
        const lf = new THREE.Mesh(broadBladeGeo, fernMat);
        lf.scale.setScalar(0.18);
        lf.rotation.y = (k / 4) * Math.PI * 2;
        lf.rotation.x = 0.7;
        g.add(lf);
      }
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 14, 12),
        new THREE.MeshStandardMaterial({
          color: 0xd9edd8,
          emissive: 0x1a3b2a,
          roughness: 0.08,
          metalness: 0.05,
          transparent: true,
          opacity: 0.86,
        }),
      );
      drop.position.y = 0.024;
      g.add(drop);
    } else if (kind === "resin_pod") {
      // Golden pine/canopy resin sap blister (bursts sticky amber mist that neutralizes nearby hornets!)
      const barkBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.03, 10), barkMat);
      g.add(barkBase);
      const sap = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 14, 12),
        new THREE.MeshStandardMaterial({
          color: 0xd98a26,
          emissive: 0x3b1f03,
          roughness: 0.14,
          transparent: true,
          opacity: 0.90,
        }),
      );
      sap.scale.set(1.0, 1.25, 1.0);
      sap.position.y = 0.028;
      g.add(sap);
    }
    return g;
  }

  // -------------------------------------------------------------------------
  // 5. Dynamic 20-Ring Sculpted Bi-Lobed 3D Ballistic Chameleon Tongue Mesh
  // -------------------------------------------------------------------------
  const TONGUE_RINGS = 20;
  const TONGUE_SIDES = 12;
  const tongueVertCount = (TONGUE_RINGS + 1) * TONGUE_SIDES + 2;
  const tonguePos = new Float32Array(tongueVertCount * 3);
  const tongueColors = new Float32Array(tongueVertCount * 3);
  const tongueIndices = [];

  for (let r = 0; r <= TONGUE_RINGS; r++) {
    const u = r / TONGUE_RINGS;
    for (let k = 0; k < TONGUE_SIDES; k++) {
      const vi = (r * TONGUE_SIDES + k) * 3;
      // Naturalistic biological hyoid muscle gradient: warm rose-flesh shaft -> glossy amber-terracotta sticky mucus pad
      const clubBlend = Math.max(0, (u - 0.72) / 0.28);
      tongueColors[vi] = 0.72 + 0.10 * clubBlend;
      tongueColors[vi + 1] = 0.36 - 0.04 * clubBlend;
      tongueColors[vi + 2] = 0.34 - 0.06 * clubBlend;
    }
  }
  const baseCapIdx = (TONGUE_RINGS + 1) * TONGUE_SIDES;
  const tipCapIdx = baseCapIdx + 1;
  tongueColors[baseCapIdx * 3] = 0.70;
  tongueColors[baseCapIdx * 3 + 1] = 0.35;
  tongueColors[baseCapIdx * 3 + 2] = 0.33;
  tongueColors[tipCapIdx * 3] = 0.82;
  tongueColors[tipCapIdx * 3 + 1] = 0.33;
  tongueColors[tipCapIdx * 3 + 2] = 0.28;

  for (let r = 0; r < TONGUE_RINGS; r++) {
    for (let k = 0; k < TONGUE_SIDES; k++) {
      const kn = (k + 1) % TONGUE_SIDES;
      const a = r * TONGUE_SIDES + k;
      const b = r * TONGUE_SIDES + kn;
      const c = (r + 1) * TONGUE_SIDES + kn;
      const d = (r + 1) * TONGUE_SIDES + k;
      tongueIndices.push(a, b, c, a, c, d);
    }
  }
  for (let k = 0; k < TONGUE_SIDES; k++) {
    const kn = (k + 1) % TONGUE_SIDES;
    tongueIndices.push(baseCapIdx, kn, k);
    const lastOff = TONGUE_RINGS * TONGUE_SIDES;
    tongueIndices.push(lastOff + k, lastOff + kn, tipCapIdx);
  }

  const tongueGeo = new THREE.BufferGeometry();
  tongueGeo.setAttribute("position", new THREE.BufferAttribute(tonguePos, 3));
  tongueGeo.setAttribute("color", new THREE.BufferAttribute(tongueColors, 3));
  tongueGeo.setIndex(tongueIndices);

  const tongueMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.17,
    metalness: 0.02,
  });
  const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
  tongueMesh.castShadow = true;
  tongueMesh.frustumCulled = false;
  tongueMesh.visible = false;
  world.add(tongueMesh);

  function updateSculptedTongue(mouthW, tipW, upHint, phase, whipAmp = 0.0, cupFlare = 0.0, tension = 0.0) {
    const span = tipW.clone().sub(mouthW);
    const dist = span.length();
    if (dist < 0.004) {
      tongueMesh.visible = false;
      return;
    }
    tongueMesh.visible = true;
    const fwd = span.clone().divideScalar(dist);
    const side = new THREE.Vector3().crossVectors(fwd, upHint).normalize();
    if (side.lengthSq() < 0.1) side.set(1, 0, 0);
    const up = new THREE.Vector3().crossVectors(side, fwd).normalize();

    const posAttr = tongueGeo.attributes.position;
    for (let r = 0; r <= TONGUE_RINGS; r++) {
      const u = r / TONGUE_RINGS;
      // Organic whip wave during supersonic projection + slight gravity sag / tensile tautness during pull
      const env = Math.sin(u * Math.PI);
      const whip = whipAmp * env * Math.sin(u * Math.PI * 2.6 - phase * 11.0);
      const sag = -0.028 * env * (1.0 - tension) * Math.min(1.4, dist);

      const cx = mouthW.x + span.x * u + side.x * whip * 0.4 + up.x * (whip + sag);
      const cy = mouthW.y + span.y * u + side.y * whip * 0.4 + up.y * (whip + sag);
      const cz = mouthW.z + span.z * u + side.z * whip * 0.4 + up.z * (whip + sag);

      // Anatomical cross-section: muscular hyoid base -> slender collagen shaft -> bi-lobed sticky accelerator club!
      const stretchThin = 1.0 - 0.22 * tension * env;
      let rx = (0.0075 * (1 - u * 0.42)) * stretchThin;
      let ry = rx * 0.92;
      if (u > 0.78) {
        const cu = (u - 0.78) / 0.22;
        const bulb = Math.sin(cu * Math.PI * 0.88);
        const flare = 1.0 + 0.38 * cupFlare;
        rx += 0.0115 * bulb * flare;
        ry += 0.0085 * bulb * flare;
      }

      for (let k = 0; k < TONGUE_SIDES; k++) {
        const ang = (k / TONGUE_SIDES) * Math.PI * 2;
        // Subtle bi-lobed median groove on the club head
        const bilobe = u > 0.82 ? 1.0 - 0.16 * Math.pow(Math.sin(ang), 2) : 1.0;
        const ca = Math.cos(ang) * rx * bilobe;
        const sa = Math.sin(ang) * ry * bilobe;
        const vi = r * TONGUE_SIDES + k;
        posAttr.setXYZ(vi, cx + side.x * ca + up.x * sa, cy + side.y * ca + up.y * sa, cz + side.z * ca + up.z * sa);
      }
    }
    posAttr.setXYZ(baseCapIdx, mouthW.x, mouthW.y, mouthW.z);
    posAttr.setXYZ(tipCapIdx, tipW.x + fwd.x * 0.006, tipW.y + fwd.y * 0.006, tipW.z + fwd.z * 0.006);
    posAttr.needsUpdate = true;
    tongueGeo.computeVertexNormals();
  }

  return {
    world,
    highwayCurve,
    sampleBranchFrame,
    rattanBridges,
    orchidSanctuary,
    goalFrame,
    swayingFoliage,
    motes,
    buildArticulatedInsect,
    buildEcologicalProp,
    tongueMesh,
    updateSculptedTongue,
  };
}
