# Gameplay visual diagnosis

Use this for a new art pass or when a creator says “flat”, “plastic”, “floaty”, “hard to read”, “no weight”, “more cinematic” or “slow on phones”. Start with the critical decision, then choose the cheapest change that could improve it. A clean puzzle or a graphic silhouette can already be finished.

## First decide what the player must read

Complete this line in the working notes: “At ___, the player must distinguish ___ from ___ before ___.” State the camera, display size, art direction and required cue. Pick a normal moment and a stressful one. Preserve the creator's intent, timing, collision rules and inputs. Ask only if two plausible readings materially change the outcome.

Capture the baseline at the real gameplay camera. Check the near silhouette, middle action plane and distant landmarks at rest, during movement and on impact. Inspect at the smallest target size, in grayscale and with effects suppressed. If the action is unreadable without decoration, fix framing, geometry, contrast, spacing or timing first. For flat layouts, near/middle/far can mean selection, field and background.

## Pick a cause, an intervention and a fallback

These are independent choices. Use the rows that explain the evidence. A good default investigation order is shape and contact, separation, material response, state-driven motion, then camera finish. Reorder it when the problem is elsewhere.

| Observed failure | Try and verify | Lower-cost or stylized alternative |
|---|---|---|
| Silhouettes merge at play size | Change a major proportion, cut negative space or add a functional landmark. Check the weakest angle and collider. | A two-tone outline or a held key pose can replace geometry. Instance repeated parts. |
| Surfaces feel interchangeable | Vary roughness and detail scale by material. Limit fine texture to places the player can resolve. Pan to check shimmer. | Use tiled local patterns, a sprite atlas, vertex colors or grouped values. |
| Feet, pieces or furniture float | Verify pivot and actual contact before shading. Anchor an occlusion cue at the contact plane. A jumping object separates from its shadow. | Use a soft blob or a small palette step. In a board game shade the landing cell rather than the lifted piece. |
| A glossy object reads as plastic | Separate matte, metal, glass and coated finishes. Let a highlight travel over the form as the camera moves. Reserve clearcoat for coated material. | Share an environment map, a stylized highlight strip or a few drawn frames. Keep highlights out of text. |
| Weather or wear looks painted on | Accumulate dust, snow, scorch or moisture where slope, shelter and use would allow it. Check contact with paths and ledges. | Use a static mask or alternate tile. Skip weather entirely when it contradicts the story. |
| A reflective surface looks like a perfect mirror | Break reflection by roughness, angle, disturbed areas and dry regions. Check occlusion and changing slopes. | Probe or sky tint first. For a dominant plane, try reduced resolution or alternate frames. Hide recursive surfaces in the reflection pass. |
| Movement has no effect on the world | Emit from the contact point using speed, surface and state. Stop spawning when contact ends and let existing particles decay. | Pool sprites, footprints or a single expanding ring. Keep the target visible through the effect. |
| Background competes with the action | Reduce distant contrast, add a distance ramp or separate 2D layers by value and parallax. Inspect the farthest required warning. | Baked gradients and lower-detail silhouettes. Exempt UI, foreground tools and critical markers. |
| Power, impact or magic lacks a source | Match ignition, peak and decay to the actual action. Anchor energy to a socket and test cancellation and interruption. | Crossed quads with scrolling texture, an animated strip or a shaped burst can replace a volume. |
| Lights wash out targets | Isolate bright emitters before applying bloom. Preserve a sharp core and inspect bright-on-bright encounters. | Local additive sprites with bounded radius. Do not bloom interface text. |
| Motion feels slow or nauseating | Get timing, camera lag, scale and optical flow right. Then consider a small peripheral blur driven by speed. Verify aim and landing cues. | Edge streaks, sparse ground markers or no blur. Keep the focus region sharp and respect reduced motion. |
| The whole frame feels disconnected | Establish a value range and warm/cool hierarchy. For linear HDR, tone-map once at output, then check exposure transitions. | A tuned palette or simple curves can carry a flat scene. Avoid double tone mapping or a compulsory film transform. |

## Make the effect follow the simulation

Use existing state for the trigger, strength and release. Keep render time separate from simulation time. Use world anchors for contact, screen space for HUD, and a stable camera-relative layer for indicators. Do not make a game rule depend on a renderer's quality setting.

- Make the informative cue survive on low quality, reduced motion and mute. Show a shape, direction, pattern or text in addition to color. For a puzzle piece use a snapped border and a short settle. For a projectile preserve its boundary and impact time.
- Test an interrupted action. Look for orphaned trails on reset, frozen particles after pause, stale finish distance, and a false signal when resources run out. Update the final state before hiding the HUD.
- For real geography record source, license, units, axes, observed and inferred values. Convert to a local coordinate frame. Separate survey geometry from traversable geometry. Smooth or invent a connector only when the simulation requires it, and disclose the adaptation. Check clearances, orientation, near landmarks and distant silhouettes along the path. Keep map data and assets local for offline builds.

