import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Solid } from "../../../runtime/walk";
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
declare const textures: Record<string, string>;
export const tex: Record<string, T.Texture> = {};
export async function load() {
  await Promise.all(
    Object.entries(textures).map(async ([key, base]) => {
      const img = new Image();
      img.src = base;
      await img.decode();
      const t = new T.Texture(img);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      t.needsUpdate = true;
      tex[key] = t;
    }),
  );
}
const mats = new Map<string, T.MeshStandardMaterial>();
export function surface(key: string) {
  const m = mats.get(key);
  if (m) return m;
  const leaf = ["fern", "grass", "fir", "leaf", "pine"].includes(key),
    glass = key === "glass";
  const mat = new T.MeshStandardMaterial({
    vertexColors: !["pine", "grass", "fern", "leaf", "stone", "bark"].includes(
      key,
    ),
    map: tex[key] ?? null,
    roughness: glass ? 0.19 : 0.83,
    metalness: key === "iron" ? 0.28 : 0.01,
    side: leaf ? T.DoubleSide : T.FrontSide,
    alphaTest: leaf ? 0.41 : 0,
  });
  if (key === "cobble") mat.roughness = 0.61;
  if (!leaf && tex[key]) {
    mat.bumpMap = tex[key];
    mat.bumpScale = key === "cobble" ? 0.026 : 0.006;
  }
  if (leaf) {
    mat.emissiveMap = tex[key];
    mat.emissive.setRGB(0.17, 0.18, 0.12);
  }
  if (key === "lamp") {
    mat.emissive.setRGB(1, 0.55, 0.21);
  }
  if (key === "shelves") {
    mat.emissiveMap = tex.shelves;
    mat.emissive.setRGB(0.43, 0.36, 0.33);
  }
  if (glass) mat.emissive.setRGB(0.041, 0.054, 0.062);
  mats.set(key, mat);
  return mat;
}
export type P = [number, number, number];
export const tau = Math.PI * 2;
const cube = new T.BoxGeometry(1, 1, 1);
const tube = new T.CylinderGeometry(1, 1, 1, 10);
export class Batch {
  parts = new Map<string, T.BufferGeometry[]>();
  add(
    geo: T.BufferGeometry,
    key: string,
    color: string,
    xyz: P = [0, 0, 0],
    scale: P = [1, 1, 1],
    rot: P = [0, 0, 0],
    repeat = 0,
    quat?: T.Quaternion,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.scale(...scale);
    if (repeat) {
      const pts = g.attributes.position,
        uv = g.attributes.uv,
        n = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) {
        const x = pts.getX(i),
          y = pts.getY(i),
          z = pts.getZ(i);
        uv.setXY(
          i,
          (Math.abs(n.getX(i)) > 0.5 ? z : x) / repeat,
          (Math.abs(n.getY(i)) > 0.5 ? z : y) / repeat,
        );
      }
    }
    if (quat) g.applyQuaternion(quat);
    else if (rot[0] || rot[1] || rot[2]) {
      g.rotateX(rot[0]);
      g.rotateZ(rot[2]);
      g.rotateY(rot[1]);
    }
    g.translate(...xyz);
    const c = new T.Color(color),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key)!.push(g);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    key = "",
    repeat = 0,
    rot: P = [0, 0, 0],
  ) {
    this.add(cube, key, color, [x, y, z], [w, h, d], rot, repeat);
  }
  rod(a: P, b: P, r: number, color: string, key = "iron", top = 1) {
    const start = V(...a),
      end = V(...b),
      offset = end.clone().sub(start),
      mid = start.lerp(end, 0.5);
    this.add(
      top === 1 ? tube : new T.CylinderGeometry(top, 1, 1, 12),
      key,
      color,
      [mid.x, mid.y, mid.z],
      [r, offset.length(), r],
      [0, 0, 0],
      0,
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), offset.normalize()),
    );
  }
  flush(scene: T.Object3D, shadow = true) {
    for (const [key, parts] of this.parts) {
      const g = mergeGeometries(parts);
      const item = new T.Mesh(g, surface(key));
      item.castShadow = shadow;
      item.receiveShadow = true;
      scene.add(item);
      for (const p of parts) p.dispose();
    }
    this.parts.clear();
  }
}
export const solid: Solid[] = [];
export const wall = (x: number, z: number, w: number, h: number) =>
  solid.push({ x, z, w: w * 0.5, h: h * 0.5, r: 0 });
