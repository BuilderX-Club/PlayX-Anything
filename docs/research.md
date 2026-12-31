# Design notes · reference implementations

[按仓库检索](references/projects.md) · [实战改进记录](references/field-production.md) · [本地研发参考库](references/README.md) · [离线搜索](references/index.html) · [摆臂反折的定位、来源与验证](references/walk-cycle.md)

Read-only source review, December 2026. Links to the exact creative workflow snapshots are pinned below. Third-party instructions were studied as examples. The runtime uses the published ply2d package for rasterization. No template game, proprietary project or asset library is bundled.

## From practice to a test

|Source inspected|What matters here|PlayX evidence or open check|
|---|---|---|
|[Game-Anything · domain](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/integrations/skills/ga-domain/workflow.md) and [calculations](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/harness/cli/lib/creation/mechanics.mjs)|Trace a consequential rule back to the source. Use one simulation in the game and tests.|planner.js drives both. 30 vs 31 minutes tested. A human still judges how well the adaptation communicates the idea.|
|[OhMyGame · playtest](https://github.com/WhiteTowerAI/ohmygame/blob/bca5b5eb990106d64c559097904ae5123c73276c/sdk/game-sdk/src/playtest.ts)|Separate gameplay state observation from shipping tools.|Browser assertions read the visible clock, score and canvas. No remote bridge in the game.|
|[OpenGame · exporter](https://github.com/nexu-io/opengame/blob/5c7fb6ef8a6aa390de4b54ed5c7a8c72c53ac2a3/studio/src/super-agent/gamePublish/gamePackage.ts)|Keep platform packaging outside creation.|Local ZIP and draft. No platform API.|
|[Claude Code Game Studios · prototype](https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/prototype/SKILL.md)|Resolve one question before committing to production.|A prototype includes an observation and an uncertainty. User can rewind or stop.|
|[abagames · search guards](https://github.com/abagames/agentic-gamedev-skills/blob/85d072d6237d8b4531fcdb31ca6fe3d413d11200/.agents/skills/exploring-game-design-space/references/search-guards.md)|Discard dominant blind play. Keep uncertain ideas for trials.|All 16 itineraries tested. Distinct verbs alone cannot prove design diversity.|
|[GameDev Agent Skills · browser test](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/web-engines/web-game-playtest/scripts/playtest.mjs)|Verify touch, state and image together.|tests/smoke.js covers play and retry in two viewports.|
|[Douyin station · workflow](https://github.com/Starry-cz/douyin-station-game/blob/93800d6bd8dfec44e9c17d8e8bd8160466c18a71/skills/douyin-station-game/references/workflow.md)|Version reviews and preserve decisions when resuming.|Five creator decisions, stale version rejection, conditional rollback. No identity verification.|
|[Yandex · preflight](https://github.com/Ayubjon/yandex-games-skill/blob/e3fcd6c57b37d0bde53636a43f202119fca2d4db/scripts/check_release.py)|Distinguish structural failures and live play.|Offline checks report specific files. Not an exhaustive parser or a security boundary.|

## Art tools by use case

The following are specialized references. Only ply2d is a dependency. No external service, payment or installation of another skill happens automatically.

|When to look elsewhere|Reference|What to take from it|
|---|---|---|
|Rotating low-resolution objects|[ply2d](https://github.com/danielwh2/ply2d/tree/ff25a42226608bbe260a7e44b9a68554c56145b4/skills/sprite-stacking) · [pixel-stack-skill](https://github.com/nativejie/pixel-stack-skill)|Four views or volumes, review multiple angles, preserve a recipe. PlayX rotates the pivot into camera space for stable frames. No rig editor.|
|Lit, layered pixel environments|[pixelcore](https://github.com/xikhar/pixelcore)|Procedural surfaces, lights and WebGL2 planes. The sample game uses simpler Canvas layers.|
|Hand-authored character movement|[Aseprite AI Artist](https://github.com/with-pebbly/aseprite-ai-artist)|Layer rigs, contact poses and differentiated timing. Requires an Aseprite workflow.|
|Image to pose sequence|[2dimg2motion](https://github.com/WU-HAOTIAN34/2dimg2motion)|Lock the character silhouette before redrawing key poses. Needs an image generator.|
|Video to transparent sprites|[Game Assets Maker](https://github.com/hyhy111/game-assets-maker)|Separate a subject from footage. This is an application, not an installed Skill.|
|Tiles and isometric props|[Isometric Game Skills](https://github.com/0xheycat/isometric-game-skills) · [Pixel Asset Master](https://github.com/424431185/pixel-asset-master-skills)|Check tile neighbors, palette consistency and loop seams.|
|Pixel impact effects|[spritefx](https://github.com/HoangLong256/spritefx)|Author effects as timed phases. Keep palette and duration reproducible. Its simulator needs Python tooling.|
|Engine-side particles|[Effekseer VFX](https://github.com/kanaworksai-hue/effekseer-vfx-skill)|Judge effects in the target engine. Godot and Effekseer are separate installations.|
|HUD and UI kits|[SpriteCook](https://github.com/SpriteCook/skills) · [Game UI Workflow](https://github.com/guiguiyan930-source/game-ui-design-workflow)|Build control states together. SpriteCook needs a connected MCP service and can consume credits.|
|3D mesh and material work|[Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills) · [GameFactory-3A](https://github.com/OpenDCAI/GameFactory-3A)|Review silhouette at gameplay distance, dimensions and moving parts. True 3D authoring needs its own toolchain.|

## README and folder choices

Game-Anything shows games first. OhMyGame separates skills from runtime tools. OpenGame groups production features and distribution. GameDev Agent Skills uses a router and selective context. PlayX combines one installable entry, short references, a reproducible example, CLI and isolated platform drafts. Add a new module only when a new workflow earns its own fixture.

## What we learned from Game-Anything

The [README](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/README.md) puts real decisions in the first gallery. We captured our own games with [browser input and FFmpeg](../tests/media.js). [Host mappings](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/integrations/HOSTS.md) informed the three project locations in [our installer](../src/hosts.js). Each contains the same single entry. No external hosts or models are invoked by the installer.

| Reference reviewed | Adaptation in our own examples | Observable evidence |
|---|---|---|
| [Warehouse progression](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/sorter/design/levels.json) | A strategy should encounter a new constraint. In Meet me on 1F, the order of collecting ingredients starts to matter. | All reachable states have a remaining solution. The best routes take 5, 5, 7 and 6 moves. The last pickup expires on a fourth move. |
| [Traffic design](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/traffic/design/levels.json) | Flow is a fictional two-lane station. Giving up a bonus for one wave makes action timing matter. | The final schedule admits 4 of 1,024 complete plans. Always choosing the bigger queue gives a peak backlog of 11 against a limit of 6. The loss screen identifies the last recoverable decision. |
| [Glider art direction](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/glider/design/art.md) | A shared rendering language must reach geometry and motion. One task is presented as a sunlit observatory, a rain-slick hangar and a lantern courtyard. | The art board renders alternatives from a shared simulation. Export prunes the other geometries. Test the downloaded build, not the source preview. |
| [Guided creation](https://github.com/HKUDS/Game-Anything/tree/5480b6f9c67433d12b86ebfa988332752b3763cc/modes/guided) | A creator can direct each fork or request one local build. The journal records evidence and invalidates dependent decisions. | A changed artifact or stale revision cannot be silently accepted. A human still has to judge taste, clarity and replay appeal. |

These are design references, not borrowed assets, training data or certification. No independent comparative play study has established parity with a third-party catalogue.

## Release engineering and launch media

- [a7s-builder deployment](https://github.com/A7s-AI/a7s-builder/blob/main/template/scripts/deploy.mjs) and its [cf client](https://github.com/A7s-AI/a7s-builder/blob/main/template/scripts/cloudflare.mjs) separate dry runs, identity checks, pending receipts and verified activation. PlayX uses the same official cf 1.0.0 for dedicated static Workers. A game has no server version API, so we verify the active tag and compare the served homepage with the tested ZIP. No commerce, secrets, migrations or container infrastructure is provisioned.
- [Game-Anything store marketing](https://github.com/HKUDS/Game-Anything/blob/main/integrations/roles/roles/store-marketing.md) ties copy and screenshots to a reviewed build. [OpenGame trailer generation](https://github.com/nexu-io/opengame/blob/main/gateway/cloud/game-trailer.ts) separates trailer storage from playable files. Our local manifest uses the game archive digest and names the selected moments. Controlled replays can also produce a silent gameplay edit. The timeline records the exact checkpoints and held frames. Fallback slideshows are labeled separately.

### Engineering follow-up

1. Local release files now move into place together after a successful write. Extend failure testing to Windows, concurrent invocations and external volume disconnection.
2. The gallery, canvas builds, release command and offline suite read examples/catalog.json. Special builds still have their own entry points. Extend the inventory to cover licensing checks and distributable source lists before adding more custom builders.
3. A dedicated test Worker still needs an authorized end-to-end trial. Record initial publication, a second version, an interrupted upload, restoring the original ZIP and a mobile playthrough. Keep live credentials away from pull-request workflows.

## Motion transfer study

References examined at Game-Anything revision e6ae8918 include the [traffic cast](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/traffic/game/life/cast.js), [court staging](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/objection/game/court.js), [performance cues](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/harmony/game/main.js) and [stepped character motion](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/pharma/game/ward.js). These illustrate actor intent, pose changes, event timing and deliberate frame cadence. No third-party art, code or audio was added from these projects.

PlayX uses original two-link constraints, sampled action tracks and a separate optional Canvas performer. The sample-specific casting and blocking are confined to the anthology. The [transfer example](../examples/reef.js) instead draws machinery and branching coral on its own procedural field. For a new project, start from the [motion guide](../skills/playx-anything/references/motion.md). Review grip error, contact, stance, reaction, recovery and a second use with a different silhouette. A passing geometry test does not establish artistic parity or audience preference.