## Spend a measured budget

Choose the target device, viewport, refresh target and worst repeatable action. At 60 Hz the total frame budget is about 16.7 ms. Measure a warmed-up real-time sample for each version with the same input, viewport, DPR, power mode and duration. Keep median, p95, counts over budget and sample length. Frame callbacks include browser scheduling and may be refresh capped. They do not isolate GPU time. Never count controlled-clock ticks, captured video cadence or Blender render speed as player FPS.

For fill-rate pressure, first reduce oversized targets, full-screen passes, overdraw and effect resolution. For submission pressure, batch by material and spatial cell to retain culling. For bandwidth or memory, share meshes and textures, limit texture dimensions and pool effects. For simulation pressure, profile entity updates. Test the hypothesis by disabling one cost at a time. Keep the cheaper version when the effect is invisible or harms the cue. Report collection bundles separately from the standalone player's size.

## Produce evidence rather than a score

1. Fix the seed, camera, input, simulation tick, pose, dimensions and locale. Save A. Make one change. Replay and save B. A quality preset changes several variables, so label that comparison as a preset test. If multiple variables changed, do not attribute the result to one.
2. Compare same-size PNGs with `node "$S/scripts/compare.mjs" a.png b.png review.html brief.json`, where S is the installed Skill root. The full CLI also accepts `playx compare a.png b.png review.html`. Use a fresh path. The review contains the images and entered notes. Keep private screenshots and notes local.
3. Use the divider, A/B buttons, grayscale and 320 px view. Test actual moving frames and a real handset separately. Judge the cue against the original decision. A still cannot prove feel, motion timing or performance.
4. Return the observed problem, the concrete fix, what stayed unchanged, the measured tradeoff and remaining uncertainty. Give the creator a choice when both treatments work and differ in taste.

The optional UTF-8 JSON note accepts title, a, b, action, change, controls, risk and fallback. For measured timings only, add timing with mode "realtime", device, budgetMs and equally sized before and after arrays of positive frame intervals in milliseconds. The tool checks dimensions and summarizes numbers. It cannot verify game state, sample provenance or visual quality.

## Reusable agent briefs

**Diagnose a frame.** “Keep the action and camera fixed. At the decision frame, name the first misleading cue. Show a cheap correction and compare it with the current build, including reduced motion. Preserve the chosen style. Explain the tradeoff.”

**Transfer a reference.** “Describe what makes the reference readable in motion. Transfer the visual relationship to our subject using original assets. Replace any scene-specific detail with an effect caused by our game rules. Show the effect during and immediately after the trigger.”

**Choose a quality tier.** “Use a busy repeatable moment. Establish the target budget, isolate the expensive pass, and retest a cheaper substitute. Verify identical outcomes on the same input, with no loss of warnings. Separate measurements from guesses.”

## Examples of transfer

- **Top-down action:** Keep friendly and enemy projectiles distinct by shape. Use short hit feedback at contact. Suppress large additive halos during a dense wave.
- **Turn-based puzzle:** A moving shadow can communicate lift. A stable outline marks the legal target before release. Prioritize distinction in grayscale over reflections or atmosphere.
- **Side-scrolling platformer:** Test anticipation, obstacle approach, landing and recovery. Parallax should make depth legible without shifting the collision edge.
- **Exploration and flight:** Landmark scale, horizon and distance contrast establish depth. Check that haze never hides the next usable gate. Compare a turn, an approach and a close pass.
- **Character dialogue:** Preserve face silhouettes, eyelines and subtitle contrast. Bind secondary motion to the speaker's reaction. A small expression change can carry more information than particles.

### Compare the performance

When a still hides the issue, record both builds with matching inputs, activation time, motion preference, seed, aspect ratio and capture rate. Include an idle beat, anticipation, contact and release. In the local Node workflow, import `motionReview` from `scripts/compare.mjs`. Give it authorized silent MP4 buffers at one constant frame rate. Provide one row per action or game, with its own observation prompt.

```js
const html = motionReview([{name, note, detail, before, after}], {fps, title, lang})
```

The offline page supports paired playback, half speed, seeking and frame steps. Playback follows the shorter recording. Verify frame zero and one late contact manually. Browser playback can drift during decode. Pause and step both clips to compare a specific point. Captures cannot prove latency on another device. For important actions verify normal movement separately from motion reduction.

See [quality checks](quality.md) for version-bound evidence, contrast routes, reference frames and relative contact measurements.
