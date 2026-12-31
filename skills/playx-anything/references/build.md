# Local production recipes

A new 2D game starts from [start.md](start.md), not here. The agent operates the tools. S is the absolute path of the installed Skill folder containing SKILL.md. Use an isolated working folder in the user's project. Never work in or overwrite the source project. Node 22+ is sufficient for the built-in first-person, procedural model, flight and 2D tools. No npm installation or network is required for these builders. Output paths must be new. Use a trusted source file you author for the JS route. Read only the section needed.

## Starter options

Templates are studies, not a look. Do not inherit their puzzle, character, art or copy. Use [exceptions](engines.md) only when the default cannot meet a requirement. When moving a project keep vendor/playx with its notices and license files. Do not add a second physics owner, input owner or audio manager.

Only `playx create story --canvas` uses `playx build story/game.ts compare.html --proofs`, Factory from playx (type-only) and directions. For unrelated engines, produce a licensed self-contained HTML and use HTML release.

## Choose a route

- New 2D mechanics, puzzles, platformers, maps and simulation → **Phaser** above. A single gesture without scenes, camera or physics may use **Canvas**.
- True depth, spatial camera or rigged models → **Three.js production**. For a quick navigation greybox see **Spatial**.
- A standalone mesh and a look comparison → **Model** below.
- Pixel frames or turning pixel props → art.md. The pixel renderer needs ply2d.
- Free flight → visual guide. An existing engine → keep its entry point. For complex requirements the helpers are optional. Do not turn an unrelated game into a shooter for convenience.

## Canvas: write the missing mechanic

Author game.js with a top-level directions array and a function named createGame(api). The following tiny example only demonstrates the API. Design your own mechanic, feedback, style and failure or discovery.

    const directions=[
      {id:'paper',title:'Paper',note:'Folded paper and a carved circle'},
      {id:'wire',title:'Wire',note:'A small star on a line'}
    ]
    function createGame({ctx,rect,dot,text,path,input,look,cue,motion,still}){
      let x=150
      return {width:360,height:640,title:'Fold',hint:'Tap a destination',
        reset(){x=150},
        status(){return 'position '+Math.round(x)},
        action(event,key){if(event==='down'){x=input.x;cue()}},
        tick(dt){},
        draw(){
          rect(0,0,360,640,'#112034')
          if(look==='wire'){rect(0,319,360,2,'#8ae6f7');rect(x-8,312,16,16,'#ffa930')}
          else dot(x,320,44,'#ffb471')
          text('Tap',180,450,'bold 20px system-ui','#ffffff','center')
        }
      }
    }

    node "$S/scripts/stage.mjs" game.js proofs.html --proofs
    node "$S/scripts/stage.mjs" game.js play.html paper

The host calls draw immediately. Draw a meaningful first frame. Time starts on first input. For a path traced through small targets, return dragStep:12 (maximum logical pixels between interpolated events). For different portrait and landscape compositions add layout(windowWidth,windowHeight) returning {width,height}. Keep progress while the device rotates. tick receives seconds at 60 Hz. DOM input maps to logical coordinates. action receives down, drag, up, cancel, key or release. Keyboard key is a KeyboardEvent.code. R resets. input exposes x/y, dx/dy, down and a Set of keys. Clear held actions on cancel. Implement a visible replay control, touch input, and a keyboard equivalent. Use status() for short, observable state descriptions. cue(fromHz,toHz,durationMs) is an optional synthesized effect after a gesture. still is true during art comparison. motion is true for reduced motion. rect accepts optional corner radius. path accepts SVG path data, fill, stroke and width. Avoid network calls. The text builder only embeds source, it does not run JS or generate ideas.

## Three.js production

For actual depth, a spatial camera or 3D rigs. The matching CLI builds it with the same commands as a 2D game. `playx` is explained in [start.md](start.md).

    playx create place --template blank-3d
    playx build place/game.ts preview.html
    playx verify place/game.ts --quick
    playx release place/game.ts release-v1

