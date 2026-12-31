import * as THREE from "three";

const title = "Untitled";
const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const state = document.querySelector("#state")!;

// Metres, y up. One renderer, one camera and one clock for the whole game.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
scene.background = new THREE.Color("#16202b");
scene.fog = new THREE.Fog("#16202b", 8, 26);
const sun = new THREE.DirectionalLight("#ffe2b8", 2.6);
sun.position.set(3, 5, 4);
scene.add(sun, new THREE.HemisphereLight("#9fc3e8", "#2b2a33", 1.2));

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: "#33475a", roughness: 1 }),
);
const lamp = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.8, 1),
  new THREE.MeshStandardMaterial({ color: "#f2b45a", flatShading: true }),
);
scene.add(ground, lamp);

// Replace this rule with your own.
let count = 0;
let spin = 0;
function act() {
  count += 1;
  show();
}
function reset() {
  count = 0;
  spin = 0;
  show();
}
// Short text for offline.json and screen readers.
function show() {
  state.textContent = "count " + count;
}
function update(seconds: number) {
  spin += (count * 0.5 - spin) * Math.min(1, seconds * 6);
  lamp.rotation.y = spin;
  lamp.position.y = 1 + Math.min(count, 6) * 0.1;
}

// A round target suits a finger, and a ray along the edge of two faces can miss both.
const reach = new THREE.Sphere(lamp.position, 0.95);
const ray = new THREE.Raycaster();
canvas.addEventListener("pointerdown", (e) => {
  const box = canvas.getBoundingClientRect();
  const point = new THREE.Vector2(
    ((e.clientX - box.left) / box.width) * 2 - 1,
    1 - ((e.clientY - box.top) / box.height) * 2,
  );
  ray.setFromCamera(point, camera);
  if (ray.ray.intersectsSphere(reach)) act();
});
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space") act();
  if (e.code === "KeyR") reset();
});

// Fills the page, sharp up to twice the page pixels. A tall screen steps back, so
// the subject keeps its width.
function fit() {
  const { clientWidth: width, clientHeight: height } = canvas;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  const away = 5.5 / Math.min(1, camera.aspect * 1.4);
  camera.position.set(0, 1 + away * 0.28, away);
  camera.lookAt(0, 1, 0);
  camera.updateProjectionMatrix();
  // Resizing clears the canvas, and a tap aims with the camera last drawn.
  renderer.render(scene, camera);
}
new ResizeObserver(fit).observe(canvas);

let last = 0;
renderer.setAnimationLoop((now) => {
  // A hidden page pauses. It does not leap when it returns.
  update(Math.min(0.05, (now - last) / 1000));
  last = now;
  renderer.render(scene, camera);
});
document.title = title;
fit();
show();
