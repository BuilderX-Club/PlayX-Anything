# Animation and contact

Use [action frames](field.md#browser-checks-on-the-player-zip) from actual input. Only use contact samples when the measured subject touches the intended support.

Use the player's decision to identify what must move, what must stay legible and what signals the result. A static file is fine for architecture behind a fixed camera. If an actor or tool must move, separate it from the plate first. An illustration with the subject still painted in leaves a ghost when the new actor moves.

## Design from constraints

- Start with the actual contact: shoe on stone, wheel on rail, grip on handle, fin pushing water. Name the local anchor on both sides. Decide when the constraint starts and ends and who owns the object after release. If a target is out of reach, move the base, change the grip or show a miss.
- Choose the cheapest representation that preserves that motion. Use rigid transforms for mechanisms, articulated chains for limbs, drawn poses for silhouette changes, and skinned meshes or a 3D rig when the view rotates. Use creator-provided animation when available. Keep the mechanics independent of the renderer.
- Drive events from the simulation. Track actor intent, object ownership and response separately. Never wait for a render callback to award points. A held object follows the actual grip until release. Save its release position before the hand retracts. On interruption, rebase on the current pose, cancel only affected actions and clear pending effects during reset.
- Choose environmental causes relevant to this world: gravity, tides, crowd flow, moving machinery, weather, illumination. Couple secondary motion to the same forces. Time a response to the player's action. Eye contact and footwork matter more than adding particles. Keep the input target clear through the whole motion.
- Prefer the project's native art and animation pipeline. Do not force a human shape, wardrobe, camera, clip sequence, palette, activity or example theme. Decompose the example into relationships, then invent the new action.

## Optional offline Canvas helpers

Use seconds and logical canvas coordinates. Invoke helpers in your authored source and build from the Skill directory with `node scripts/stage.mjs source.js new.html`. The builder detects calls and inlines the helpers. No installation, network, sample art or physics engine required. Call `motionKit({reduced: api.motion, seed})` once. The stage starts its simulation ticks after input. Draw an intentional first pose and support pause, focus loss and reset.

|Need|API and interpretation|
|---|---|
|Jointed linkage|`m.chain(base, goal, [a,b], side)` returns base, joint, tip and reachable. Coordinates are [x,y]. Lengths stay fixed, including near the shoulder and beyond reach. Use multiple independent chains for paired legs, manipulators or folding struts.|
|Supported walk|`m.plant(distance,{stride,lift,offset,stance})` returns a local offset and grounded flag. Drive distance from actual root displacement along the ground. Offset is a fraction of a cycle. Convert back to world space before checking slip. For curved ground, project the support onto its local tangent and surface height.|
|Timed action|`m.timeline(clips)` accepts arbitrary named records with contact, hold and end in seconds. Call start(channel,name,time,data) once for a new event. Sample with sample(channel,time). Read reach, anticipation, holding, impact, afterRelease and settle. A finished or missing channel returns null. stop(channel) interrupts one track and clear() resets all. The caller owns the simulation clock.|
|Moving a tool|`m.place(ctx,point,angle,paint,scale)` isolates transforms. Use `m.socket(origin,localPoint,angle,scale)` to attach a stream or effect to the transformed nozzle. `m.flight(start,end,u,height)` samples an arc with normalized progress. Use a real integrator when collision, bounce or acceleration is the mechanic.|
|Scene depth and flow|`m.layers([{depth,draw}])` paints in ascending order. `m.drift(index,t,{bounds:[x,y,w,h],velocity:[vx,vy],spread,sway})` samples a bounded repeating flow. Use positive bounds, one seed and one scene clock.|
|Optional illustrated performer|`puppetKit(ctx,m).paint(options)` draws one articulated performer and returns pose data. Use pose(options) alone for different art. Supply x, y at ground, height, dir (+1 or −1), time, travel, step, aim, reach, lookAt and mood as needed. Arms and legs are two lengths in a 100-unit local design. A head(params,ctx) callback can replace the entire face. carry(ctx) draws in the hand frame. Use pose.hand for world-space effects.|

For scene-specific proportions, surface rendering and independently drawn heads use [casting](art.md#cast-for-the-scene). The optional puppet drawing is one example, never a required visual identity.

The motion module has no scene catalog. A clip can operate a latch, a branch or a character. As a small integration pattern:
```js
const m = motionKit({ reduced: api.motion });
const clips = m.timeline({ pinch: {contact: 0.32, hold: 0.16, end: 0.94} });
// In the input handler, after accepting a reachable target:
clips.start("tool", "pinch", now, {target});
// At each draw, using the same simulation time:
const a = clips.sample("tool", now);
const tip = a ? m.point(rest, a.data.target, a.reach) : rest;
const arm = m.chain(base, tip, lengths, bendDirection);
// Render base → arm.joint → arm.tip and attach the tool at arm.tip.
```

## Free and occupied hands

Determine what each hand is doing before applying a gait. A relaxed walker swings the upper arm opposite the same-side leg and lets the forearm trail with a slight bend. A short working wrist offset can force an elbow above the shoulder. Check a complete stride from both sides. Try different arm lengths before adjusting the silhouette.

In the illustrated renderer, `step:true` uses a distance-driven free swing. Tune `gait.swing` and `gait.flex` in radians. For a posed arm use `gait.locked` with two booleans in far/near order. The near arm can still blend toward an explicit `aim` through `reach`. For a special gait set `gait.enabled` to false and author the pose independently. Test the free arm and the grip separately.

## Hold, transfer and release

Determine which object owns the motion. For a carried prop, solve the hand first. Use `const prop = m.attach(pose.hand, localGrip, angle, scale)` then `prop.draw(ctx, paint)`. The painter uses local coordinates. Use `prop.at(localPoint)` for a spout or trailing effect. For an anchored handle, solve the arm toward the world target instead. Avoid solving both directions at once.

Create `m.transfer()` once per independently travelling prop. On a valid release call `release(currentPoint, seconds, duration, arcHeight)` once. Each draw calls `sample(receiver, seconds)` with the current destination. For interruptions capture the current sample before starting the next flight. Reset with `reset()`. This is an authored path, not ballistic collision physics. Use `m.transfer({ease:true})` for a staged exchange that should settle gently. A miss must leave the prop with the correct owner. Do not use the active item as a progress icon when that would obscure ownership.

For a continuous circuit, `m.ovalTrack([cx,cy],[radiusX,radiusY],phase)` accepts phase in turns. Use the returned x, y, dir and depth to stage a crossing. Keep actor IDs stable when sorting by depth and check what the viewer sees at the lap boundary. A new route needs a new path only when its geometry requires one.

On a flat walk use `gait.pin: true` and a stable actor ID to keep the support foot at its horizontal world point. The tracker releases on the swing and clears on reset or a large discontinuity. Check the actual solved ankle during reversals. For moving floors track in support space. Do not use foot locking for skates.

## Transfer test

Try a different body proportion, facing direction, action target and an unrelated task. The common layer should need neither a new game identifier nor a new conditional for that scenario. Use an alternate skin or renderer to check whether animation logic depends on one drawing.

Inspect the approach, first contact, release, failure and recovery in actual play. Check a held object's distance to the grip, support drift, legibility at phone width and occlusion during movement. Repeat after a rapid second input, reduced motion and a reset. Motion reduction can remove idle travel, shake and overshoot. Preserve important state changes and controls. Record both successes and counterexamples. Frame changes alone cannot prove that a character moved correctly.

## Gaze, turning and cloth

Decide what drew attention and what is still physically constrained. An observer can glance at a sound while a hand stays on a control. A person turning to walk shifts weight before the stride. Choose timing for the body, costume and scene, then compare neutral, turn, response and recovery frames.

The optional Canvas `figureKit` keeps one controller per stable `actorId`. Create it once per scene. Pass time in seconds, the current ground position, height and intended direction on every draw. Use the same ID across frames even if drawing order changes. On despawn call `cast.reset(id)`. Call `cast.reset()` on replay. Rewinding time, long gaps or a large teleport reinitialize the springs. To reproduce an intermediate pose, replay fixed steps from reset. Do not sample a moving actor under more than one clock.

- Use `lookAt` for an ordinary target and `attention` for a world point that can trigger a turn. Override `headFacing` or `bodyFacing` in the range −1 to +1 when the head and torso have separate intent. Zero faces the viewer. Use `aim` and `reach` for the hand. Keep a gripped prop on the returned hand and use a transformed tool socket for the working end.
- Supply `mood` from −1 to +1 and `talk` from 0 to 1 from an action, performance or authored audio envelope. The system does not infer speech or emotions. Give a visor, lamp or beak its own response rather than borrowing human landmarks.
- Set `wind` in horizontal world direction. Changes in velocity, torso rotation and reach drive secondary motion. In `design.acting`, tune turn (response timescale), weight (load shift), swing (freedom), stiffness (return frequency), damping, expression and rate. A rigid assembly may have zero swing. Give knitted fabric a short heavy follow-through, loose fabric a delayed hem and a trailing scarf. Check a reversal and stop. Watch for a bag changing sides without crossing the body. These are art-directed spring channels, not mesh cloth simulation.
- Keep hit timing separate from visual cadence. Use stepped poses where the medium requires them. Under reduced motion remove overshoot and involuntary blinking while retaining the action result. The drawing callbacks receive `scope.acting` with yaw, torso, hip, blink, jaw, excitement, hem, tail, tip, sleeve and bag, so custom renderers can use the same signals without any included portrait.

For a different project, test the controller with new geometry or a changed constraint. Compare the same action at different frame rates, pause on contact, reverse halfway and verify a fresh instance cannot inherit the old movement.

## Painted parts and contact

Before choosing a rig, compare the character and prop at the game's actual size. Keep the texture, edges, lighting and proportions specific to this world. Split a still illustration only at plausible joints. Draw the moving object separately. For flexible forms, draw the fold or bend from moving joints, or supply additional poses. Avoid stretching a painted body to simulate a new pose.

For a local transparent sprite sheet, save the authorized WebP beside the other local art under `assets/landscapes/`. The Canvas builder includes only literal asset calls. Give each frame its actual source rectangle in pixels and an attachment point relative to that rectangle. Different poses can have different padding.

```js
const atlas = backdropKit("my-parts")
// Return ready: atlas.ready on the game, or combine with other decodes.
const pin = atlas.part(ctx, frame.box, [jointX,jointY], width, {
  pivot: frame.pivot, angle: radians, flip: facingLeft
})
const [x,y] = pin(...frame.contact)
```

`box` is [left, top, width, height]. Both pivot and contact use fractions of this frame. The pivot stays on the joint. The function returns a point projector in the caller's local drawing space. Draw the attached prop there before restoring any parent transform. Project its other grip from the prop, then aim the free arm there. If a target is beyond reach, reposition the prop or the body. Do not scale the arm to make the tip land.

Test with unlike attachments. A rigid mouthpiece should track a tilted face through a breath. A loose accessory can trail a turn, but its attachment point should stay registered when the face changes. If reactions reveal a hidden answer, gate the direction cues with the same visibility rule as the original hint. For reduced motion, preserve the result without requiring movement.

Capture the same action one beat before contact, at contact and during recovery. Overlay adjacent frames at low opacity when a joint appears to pop. Verify an interrupted action, a reset while turning, both aspect ratios, and the actual sealed offline export. A run with reduced motion alone cannot validate normal animation.

## Painted pose sequences

Choose an approach by what changes in screen space. A prop rotating on a fixed pivot can remain one part. A face turning away, a shoulder lifting into the silhouette or a hand changing its grip usually needs another drawing. Keep the active hand, its sleeve, the overlapping torso and any inseparable prop in the same drawing. Draw scenery, reversible effects, and equipment that can actually change independently as separate layers.

### Author

1. Define the intended display height, camera, ground contact and the user's visual priorities. Collect a reference for identity and a separate sample for the world. Preserve the subject's construction, proportions, hairstyle, costume and materials. Carry light direction, edge handling and detail scale from the world. Use only original or authorized references.
2. Sketch what a player must see on anticipation, contact, recovery and interruption. Include a neutral rest and a distinct negative outcome when appropriate. Decide whether the character looks, inhales, commits or settles before changing the face. Plan the entire silhouette, including airborne limbs and trailing equipment. Never impose the same number of frames, emotional beats or art style on all subjects.
3. Draw the fewest complete poses that explain the action. Add another pose if a joint changes direction abruptly or an expression reads incorrectly. Match a previous approved view for identity. For large changes of view, provide a real intermediate pose. Avoid a mirror flip that changes a prop's handedness. Preserve negative space between neighboring drawings in the source sheet.
4. Inspect the alpha channel. From the installed Skill root run `node scripts/atlas.mjs sheet.webp 32 32` for an optional local report. This build-time tool needs ffprobe and ffmpeg. The numbers specify minimum component area and minimum alpha. It scans the first frame and reports connected components, not named poses. Touching characters can merge and detached accessories can split. Inspect warnings and transparency on light and dark backgrounds, group pieces, and manually assign crops and roots. Keep enough padding for resampling without adjacent fragments. Do not recenter every frame by its opaque bounds.

### Play

Put the finished local WebP in `assets/landscapes/`. Reuse one source scale across each action. Keep the contact line, actor's world origin and collider separate. Store frame-specific source boxes, registration points and exposure in the production, not in the helper.

```js
// Inside createGame. supply the pose list, scale, world pivot and clock locally.
const atlas = backdropKit("actor-sheet")
const action = poseKit(poses, {loop:false})
function drawAction(elapsed) {
  const {frame, done} = action.sample(elapsed)
  atlas.part(ctx, frame.box, worldPivot, frame.box[2] * scale, {pivot:frame.pivot})
  return done
}
// Include atlas.ready in the game's ready promise.
```

Each entry must supply positive whole `ticks` at 60 Hz by default. The clock accepts seconds. A non-looping clip holds its last frame. `sample()` returns the original frame, zero-based index, local progress `u` and completion flag. Use `distance(travel, stride)` for a full cycle of grounded motion, measured in the same units. Keep air time out of planted distance. Use the real game event for a hit, never wait on a picture to award points or resolve collisions. Sustain a stable pose in reduced motion. Clear timers on retries and interrupts.

### Verify transfer

Rebuild the sealed game, replay normal and reduced motion, and verify that both produce the same gameplay outcomes. Record the selected frames and any differences in art quality separately. Compare two unrelated tasks before sharing code. When a second production needs different art, geometry or timing, pass that as data. Promote only the behavior that works in both.

## From a brief or recording to a playable motion

Use this path when a creator wants reusable movements, a recorded performance, a pose sheet, or more natural in-betweens. Work from original or authorized material. Keep the creator's language in conversation. Do not send private inputs or run remote media generation without authorization. The commands below are local. They do not call an image or video model.

### Route by the evidence

- **No drawings yet**. Generate prompts with `plan`. Author one complete master, check it in the real scene at target size, then use it as the identity reference for the sheet or the take. A plan is not a render. Follow an explicit approval checkpoint if the creator requested one.
- **Complete drawings**. Use `fit` on a regular, transparent, one-subject-per-cell sheet. Keep the cells at one scale. Inspect roots, elbows and loose parts. If the scan fails, provide manual cell boxes or repair the sheet. Use `bake` for a timed atlas, with protected holds for hits, turnarounds or large changes.
- **Video**. Use `bake` on a local alpha take, a flat-color plate, an explicit opaque crop or a busy scene with `segment`. Automatic subject segmentation pairs multi-frame ROI localization (caller hint, local YOLOX ONNX detector with velocity bridging across airborne frames, or offline motion-saliency + GrabCut fallback) with style-calibrated ONNX matting, temporal alpha hysteresis and local background color unmixing. Registration trims once to the clip's shared motion union box so jumps and crouches keep their true elevation. Physically merged overlapping actors and translucent burst VFX touching a limb still require an explicit ROI or manual matte cleanup.
- **Full-body human motion or retargeting**. Set `pose` on a video job to capture canonical `playx/pose/1` named joints (core spine/limbs plus extremities when visible, optional 3D metric `world3d`, foot-plant `contacts` and gait periodicity) via local top-down RTMPose ONNX and optional MediaPipe Pose Landmarker fusion. Bind with `skeletonKit()` at runtime to retarget captured motion onto arbitrary character proportions with analytical two-bone IK and world-space foot pinning without stretching limb lengths. Short drops (up to 3 frames) interpolate bone directions; longer occluded spans stay `null` in `missingSpans` so the game falls back cleanly.
- **Only trajectories**. Use point tracking (`track`) when transferring arbitrary non-human feature movements to a different renderer. For authored scalars use `tweenKit([[0,0,0],[.25,14,2],[.5,8,0]])`. Each row is time in seconds followed by any number of finite channels. Sample via `.sample(seconds)`. Time increases strictly. Local monotone Hermite interpolation preserves authored keys and clamps outside the range. Unwrap angles first. Keep holds, cuts, events, contact and facing discrete.
- **Medium-to-large continuous motion vs topological pose jumps**. Set `between` to `"optical"` (bidirectional Farnebäck, zero weights), `"rife"` or `"auto"` (uses a local Practical-RIFE ONNX export when available, with dual-backing alpha triangulation and an objective ghosting/sharpness/mass QA gate, falling back to optical flow when no weight is present). When either gate flags `review-hold` (such as a 180° arm swing, stick rebound or limb crossing), set `"guides": true` to emit registered `before | slot | after` reference plates, generate the painted passing cel(s), and splice them back via `"inbetweens"` with exact integer tick preservation so hit and landing timestamps never drift. Never override a failed interval just to increase a frame count.

### Environment

Node.js 22+ runs planning and embedding. For fit, install ffprobe and ffmpeg. For baking, add Python 3.12 and the packages in `scripts/requirements-motion.txt` to a private environment outside the distributed Skill. For example, from the Skill folder with an environment path on the project volume:

```sh
python3.12 -m venv /path/to/project/.cache/motion-tools
export PLAYX_PYTHON=/path/to/project/.cache/motion-tools/bin/python
"$PLAYX_PYTHON" -m pip install -r scripts/requirements-motion.txt
```

The CLI tries PLAYX_PYTHON, the checkout's project-local environment, then python3. Set the interpreter path explicitly for other installs. Player files contain no Python or runtime downloads.

### Author the brief

Start with the state transition to communicate. Describe anatomy, construction, material, silhouette and a reliable contact. Choose the smallest number of drawings that conveys it. Separate identity from rendering. Preserve marks, handedness and camera when changing pose. Specify the light source, value groups and target display scale. Describe what changes in the midpoint compared with *both* adjacent poses. Define a brief using this structure, adapting all fields to the project.

```json
{
  "identity":"A specific original subject, its proportions, materials and identifying features",
  "style":"Medium, edge treatment, scene light and target size",
  "camera":"View direction, framing and lens",
  "root":"Stable attachment or ground line, with room for the full motion",
  "action":"A decision, an action and a readable reaction",
  "key":"#00ff00",
  "loop":false,
  "columns":3,
  "references":{"identity":"local master reference","style":"local scene reference"},
  "poses":[
    {"pose":"Prepare, name a visible change","contact":"Name what stays pinned","ticks":9},
    {"pose":"Commit","contact":"Name the new point of contact","ticks":4,"hold":true},
    {"pose":"Recover","contact":"Name what releases","ticks":14}
  ]
}
```

`node scripts/motion.mjs plan brief.json instructions` creates master, sheet, video, between, repair and review texts plus timing.json. The references field records descriptions only. Attach approved inputs using the chosen image tool. Use the sheet and video prompts as alternatives. Specify optional normalized pivots per pose. `hold:true` protects the outgoing interval, including a loop seam. For a take keep a locked camera and start/end stance, clean key color absent from the actor, consistent hand ownership and enough clearance for all motion. Never give the renderer a hidden answer or a player control.

### Fit and bake

```sh
node scripts/motion.mjs fit instructions/timing.json poses.webp sheet-job.json
node scripts/motion.mjs bake sheet-job.json review
node scripts/motion.mjs build review authored.js game.html
```

Inside the checkout, `node cli.js motion` accepts the same subcommands. Destinations must be new. Inspect and edit the job before baking. A job references its source relative to the JSON file. Video crops use source pixels. Example jobs:

```json
{"source":"take.mp4","start":0.2,"fps":12,"count":24,"key":"#00ff00","tolerance":34,"feather":32,"maxSide":256,"pivot":[0.5,0.94],"factor":3,"hold":[3],"loop":true}
```

```json
{"source":"poses.png","cells":[{"box":[0,0,220,240],"pivot":[0.52,0.94],"ticks":12},{"box":[220,0,220,240],"pivot":[0.49,0.94],"ticks":6}],"factor":2}
```

```json
{"source":"take.mp4","crop":[120,40,480,320],"fps":15,"count":30,"track":{"handle":[0.6,0.42],"tip":[0.71,0.23]}}
```

```json
{"source":"scene.mp4","fps":10,"count":24,"maxSide":256,"factor":2,"between":"auto","segment":{"actorIndex":0,"anchorMode":"stance"}}
```

```json
{"source":"performance.mp4","crop":[80,90,320,410],"fps":12,"count":36,"loop":true,"pose":{"backend":"auto","smooth":"one_euro"}}
```

```json
{"source":"poses.webp","cells":[{"box":[0,0,220,340],"ticks":10},{"box":[220,0,220,340],"ticks":8}],"inbetweens":[{"after":0,"source":"passing.png","cel":0,"anchor":"foot"}],"guides":true}
```

Video uses a sample rate of 1–60 frames/s, 2–180 samples. Use `opaque:true` only when retaining the whole crop is intended. Use alpha-bearing input, a six-digit color key, or `segment` (boolean or options object supporting `roi`, `seed`, `actorIndex`, `models`, `detector`, `lock` and `anchorMode`). `factor` from 1 to 6 subdivides exposures, capped by available ticks. Endpoints stay intact after crop, registration and resize. `hold` uses zero-based indices. `between` accepts `"optical"` (default bidirectional flow checking full foreground and changed pixels via `maxBadFraction` .22 and `maxMovingFraction` .36), `"rife"` or `"auto"` (local CPU Practical-RIFE ONNX with dual-backing alpha recovery and ghosting/sharpness/mass QA thresholds). `inbetweens` extracts RGBA or chroma-keyed painted passing cels, locks planted feet or interpolates airborne arcs, checks CIE Lab palette drift, and subdivides the original exposure's integer ticks without shifting beat or collision times. Read report.json, contact.png, overlay.png, repairs.txt and the light/dark preview, not just the output count. Correct any failing region, give it explicit exposure and rebuild.

### Integrate and review

For an atlas, call `const clip=clipKit()` inside createGame, return `ready:clip.ready`, and use `clip.draw(ctx, motion ? 0 : elapsed, x, y, width, flip)`. Motion reduction should show an informative stable pose. For full-body skeletons, call `const skel=skeletonKit()` and sample `skel.sample(seconds)` or `skel.retarget(seconds, {origin:[x,y], height, proportions, groundY, pinFeet})` to drive custom character proportions, `motionKit().chain()`, `puppetKit()` or `figureKit()`. For point tracking, call `const points=trackKit()` and use `points.sample(name, seconds)`. Results are normalized to the crop. A lost or exhausted track or skeleton span returns null. Provide a safe idle pose or reacquire in another shot. Do not make an authored collision shape follow alpha or a lost marker. A build binds one clip, one skeleton or one set of tracks; choose poseKit for manually arranged independent sheets. Only the baked cells, skeleton frames or tracks go into the player. Keep source videos, local ONNX models, reports and prompts private.

Review anatomy, point drift, exposure, seam, first impact, recovery and reset on the real backdrop. Check both regular motion and reduced motion, then run the normal offline ZIP verification. Review HTML alone is insufficient evidence of game interaction. Report manual repairs and rejected spans separately from automated passes.

### Sprite craft, loop retiming and multi-engine export

When a baked clip or painted sheet needs pixel-grid finishing, cross-clip color consistency, loop extraction, game-feel retiming, turnaround verification, destructible props or external engine descriptors, invoke `node scripts/motion.mjs craft` (or `playx motion craft`):

- **Hi-Bit pixel quantization and palette locking**. `motion craft pixelize <clip-or-image> <new-dir> --grid-height 64 --max-colors 16 --outline selective` downsamples painted frames onto a unified sub-pixel-stabilized grid in CIE Lab, preserving fine dark creases/pupils, binary alpha and 1 px selective contour ink, and writes `palette.json` (`playx/palette/1`). Lock sibling actions to that palette without cross-frame shimmer via `motion craft lock-palette <clip-dir> <palette.json> <new-dir> --mode indexed|chroma`.
- **Seamless gait loop selection and action retiming**. `motion craft select-loop <clip-dir> <new-dir> --kind gait` scores drift-eliminated harmonic periodicity, half-stride mirror step distinctiveness (preventing single-leg half-cycles) and pose+velocity seam closure while folding duplicate holds into integer ticks. `motion craft retime <clip-dir> <new-dir> --contact-frame auto --contact-tick 13 --hit-stop 3` redistributes anticipation, contact, hit-stop and recovery exposures while preserving total integer ticks or pinning the impact tick, emitting `retime.json` events (`in`, `hit`, `active_end`, `end`).
- **Turnaround QC and interlocking breakable props**. `motion craft audit-turnaround <sheet.png> --directions 8` checks cell overflow, head/foot horizon drift, cross-direction mass balance and mirror-pair (`W↔E`, `SW↔SE`, `NW↔NE`) silhouette IoU. `motion craft breakable <prop.png> <new-dir> --pieces 5` deterministically fractures an RGBA prop into pixel-exact single-component interlocking shards (`0` overlap, `0` lost pixels) with local center-of-mass pivots and radial/angular impulses.
- **Zero-copy multi-engine and prop-sheet export**. `motion craft export <clip-dir> <new-dir> --targets phaser,godot,aseprite,tiled,ldtk` emits Phaser 3 JSON Atlas, verified Godot 4 `SpriteFrames` (`frames.tres`), Aseprite JSON, Tiled 1.10 and LDtk 1.5.3 descriptors referencing the existing `atlas.webp` without duplicating a single pixel byte. `motion craft slice-props <sheet.webp> <new-dir> [--autotile wang16|blob47]` extracts grounded prop anchors, occlusion classes, collision footprints and Wang/Blob autotile mappings directly against the source sheet.

See [quality checks](quality.md) for version-bound evidence, contrast routes, reference frames and relative contact measurements.