create writes one lit object to tap. The entry imports `three`, version pinned, and only the addons listed by `playx build --help`. shell.html must keep its own `<canvas>`, passed to WebGLRenderer. No URLs, Workers, Draco, KTX2 or WebGPU.

- **Models and textures.** `import model from "./hero.glb"` gives bytes: `new GLTFLoader().parseAsync(model.buffer, "").then(({ scene }) => …)`. `import bark from "./bark.webp"` works with TextureLoader. There is no top-level await. Show `loading` in #state until the models are in.
- **One clock.** setAnimationLoop drives rules, animation and camera. Clamp the step after a hidden page. Keep rules in a module without three imports.
- **Screen.** Keep the starter's fit(): a tall phone needs a different camera distance, not a crop. Draw once after resizing, which clears the canvas and updates the camera used for aiming.
- **Touch.** Aim at a sphere or box around the object. A ray can slip between two triangles, and fingers are wide.
- **Size.** Packages stop at 8 MB. A walkable place may declare `<meta name="playx:kind" content="scene">` in shell.html and use up to 24 MB. Re-encode textures, audio and models first, and time the load on a real phone. This is a local rule. An upload target can still refuse the file.

**A place to walk through.** Start from `playx create night --template moonbloom` and replace its rules (dunes.ts) and its look (view.ts). `playx/walk` has the walker, solid things, height on the drawn ground, the clock, keys, drag and thumb stick. `playx/vista` has the canvas, light, haze and plants. One `Wave` carries the change: rules, ground, plants and sky all ask it how long ago it passed. First prove one view that holds on a tall and a wide screen, the walk there, and one answer from the world. Then add detail.

Name the landmarks in `showSights`, then let the plan prove all three: `{"view":{"name":"night","shows":["arch","moon"]}}`, `{"walk":{"to":"stone"}}` with an expect on arrival, and `{"film":{"name":"opening","ticks":180,"shots":5}}`. `verify --full` replays them upright and on its side with real input. Open scene.png: it only knows that the ground, text and buttons hide things, not walls or trees. Its frame time belongs to this computer.

Verify camera occlusion, model contact and the portrait framing on the sealed HTML. Emulated GPUs do not measure a phone's frame rate. If the CLI is unavailable, explain the limit. The JSON recipe below can test navigation only when appropriate. It does not establish model fidelity.

## Spatial: prove movement and purpose before decoration

Save a JSON recipe. This is sufficient for a working greybox:

    {
      "title":"Light the beacon",
      "scene":{
        "size":[12,14],"start":[0,5],
        "objects":[{"at":[2,0,0],"block":[1,1.5,2]}],
        "objectives":[
          {"id":"on","title":"Activate","kind":"hold","at":[0,0]},
          {"id":"leave","title":"Exit","kind":"reach","at":[-4,-4],"requires":["on"]}
        ]
      }
    }

    node "$S/scripts/playx.mjs" play recipe.json prototype.html
    node "$S/scripts/playx.mjs" review recipe.json compare.html
    node "$S/scripts/playx.mjs" play edited.json chosen.html

Use the exported selection from the comparison, or pass a confirmed look id after chosen.html. Fixed-camera travel, racing or non-Euclidean games should get purpose-built logic. The spatial runtime uses WebGL 2, a flat walkable plane, gravity, box collision and a conservative navigation grid. It is not a universal 3D engine.

