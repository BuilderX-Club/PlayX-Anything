<div align="center">

[English](README.md) · [简体中文](README.zh-CN.md)

<img src="docs/images/mark.svg" alt="PlayX" width="84">

# PlayX-Anything

**Turn a joke, a moment or a project into a game you can play.**

You direct the idea, gameplay and art. Your coding agent builds, tests and packages it.

[**Get the arcade · 9 games**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html)　·　[Install guide](docs/install.md)　·　[Creator workflow](skills/playx-anything/SKILL.md)　·　[Checks](https://github.com/BuilderX-Club/PlayX-Anything/actions/workflows/verify.yml)

</div>

Open the downloaded `arcade.html` in a browser. Click a cover to play, or save an individual game. Everything is in one file. No developer setup needed.

<table>
<tr>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="A city → Meet me on 1F" src="docs/images/chongqing.gif"></a><br>
<b>A city → Meet me on 1F</b><br>
Both of you are on the first floor. Why take the lift? Cross the hillside and deliver the last order in three moves.<br>
<a href="examples/chongqing.js">Source ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="A forecast → Flow" src="docs/images/rush.gif"></a><br>
<b>A forecast → Flow</b><br>
Read two waves ahead. A lane reversal costs capacity, so chasing the longest line can strand your passengers.<br>
<a href="examples/rush.js">Source ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="A rescue run → Before Eclipse" src="docs/images/drift.gif"></a><br>
<b>A rescue run → Before Eclipse</b><br>
Charge a prism under pressure, then find the gate. You can make it out without firing a shot.<br>
<a href="examples/field.js">Source ↗</a>
</td>
</tr>
</table>

## Install in a game workspace

Open a terminal in your game folder. With Node.js 22+ and npm, install from this repository's current main branch.

```sh
npx --yes --package=https://github.com/BuilderX-Club/PlayX-Anything/archive/refs/heads/main.tar.gz playx init --all
```

Reopen your project. Start with `$playx-anything` in Codex or `/playx-anything` in Claude Code. Your agent can also read [SKILL.md](skills/playx-anything/SKILL.md) directly. Try one of these prompts.

> Turn “while we're here…” into a phone game. Pitch three different things I could do with one finger. Let me pick.

> Use the missed connection rule from my trip planner. You choose the mechanics. Deliver one offline HTML file.

> Design a wind-up firefly that carries mail through a mushroom forest. Let me compare two silhouettes before you export a Blender-ready model.

[Host paths, tested versions, updates, removal and troubleshooting](docs/install.md) · [Installer source](src/hosts.js)

## Play the punchline

<table><tr>
<td width="33%"><img src="docs/images/stamps.png" alt="While we're here"></td>
<td width="33%"><img src="docs/images/revision.png" alt="One last revision"></td>
<td width="33%"><img src="docs/images/nap.png" alt="Five more minutes"></td>
</tr><tr>
<td valign="top"><b>While we're here</b><br>Drag a yellow flag uphill. The longer you detour for souvenir stamps, the bigger the surprise at the summit.<br><a href="examples/stamps.js">Path rules</a></td>
<td valign="top"><b>One last revision</b><br>The client wants a larger moon, visible stars and less ink. Try a different printing technique.<br><a href="examples/revision.js">Design puzzle</a></td>
<td valign="top"><b>Five more minutes</b><br>Hold to sleep. Time speeds up and station signs disappear. Wake up in time to get off.<br><a href="examples/nap.js">Timing rules</a></td>
</tr></table>

**Inside Meet me on 1F:** two friends in a hillside city both insist they're on the ground floor. You walk across a level bridge and the floor number changes. Four chapters introduce height, pickups, backtracking and a delivery window. Hints recalculate from your current floor and inventory. The route is fictional.

| You choose | Your agent brings |
|---|---|
| A moment worth playing | Three different actions and consequences, or start from your settled brief |
| How it plays | One playable scene that lets you test two outcomes |
| How it feels | Side-by-side renders, editable models and materials |
| What to keep | An offline build, editable source, test evidence and limitations |

[Creative exploration](skills/playx-anything/references/explore.md) · [Project to Game](skills/playx-anything/references/project.md) · [Gameplay tests](skills/playx-anything/references/play.md) · [Decision journal](skills/playx-anything/references/session.md)

## Art direction and models

![Three treatments of the same mission](docs/images/board.png)

Compare the same mission with different architecture, lighting, props and UI accents. Export the selected scene directly as a game. Switch to model view to rotate and explode parts, adjust the geometry and materials, save a JSON recipe or export a GLB.

![Two original firefly couriers](docs/images/firefly.png)

Three more games round out the collection. [Last Light](examples/harbor) turns a trip planner into four views of the same route. [Sunbeam](examples/flight) makes altitude matter. Wind Journal uses the first-person controls to observe moving objects. The arcade has an English menu. Several games currently use Chinese text.

## Build from source

```sh
git clone https://github.com/BuilderX-Club/PlayX-Anything.git
cd PlayX-Anything
npm ci
npm run build
npm test
npm run smoke
npm run verify
```

Browser checks use installed Chrome. Spatial examples require WebGL 2. Open `examples/arcade.html` after building. Individual pages, models and recipes are in `out/`.

| Task | Run from the checkout |
|---|---|
| Build the Chongqing puzzle | `node cli.js canvas examples/chongqing.js city.html river` |
| Compare day and night | `node cli.js canvas examples/chongqing.js compare.html --proofs` |
| Export a 3D prop | `node cli.js model examples/firefly.json courier.glb 邮差 bell` |
| Edit a model recipe | `node cli.js review examples/firefly.json courier.html 邮差` |
| Build a first-person scene | `node cli.js play out/drift.json mission.html violet` |
| Verify an offline game | `node cli.js release out/chongqing.html city-release examples/chongqing-offline.json` |

Use new output paths and inspect unfamiliar code before running it. `check` is static. `pack` produces a local draft. `release` tests the resulting ZIP in offline Chrome. Evidence is limited to the paths executed. The local 8 MB profile is provisional. The DomiYou adapter only prepares a draft.

[Authoring reference](skills/playx-anything/references/build.md) · [Evaluation & contributions](evals/README.md) · [Source research](docs/research.md) · [Component credits and license status](NOTICE.md)
