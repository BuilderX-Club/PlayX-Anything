# Select one runtime for a player experience

Recommend a path after reading the brief and any existing entry. Ask about the player's experience, not framework trivia. Do not offer a menu of libraries on every task. Preserve confirmed decisions across sessions. An engine suggestion does not authorize installation, migration, editing, publishing or a change of scope.

1. **Existing work.** Inspect the actual project, its locked dependencies, edition and handoff. Preserve the engine for an ordinary repair. A second view, more art detail or a new shader alone does not justify a migration.
2. **New work.** Look at what the player controls. Use the typed Phaser 4 profile for general 2D games with scenes, cameras, interaction, maps or collisions. Use the light Canvas Stage for a self-contained gesture toy when that covers the brief. Choose the Three.js path for a spatial camera, real depth, 3D rig or model. A painted perspective view can still be 2D.
3. **Special requirements.** A required Pixi plugin, unsupported physics, incompatible fallback or a measured limit can justify an isolated study. Object count, maps or a visual style alone cannot. Eva and melonJS stay experimental. Direct Pixi stays tracked unless explicitly needed. Check the simplest existing path first. Pixi, Eva and melonJS have no production PlayX adapter. Do not claim support from typings or from an upstream demo. A new framework changes build, asset, recovery and test costs.
4. **Material fork.** If paths visibly differ, offer a recommendation plus one viable alternative. Explain what the creator gains, what changes on their devices and what would be expensive to undo. For example, ask whether the character must actually go behind the building or whether an illustrated side view is enough. If the choice was delegated, state the assumption and take a reversible step within scope. If a requirement cannot be met, explain it instead of silently dropping it.
5. **Hold the decision.** The actual entry and pinned dependencies suffice for routine work. Only record exceptional constraints and reopening evidence in existing handoff notes. Reconsider only when a requirement changes or a measured limit appears. Keep rules, action events, image frames, anchors and time units portable where useful. One owner for simulation, input and each camera. Default to a single renderer per game.
6. **Trial exit.** Reuse the same authored assets, focus, inputs and resolution. Check the actual sealed ZIP, CSP, undo, touch, resize, fallback, equal-tick captures under different wall delays, source reimport and device performance. A second renderer must add an observable capability. Separate canvases need one clock and a shared viewport transform. Shared WebGL context handoff is unverified here. Never weaken the offline policy to pass a trial.

## Optional decision helper

For conflicts only, optionally run `node "$S/scripts/quality.mjs" engine facts.json` (or `playx quality engine facts.json`) on a minimal, local set of facts. S is the Skill directory. This is a check on your reasoning, not natural-language inference. Omit unknown facts. The file is optional and never enters player assets.

```json
{"existing":"phaser","scene":"2d","needsPixi":true}
```

- scene is 2d, toy, spatial or unknown. existing and requested may be phaser, canvas, three, pixi, eva, melonjs or other.
- Optional booleans are needsPixi (required dependency, not aesthetic preference), rotatedBodies (requires physical rotation), requiresGPU, canvasFallback (must play without WebGL), hybrid and delegated.
- preserve keeps the existing project. production names a default path, not a certification. experiment requires a trial. inspect needs more facts. tradeoff flags a conflict and keeps the baseline visible. In a conflict, choice is the baseline, not approval.
- For Phaser work read the [profile](phaser.md) and only relevant topics. For continuation use [edition handoff](iteration.md). For spatial work see [three.md](three.md), and [Blender](blender.md) for models.