- **Coordinates**. Metres, +Y up, forward −Z. size is [width,depth] between 6 and 100. start, objective at and spawn points use [x,z]. yaw is initial degrees. Objects use at [x,baseY,z], model (a named recipe), optional rot [x,y,z] in degrees and scale. block [width,height,depth] is an explicit axis-aligned collider, independent of art rotation and scale. A block alone gets greybox geometry. Keep collision, cover and visible walls consistent. Do not block lintels. Test both sides, low cover, door width and all objectives. The grid checks reachability ahead of play.
- **Objective graph**. Give each a unique id and localized title. List prerequisites first. Requires all by default, order open unless requires supplies ids. hold uses E and loses progress on interruption. scan needs aim and held action. reach triggers by proximity. defend accumulates control time when the area is clear. score uses a cumulative count of disabled actors. Fields include seconds, radius, height, accuracy (scan cosine), decay, model, mark, beacon (height), spin, float, resupply, wave (list of actor names) and delay. Place the interaction point in reachable air, not inside a wall. Time in seconds is optional at scene.time.
- **Tools**. Default observe has no attacks. For FPS set scene.tool.mode to pulse, then tune capacity, reserve, interval, reload, power, range, recoil, spread and noise. The hand model uses its own perspective. The pose [x,y,z] in view coordinates, lift and scale should leave the target visible at rest and while focusing. The name is displayed in the HUD. Stow the tool for a quiet exploration game by omitting its model.
- **Actors**. Declare scene.actors as an object keyed by type id. Each may specify model, health, speed, fly (base height), center, radius, weakY, weakRadius, sight, fieldOfView (degrees), range, power, tell (warning time), delay (cooldown), shotSpeed or passive. Give scene.points a list of spawn coordinates. scene.initial is a list of type ids. Waves use the same ids. Use cap, stagger, attackers, seed, speed, health, regen and recovery to tune pressure. Observe mode should avoid score targets. Test full reset, lost focus, hiding around corners and ignoring all opponents.
- **Evaluation**. Test an unobstructed action and one through a wall. Check a button has an effect on both mouse and touch. Check chase after sight loss, a cooldown, reload, goal order, interruption, retry, non-combat victory and a fresh seed. Never accept a map because it only looks right. The built-in statistics are diagnostic, not a device benchmark.

## Model: from a description to editable geometry

For Blender, a reusable 3D scene or a high-cost model, read [the review workflow](blender.md). Use `model ... --instances` to keep matching repeated parts as shared GLB meshes with distinct named nodes. Different materials, non-decomposable shear and unique geometry stay separate. The existing game renderer still draws the original recipe. Verify actual runtime cost separately.

Identify the object's recognizable feature at play scale. Decide the pivot and units. Break it into a silhouette, medium forms, joints, a few readable accents and a collision proxy. Build in neutral colors. Offer variations of proportion and material. Inspect front, side, back, top, exploded view and actual in-game size. Avoid costly detail that disappears at target resolution. Retain the JSON. GLB is a snapshot for Blender, not a lossless source of the editable recipe.

    {
     "title":"Signal buoy",
     "looks":[
       {"id":"sun","name":"Day","materials":{"body":"#ef642c","tip":"#fbe5b1"}},
       {"id":"fog","name":"Fog","variants":{"body":"tall"},"materials":{"body":"#227786","tip":"#ffffbd"}}
     ],
     "models":{
       "body":[{"shape":"cylinder","mat":"body","at":[0,0.5,0],"size":[1,1,1],"top":0.6},{"ref":"cap","at":[0,1,0]}],
       "tall":[{"shape":"box","mat":"body","at":[0,0.75,0],"size":[0.65,1.5,0.65],"bevel":0.1},{"ref":"cap","at":[0,1.5,0]}],
       "cap":[{"shape":"ball","mat":"tip","size":[0.35,0.35,0.35]}]
     }
    }

    node "$S/scripts/playx.mjs" review recipe.json compare.html body
    node "$S/scripts/playx.mjs" model recipe.json chosen.glb body sun

Models are named arrays of parts. Each part has name, at (center), size (full dimensions), rot (XYZ degrees), scale (positive scalar or XYZ), mat and shape. Default is a box. Use bevel (0–0.44 fraction), cylinder with top radius ratio, ball, ring with tube radius as a fraction, lathe with profile [[height,radius],…] bottom to top in normalized units, or prism with convex ordered outline [[x,z],…]. Use sides 3–96. A part can instead be a ref to another named model with transforms, or a socket at a point. Use repeat with step [x,y,z] or orbit degrees for radial arrays. Model ids must not form cycles. Work from large forms to details, test units and count triangles before adding subdivisions.

