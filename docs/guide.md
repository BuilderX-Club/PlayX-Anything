<div align="center">

[English](guide.md) · [简体中文](guide.zh-CN.md)

<img src="images/mark.svg" alt="PlayX" width="84">

# PlayX-Anything · Creator guide

[Apache-2.0](../LICENSE) · [Game rights and third-party notices](../NOTICE.md)

By the BuilderX community

**Turn Anything into a Game.**

You direct the idea, gameplay and art. Your coding agent builds, tests and packages it.

[**Get Studio**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)　·　[**Get the arcade · 13 games**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html)　·　[**Get the style library**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html)　·　[Install guide](install.md)　·　[Creator workflow](../skills/playx-anything/SKILL.md)　·　[Checks](https://github.com/BuilderX-Club/PlayX-Anything/actions/workflows/verify.yml)

[Tide Lantern · Interactive model](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html)　·　[Roadmap](../ROADMAP.md)　·　[Pick a task](../ROADMAP.md#tasks)　·　[Contribute](../CONTRIBUTING.md)　·　[Model evaluation](../ROADMAP.md#models)

</div>

Open the downloaded `arcade.html` in a browser. Click a cover to play, or save an individual game. Everything is in one file. No developer setup needed.

## Jialing Rush · A wet street sprint through Chongqing

**Spend your boost on the bridge or save it for the exit at Hongya Cave?** Race four rivals over a 2.88 km fictional closed course, from Qiansimen Bridge to the riverfront and a final set of switchbacks.

[![Jialing Rush gameplay, crossing the bridge, drifting by Hongya Cave and entering the tunnel](images/jialing.gif)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html)

[**Download the standalone game**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html) · [Controls and source](../examples/jialing/) · [Full input replay](../tests/jialing.js) · [Map extract](../examples/jialing/geo.json)

Open in a WebGL 2 browser. Use **W / S** for gas and brakes, **A / D** to steer, **Space** while steering to drift, **Shift** for boost and **V** to switch cameras. On touch screens the car accelerates automatically. Roads and buildings draw on [OpenStreetMap](https://www.openstreetmap.org/copyright), with custom ramps, elevation and turns for racing.

### Improve what the player needs to see

On a wet road, separate brake lights from reflections and lane edges. In a pixel roguelike, keep hostile shots distinct from spell effects. The [Skill’s visual review guide](../skills/playx-anything/references/visual-polish.md) starts with the player decision, tests a targeted change and checks the fallback on a smaller screen.

Run `node cli.js compare before.png after.png review.html` to inspect two PNGs offline with a reveal slider, grayscale and a 320 px view. The race replay freezes simulation time at the same spot for three quality presets. [See the cross-genre case study](visual-polish.md).

## Mistweaver · A pixel roguelike

**Would you cast your best spell if the enemy could learn it?** Cast the same spell six times in a row and a scribe copies it, gains resistance and fires it back. Switch early to keep your secret, or bait the scribe and counter with a second spell.

[![Mistweaver gameplay showing the spell loom and a mid-fight swap](images/mistweaver.gif)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html)

[**Download the standalone game**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html) · [Controls and source](../examples/mistweaver/) · [Offline test plan](../examples/mistweaver/offline.json) · English / 简体中文

- **Weave** 64 combinations from four elements, four shapes and four modifiers. Press E to edit and Q to swap. Slow a target with frost, then hit it with fire to shatter the ice.
- **Survive** with WASD and Space, or drag and tap on a phone. Pick one of three relics after each wave. A boss arrives every fifth wave.
- **Sign** discoveries in a local spellbook. Send a spell code to a friend to share your credit when they import it.

## More from the arcade

<table>
<tr>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="Solar Grind · Risograph" src="images/grind.gif"></a><br>
<b>Solar Grind · Risograph</b><br>
Read the signs, jump the barricades and duck the overheads. Try a midair flip to extend a perfect run.<br>
<a href="../examples/grind.js">Source ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="Orbit Diner · Toon 3D" src="images/diner.gif"></a><br>
<b>Orbit Diner · Toon 3D</b><br>
One tray can feed three customers. Find an order of dishes that fits the plate budget.<br>
<a href="../examples/diner.js">Source ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="Cable Shift · Dither" src="images/cable.gif"></a><br>
<b>Cable Shift · Dither</b><br>
Deliver across Chongqing. Release early to compensate for swing, then land on a moving barge.<br>
<a href="../examples/cable.js">Source ↗</a>
</td>
</tr>
</table>

**After your first clear**, try new obstacle sequences, customer orders and crosswinds. In Orbit Diner, rewind a failed shift to the last recoverable choice. [See the second review](visuals.md#second-review--04).

## Art direction and connected tools

Compare Mistweaver’s two arenas. Bright diamond tiles make incoming shots stand out in the garden. Muted stonework lets spells glow against the night sky at the harbor.

[![PlayX art library with in-game examples, camera and medium filters, and a color palette](images/stylebook-en.png)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html)

[**Download the offline style library**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html) · [Art studies](art-direction.md) · [Contribute a style card](../skills/playx-anything/assets/styles.json)

**24 directions** can be filtered by space, camera, medium and keywords. Open Elsewhere Post and pick a station. Play, then select “Use this direction”. Each of the 16 new studies includes a brief and a starter JS file. Studio stores the choice in your project and agent handoff while keeping your original playable. [Reuse the scene](art-direction.md).

[Token Feast](../examples/token-feast.md) turns a quota reset joke into a timing game. Try the illustrated characters, delayed reactions and double-bite window in a standalone offline build.

| Creative task | What PlayX 0.7 supports |
|---|---|
| Make a joint follow a target | Edit in Rigby2D, then bake inverse kinematics and flat-colored deforming meshes into the game. Try the lantern clip in Studio. |
| Pick a casting sound | Generate an effect with Earshot, measure loudness and clipping or check its match to a description with local listening models. |
| Hand work to an agent | The optional local MCP server can search styles, inspect saved event summaries and preview volume changes. Games and exports work without it. |

[Tool setup and optional services](../studio/README.md#connections) · [Lantern rig](../studio/lantern.json)

## PlayX Studio · Remix a playable example

[Save Studio as HTML](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html) and open it in a browser. Adjust the timing in Solar Grind, the dish budget in Orbit Diner or the queue limits in Flow. Switch looks and compare the original.

[![Local PlayX Studio editor](images/studio-en.png)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)

Save the draft as editable JSON, hand your instructions to your coding agent, or export a standalone game without private notes. This first local editor supports three parameterized games. Switch the editor between English and Simplified Chinese while keeping the game's language independent. No embedded model or account is required. Use the Skill for new mechanics.

**Motion and sound.** Select a game event, try the mechanical kite and a whoosh, then play the same action in the game. Import Rigby2D bone animation and local WAV effects or let an agent synthesize effects via Earshot. The exported player works offline. [Create your own animated actor](../studio/README.md#media) · [Playable example source](../examples/kite.js)

[Project format and templates](../studio/README.md) · [Studio contribution queue](../ROADMAP.md#studio)

### Direct in one language and ship in another

Set the Studio interface to Chinese, choose English for the game and export the HTML. Switching the editor language preserves your draft, palette and assets. The arcade passes its language choice to the games. The style library accepts both `forest` and `林地` for the same style card.

The [CLI](install.md) defaults to English. Compare `node cli.js styles forest --lang zh` with `node cli.js styles 林地 --lang en`. Authored text, player signatures and IDs stay intact.

## Install in a game workspace

Open a terminal in your game folder. With Node.js 22.20+ and npm, install from this repository's current main branch.

```sh
npx skills add BuilderX-Club/PlayX-Anything
```

Reopen your project. Start with `$playx-anything` in Codex or `/playx-anything` in Claude Code. Your agent can also read [SKILL.md](../skills/playx-anything/SKILL.md) directly. Try one of these prompts.

> Turn “while we're here…” into a phone game. Pitch three different things I could do with one finger. Let me pick.

> Use the missed connection rule from my trip planner. You choose the mechanics. Deliver one offline HTML file.

> Design a wind-up firefly that carries mail through a mushroom forest. Let me compare two silhouettes before you export a Blender-ready model.

[Host paths, tested versions, updates, removal and troubleshooting](install.md) · [Installer source](../src/hosts.js)

## Play the punchline

<table><tr>
<td width="33%"><img src="images/stamps.png" alt="While we're here"></td>
<td width="33%"><img src="images/revision.png" alt="One last revision"></td>
<td width="33%"><img src="images/nap.png" alt="Five more minutes"></td>
</tr><tr>
<td valign="top"><b>While we're here</b><br>Drag a yellow flag uphill. The longer you detour for souvenir stamps, the bigger the surprise at the summit.<br><a href="../examples/stamps.js">Path rules</a></td>
<td valign="top"><b>One last revision</b><br>The client wants a larger moon, visible stars and less ink. Try a different printing technique.<br><a href="../examples/revision.js">Design puzzle</a></td>
<td valign="top"><b>Five more minutes</b><br>Hold to sleep. Time speeds up and station signs disappear. Wake up in time to get off.<br><a href="../examples/nap.js">Timing rules</a></td>
</tr></table>

**How the art teaches the rules.** Cable Shift leaves the cargo and target in a single signal ink. Solar Grind communicates actions through the skater’s silhouette. Orbit Diner anchors every order to its speaker and makes a good move visible through simultaneous reactions. All three support English and Chinese. [Read the production notes](visuals.md#three-in-game-art-studies).

| You choose | Your agent brings |
|---|---|
| A moment worth playing | Three different actions and consequences, or start from your settled brief |
| How it plays | One playable scene that lets you test two outcomes |
| How it feels | Side-by-side renders, editable models and materials |
| What to keep | An offline build, editable source, test evidence and limitations |

[Creative exploration](../skills/playx-anything/references/explore.md) · [Project to Game](../skills/playx-anything/references/project.md) · [Gameplay tests](../skills/playx-anything/references/play.md) · [Decision journal](../skills/playx-anything/references/session.md)

## Art direction and models

![Three treatments of the same mission](images/board.png)

Compare the same mission with different architecture, lighting, props and UI accents. Export the selected scene directly as a game. Switch to model view to rotate and explode parts, adjust the geometry and materials, save a JSON recipe or export a GLB.

![Two original firefly couriers](images/firefly.png)

Try [Flow](../examples/rush.js) for a forecasting puzzle and [Before Eclipse](../examples/field.js) for a first-person mission. [Last Light](../examples/harbor) turns a trip planner into four views of the same route. [Sunbeam](../examples/flight) makes altitude matter. Wind Journal uses the first-person controls to observe moving objects. The arcade passes its English or Chinese selection to the bundled experiences. Some artwork, proper names and authored content retain their original language.

### Tide Lantern · Inspect a model in PlayX and Blender

The beacon looked clear from the front. From behind, a post hid its core. Four offset posts opened the sight line, and a ground check caught a part protruding through the base.

<table>
<tr><td width="65%"><a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html"><img width="100%" alt="Live PlayX capture of the Tide Lantern rotating, exploding into parts and reassembling" src="images/tide-lantern.gif"></a></td><td width="35%"><img width="100%" alt="Cycles preview of the same recipe in Blender" src="images/tide.png"></td></tr>
<tr><td>PlayX viewer capture · Rotate, explode and reassemble</td><td>Blender 5.1.2 · Cycles preview</td></tr>
</table>

[**Download the interactive viewer**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html) · [Linked GLB](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.glb) · [Editable recipe](../examples/tide-lantern.json) · [Review settings](../examples/tide-review.json) · [Blender workflow](../skills/playx-anything/references/blender.md) · [Before and after](blender-workflow.zh-CN.md)

Open the HTML offline in a WebGL 2 browser. Drag to orbit, scroll to zoom and select **Explode parts** to inspect the eaves and pendants. To edit the asset in Blender, download the linked GLB or run these commands from the checkout.

```sh
node cli.js model examples/tide-lantern.json linked.glb lantern copper --instances
node cli.js blender linked.glb tide-review examples/tide-review.json
```

Local Blender produces an editable copy, three views, an 80 px thumbnail and a budget report. **97 objects share 23 meshes** in this example. Both exports have 2,652 triangles. The linked GLB is **47.9% smaller**, down from 257,800 to 134,296 bytes. Frame rate and memory use require separate measurements.

## Build from source

```sh
git clone https://github.com/BuilderX-Club/PlayX-Anything.git
cd PlayX-Anything
npm ci
npm run build
npm test
npm run smoke
npm run verify
npm run verify:jialing
```

Browser checks use installed Chrome. Spatial examples require WebGL 2. Open `examples/arcade.html` after building. Individual pages, models and recipes are in `out/`.

| Task | Run from the checkout |
|---|---|
| Build the crane challenge | `node cli.js canvas examples/cable.js city.html paper` |
| Compare two print treatments | `node cli.js canvas examples/cable.js compare.html --proofs` |
| Export a 3D prop | `node cli.js model examples/firefly.json courier.glb 邮差 bell` |
| Edit a model recipe | `node cli.js review examples/firefly.json courier.html 邮差` |
| Build a first-person scene | `node cli.js play out/drift.json mission.html violet` |
| Verify an offline game | `node cli.js release out/cable.html city-release examples/cable-offline.json` |

Use new output paths and inspect unfamiliar code before running it. `check` is static. `pack` produces a local draft. `release` tests the resulting ZIP in offline Chrome. Evidence is limited to the paths executed. The local 8 MB profile is provisional. A walkable 3D scene that declares itself may use 24 MB. The DomiYou adapter only prepares a draft.

[Authoring reference](../skills/playx-anything/references/build.md) · [Evaluation & contributions](../evals/README.md) · [Source research](research.md) · [Component credits and license status](../NOTICE.md)

## Launch media and Cloudflare

Each release includes real screenshots, a social card, a vertical poster and a post draft in `promo/`. With FFmpeg and a controlled clock, PlayX cuts up to three sequences around tested actions into a silent gameplay trailer. Multiple stills can produce a labeled slideshow when gameplay recording is unavailable. [Cable Shift](../examples/cable-offline.json) selects named captures. [Token Feast](../examples/token-feast-offline.json) uses automatic selection. The optional promo language also sets the browser locale.

A breakdown film shows how a game is made. Each shot has one part alone on a plain stage, the real source lines with file name and line numbers, and one number that moves the picture. Put `breakdown.ts` and `breakdown.json` beside `game.ts`, as in [Pond Lights](../examples/pond-lights/breakdown.json), then run `node cli.js breakdown examples/pond-lights/game.ts film --quick` and look at `film/sheet.png`. Leave out `--quick`, with a new folder name, for one 1080×1920 film in each language. The code is read from the source every time, and every value is a fresh build of the part. Neither file enters the player, its ZIP or its source archive. See `playx breakdown --help` and the [production reference](../skills/playx-anything/references/production.md#breakdown-film) for what a game must export.

Install the pinned official cf tool using the [deployment and recovery guide](../skills/playx-anything/references/build.md#launch-kit-and-cloudflare). Run `node cli.js cloudflare city-release playx-cable --dry-run`, then use `--remote-check` to inspect the target. With owner approval, replace the check flag with `--publish --url https://playx-cable.YOUR-SUFFIX.workers.dev` to deploy in one command.


After `npm run build`, run `npm run release:example -- token-feast out/feast-release` with a fresh output path. The [catalog](../examples/catalog.json) supplies the game and test plan. See `promo/manifest.json` for captures, edit points and the archive hash. Controlled playback cannot measure actual device performance.
