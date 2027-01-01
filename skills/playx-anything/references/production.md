# Art, sound and replay in a portable Phaser project

Use the matching PlayX CLI (rc.6 or newer). Use the installed tools.mjs from the creator's root if playx is not on PATH. Keep the source entry and assets together. Start with one readable decision, and match the desired medium before spending time on variants. A custom game does not need every module.

## Assets first

    playx assets game.ts
    playx assets ../our-shared-art

The list shows size, transparency, length, copies, what the game already uses and what has no credit. It reads headers and changes nothing. Then stop at the first line that works:

1. Use a listed file. Ask before using one with no known source or license.
2. Adapt it. `playx atlas` crops cells and keeps anchors. Phaser's setTint and setFlipX make variants without another file.
3. Draw simple shapes, plates and repeating marks in code.
4. Generate or commission only what is still missing. Say what it costs before a paid request.

Import images as WebP where you can. In one tile puzzle the same picture took 1,840 tokens of drawing code or 321 tokens of imports. The ZIP grew by 203 KB with PNG and 42 KB with WebP. That compares authoring only, not the cost of making the files. Do not replace good drawn art just to save tokens.

Write CREDITS.md beside game.ts. Name each file or folder/ with its source, author and license. It travels inside the player and source.zip. Visible credit in the game is still needed where a license asks for it.

## Layers and movement

Separate a background plate, interactable props, character poses, legibility cues and promotional art. Keep full resolution masters outside the shipping bundle. Save editable recipes and licenses beside them. Check the scene and character together at phone size. Check the silhouette and feet, particularly when an action changes its bounding box.

Prepare a transparent PNG sheet with equal cells, gutters and consistent lighting. Example for three columns, two rows, left to right. Requires FFmpeg with libwebp on the author machine only.

    playx atlas poses.png game/assets/runner 3 2

Use a fresh destination. Inspect packing.json, check for marks that cross cell edges and adjust frames.ts when needed. Crops use alpha ≥ 48. Widths and heights are in original pixels. The sheet is compressed once as WebP. Only the runtime image and typed frame table go in the portable source. For a complex rig retain the rig, bone animation and separate [motion review](motion.md).

In game.ts import Phaser plus the following optional modules. In a new Phaser scene, call mount(this) inside create after awaiting gallery before starting the game. Keep one Phaser clock. Use Phaser sprites, cameras, tweens and layers. Avoid re-uploading a screen-sized canvas on each tick just to move a sprite.

```ts
import sheet from "./assets/runner/frames"
import hall from "./assets/hall.webp"
import { gallery, PerformanceClip, impulse } from "playx/stagecraft"
const clip = new PerformanceClip([0,1,2], {
  duration_ms:[60,80,90],loop:false,events_ms:[{name:"land",at_ms:145}]
})
// gallery({runner:sheet,hall}).then(mount => { ...start Phaser here... })
// In create: mount(this), then this.add.sprite(x,y,"runner",0).setOrigin(.5,1).
// On action start: clip.restart(). In update: sprite.setFrame(clip.advance(dt, onEvent)).
// On landing: impulse(scene,.014,240,reducedMotion). Use a dedicated camera if
// another controller owns zoom. Reduced motion suppresses the pulse.
```

Choose onset, response and recovery timings for the specific action. Show both the first and final pose. For rapid moves decide how to interrupt the last clip. Check events across slow frames, input cancellations and restarts.

## One event, one response

playx/feel keeps rules, sound, camera and picture on the same event. It adds no clock, input owner or audio bus. Create one Feel per scene inside create.

```ts
import { Feel } from "playx/feel"
const feel = new Feel(this, fx, {
  land: { zoom: .03, ms: 240, show: (reduced) => { /* draw the mark, tween it unless reduced */ } }
})
feel.contact(seal, { press: () => {}, release: () => { score(); feel.hit("land") }, cancel: () => {} })
```

fx is a Soundscape or Effects. The target needs setInteractive. contact unlocks sound on the gesture. Hiding the page suspends it. A muted or reduced-motion game must still show the result. Tweens follow the game loop, so the same ticks give the same picture. Test one tap, a cancelled touch, mute and restart.

## Sound linked to actions

Use playx/soundscape for procedural effects and filtered air. It generates no soundtrack. Start on a gesture. Route hits and footsteps from crossed animation events and gameplay outcomes, never repeatedly from an idle render. Each voice uses frequencies in Hz, a positive duration in ms and a small gain. Keep a visual equivalent.