A look has id, name, description, accent, sky, air, sun direction, lightColor, ambient, mist, wet, weather (rain or pollen), steps (cel shading), type (book for softer shapes), variants (base id → alternate model) and materials. A material is a #rrggbb string or an object with color, rough, metal, glow and pattern (0 plain, 1 stone, 2 worn metal, 3 water, 4 grain). The lab previews up to four simultaneous looks. Color edits are local to the chosen look. Shared part transforms affect all looks referencing that geometry. Use undo or read back a saved recipe from the same project. Geometry steps are 0.001 metres and rotations are in degrees. Save the chosen JSON and rebuild from it. When a scene exists, you can also export the selected game HTML directly from review. That export still needs offline verification. GLB retains named mesh parts, colors, roughness, metal, emissive factors and sockets. Shader noise, weather and game logic stay in the web runtime.

## Performance · character animation and sound

For runtime joints, walk cycles, props and environmental motion see [animation and contact](motion.md). The Canvas builder bundles motion helpers only when called. Existing Rigby2D assets and authored sprite sheets remain valid choices.

Use the PlayX 0.6+ CLI for this optional path. A standalone Skill installation does not include the Studio compiler. Detect the checkout or installed CLI before using it. Preserve the ordinary Canvas route without those tools. Never silently install services or transmit recordings.

1. Identify the signal the player needs. Map the input, visible consequence, timing and mute-safe visual feedback. Preserve a person's art and voice choices. For user-owned bone JSON select a short clip. For a new character author original joint transforms and flat polygons. A bare skeleton is a motion proof, not finished art.
2. For a new Canvas game run `playx starter media base.json`. Use the existing .playx.json for a Studio project. If local Leonxlnx Earshot is available, try `playx sound "a soft bubble pop" pop.wav 21`. Check the returned match and audition it. Otherwise use a supplied WAV or an original local effect. Never mistake sound design for speech or music.
3. Run `playx bind base.json next.json pickup --rig hero.json --clip cheer --wav pop.wav --volume 40`. For Studio use supported action, success or miss events, then remix. For custom games use `playx perform next.json game.js playable.html` and the same key in the game. In draw, call `api.actor("pickup", elapsedSeconds, x, y, radius, false)`. In the actual transition call `api.sound("pickup")` once. Use the built-in cue helper for a transient overlay instead. Keep a fallback silhouette if actor returns false.
4. Compare on/off in the same encounter. Check the hit frame, missed input, repeated triggers, no autoplay, low motion, mute and reset in an offline player. Return the source, project, asset credits and an immutable playable export. The main checkout includes studio/kite.json and examples/kite.js as format examples. Check studio/README.md for limits.

For local tooling in the full 0.7 checkout see studio/README.md. Use `playx editor` to launch a configured Rigby2D editor on localhost. Keep the .rigby original, and bind a fresh JSON export. For IK and deform animation see studio/lantern.json. Run `playx listen sound.wav` for peak, clipping and onset, then `playx listen sound.wav "desired effect"` only with local listening weights. Review the actual recording. A match score alone cannot judge a mix.

## Compare visuals across builds

Replay the same actions in both games and save a PNG for the same simulation tick, camera and viewport. With the CLI installed, use `playx compare before.png after.png change.html`. A standalone Skill can run `node "$S/scripts/compare.mjs" before.png after.png change.html` with no extra packages. Read [visual diagnosis](visual-polish.md) for optional evidence fields, real-time measurement rules and cross-genre alternatives. Keep this page outside the player ZIP.

## Offline delivery

Use the matching CLI on trusted builds. Keep the play plan outside the submitted files.

    node cli.js check game.html --full
    node cli.js pack game.html new-draft
    playx release game.html new-export plan.json

