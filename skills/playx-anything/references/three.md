# Three.js starter

`playx` means `node "$S/scripts/tools.mjs"` run from the creator workspace. Not installed? See [start.md](start.md). Pick one:

    playx create night --template moonbloom   a place to walk through
    playx create lamp --template blank-3d     one thing to tap, turn or build
    playx verify night/game.ts --quick
    playx verify night/game.ts --full
    playx release night/game.ts release-v1

`playx <command> --help` is the full reference: addons and size limits under build, replay steps under plan. Look there, not in the source.

**Scene API.** One renderer, clock and input owner. Keep rules in a module without three imports, and short status in #state. Keep the `<canvas>` in shell.html. `import model from "./hero.glb"` gives bytes for `new GLTFLoader().parseAsync(model.buffer, "")`; show `loading` in #state until it is in. Images import as URLs. No top-level await, remote URLs, Workers, Draco, KTX2 or WebGPU.

## First slice of a place

Plain shapes and flat colours. Add no detail until all three hold, then show the creator.

1. **One view.** Say in a sentence what the first picture shows and where the light comes from. One shape that works: a large landmark to walk toward, a small thing to touch at its foot, something beyond both. It must read upright and on its side. An upright screen needs a wider lens, not a crop. A phone on its side has little height, so keep near things at hand height and text away from them.
2. **The walk.** Six to ten seconds to the landmark by thumb or keys, with nothing solid in the way.
3. **One answer.** Reaching or touching it changes the place. Start one `Wave`. Ground, things, light and sound all ask how long ago it passed. It must happen beyond the thing you touch, in view from where you stand. Behind the player, or hidden by a large object up close, nobody sees it.

Prove them in offline.json, with your own names:

    {"view":{"name":"first","shows":["gate"]}}
    {"walk":{"to":"gate"}}
    {"expect":{"selector":"#state","text":"at gate"}}
    {"film":{"name":"change","ticks":180,"shots":5}}

`--full` plays this upright and on its side. Then open scene.png. The check knows when ground, text or buttons hide a landmark, not when a wall or tree does. Its frame time is this computer's, never a phone's.

## Make it your own place

The template's desert, arch, moon and flowers are one study. Read its game.ts and dunes.ts. Keep the wiring. Replace the place, its rule, every word and sound, the page colours and the promo text, and write a new view.ts from the table. Open the old view.ts only for a technique: a painted sky, ground that changes, petals, dust.

|playx/walk|No engine. Metres, y up, yaw 0 looks to −z|
|---|---|
|`Walker`|`steer(aside,ahead,pace)` gives a way, `advance(way,solids,radius,bound)` moves and returns metres. `x z yaw facing speed target`|
|`Solid`|`{x,z,r}`, or a box `{x,z,r:0,w,h}` in half sizes. `keepOut` applies one. Keep them off the line `bound` holds|
|`onMesh(height,cell)`|Height of the drawn ground. Same `cell` as its PlaneGeometry|
|`Wave(metres,seconds)`|`start(at) step() reset() age(at) progress`. `age` is negative before it passes|
|`Clock` `STEP`|`run(now,step)` in fixed steps, `pause()`|
|`WalkInput(canvas,hooks,pad)`|`aside ahead run`. Hooks: `look tap key press lift zoom pause`|
|`noise(x,z)` `random(a,b)`|Repeatable. `random` returns a function. Also `dist clamp smooth`|

|playx/vista|Three.js|
|---|---|
|`openView(canvas)`|`renderer software`. Each frame: `camera.aspect=view.fit()`, then `view.paint(()=>renderer.render(scene,camera))`|
|`daylight(scene,{sun,strength,toward,sky,ground,fill,span,shadows})`|All light in one place. `toward` points to the sun in metres, `span` is half the shadowed width, `shadows:!view.software`. Each frame `follow(camera.position)`|
|`shareWave(wave)`|`uniforms glsl`. Each frame `sync()`. In GLSL: `waveAge(world.xz)`, `waveEdge(world.xz,width)`|
|`overlay(scene,{name,uniforms,head,body})`|GLSL over every lit surface already added. `body` reads `world` and changes `gl_FragColor`. Put `NOISE`, `HAZE` and `wave.glsl` in `head`|
|`Scatter(shape,material,most)`|Copies in one draw call: `put(at,size,turn)`, `done()` returns the mesh. `carpet` plants small ones near the walker|
|`groundUnder(camera,canvas,x,y,height)`|The spot under a tap|
|`showSights(canvas,camera,walker,marks,ground)`|Names landmarks for view and walk. `marks` is `{gate: Box3}`|

`<meta name="playx:kind" content="scene">` in shell.html raises the limit from 8 to 24 MB. An upload target may allow less. Re-encode first: size decides how long a phone waits.

## One thing to look at

Start from blank-3d. Keep its `fit()`, which steps back on an upright screen, and its round touch target: a ray can slip between two triangles. For a drag around a model use OrbitControls or your own yaw, not both. Procedural models and Blender are in [build.md](build.md) and [blender.md](blender.md).
