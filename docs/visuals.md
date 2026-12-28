# Visual workflows

These are optional references, inspected on GitHub. PlayX's Canvas and miniature WebGL implementations are original code. No additional model or third-party Skill is installed.

|Task|Relevant source|Decision|
|---|---|---|
|Vector illustrations, HUD, modular 2D characters|[agent-sprite-forge / codeart2d](https://github.com/0x0funky/agent-sprite-forge/blob/main/skills/codeart2d/SKILL.md) and [SVG creator](https://github.com/upbrew-tech/svg-creator-skill)|Prefer curves and silhouettes over pixel scaling. The harbor poster uses Canvas paths.|
|Miniature 2.5D world|[diorama-worlds](https://github.com/educlopez/diorama/blob/main/skills/diorama-worlds/SKILL.md)|Read control and staging separately from style. Harbor uses an orthographic board with real depth.|
|Browser 3D game|[3d-web-game-dev-skills](https://github.com/Shellishack/3d-web-game-dev-skills) and [Three.js game skills](https://github.com/majidmanzarpour/threejs-game-skills)|Separate control, lighting, props, camera and HUD. Use Three.js for larger worlds if available. The small demo uses WebGL 2 directly.|
|Low-poly meshes|[Blender LPM](https://github.com/ozanzeng/blender-LPM-skill) and [3d-inflate](https://github.com/PHUMWIWAT/3d-inflate)|Optional authoring tools. Blender and a model export pipeline are separate from the tiny built-in primitive renderer.|
|Custom shaders|[shader-glsl](https://github.com/iart-ai/webgl-animation-skills/tree/main/skills/shader-glsl)|Useful for light, stylized water and graphic effects. Independent of input and collision.|
|Painted characters and animation|[AI game art pipeline](https://github.com/ybuild-ai/ai-game-art-pipeline-skill)|Lock character landmarks, separate keyframes and real-time feedback. Model services and editable artwork must be available separately.|

## Reproduce

Run npm ci, npm run build, npm test and npm run smoke. Chrome with WebGL 2 is needed for browser tests. Open examples/harbor/index.html and choose an art direction without losing progress. On 3D, drag to orbit or use the mouse wheel to zoom.

For an independent game, run node skills/playx-anything/scripts/flight.mjs flight.html in the checkout. Arrow keys or pointer drag steer. At the second gate, steering left while keeping the original altitude hits in 2.5D but misses in 3D. Use up as well. Inspect the rule in skills/playx-anything/assets/flight.js.

The browser tests run against local files. They do not imply support by a particular third-party WebView, game portal or device.