check, pack and release print a short summary. The complete report is report.json in the new folder, or use --full. A local draft is not a tested game. release requires installed dependencies including playwright-core and Chrome. Follow the host's browser launcher rules for this command. It verifies the actual local ZIP in a new browser context. A minimum plan is {"steps":[{"click":"#start"},{"expect":{"selector":"#objective","text":"Find"}}]}. Adapt the selector to your game. Exercise at least one consequential move, a different outcome, end and restart where possible. Mouse drag and mobile swipe take [x1,y1,x2,y2] in viewport pixels. Use mobile:true for swipe, touch [x,y] and tap selectors. For a curved stroke or multi-turn steering under one held finger, use `{"trail":[[24,70],[80,90],[75,165]]}` with 2–36 viewport points. Also test what happens when the finger lifts early. key, down and up accept browser key names. tick requires fixedClock:true and advances requestAnimationFrame callbacks only. For games built with stage.mjs, check status() via #state. Example:

    {"size":[360,660],"mobile":true,"steps":[{"swipe":[180,483,67,483]},{"expect":{"selector":"#state","text":"1/4"}},{"capture":"first"}]}

Keep delivery local unless the creator has authorized the specific deployment. If only the Skill folder is installed, inspect your output and run offline browser checks with available tools, or explicitly report missing checks. Never report a simulation, unsupported device or path as tested.

For a held gesture set mobile and fixedClock to true. Use a selector or viewport point for touchDown and touchMove. End with touchUp:true or touchCancel:true. Example steps:

    [{"touchDown":"canvas"},{"tick":36},{"touchMove":[150,220]},{"touchCancel":true},{"expect":{"selector":"#state","text":"ready"}}]

## One check before release

`playx verify game.ts --quick` while editing, `--full` once before release. `playx verify --help` lists what each covers and `playx plan --help` every replay step. Read the four screenshots --full saves. Emulated screens are not real devices. Report those separately.

## Launch kit and Cloudflare

For bilingual players and promotion, use [language.md](language.md). Check both language releases against one game ZIP digest.

Use the matching CLI. Add a top-level "promo" object to the offline plan, for example `{"lang":"en","title":"Cable Shift","hook":"When do you release the crate in a crosswind?","controls":"Tap to release.","shots":["first"]}`. Use one to six existing capture names or omit shots for automatic selection. Set hero to the name of a gameplay capture within shots. Check the action is visible, no intro obscures it, and both layouts read well. The language also sets the test browser locale. Check screenshots, the 1200×630 card, 1080×1920 story and post in promo/. With FFmpeg and fixedClock, include tick steps and visible expect checkpoints after actions, including a setback and recovery where relevant. PlayX samples every three ticks for up to three clips, holds each ending for eight extra frames and exports a silent trailer.mp4. Inspect the timing and the final cut before sharing. Set promo.trailer to false to skip gameplay recording. A fallback slideshow.mp4 is labeled separately. Never present either as a performance benchmark. Review claims, localize for actual players and preserve credits.

Use a dedicated Worker. From a stable workspace, install the pinned tool with `playx cloudflare --setup`. Let the owner sign in locally via `node "<returned-tool-path>" auth login --profile default`. Never collect credentials in chat. Run local tests and `playx cloudflare RELEASE WORKER --project . --dry-run`. With account access run the same command using `--remote-check --profile default` to discover or check the target. Supply `--url https://WORKER.SUFFIX.workers.dev` if needed.

Explain the exact profile, public origin, build tag, previous version, public source assets, traffic replacement and potential Cloudflare usage charges. Only after explicit approval of that target use `--publish --profile default --url ORIGIN` in place of the check flags. Do not deploy the project tree. Use the verified receipt and check the playable URL separately. Never post to social channels automatically. For an interruption keep the same release and .playx/cloudflare receipt, run --remote-check and resume the same approved command. To restore an earlier verified ZIP use its release directory through the same authorized checks. Never erase state to bypass drift.

See [quality checks](quality.md) for version-bound evidence, contrast routes, reference frames and relative contact measurements.
