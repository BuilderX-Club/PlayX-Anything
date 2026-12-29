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

## Compare the player decision

Use the [visual diagnosis guide](../skills/playx-anything/references/visual-polish.md) to isolate a problem, keep action and camera matched, and review the cheaper fallback. [Jialing Rush](../examples/jialing/) and Solar Grind exercise this workflow in 3D and 2D. See [the visual study](visual-polish.md) for source attribution and a Chinese walkthrough.

## Reproduce

Run npm ci, npm run build, npm test and npm run smoke. Chrome with WebGL 2 is needed for browser tests. Open examples/harbor/index.html and choose an art direction without losing progress. On 3D, drag to orbit or use the mouse wheel to zoom.

For an independent game, run node skills/playx-anything/scripts/flight.mjs flight.html in the checkout. Arrow keys or pointer drag steer. At the second gate, steering left while keeping the original altitude hits in 2.5D but misses in 3D. Use up as well. Inspect the rule in skills/playx-anything/assets/flight.js.

The browser tests run against local files. They do not imply support by a particular third-party WebView, game portal or device.

## Three in-game art studies

The following design studies reference Game-Anything at commit 5480b6f. The art, character designs, game rules and rendering helpers in PlayX were created independently. The examples share one Skill. Their content lives under examples, outside the Skill.

| Source studied | What the implementation taught us | How to verify the original PlayX example |
|---|---|---|
| [Big-O Warehouse · style pack](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/sorter/game/style-pack/pack.json) and [drawing recipes](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/sorter/game/style-pack/recipes.mjs) | The contrast system, pattern placement and typography are deliberate. Reserve detail for areas away from information. | [Cable Shift](../examples/cable.js) separates mountains, windows and dock with ordered dither. Release on the next swing and compare the miss distance. Wind and dock motion change the answer. |
| [Street Band · art plan](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/harmony/design/art.md) and [render loop](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/harmony/game/main.js) | The reference uses layered artwork, alternate character poses and limited spot inks. Color carries meaning across the HUD and the playfield. | [Solar Grind](../examples/grind.js) draws an original skater with articulated arms, legs, board and scarf over a cached skyline. Jump or duck in response to contrasting signals, then try a midair flip. Compare a clean run with a miss. |
| [Objection! · scene](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/objection/game/court.js) and [event handling](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/objection/game/main.js) | Character silhouettes, projected dialogue positions and coordinated pose changes turn choices into a scene. | [Orbit Diner](../examples/diner.js) uses original geometry, a depth-based ink pass, three alien guests and a shared order puzzle. Try matching two orders at once. Four rounds require a minimum of 3, 5, 6 and 7 dishes. |

[Reusable API](../skills/playx-anything/references/visuals.md#production-tools) · [Print and pose helpers](../skills/playx-anything/assets/print.js) · [Toon renderer](../skills/playx-anything/assets/toon.js) · [Behavior tests](../tests/creative.test.js)

**Reproduction.** Run npm ci and npm run build. Open out/grind.html, out/diner.html or out/cable.html. Run npm run verify in a Chrome-enabled environment. The three play plans cover 151 scripted steps across ten stages including retries. Browser simulation verifies the tested paths. Visual preference, hardware performance and real players' enjoyment require separate judgement.

## Second review · 0.4

| Reference detail | What 0.3 missed | What changed in PlayX and how to judge it |
|---|---|---|
| Warehouse separates the actor and its task from dense environmental texture. | The hoist moved against a static skyline. Learning three release times exhausted the challenge. | A signal worker waves after landing. Train, wind, birds and river move independently. Clear a run and compare the next crosswind and docking position. New jobs are filtered for a reachable timing window. |
| Street Band assigns individual reactions and readable poses to performers and spectators. | Abrupt crouch, a rigid board flip, and an audience of near-identical dots. | Solar Grind blends compression and landing, bends the knee relative to ankle position, changes scarf and tail timing, and varies fans and reactions. A cleared circuit unlocks new obstacle sequences with a minimum gap. |
| Objection! coordinates individual poses, props, camera and anchored dialogue. | Food appeared as a flat overlay. Missed opportunities were hard to recover from. | Orbit Diner uses actual dishes on the belt, hand trajectories, delayed head motion, glances and changing expressions. Losing players can return to the last solvable decision. A completed run unlocks remixed orders with a checked dish budget. |

The original illustrations remain procedural. They do not use the reference games' character art, scripts or music. The printed skater is a jointed drawing, not a frame-by-frame illustrated sprite library. The restaurant uses a compact mesh stage and fixed camera choreography rather than a branching drama. Timing and replay tests are not evidence of retention or equivalence in artistic quality.

## Light Post · 借景邮局

[Source](../examples/post.html) · [Offline path](../examples/post-offline.json) · [Canvas reflections](../skills/playx-anything/assets/water.js)

The five scene studies in Game-Anything informed visual decisions. PlayX draws its own locations, actors, effects and postcard layouts with Canvas 2D. No footage, scene code, audio, textures or models were imported.

|Study|What we looked at|Light Post decision|
|---|---|---|
|[Autumn at the Vermilion Gate](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/harness/tools/art-kits/studio/gallery/library/films/raincourt/main.js)|Layered openings, branches and near detail|Keep foliage outside the subject’s crossing. Check the portrait crop.|
|[Late Summer Tram](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/harness/tools/art-kits/studio/gallery/library/cinema/sunset.js)|Backlit travel and layered clouds|A moving cable car briefly carries the sun in its windows.|
|[Lujiazui](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/harness/tools/art-kits/studio/gallery/library/films/lujiazui-v3/main.js)|Water highlights and moving reflections|The hull and light of a passing boat feed the water band in the same frame.|
|[Forest Cascade](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/harness/tools/art-kits/studio/gallery/library/films/cascade-v6/main.js)|Separate spray, ledges and falling water|Mist catches a rainbow when the bird crosses the waterfall.|
|[Lanterns on the Canal](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/harness/tools/art-kits/studio/gallery/library/films/watertown-v6/main.js)|Window bays, layered roofs, reflected lights|A bridge aligns the moon and bow light. The player can rewind the approach.|

Run `npm run build` and open `out/post.html` offline. Drag horizontally to shift time. Tap or press Space when the frame turns green. An early, centered or late successful exposure changes the line printed beneath the image. Save a print before starting a fresh roll. The in-memory album disappears on reload.

Run `npm run release:example -- post out/light-post` with a fresh destination to produce a sealed game archive, captures and launch media. The offline suite also tests a portrait retake and decodes three PNG prints. A browser check cannot confirm the native photo-saving gesture on every phone.