```ts
import { Soundscape } from "playx/soundscape"
const fx = new Soundscape({
  land:[{wave:"noise",hz:1400,end:140,ms:120,gain:.2}],
  latch:[{hz:750,end:410,ms:130,gain:.09,delay:32}]
},.03)
// fx.unlock() on the first gesture, fx.play("land",-.3) at contact.
// fx.ambience(.02) on room change. Bind mute(boolean) and suspend(boolean)
// to user preference and visibility. Dispose on final shutdown.
```

## Teach the fork before the solution

Name the next cue and its consequence. Show a rule reminder before giving a move. For reversible games call rewindCost(history,current,canFinish) from playx/coach on request. The history must contain previous states oldest first. Zero means viable, null means no recoverable state. Offer a visible rescue before undoing anything. Keep each game's solver local. rank(steps,target,bonus,assisted) gives one star for a clear, another for a collectible and a third for an unassisted bonus within the target. Call only on success. recordRun(previous,steps,stars) keeps high stars and low steps independently. Use only where a challenge fits. Verify goals and shortcuts from real rules and sealed input.

## Branded release

Set an embedded PNG, JPEG or WebP data URL on an img with data-playx-cover during initialization. Use it meaningfully in the game, for example as the collection illustration. Otherwise set artwork to false and use gameplay. Keep the focal point in the right half and a dark quiet area on the left. Add these optional fields under promo in offline.json.

```json
{"theme":{"ink":"#102233","accent":"#ffe299","artwork":true},"moments":["takeoff","landing"]}
```

Use fixedClock and one to four chronological capture names separated by at least three ticks. Each cut ends at the requested moment with up to 180 ticks of lead-in, bounded by the previous cut. Review share.png, story.png, cover.jpg, the real game screens and the silent trailer. The branded trailer adds title and end frames. Check the logo crop, spelling and local copy against both aspect ratios. Check timeline and ZIP digest in manifest.json. Missing FFmpeg may leave only stills. Publish only on explicit authorization.

## Breakdown film

A trailer shows that a game is fun. A breakdown shows how it is made: one part alone on a plain stage, the real lines of code beside it, one number lit, and the picture changing as that number moves. `playx breakdown game.ts film` makes one silent vertical film for each language. `playx breakdown --help` has every field.

1. Choose two to five numbers a viewer can see at once: how high the sun stands, how many masses make a crown, how far a tap reaches. One number, one change, one short sentence. Skip a number that needs explaining.
2. Write breakdown.ts beside game.ts. Call the game's own functions, never a copy of them:

```ts
import type { Parts } from "playx/breakdown";
import { pads, xy } from "./paint";
import { Pond } from "./rules";
export const parts: Parts = {
  reach({ canvas, height }) {
    const pen = canvas.getContext("2d")!, k = height / 600;
    const pond = new Pond(0), at = { ...pond.start, at: 10 };
    return {
      draw(seconds) { pen.reset(); pen.scale(k, k); pads(pen, pond, at, seconds, -1); },
      marks: { reach: () => pond.choices(at).map(xy).map(([x, y]) => [x * k, y * k]) },
    };
  },
};
```

3. Write breakdown.json with the lines to quote. Copy them from the file. The command finds them again at every build and stops when they have changed.
4. Run with --quick and look at sheet.png at phone size: the code is readable, the mark touches what it explains, and the picture is different in all three stills. Then make the film.

Every value builds the part again from the source with that number in it. Nothing is animated over the picture, and a number that moves nothing visible is refused. Take marks from results, such as the points of the built mesh, so that they move with it. In three dimensions turntable from playx/breakdown/three brings a stand, light and a camera, and only(mesh) hides the neighbours of a part that the game builds all at once.

A part can stand alone when the game exports a function that makes or draws it from plain arguments. Rules, painters and mesh builders usually do. A number inside a Phaser scene or an update loop does not, because it runs only when the whole game runs. Move that line into an exported function that the scene calls, and change nothing else. Do not add a switch, a setter or a second copy for the film.

A reveal plays the sealed game between two captures of offline.json. Put it last, and choose two moments that differ at a glance. breakdown.ts and breakdown.json never enter the player, game.zip or source.zip, and a game that imports them does not build. manifest.json names the sealed game the film was made from. Publish only on explicit authorization.

For frame anchors, input scheduling and recorded art decisions, see [iteration](iteration.md).

For a specific unresolved production problem see one matching [short prompt](production-prompts.md). Skip the collection for ordinary work.
