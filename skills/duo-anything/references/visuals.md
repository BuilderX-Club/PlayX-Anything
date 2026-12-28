# Choose space and art separately

Keep the creator's two decisions distinct. What movement is possible? How should that world feel? A fixed board can look like painted paper, a comic, a clay miniature or a technical drawing. A perspective game can have pixel shading. Never default to a pixel sprite just because a local tool exists.

## Spatial contract

|Player's main decision|Implementation|Proof to show|
|---|---|---|
|Read a silhouette, arrange cards or time an input on a plane|2D Canvas paths, gradients, curves, cut-paper silhouettes or authored raster layers|Check at small and large widths. Preserve sharp edges for vector art and use smoothing appropriate for the actual source.|
|Read a board, overlap or elevation, but move on a plane or lane|2.5D fixed orthographic projection with meshes, or explicit layers and depth ordering. Keep the simulated movement constraint separate.|Move behind and in front of a landmark. Check the same lane remains reachable.|
|Judge depth, fly over an obstacle, look around or steer in depth|3D perspective camera, world coordinates, geometry, depth buffer, lighting and world-space interactions|Demonstrate a different result at the same X and Z but different altitude, or prove a camera-dependent action. Orbiting an image alone does not count.|

Do not ask users about rendering engines. Match their existing engine. For small offline games, start with the paths above. To make a runnable spatial prototype from the standalone Skill, run:

    node "<skill folder>/scripts/flight.mjs" my-new-flight.html

This creates a self-contained original game from [mesh helper](../assets/miniature.js), [loop](../assets/flight.js) and [layout](../assets/flight.html). No npm install is needed for this command. Use this as a reference, not a mandatory genre. For a different world, use the mesh helper alone. It takes a fresh WebGL 2 canvas and returns null when unavailable. Use solid(x, y, z, width, height, depth, sixDigitHexWithoutHash, sides, topScale, yaw) for boxes or tapered solids. The y value is the base. Bake static geometry once. Submit a Float32Array with draw and a camera containing yaw, tilt (radians), target [x,y,z], halfHeight and perspective distance (omit for orthographic). X is right, Y up and positive Z faces the camera. The helper assumes a small scene about 10 units across. It does not load meshes, provide skinned characters or implement a physics world.

## Design a pair of visual proofs

Start with the same input and objective. Hold the game state constant and vary shape, composition, camera, material, light and typography. Ask which direction the creator wants to develop. Offer a hybrid constrained to one visual hierarchy. Respect an already selected look.

- **Editorial / cut paper**. Curved silhouettes, flat graphic shapes, overlapping color planes, restrained parallax. Check that the navigable plane cannot be confused with decoration.
- **Illustrated / ink**. Group forms by value. Keep negative space around actors and hand-drawn contours. Use original illustrations or authorized layers when available.
- **Miniature / clay**. Consistent scale, simplified mesh profiles, broad color blocks, small landmarks and planted contact shadows. Avoid artificial texture noise.
- **Comic / cel**. Separate foreground and terrain with line weight. Quantize diffuse values and test shadow readability.
- **Neon / abstract**. Use glow around events, keep collision silhouettes precise. Avoid flashes. Provide reduced motion.
- **Pixel**. Opt into [sprite recipes](art.md) when a grid, palette or turntable helps. Pixel styling is independent of movement dimensions.

For painted animation, photorealistic environments or complex rigs, explicitly check authorized tools and source availability before making claims. Record live 3D and pre-rendered imagery separately.

## Run a check

Test mobile touch and desktop input, a transition, reset, camera extremes, depth order, reachability and a missing WebGL context. Offer a deliberate 2D alternative if the same interaction survives. Otherwise report the graphics requirement before starting. Keep visual variants on one shared simulation. Only bundle the needed assets in a production export. Static file checks do not establish device or platform compatibility.
