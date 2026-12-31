// Second subject for a Three.js entry. A finished model to walk around: no rule to win,
// an imported GLB, and a drag instead of a tap.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import model from "./lantern.glb";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const state = document.querySelector("#state")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
scene.background = new THREE.Color("#c9d8d2");
scene.add(new THREE.HemisphereLight("#ffffff", "#6d6257", 3));
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
const orbit = new OrbitControls(camera, canvas);
orbit.enableZoom = orbit.enablePan = false;
let parts = 0;

function home() {
  camera.position.set(0, 3, 9);
  orbit.target.set(0, 1.3, 0);
  orbit.update();
}
function show() {
  const turn = Math.round((orbit.getAzimuthalAngle() * 180) / Math.PI);
  const side = Math.abs(turn) < 20 ? "front" : turn > 0 ? "right" : "left";
  state.textContent = parts ? `${side} of ${parts} parts` : "loading";
}
function fit() {
  const { clientWidth: width, clientHeight: height } = canvas;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.zoom = Math.min(1, camera.aspect);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
addEventListener("keydown", (e) => {
  if (e.code === "KeyR") home();
});
orbit.addEventListener("change", show);
new ResizeObserver(fit).observe(canvas);
home();
fit();
show();
renderer.setAnimationLoop(() => renderer.render(scene, camera));
new GLTFLoader().parseAsync(model.buffer, "").then(({ scene: lantern }) => {
  lantern.traverse((node) => {
    if (node instanceof THREE.Mesh) parts += 1;
  });
  scene.add(lantern);
  show();
});
