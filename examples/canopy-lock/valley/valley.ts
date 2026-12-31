import * as T from "three";
import { Batch, V, tex, tau, solid, surface } from "./mesh";
import {
  terrain,
  shore,
  deck,
  noise,
  seed,
  sites,
  dist,
  step,
  ground,
} from "./land";
const common = `
float h(vec2 x){vec3 p=fract(x.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n(vec2 x){vec2 i=floor(x);vec2 f=fract(x); f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float layers(vec2 x){return .54*n(x)+.28*n(x*2.13)+.13*n(x*4.25)+.05*n(x*9.1);}
`;
export function weather(scene: T.Scene, reflections = true) {
  const time = { value: 0 },
    sun = V(0.42, 0.34, -0.91).normalize();
  const sky = new T.Mesh(
    new T.SphereGeometry(650, 48, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: sun }, time },
      vertexShader: `
 varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}
 `,
      fragmentShader:
        common +
        `
 uniform vec3 sun;uniform float time;varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);float y=max(.001,d.y),a=max(0.,dot(sun,d));
 vec3 c=mix(vec3(1.,.793,.64),vec3(.47,.716,.777),smoothstep(.045,.92,y));
 vec2 p=d.xz/(y+.085)*2.7+time*.008;
 float cloud=smoothstep(.46,.82,layers(p*vec2(.75,1.5)))*smoothstep(.03,.29,y);
 c=mix(c,vec3(1.,.888,.78),cloud*.91);
 c+=vec3(1.,.61,.29)*(.2*pow(a,12.)+.45*pow(a,145.)+1.5*smoothstep(.9997,.9999,a));
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  scene.add(sky);
  const water = new T.Mesh(
    new T.PlaneGeometry(440, 440).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        time,
        sun: { value: sun },
        mirror: { value: null },
        mirrorVP: { value: new T.Matrix4() },
      },
      vertexShader: `
 varying vec3 wp;void main(){wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
 `,
      fragmentShader:
        common +
        `
 uniform float time;uniform vec3 sun;uniform sampler2D mirror;uniform mat4 mirrorVP;
 varying vec3 wp;
 void main(){
 vec2 st=wp.xz*vec2(3.,9.);float t=time*.6;
 vec3 look=normalize(wp-cameraPosition);
 vec2 wave=vec2(layers(st+t+layers(st*.27)),layers(st.yx-vec2(t,t*.43)))-.5;
 vec3 norm=normalize(vec3(wave.x*.24,1.,wave.y*.165));
 vec3 r=reflect(look,norm);
 vec4 m=mirrorVP*vec4(wp,1.);
 vec2 uv=m.xy/m.w*.5+.5+wave*.058;
 vec3 env=texture2D(mirror,clamp(uv,.002,.998)).rgb;
 float edge=max(abs(uv.x-.5),abs(uv.y-.5));
 env=mix(env,vec3(.48,.57,.51),max(smoothstep(.43,.5,edge),step(m.w,0.)));
 float f=.22+.76*pow(1.-abs(dot(norm,-look)),3.);
 vec3 col=mix(vec3(.034,.166,.157)+wave.y*.088,env,f);
 col+=vec3(1.,.72,.43)*pow(max(0.,dot(sun,r)),325.)*3.;
 gl_FragColor=vec4(mix(col,vec3(.96,.61,.4),smoothstep(60.,200.,distance(wp,cameraPosition))),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  water.name = "River";
  scene.add(water);
  if (!reflections) {
    // Reuse the water shader's off-screen sky instead of a second scene pass.
    water.material.uniforms.mirrorVP.value.elements[15] = -1;
    return (_ren: T.WebGLRenderer, _cam: T.PerspectiveCamera, t: number) => {
      time.value = t;
    };
  }
  const rt = new T.WebGLRenderTarget(512, 288);
  const mirror = new T.PerspectiveCamera();
  const plane = new T.Plane(V(0, 1, 0), -0.02);
  water.material.uniforms.mirror.value = rt.texture;
  let last = -1;
  const lastEye = new T.Vector3(),
    lastPose = new T.Quaternion();
  return (ren: T.WebGLRenderer, cam: T.PerspectiveCamera, t: number) => {
    time.value = t;
    // A camera cut invalidates the projected reflection even between water ticks.
    const moved =
      lastEye.distanceToSquared(cam.position) > 0.64 ||
      lastPose.angleTo(cam.quaternion) > 0.13;
    if (last >= 0 && !moved && t - last < 0.11) return;
    if (last >= 0 && !moved && shore(cam.position.x, cam.position.z) > 35)
      return;
    lastEye.copy(cam.position);
    lastPose.copy(cam.quaternion);
    last = t;
    mirror.copy(cam);
    mirror.position.y *= -1;
    mirror.up.set(0, -1, 0);
    const f = cam.getWorldDirection(new T.Vector3());
    f.y *= -1;
    mirror.lookAt(f.add(mirror.position));
    mirror.updateMatrixWorld();
    water.material.uniforms.mirrorVP.value.multiplyMatrices(
      mirror.projectionMatrix,
      mirror.matrixWorldInverse,
    );
    ren.setRenderTarget(rt);
    ren.clippingPlanes = [plane];
    water.visible = false;
    ren.shadowMap.autoUpdate = false;
    ren.render(scene, mirror);
    ren.shadowMap.autoUpdate = true;
    ren.clippingPlanes = [];
    water.visible = true;
    ren.setRenderTarget(null);
  };
}
export function landscape(scene: T.Scene) {
  const skyMat = new T.MeshLambertMaterial({ color: 0x767a62 });
  for (let k = 0; k < 3; k++) {
    const g = new T.PlaneGeometry(1, 1, 360, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) * tau,
        r = 225 + 75 * k + 74 * (p.getY(i) + 0.5);
      const x = r * Math.sin(a),
        z = r * Math.cos(a);
      const ridge = 1 - Math.abs(noise(x * 0.022, z * 0.022) * 2 - 1);
      const h =
        (32 +
          60 * noise(x * 0.009, z * 0.009) +
          ridge * 28 +
          noise(x * 0.17, z * 0.17) * 8 +
          35 * k) *
          (p.getY(i) + 0.5) -
        10;
      p.setXYZ(i, x, h, z);
    }
    g.computeVertexNormals();
    skyMat.side = T.DoubleSide;
    scene.add(new T.Mesh(g, skyMat));
  }
  const groundMat = new T.MeshStandardMaterial({
    map: tex.soil,
    roughness: 1,
    bumpMap: tex.soil,
    bumpScale: 0.021,
  });
  groundMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      stone: { value: tex.stone },
      moss: { value: tex.moss },
      sand: { value: tex.sand },
    });
    s.vertexShader =
      "varying vec3 earth;varying float slope;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nearth=position;slope=normal.y;",
      );
    s.fragmentShader =
      common +
      "uniform sampler2D stone,moss,sand;varying vec3 earth;varying float slope;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
   #include <map_fragment>
   vec2 p=earth.xz;float patchwork=layers(p*.27)+.13*n(p*1.6);
   vec3 mud=diffuseColor.rgb*1.35;
   vec3 lawn=texture2D(moss,p*.41).rgb;
   vec3 rock=texture2D(stone,p*.32+earth.y*.14).rgb;
   vec3 bank=texture2D(sand,p*.62).rgb;
   vec3 a=mix(mud,lawn,smoothstep(.38,.66,patchwork)*.88);
   a=mix(a,bank,smoothstep(.35,-.04,earth.y-.24*patchwork));
   a=mix(a,rock,1.-smoothstep(.68,.94,slope+.12*(patchwork-.5)));
   diffuseColor.rgb=a*(.81+.41*n(p*.32));
   `.replace(
          "smoothstep(.35,-.04,earth.y-.24*patchwork)",
          "(1.-smoothstep(-.04,.35,earth.y-.24*patchwork))",
        ),
      );
  };
  const panels: T.Mesh[] = [];
  for (let x = -192; x < 192; x += 32)
    for (let z = -192; z < 192; z += 32) {
      const grid = new T.PlaneGeometry(32, 32, 40, 40)
        .rotateX(-Math.PI / 2)
        .translate(x + 16, 0, z + 16);
      const p = grid.attributes.position,
        uv = grid.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i),
          Z = p.getZ(i);
        p.setY(i, terrain(X, Z));
        uv.setXY(i, X * 0.48, Z * 0.48);
      }
      grid.computeVertexNormals();
      const m = new T.Mesh(grid, groundMat);
      m.receiveShadow = true;
      scene.add(m);
      panels.push(m);
    }
  return panels;
}
// Build a distant conifer crown from many photographed twig cutouts.
function crown() {
  const sheet = document.createElement("canvas");
  sheet.width = 512;
  sheet.height = 1024;
  const c = sheet.getContext("2d")!,
    img = tex.fir.image as HTMLImageElement,
    r = seed(91, 3);
  c.fillStyle = "#493924";
  c.beginPath();
  c.moveTo(253, 32);
  c.lineTo(271, 1024);
  c.lineTo(240, 1024);
  c.fill();
  for (let j = 0; j < 78; j++) {
    const h = j / 78,
      w = (0.11 + 0.8 * h ** 0.8) * (0.53 + r() * 0.56) * 238;
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(255, 28 + h * 777 + r() * 46);
      c.rotate((i ? 1 : -1) * (1.12 + r() * 0.78));
      c.drawImage(img, 327, 287, 274, 314, -w * 0.48, -w, w * 0.96, w * 1.15);
      c.restore();
    }
  }
  tex.pine = new T.CanvasTexture(sheet);
  tex.pine.colorSpace = T.SRGBColorSpace;
}
function patch(u: number, v: number, w: number, h: number) {
  const g = new T.PlaneGeometry(1, 1, 1, 4);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, u + w * uv.getX(i), v + h * uv.getY(i));
  return g;
}
export function forest(scene: T.Scene) {
  crown();
  const r = seed(112, 617),
    pine = new T.PlaneGeometry(1, 1),
    dummy = new T.Object3D();
  const trees = new T.InstancedMesh(pine, surface("pine"), 18000);
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.09, 0.28, 1, 9),
    surface("bark"),
    6000,
  );
  const rockGeo = new T.IcosahedronGeometry(1, 1);
  const rocks = new T.InstancedMesh(rockGeo, surface("stone"), 4500);
  const leaves = patch(0.15, 0.51, 0.845, 0.469);
  const bush = new T.InstancedMesh(leaves, surface("leaf"), 6200);
  let total = 0,
    n = 0,
    k = 0,
    l = 0;
  const coordinates = (x: number, z: number) =>
    Math.max(Math.abs(z) - 49, -53 - x, x - 45) > 0 &&
    !sites.some((a) => Math.abs(x - a.x) < 5 && Math.abs(z - a.z) < 5);
  for (let i = 0; i < 5800; i++) {
    const x = (r() - 0.5) * 366,
      z = (r() - 0.5) * 366;
    if (
      !coordinates(x, z) ||
      shore(x, z) < 1.8 ||
      noise(x * 0.032, z * 0.032) < 0.26
    )
      continue;
    const y = terrain(x, z),
      height = 4 + r() * 13,
      width = height * (0.32 + r() * 0.17);
    dummy.scale.set(width, height, 1);
    dummy.position.set(x, y + height * 0.46, z);
    for (let j = 0; j < 2; j++) {
      dummy.rotation.set(0, i + (j * Math.PI) / 2, 0);
      dummy.updateMatrix();
      trees.setMatrixAt(total++, dummy.matrix);
    }
    dummy.position.y = y + height * 0.21;
    dummy.scale.set(width * 0.22, height * 0.68, width * 0.22);
    dummy.updateMatrix();
    trunks.setMatrixAt(n++, dummy.matrix);
    solid.push({ x, z, r: width * 0.043 });
  }
  for (let i = 0; i < 4300; i++) {
    const x = (r() - 0.5) * 350,
      z = (r() - 0.5) * 350;
    if (!coordinates(x, z)) continue;
    const y = terrain(x, z),
      w = 0.12 + r() ** 2 * 1.48;
    dummy.scale.set(w, w * 0.78, w * 0.73);
    dummy.position.set(x, y - w * 0.33, z);
    dummy.rotation.set(r(), r() * 6, r());
    dummy.updateMatrix();
    rocks.setMatrixAt(k++, dummy.matrix);
    if (w > 0.45) solid.push({ x, z, r: w * 0.69 });
    if (k % 4 === 0)
      for (let j = 0; j < 6; j++) {
        dummy.rotation.set(r() - 0.5, r() * 6, r() * 1.4);
        dummy.scale.set(1.6, 1.13, 1);
        dummy.position.set(x + r() - 0.5, y + 0.54, z + r() - 0.5);
        dummy.updateMatrix();
        bush.setMatrixAt(l++, dummy.matrix);
      }
  }
  trees.count = total;
  trunks.count = n;
  rocks.count = k;
  bush.count = l;
  scene.add(trees, trunks, rocks, bush);
  for (const mesh of [trunks, rocks, bush, trees]) mesh.receiveShadow = true;
  trunks.castShadow = rocks.castShadow = true;
  const grass = new T.InstancedMesh(
    patch(0.185, 0.014, 0.29, 0.09),
    surface("grass"),
    9400,
  );
  const ferns = new T.InstancedMesh(
    patch(0.077, 0.059, 0.169, 0.85),
    surface("fern"),
    4200,
  );
  ferns.receiveShadow = grass.receiveShadow = true;
  scene.add(ferns, grass);
  let tx = -999,
    tz = -999;
  return (x: number, z: number) => {
    const a = Math.round(x / 5),
      b = Math.round(z / 5);
    if (tx === a && tz === b) return;
    tx = a;
    tz = b;
    let g = 0,
      f = 0;
    for (let i = a - 3; i <= a + 3; i++)
      for (let j = b - 3; j <= b + 3; j++) {
        const rand = seed(i + 351, j - 121);
        for (let m = 0; m < 92; m++) {
          const X = (i + rand() - 0.5) * 5,
            Z = (j + rand() - 0.5) * 5,
            y = ground(X, Z);
          if (
            y < 0.1 ||
            deck(X, Z) ||
            Math.hypot(x - X, z - Z) < 1.32 ||
            sites.some((site) => Math.hypot(X - site.x, Z - site.z) < 1.32)
          )
            continue;
          const h = 0.07 + rand() * 0.36;
          dummy.position.set(X, y + h * 0.31, Z);
          dummy.scale.set(h * 1.75, h, 1);
          for (let v = 0; v < 2; v++) {
            dummy.rotation.set(0.055, rand() * tau, 0);
            dummy.updateMatrix();
            grass.setMatrixAt(g++, dummy.matrix);
          }
          if (m % 13 === 0 && y > 0.4)
            for (let s = 0; s < 9; s++) {
              const az = s * 2.4,
                L = 0.23 + rand() * 0.66;
              dummy.position.set(
                X + Math.sin(az) * L * 0.31,
                y + L * 0.34,
                Z + Math.cos(az) * L * 0.31,
              );
              dummy.scale.set(L * 0.275, L, 1);
              dummy.rotation.order = "YXZ";
              dummy.rotation.set(0.48 + rand() * 0.8, az, 0.05);
              dummy.updateMatrix();
              ferns.setMatrixAt(f++, dummy.matrix);
            }
        }
      }
    for (const [mesh, num] of [
      [grass, g],
      [ferns, f],
    ] as const) {
      mesh.count = num;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };
}
