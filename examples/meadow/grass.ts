// Grass over the whole field from two small patches. Each slides along with the camera: a
// tuft that leaves on one side comes back on the other, always at the same spots in the
// world, so nothing swims and the script does no work. After Anime Meadow, MIT.
import * as THREE from "three";
import { random } from "playx/walk";
import { coat, ink, lit, type Air } from "./paint";

type Patch = {
  // Tufts, blades in a tuft and steps along a blade.
  tufts: number;
  blades: number;
  rows: number;
  // Metres: width of the patch, of a tuft and of a blade, and height of the grass.
  span: number;
  wide: number;
  thick: number;
  tall: number;
  // Drawn between these distances from the eye.
  from: number;
  to: number;
};

// Each blade is a strip that narrows to a point.
function tuft({ blades, rows, wide }: Patch) {
  const at: number[] = [],
    blade: number[] = [],
    faces: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = b * 2.4 + 0.4,
      r = wide * Math.sqrt((b + 0.35) / blades),
      first = at.length / 3;
    for (let i = 0; i <= rows; i++)
      for (const side of i === rows ? [0] : [-1, 1]) {
        at.push(side, i / rows, 0);
        blade.push(Math.cos(a) * r, Math.sin(a) * r, a * 1.7, (b * 0.618) % 1);
      }
    for (let i = 0; i < rows; i++) {
      const k = first + i * 2;
      faces.push(k, k + 1, k + 2);
      if (i < rows - 1) faces.push(k + 2, k + 1, k + 3);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("blade", new THREE.Float32BufferAttribute(blade, 4));
  g.setIndex(faces);
  return g;
}

export function grass(air: Air, own: Patch) {
  const count = Math.round(own.tufts * air.rich),
    side = Math.ceil(Math.sqrt(count)),
    cell = own.span / side;
  const r = random(own.tufts, 3);
  // A shaken grid has neither gaps nor rows. It is filled in mixed order, so drawing only the
  // first half of the list thins the whole field evenly.
  const seats = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const k = (i * 7919) % (side * side);
    seats.set(
      [
        ((k % side) + r()) * cell,
        (Math.floor(k / side) + r()) * cell,
        r() * 6.28,
        r(),
      ],
      i * 4,
    );
  }
  const shape = tuft(own);
  shape.setAttribute("tuft", new THREE.InstancedBufferAttribute(seats, 4));
  shape.instanceCount = count;
  const middle = { value: new THREE.Vector2() };
  const f = (x: number) => x.toFixed(3);
  // Fewer tufts grow wider, so a light field is not a bald one.
  const thick = own.thick / Math.sqrt(Math.max(0.3, air.rich));
  const mesh = new THREE.Mesh(
    shape,
    coat(
      lit({ side: THREE.DoubleSide, vertexColors: false }),
      "grass-" + own.tufts,
      air,
      {
        head: "varying vec3 root_,tip_;varying float up,through;",
        vertexHead:
          "attribute vec4 blade,tuft;uniform vec2 middle;vec3 foot_;\n",
        normal: "objectNormal=vec3(0.,1.,0.);",
        shape: `
up=position.y;root_=tip_=vec3(0.);through=0.;foot_=vec3(0.);
transformed=vec3(0.,-1000.,0.);
vec2 at=tuft.xy+floor((middle-tuft.xy)/${f(own.span)}+.5)*${f(own.span)};
float c0=cos(tuft.z),s0=sin(tuft.z);
at+=mat2(c0,s0,-s0,c0)*blade.xy;
float one=fract(tuft.w+blade.w*7.31),age=turned(at)-one*.3;
float rim=turf(at),away=distance(cameraPosition.xz,at);
vec2 off=abs(at-middle)/${f(own.span / 2)};
// Short where people tread, tall in the open. It sinks at the rim of the patch.
float size=smoothstep(.02,.3,rim+(one-.5)*.3)*spring(age*1.15)*smoothstep(1.,.86,max(off.x,off.y))
  *smoothstep(${f(own.from * 0.72)},${f(own.from + 0.01)},away+one*3.)*(1.-smoothstep(${f(own.to * 0.8)},${f(own.to)},away+one*4.));
// Blades against the lens draw in instead of filling the picture.
size*=smoothstep(.3,1.5,distance(cameraPosition,vec3(at.x,cameraPosition.y-1.3,at.y)));
if(waveTime>=0.&&age>0.&&size>.03){
  float lush=smoothstep(.1,2.2,rim)*(.55+.6*noise2(at*.21+13.));
  float high=${f(own.tall)}*(.3+.72*lush)*(.7+.6*one)*size;
  foot_=vec3(at.x,hill(at)*lifted(turned(at))-.03,at.y);
  float blow=gust(at);
  vec2 push=wind(at)+vec2(sin(time*2.3+at.x*1.3+one*6.),cos(time*2.+at.y*1.5+one*5.))*(.05+.07*blow)*windy;
  // It parts around the walker, and the change itself lays it over.
  vec2 from=at-feet.xz;float near=length(from);
  push+=from/max(near,.05)*smoothstep(.95,.1,near)*1.2;
  vec2 out_=at-waveFrom;push+=out_/max(length(out_),.1)*exp(-age*2.4)*1.1;
  float turn=blade.z+tuft.z;
  vec3 across=vec3(cos(turn),0.,sin(turn));
  push+=vec2(-across.z,across.x)*(.14+.36*fract(one*5.7));
  float bent=length(push);push*=min(1.,1.2/max(bent,.01));bent=min(bent,1.2);
  float t=position.y,w=${f(thick)}*(.7+.6*fract(one*3.3))*(1.-pow(t,1.7));
  transformed=foot_+across*position.x*w+vec3(push.x*t*t*high,t*high*(1.-.36*bent*bent*t),push.y*t*t*high);
  root_=greenAt(at,0.)*.84;
  // A bent blade shows its pale side. This is what makes a gust visible.
  tip_=mix(${ink("#8cc74a")},${ink("#cdf06a")},clamp(one*.6+noise2(at*.3)*.6-.1,0.,1.));
  tip_=mix(tip_,${ink("#e9f98c")},clamp(blow*.5+bent*.1,0.,.65)*(.5+.5*one));
  through=pow(max(0.,dot(normalize(transformed-cameraPosition),SUN)),3.)*t;
}`,
        // The whole blade takes the shadow at its foot. That keeps the field in clean masses.
        seat: "seat=foot_+vec3(0.,.08,0.);",
        color: "diffuseColor.rgb=mix(root_,tip_,smoothstep(.05,1.,up));",
        light: "1.",
        finish: `
float far_=smoothstep(17.,23.,length(vViewPosition));
light*=mix(1.,blotAt((cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz).xz),${air.software ? "1." : "far_"});
c=sunlit(paint,light)*(.82+.24*up)+vec3(.36,.46,.05)*through*light;`,
      },
      { middle },
    ),
  );
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    thin(share: number) {
      shape.instanceCount = Math.round(count * share);
    },
    // The patch lies ahead of the eye, where it can be seen.
    move(eye: THREE.Vector3, yaw: number) {
      const ahead = own.span * 0.3;
      middle.value.set(
        eye.x + Math.sin(yaw) * ahead,
        eye.z - Math.cos(yaw) * ahead,
      );
    },
  };
}
