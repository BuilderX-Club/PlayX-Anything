import * as T from "three";

// Each surface has its own scale density. A Voronoi cell is one raised, rounded
// chromatophore; shared coordinates keep the pigmentation wave aligned across joints.
export const palette = [
  ["#b90e32", "#ff5264", "#780524", "#ffe1bf"],
  ["#2935aa", "#7798fa", "#1a1c62", "#f2e6fe"],
  ["#c17815", "#ffd455", "#a6460e", "#fff8da"],
  ["#46852b", "#a8d442", "#0d522f", "#ffeaa7"],
] as const;
const asRGB = (hex: string) => new T.Color(hex).convertLinearToSRGB();
export function scales() {
  const colors = palette.map((row) => row.map(asRGB));
  const old = colors[0].map((v) => v.clone()),
    next = colors[0].map((v) => v.clone());
  const u = {
    island: { value: new T.Matrix4() },
    old: { value: old },
    next: { value: next },
    amount: { value: 1 },
    time: { value: 0 },
  };
  function material(mode: number, density: number) {
    const m = new T.ShaderMaterial({
      uniforms: { ...u, part: { value: mode }, density: { value: density } },
      vertexShader: `uniform mat4 island;varying vec3 n,p;varying vec2 v;
   void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    n=normalize(normalMatrix*normal);p=(island*world).xyz;v=uv;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
      fragmentShader: `
    varying vec3 n,p; varying vec2 v;
    uniform vec3 old[4],next[4];uniform float amount,time,part,density;
    vec2 hash(vec2 a){
     vec3 q=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.xx+q.yz)*q.zy);
    }
    void main(){
     vec2 point=v*density;
     vec2 f=fract(point), cell=floor(point);
     float one=10.,two=10.;vec2 delta=vec2(0.),seed=delta;
     for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
       vec2 d=vec2(float(i),float(j));vec2 h=hash(cell+d);
       vec2 o=d+.19+.62*h-f;float a=dot(o,o);
       if(a<one){two=one;one=a;delta=o;seed=h;}
       else if(a<two)two=a;
     }
     float r=sqrt(one),e=sqrt(two)-r;
     float fill=smoothstep(.01,.12,e);
     float wave=1.0-smoothstep(-.03,1.03,(p.x+5.8)/7.6);
     float fac=smoothstep(wave*.63,wave*.63+.37,amount);
     vec3 base=mix(old[0],next[0],fac);
     vec3 high=mix(old[1],next[1],fac);
     vec3 deep=mix(old[2],next[2],fac);
     vec3 cream=mix(old[3],next[3],fac);
     vec3 N=normalize(n);
     float mottled=sin(p.x*13.+p.y*8.)*.24 +sin(p.x*8.-p.y*11.)*.12+seed.y*.36;
     float stripe=cos(8.7*p.x-3.8*p.y+.54*sin(p.y*6.1+p.x*2.2)+.36*sin(p.x*19.)+mottled);
     float bands=smoothstep(.1,.96,stripe);
     float ridge=sin(3.*p.x+p.y*8.)*.5+.5;
     float mask=part==0.?bands:part==1.?smoothstep(.08,.94,cos(v.x*11.)):part==2.?ridge*.24:0.;
     vec3 body=mix(base,high,mask*(.75+.25*seed.x));
     body=mix(body,deep,smoothstep(.7,1.,-stripe)*.46*(part==0.?1.:.33));
     float speck=step(.96,seed.y)*.55;
     if(part==0.) {
       float line=abs(p.y-.135-.12*p.x-.1*sin(p.x*3.+1.));
       speck=max(speck,(1.-smoothstep(.006,.071,line))*.58*step(.3,seed.x));
     }
     if(part==3.)speck=.87;
     if(part==4.){body=mix(base,high,.34+.24*sin(v.x*72.));speck*=.14;}
     if(part==5.){body=mix(base,deep,.6);speck*=.1;}
     body=mix(body,cream,speck);
     vec3 micro=normalize(N+vec3(delta.xy*.6,0.)*smoothstep(.0,.145,e));
     vec3 key=normalize(vec3(-.34,.78,.62));
     float l=clamp(dot(micro,key)*.52+.54,.0,1.);
     vec3 shade=mix(vec3(.43,.28,.34),vec3(1.24,1.2,1.13),l);
     float ao=mix(.7,1.,smoothstep(-1.48,-1.04,p.y));
     vec3 col=body*shade*(.83+.18*fill)*(.84+seed.x*.21)*ao;
     col+=vec3(1.,.85,.75)*(.17*pow(max(0.,dot(micro,normalize(key+vec3(0,0,1)))),19.)+.16*pow(1.-abs(N.z),3.));
     col+=vec3(.17,.13,.11)*max(0.,dot(micro,normalize(vec3(.42,1.,-.57))));
     gl_FragColor=vec4(col,1.);
    }`,
    });
    return m;
  }
  const mats = {
    body: material(0, 21),
    tail: material(1, 25),
    feet: material(1, 29),
    head: material(2, 25),
    freckle: material(3, 47),
    eye: material(4, 35),
    dark: material(5, 33),
  };
  return {
    mats,
    inverse: u.island.value,
    update(from: number, to: number, progress: number) {
      for (let i = 0; i < 4; i++) {
        old[i].copy(colors[from][i]);
        next[i].copy(colors[to][i]);
      }
      u.amount.value = progress;
    },
  };
}
