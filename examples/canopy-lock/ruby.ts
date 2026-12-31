import { createPose } from "./pose";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
declare const baked: string;
export async function ruby(scene: T.Scene, ren: T.WebGLRenderer) {
  const glb = await new GLTFLoader().parseAsync(
    Uint8Array.from(atob(baked), (s) => s.charCodeAt(0)).buffer,
    "",
  );
  const dragon = glb.scene;
  scene.add(dragon);
  dragon.scale.setScalar(7.6);
  const animate = createPose(dragon, glb.animations);
  const skin = {
    a: { value: new T.Color() },
    b: { value: new T.Color() },
    q: { value: 1 },
  };
  dragon.traverse((n) => {
    if (!(n instanceof T.Mesh) || n.material.name !== "ChameleonSkin") return;
    const m = n.material as T.MeshStandardMaterial;
    m.roughness = 0.57;
    m.vertexColors = false;
    m.normalScale.setScalar(0.94);
    if (m.map)
      m.map.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy());
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        oldTint: skin.a,
        newTint: skin.b,
        change: skin.q,
      });
      s.vertexShader =
        "varying float snout;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nsnout=position.z;",
        );
      s.fragmentShader =
        "uniform vec3 oldTint,newTint;uniform float change; varying float snout;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          `
   #include <map_fragment>
   vec3 ruby=diffuseColor.rgb;float light=diffuseColor.r;
   float edge=.35-snout*1.19;
   vec3 color=mix(oldTint,newTint,smoothstep(edge,edge+.31,change));
   float pearl=smoothstep(.18,.6,diffuseColor.g);
   vec3 dye=mix(color*(.03+light*1.22),vec3(1.,.86,.8),pearl);
   float red=smoothstep(.44,.68,color.r-color.g*4.-color.b*2.);
   // Use the same UV cells as Blender. The normal map carries the raised
   // edges so no second procedural grid interferes with them at a distance.
   diffuseColor.rgb=mix(dye,ruby*vec3(1.34,1.12,1.19),red);
   `,
        );
    };
  });
  return { dragon, animate, skin };
}
