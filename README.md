![Duo-Anything · Turn anything into a game. A working ferry game and the original pixel boat in five directions.](docs/images/cover.png)

[简体中文](README.zh-CN.md) · [Try the example](#play-last-light) · [Agent Skill](skills/duo-anything/SKILL.md) · [Design research](docs/research.md)

# Duo-Anything

**You choose the idea, the way it plays and the look. Your coding agent handles the build.**

Bring a sentence, a drawing or a project from another hackathon track. Duo-Anything is a Skill for a coding agent. It helps the agent explore genuinely different moves, turn a real constraint into a playable decision, and show you something you can try before committing to a direction.

## Game dimensions and art styles

<p>
  <img src="docs/images/ink.png" width="32%" alt="Canvas illustration">
  <img src="docs/images/iso.png" width="32%" alt="Orthographic diorama">
  <img src="docs/images/start3d.png" width="32%" alt="Perspective view">
</p>

[Compare four looks](examples/harbor/index.html) on the same itinerary. Choose a 2D cut-paper illustration, a fixed 2.5D diorama, a 3D orbit camera or pixel art. Progress carries across views.

<img src="docs/images/free.png" width="50%" alt="Sunbeam">

[Sunbeam](examples/flight/index.html) changes the rules as well. Steer sideways in 2.5D or align both position and altitude in 3D. Use arrow keys or drag. Both spatial modes require WebGL 2. [Visual guide](skills/duo-anything/references/visuals.md) · [Source review](docs/visuals.md)

## Play Last Light

[Download the self-contained HTML](https://github.com/BuilderX-Club/Duo-Anything/raw/refs/heads/main/examples/harbor/index.html) and open it in a browser. No account, server or API key required.

You have four stops and 14 spare minutes. Is the view at Glass Bay worth the detour if you might miss the last ferry?

|Source|Possible adaptations|What we built|
|---|---|---|
|[A fictional route planner](examples/harbor/planner.js)|[Plan a route, prioritize a queue, or negotiate promises](examples/harbor/ideas.json)|[A four-decision game](examples/harbor/index.html) sharing the planner's actual arrival rule. Arriving at 18:30 works. At 18:31 the boat is gone.|

## Start a collaboration

Clone this repo, use Node 22+ and run the following in the checkout.

```sh
npm ci
npm run build
npm test
```

Point your agent at [skills/duo-anything/SKILL.md](skills/duo-anything/SKILL.md) and the game folder. Keep the checkout intact for the local renderer and packager. Try one prompt at a time.

> Read skills/duo-anything/SKILL.md. My lost umbrella knows every street in the city. Give me three ways to play and let me pick before you code.

> Use Duo-Anything on examples/harbor/planner.js. Keep the last departure rule. Make it a story told by the passengers. No maps.

> Make a rotating lighthouse sprite for my game. Show two silhouette studies before producing the full sheet.

The Skill uses your host agent's reasoning and tools. The CLI alone runs deterministic steps. There is no hosted model here.

|You decide|Your agent brings|
|---|---|
|Which idea is worth pursuing?|Contrasting actions, tradeoffs and a recommendation|
|What should the player do?|One turn, an alternative move and a way to break the rules|
|Would you play again?|A playable prototype with an explicit uncertainty|
|What should it look like?|Visual proofs at game scale|
|Is it ready?|A tested build, local report and known limitations|

Already settled a decision? Keep it. Change your mind? [The optional journal](skills/duo-anything/references/session.md) retains approved choices up to that point and reopens dependent ones.

## Make game art

![Day and night silhouette proofs rendered from local recipes](docs/images/proofs.png)

The agent authors the recipe. The local renderer uses [ply2d](https://github.com/danielwh2/ply2d) for rotating pixel props. It also packs hand-authored pixel rows and equal-size PNG frames. [Art guide and input formats](skills/duo-anything/references/art.md).

```sh
npm run art -- examples/harbor/boat.json boat-review
npm run art -- examples/harbor/glint.json glint-review
```

Open preview.html in each new folder. Scrub frames, inspect the transparent sheet and read sprite.json for timing, anchor and bounds. The boat also exports a regenerable slice strip.

## Check and export

```sh
node cli.js check examples/harbor/index.html
node cli.js pack examples/harbor/index.html ferry-export
npm run smoke
```

Use a fresh output directory. The local packager accepts a trusted HTML file, ZIP or built directory. It produces game.zip, report.json and draft.json. Smoke tests require installed Chrome. They play the included example offline, then check the sprite viewer. Run npm run showcase after smoke to regenerate the README images.

**Scope.** Creative design is genre-independent. This release targets small offline Canvas games. The [local profile](src/profile.js) uses a provisional 8,000,000-byte limit before and after compression. Heuristics can miss dynamically generated resources or reject working games. Check the export in its intended environment. The [DomiYou draft](platforms/domiyou/draft.js) contains no credentials, requests, submission or claimed publication URL.

## Inside the project

- [Creative exploration](skills/duo-anything/references/explore.md) · [Project to Game](skills/duo-anything/references/project.md) · [Gameplay](skills/duo-anything/references/play.md)
- [Runtime source and art recipes](examples/harbor) · [Automated tests](tests) · [Agent and human evaluation prompts](evals/README.md)
- [References and design decisions](docs/research.md) · [Third-party notes](NOTICE.md)

To contribute a new genre, show a playable decision, a counterexample and a test. Use original or authorized materials. Keep private project sources and local journals out of submissions.
