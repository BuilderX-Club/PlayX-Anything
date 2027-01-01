// Still water, painted: shallow green over sand, deep blue toward the middle, the sky on
// its far side, and a pale line that laps at the shore.
import * as THREE from "three";
import { lake, pool } from "./place";
import { DISTANCE, type Air } from "./paint";

export function water(air: Air) {
  return [lake, pool].map((w) => {
    const sheet = new THREE.Mesh(
      new THREE.CircleGeometry(w.r * 1.7, 56)
        .rotateX(-Math.PI / 2)
        .translate(w.x, w.level, w.z),
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: air.uniforms,
        vertexShader: `${air.head}varying vec3 world;
void main(){world=position;float age=turned(world.xz);world.y-=3.*(1.-smoothstep(.4,1.8,age));
if(waveTime<0.||age<.3)world.y=-1000.;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
        fragmentShader: `${air.head}varying vec3 world;
void main(){
  vec2 p=world.xz;
  float depth=world.y-hill(p);
  if(depth<0.)discard;
  vec3 eye=normalize(world-cameraPosition);
  // Long soft ripples, wide across the view.
  float a=noise2(p*vec2(.5,1.5)+vec2(time*.22,time*.1)),b=noise2(p*vec2(1.3,3.4)-vec2(time*.16,time*.28));
  float wave_=a*.6+b*.4;
  float flat_=pow(1.-clamp(-eye.y,0.,1.),3.);
  vec3 body=mix(vec3(.46,.80,.72),vec3(.10,.44,.62),smoothstep(.1,2.2,depth+(wave_-.5)*.6));
  vec3 sky_=mix(vec3(.62,.84,.96),vec3(.93,.98,1.),smoothstep(.45,.62,wave_));
  vec3 c=mix(body,sky_,clamp(.16+.8*flat_+(wave_-.5)*.5,0.,.92));
  c=mix(c,vec3(1.),smoothstep(.735,.77,wave_)*.55);
  // Rings of foam drift in to the shore.
  float lap=depth+.10*sin(time*.9+noise2(p*.7)*6.)+(noise2(p*2.3)-.5)*.16;
  float foam=smoothstep(.16,.10,lap)+.6*smoothstep(.05,.0,abs(lap-.42));
  c=mix(c,vec3(.97,1.,.99),clamp(foam,0.,1.)*.85);
  gl_FragColor=vec4(c,mix(.72,.97,smoothstep(0.,1.,depth)));
  ${DISTANCE}
}`,
      }),
    );
    sheet.frustumCulled = false;
    sheet.renderOrder = 1;
    return sheet;
  });
}
