// The pinned Three.js build that playx build embeds. scripts/three-engine.mjs makes it.
import { fileURLToPath } from "node:url";
export const three = fileURLToPath(new URL("../dist/three/", import.meta.url));
export const version = "0.172.0";
// Reviewed for offline use: none of them needs a worker, WebAssembly or the network.
export const addons = [
  "controls/OrbitControls.js",
  "loaders/GLTFLoader.js",
  "utils/BufferGeometryUtils.js",
];
export const isThree = (name) => name === "three" || name.startsWith("three/");
// Upstream has two names for the same addon folder. Returns a file under dist/three.
export function threeFile(name) {
  if (name === "three") return "engine.js";
  const addon = name.replace(/^three\/(addons|examples\/jsm)\//, "");
  if (addon !== name && addons.includes(addon)) return "addons/" + addon;
  throw Error(
    `The offline Three.js build has no ${name}. It has three and ` +
      addons.map((a) => "three/addons/" + a).join(", "),
  );
}
