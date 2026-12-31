import * as T from "three";
import { Explore, ground, sites, clamp, dist, shore } from "./land";
import { V, solid, load } from "./mesh";
import { town } from "./town";
import { weather, landscape, forest } from "./valley";
import { ruby } from "../ruby";
export async function world(canvas: HTMLCanvasElement) {
  const ren = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  // Software WebGL shares CPU time with simulation, especially on headless hosts.
  const gl = ren.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
    String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
  );
  ren.shadowMap.enabled = !software;
  ren.shadowMap.type = T.PCFShadowMap;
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

  const light = new T.DirectionalLight(0xffdfb7, 2.34);
  const ambient = new T.HemisphereLight(0xfff8ed, 0xe8c1a3, 1.69);
  const rim = new T.DirectionalLight(0xffebe7, 0.47);
  rim.position.set(1, 0.65, 2);
  scene.add(light, light.target, ambient, rim);
  light.castShadow = !software;
  light.shadow.mapSize.set(1536, 1536);
  Object.assign(light.shadow.camera, {
    left: -8,
    right: 8,
    top: 8,
    bottom: -8,
    near: 2,
    far: 90,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.00016;
  light.shadow.normalBias = 0.012;
  const fog = new T.FogExp2(0xffd1ab, 0.011);
  scene.fog = fog;
  const reflect = weather(scene, !software),
    tiles = landscape(scene);
  town(scene);
  const walls = solid.filter((o) => o.w && o.w > 1.5);
  const flora = forest(scene);
  const glow = { value: new T.Color() },
    amount = { value: 0 },
    center = { value: new T.Vector2() },
    radius = { value: 0 };
  const treated = new Set<T.Material>();
  scene.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.isShaderMaterial ||
      treated.has(o.material) ||
      o instanceof T.SkinnedMesh
    )
      return;
    const m = o.material as T.Material,
      modify = m.onBeforeCompile.bind(m);
    treated.add(m);
    const key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "|valley";
    m.onBeforeCompile = (s, r) => {
      modify(s, r);
      Object.assign(s.uniforms, {
        dye: glow,
        amount,
        sourceXZ: center,
        radius,
      });
      s.fragmentShader =
        "uniform vec3 dye; uniform float amount,radius;uniform vec2 sourceXZ;\n" +
        s.fragmentShader.replace(
          "#include <fog_fragment>",
          `
    vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float fade=1.-smoothstep(radius-1.,radius+1.,length(wp.xz-sourceXZ));
    vec3 pixel=gl_FragColor.rgb;
    float l=dot(pixel,vec3(.25,.61,.14));
    float eyeD=length(vViewPosition);
    float wear=sin(17.*wp.y+wp.z*.19)*sin(wp.z*1.63+wp.x*.74);
    float patina=(1.-smoothstep(.0,.26,abs(wp.y-1.17)));
    pixel*=1.-.20*patina*(.70+wear*.3)*step(.02,abs(wp.y-1.168));
    pixel+=vec3(.10,.065,.025)*pow(max(0.,dot(normalize(wp-cameraPosition),normalize(vec3(.42,.34,-.91)))),9.)*smoothstep(1.,21.,eyeD);

    gl_FragColor.rgb=mix(pixel,l*(.64+dye*1.1),fade*amount*.51);
    gl_FragColor.rgb+=amount*.115*(1.-smoothstep(.0,.6,abs(length(wp.xz-sourceXZ)-radius)));
    #include <fog_fragment>
   `,
        );
    };
  });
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
  const ray = new T.Raycaster();
  function pick(x: number, y: number) {
    ray.setFromCamera(
      new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
      cam,
    );
    const p = V(0, 0, 0);
    for (let s = 0.1; s < 125; s += 0.073) {
      ray.ray.at(s, p);
      if (p.y < Math.max(0.02, ground(p.x, p.z))) return { x: p.x, z: p.z };
    }
  }
  // A controlled replay can advance several simulation frames in one task.
  // Keep every pose update, but submit only the final frame before a paint.
  let pending = false;
  let paintTime = 0;
  function paint() {
    pending = false;
    const visible = marker.visible;
    marker.visible = false;
    reflect(ren, cam, paintTime);
    marker.visible = visible;
    ren.render(scene, cam);
  }
  function render(g: Explore, time: number, photo: boolean, aerial = false) {
    const aspect = innerWidth / innerHeight;
    const scale = Math.min(
      software ? 0.6 : 2,
      devicePixelRatio || 1,
      1760 / innerWidth,
      1580 / innerHeight,
    );
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale);
    if (canvas.width !== w || canvas.height !== h) ren.setSize(w, h, false);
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
    center.value.set(g.origin.x, g.origin.z);
    radius.value = g.wave === 1 ? 600 : g.wave * g.wave * 190;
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
    light.target.position.copy(base);
    light.position.copy(base).add(V(18, 22, -28));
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
    flora(g.x, g.z);
    for (const tile of tiles) {
      const a =
        tile.geometry.boundingSphere ??
        (tile.geometry.computeBoundingSphere(), tile.geometry.boundingSphere!);
      tile.visible = a.center.distanceTo(cam.position) < 156;
    }
    paintTime = time;
    if (!pending) {
      pending = true;
      queueMicrotask(paint);
    }
  }
  return { render, pick };
}
