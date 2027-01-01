import * as T from "three";
import { Explore, ground, sites } from "./land";
import { clamp } from "../../../runtime/walk";
import {
  HAZE,
  daylight,
  groundUnder,
  openView,
  overlay,
  shareWave,
  showSights,
} from "../../../runtime/vista";
import { V, solid, load } from "./mesh";
import { town } from "./town";
import { weather, landscape, forest } from "./valley";
import { ruby } from "../ruby";
export async function world(canvas: HTMLCanvasElement, g: Explore) {
  const view = openView(canvas);
  const ren = view.renderer;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(47, 1, 0.025, 900);
  const [actor] = await Promise.all([ruby(scene, ren), load()]);
  const { dragon, animate, skin } = actor;
  dragon.scale.setScalar(1.62);
  dragon.traverse((n) => {
    if (n instanceof T.Mesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });
  const fruit = Array.from({ length: 7 }, (_, i) => {
    const mesh = new T.Mesh(
      new T.SphereGeometry(0.077, 20, 14),
      new T.MeshStandardMaterial({
        color: i === 3 ? 0x9aaf34 : 0xf0760a,
        roughness: 0.47,
      }),
    );
    const leaf = new T.Mesh(
      new T.SphereGeometry(0.028, 8, 5),
      new T.MeshStandardMaterial({ color: 0x485626 }),
    );
    leaf.scale.set(1, 0.3, 0.55);
    leaf.position.set(0.01, 0.077, 0);
    mesh.add(leaf);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });

  const day = daylight(scene, {
    sun: 0xffdfb7,
    strength: 2.34,
    toward: [18, 22, -28],
    sky: 0xfff8ed,
    ground: 0xe8c1a3,
    fill: 1.69,
    span: 8,
    shadows: !view.software,
  });
  const rim = new T.DirectionalLight(0xffebe7, 0.47);
  rim.position.set(1, 0.65, 2);
  scene.add(rim);
  const fog = new T.FogExp2(0xffd1ab, 0.011);
  scene.fog = fog;
  const reflect = weather(scene, !view.software),
    tiles = landscape(scene);
  town(scene);
  const walls = solid.filter((o) => o.w && o.w > 1.5);
  const flora = forest(scene);
  const glow = { value: new T.Color() },
    amount = { value: 0 },
    wave = shareWave(g.spread);
  overlay(
    scene,
    {
      name: "valley",
      uniforms: { ...wave.uniforms, dye: glow, amount },
      head: HAZE + wave.glsl + "uniform vec3 dye; uniform float amount;",
      body: `
    float fade=1.-smoothstep(waveRadius-1.,waveRadius+1.,length(world.xz-waveFrom));
    vec3 pixel=gl_FragColor.rgb;
    float l=dot(pixel,vec3(.25,.61,.14));
    float wear=sin(17.*world.y+world.z*.19)*sin(world.z*1.63+world.x*.74);
    float patina=(1.-smoothstep(.0,.26,abs(world.y-1.17)));
    pixel*=1.-.20*patina*(.70+wear*.3)*step(.02,abs(world.y-1.168));
    pixel+=vec3(.10,.065,.025)*sunward(world,vec3(.42,.34,-.91),9.,1.,21.);
    gl_FragColor.rgb=mix(pixel,l*(.64+dye*1.1),fade*amount*.51);
    gl_FragColor.rgb+=amount*.115*waveEdge(world.xz,.6);`,
    },
    (mesh) => mesh instanceof T.SkinnedMesh,
  );
  const plane = new T.Mesh(
    new T.PlaneGeometry(0.97, 0.39).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){gl_FragColor=vec4(.045,.023,.011,.64*(1.-smoothstep(.12,1.,dot(q,q))));}",
    }),
  );
  scene.add(plane);
  const dest = new T.Mesh(
    new T.RingGeometry(0.104, 0.125, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xfff3b2, side: T.DoubleSide }),
  );
  scene.add(dest);
  const marker = new T.Mesh(
    new T.ConeGeometry(0.67, 1.82, 26).rotateZ(Math.PI),
    new T.MeshBasicMaterial({ color: 0xff5737, depthTest: false }),
  );
  marker.renderOrder = 100;
  scene.add(marker);
  const pick = (x: number, y: number) =>
    groundUnder(cam, canvas, x, y, (a, b) => Math.max(0.02, ground(a, b)));
  // For the replay in offline.json.
  const at = new T.Vector3();
  const body = new T.Box3();
  showSights(
    canvas,
    cam,
    g,
    {
      ruby: () =>
        body.setFromCenterAndSize(
          at.copy(dragon.position).setY(dragon.position.y + 0.16),
          V(0.5, 0.34, 0.5),
        ),
      bridge: new T.Box3(V(3, 1.1, -14.3), V(25, 4.6, -9.7)),
      // Its two ends. A straight line to the middle would swim under it.
      landing: new T.Box3(V(1.7, 1.17, -12.8), V(2.9, 2.2, -11.2)),
      bank: new T.Box3(V(25.2, 1.17, -12.8), V(26.4, 2.2, -11.2)),
    },
    ground,
  );
  function render(time: number, photo: boolean, aerial = false) {
    const aspect = view.fit();
    cam.aspect = aspect;
    cam.fov = aspect < 1 ? 59 : 47;
    cam.updateProjectionMatrix();
    for (const [i, orange] of g.objects.entries()) {
      const mesh = fruit[i];
      mesh.position.set(orange.x, 1.245, orange.z);
      mesh.rotation.x = orange.roll;
    }
    const y = g.y;
    const base = V(g.x, y, g.z),
      dx = V(0.14, ground(g.x + 0.07, g.z) - ground(g.x - 0.07, g.z), 0),
      dz = V(0, ground(g.x, g.z + 0.07) - ground(g.x, g.z - 0.07), 0.14);
    const up = g.swim ? V(0, 1, 0) : dz.cross(dx).normalize();
    const side = up
      .clone()
      .cross(V(Math.sin(g.facing), 0, Math.cos(g.facing)))
      .normalize();
    const rot = new T.Matrix4().makeBasis(side, up, side.clone().cross(up));
    dragon.position.copy(base);
    dragon.quaternion.setFromRotationMatrix(rot);
    plane.position.copy(base).addScaledVector(up, 0.0015);
    plane.quaternion.copy(dragon.quaternion);
    plane.rotateY(Math.PI / 2);
    plane.visible = !g.swim;
    animate(
      time,
      g.motion / ((0.061 / 0.62) * 1.62),
      g.striding,
      photo ? 1 : 0,
    );
    skin.a.value.set(sites[g.before]?.tone ?? "#ff0020");
    skin.b.value.set(sites[g.tone]?.tone ?? "#ff0020");
    skin.q.value = Math.min(1, g.wave * 6);
    wave.sync();
    amount.value = g.found.size ? 1 : 0;
    glow.value.copy(skin.b.value).convertLinearToSRGB();
    fog.color
      .set(0xffd1ab)
      .lerp(skin.b.value, amount.value * Math.min(1, g.wave * 2) * 0.18);
    if (g.target) {
      dest.position.set(
        g.target.x,
        Math.max(0.01, ground(g.target.x, g.target.z)) + 0.023,
        g.target.z,
      );
      dest.visible = true;
    } else dest.visible = false;
    day.follow(base);
    const aim = base.clone().add(V(0, photo ? 0.205 : 0.278, 0));
    const yaw = g.yaw,
      theta = aerial ? clamp(0.62 + g.pitch, 0.61, 1.46) : g.pitch;
    const behind = V(
      -Math.sin(yaw) * Math.cos(theta),
      Math.sin(theta),
      Math.cos(yaw) * Math.cos(theta),
    );
    let range = aerial
      ? 49
      : (photo ? 0.924 : g.range) * (aspect < 1 ? 1.4 : 1);
    const probe = V(0, 0, 0);
    for (let d = 0.13; !aerial && d < range; d += 0.09) {
      probe.copy(aim).addScaledVector(behind, d);
      if (
        ground(probe.x, probe.z) > probe.y - 0.13 ||
        walls.some(
          (b) =>
            b.w &&
            b.h &&
            Math.abs(probe.x - b.x) < b.w + 0.05 &&
            Math.abs(probe.z - b.z) < b.h + 0.05,
        )
      ) {
        range = Math.max(0.4, d - 0.07);
        break;
      }
    }
    marker.visible = aerial;
    marker.position.copy(aim);
    marker.position.y += 2.2 + 0.15 * Math.sin(time * 3);
    cam.position.copy(aim).addScaledVector(behind, range);
    cam.lookAt(aim);
    flora(g);
    for (const tile of tiles) {
      const a =
        tile.geometry.boundingSphere ??
        (tile.geometry.computeBoundingSphere(), tile.geometry.boundingSphere!);
      tile.visible = a.center.distanceTo(cam.position) < 156;
    }
    view.paint(() => {
      // The river reflects everything but the marker.
      marker.visible = false;
      reflect(ren, cam, time);
      marker.visible = aerial;
      ren.render(scene, cam);
    });
  }
  return { render, pick };
}
