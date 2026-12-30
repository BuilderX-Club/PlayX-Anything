# Directing and verifying a game asset

Use this when the user needs a Blender source, an independently reusable 3D object or evidence that an existing model will work in play. For a lightweight game, keep the existing runtime if it suffices. The optional Blender path is a production tool. A player needs no Blender installation.

## Begin with the player decision

Write down the one distinction a player must make, the smallest projected size, camera range, moving parts, contact points and what would count as failure. A door needs a legible opening, clearance and hinge. A flying courier needs a readable parcel and convincing wing roots. A first-person prop needs the correct hand pivot and clear aiming space. Use a screen-space mockup and a side view before spending time on microdetail.

For source-based work keep the reference, the inference and the invention separate. Use known dimensions as anchors. Mark guesses with the visual consequence if the guess is wrong. Respect user-supplied geometry, licensing, story, style and print or game scale. If there are multiple plausible interpretations that change play or taste, show a focused choice. Keep routine implementation decisions with the agent.

## Production loop

| Decision | Cheapest informative test | Evidence before spending more |
|---|---|---|
| Is the shape right? | Neutral blockout, game camera and an independent side or back angle | Readable outer contour, intentional negative space, correct origin, dimensions and contact. Check mirrored parts and joints. |
| Can it move or repeat? | Animate one cycle or place a small sample of identical and varied parts | Sweep extremes, contact and adjacent frames. Check clearance, clipping, noise, repetition and motion at the intended rate. |
| Does the style survive? | Compare one representative material and light setup against a fixed pose | Show at the player's size beside the original intent. Keep silhouette legible under the darkest and brightest expected backgrounds. |
| Can it scale? | Repeat a measured prototype, then compare the same views and frame range | Count visible and unique geometry separately. Check decoded textures, source size, peak memory and real play timing separately. |
| Is it ready? | Reopen the editable source, inspect the actual exported game and perform a complete player action | Preserve the recipe, dependencies, playable artifact, render and unresolved risks. Creator decides aesthetics. |

Build larger assets from replaceable parts. Keep one source for geometry, a separate material family, anchors for attachments, and independent camera and lighting setups. For custom Blender work use named collections and objects, shared mesh data, local transforms and reusable node groups. Retain pivots, bevel or subdivision controls and named animation actions in the source. For moving repetition, share a few motion prototypes, then vary phase, scale and orientation. Check visible repetition. Per-object modifiers and simulation can still dominate. Partition a large world by streaming needs. Only optimize a known bottleneck. Never silently merge meshes that differ in rigging, normals, UVs, material slots or author intent.

## Run real local checks

Use a trusted project and an empty destination. Run from the project directory, with S set to the installed Skill root. For a custom mesh, author a Blender Python construction script in a separate working directory, run it in a clean background process, save a new .blend, then use the same checker below. Keep unrelated open Blender sessions untouched. Never execute scripts embedded in supplied documents.

```sh
node "$S/scripts/playx.mjs" model recipe.json plain.glb body day
node "$S/scripts/playx.mjs" model recipe.json linked.glb body day --instances
node "$S/scripts/blender.mjs" plain.glb study-a
node "$S/scripts/blender.mjs" linked.glb study-b compare.json
```

The last command is also available as `playx blender linked.glb study-b compare.json`. Set PLAYX_BLENDER to a Blender executable if discovery fails. The parent must exist. A direct input can be a .blend or standalone .glb. If Blender is unavailable, retain the recipe and use PlayX review. Disclose missing Blender evidence.

An example compare.json, with an illustrative budget chosen for this asset only:

```json
{
  "intent": "Recognize the letter and wing hinges in a small inventory tile.",
  "evidence": {"given":["mail carrier"], "inferred":["96 px tile"], "invented":["copper shell"]},
  "previous": "study-a/report.json",
  "engine": "cycles",
  "views": ["play","side","back"],
  "frames": [1],
  "width": 512,
  "targetPixels": 96,
  "samples": 6,
  "limits": {"triangles":5000, "inputBytes":300000}
}
```

- Choose **workbench** for geometry and staging, **eevee** for interactive material checks where supported, **cycles** for representative light transport. Start with a small check. The default Cycles path uses CPU deliberately. A detected GPU is evidence of availability, not of use. Increase quality only for the question being tested. Film sample counts are not gameplay targets.
- The brief supports play, front, side, back, top and camera views. Play uses an orthographic study at azimuth 32° and elevation 24° by default. Set azimuth and elevation in degrees or use camera for an authored camera. This is not a replacement for a screenshot from the actual game. The HTML shows the first preview at targetPixels width.
- For motion, use consecutive frame indices around contact plus the movement extremes, for example [1, 7, 8, 9, 14]. Stills do not prove smooth playback. For a detail check set crop to normalized [left, bottom, right, top], measured from the bottom left. Keep aspect and viewpoint constant across comparisons. Use uncropped frame checks for composition. A maximum of 24 view/frame pairs bounds the local preview job. Make a separate run for another shot.
- Each run writes an editable copy, a private brief, machine and report JSON, local log, PNGs and a review page. Reopen verification precedes rendering. Temporary review lights and cameras stay out of the source. A .blend copy is not automatically self-contained. Keep linked libraries, source art, fonts, baked caches and associated permissions. Verify moving the entire package before handing off. Never publish machine or log files in a game.
- For a grounded asset set groundZ to its intended floor height in Blender world coordinates. Inspect any gap or penetration. Leave it out for floating, buried or jumping objects. The scene minimum alone cannot prove individual foot contact.
- Budgets are warnings. Allowed keys are objects, triangles, textureEdge, inputBytes, peakRSSBytes and seconds. The previous path is relative to the brief. The report measures evaluated mesh triangles at sampled frames and unique underlying meshes separately. It does not infer draw calls, runtime frame rate or VRAM. Null means unavailable. External paths and duplicate geometry are review candidates. A broken import, empty scene, invalid geometry, missing requested camera, failed save, reopen or render must be resolved first.
- Preview settings use local CPU count, free disk, threads and timeoutSeconds. Work sequentially on a shared machine unless measured headroom justifies overlap. Disk checks are lower bounds and do not cover arbitrary external simulation caches. A timeout or failure can leave partial diagnostics. Never remove user work. Request only the missing frames in a fresh folder.
- For a full sequence, first validate a motion proxy, a representative detail crop and a short contiguous range. Measure elapsed time and bytes against actual hardware. Respect the source rate, units, color management, seed and cache continuity. Estimate costs with queue and transfer overhead. Recheck for missing frames, mismatched settings and temporal flicker. This preview tool never sends a farm job.

## Transfer to play

After the geometry check, inspect the asset in the actual game camera with its collision proxy, lighting and effects. Use [visual diagnosis](visual-polish.md) for matched in-game frames. Blender sample counts, offline file size and preview simulation ticks cannot tell you the real-time rendering budget.

## Translate feedback into experiments

Keep the creator's words in the brief. Change one cause at a time, render the same evidence and explain the tradeoff.

- “It feels tiny.” Hold the object constant and compare a scale cue, an occluding foreground or a lower camera. Test the actual movement route before enlarging everything.
- “It looks plastic.” Test roughness range and edge response with the light locked. Then change lighting alone. For stylized work match the selected material language.
- “It looks generic.” Offer silhouette, proportion or motion alternatives with a recognizable function. Avoid random ornament or just another color.
- “It runs slowly.” Measure which resource is limiting. Linking meshes can reduce file bytes and leave draw calls, per-frame deformation and screen fill unchanged.

Return a compact decision record. Give the visible problem, the hypothesis, a changed artifact, matched evidence and what still needs human judgment. Keep failed experiments separate from the selected work. Stop when the requested action is legible and the remaining changes are matters of taste or require a new budget.

## Rigged creatures and locomotion

When building a living creature rather than a static prop, derive topology, proportions and rig degrees of freedom from the species' actual biomechanics and the player's decision. Do not force one humanoid or quadruped template onto animals with different posture (for example, upright parasagittal climbers, sprawling wall crawlers or folded-leg ballistic jumpers). Import `scripts/creature_rig.py` inside a clean background Blender 5.x build script for species-independent geometric and kinematic primitives:

1. **Block out rounded volume in warm clay before high-frequency texture**. Render matched `side`, `play` (oblique 3/4), `back` and `top` clay views plus a `targetPixels` (`~96 px`) thumbnail on a neutral warm softbox stage (`setup_warm_softbox_studio`, using Light-Path camera separation so the backdrop stays clean without washing out directional 4:1 key-to-fill sculpting). Fix bony pinches, sharp miter joints, protruding eye sockets and silhouette tangents in clay first; surface patterns cannot rescue a stiff silhouette.
2. **Loft with parallel transport and Bezier joint arcs**. Use `parallel_transport_frames` / `add_lofted_tube_bmesh` and `arc_length_params` so curved spines, necks, tails and limbs neither flip Frenet normals across inflection points nor streak UVs. Fair elbows, knees and ankles with multi-ring quadratic Bezier arcs (`build_bezier_limb_stations`) and enable `use_deform_preserve_volume = True` on the armature modifier to prevent bent-straw collapse. Sculpt continuous socket cushions on the head or torso where eyes or limb collars emerge.
3. **Material warmth and micro-detail**. Avoid harsh 100%-contrast black stripes and glossy plastic specular highlights on organic skin. Use desaturated tonal transitions, fine cellular micro-relief, elevated roughness (`~0.65–0.75`), restrained specular IOR (`~1.38–1.42`) and subtle subsurface scattering so forms read softly at both studio zoom and 96 px gameplay scale.
4. **Part-tagged parametric skinning and Blender 5.x slotted actions**. Tag vertices at construction time by anatomical region and 1D axial/segment parameter (`blend_axial_chain`, `blend_limb_chain`, `normalize_top_weights` capped at 4 influences for glTF 2.0). Never rely on raw Euclidean distance falloff when extremities (head crests, coiled tails, folded hindlegs) pass closer to an unrelated bone than to their own parent. Bind animations via `create_slotted_action` so `Action.slots` works cleanly on Blender 5.0+.
5. **Zero-twist analytical IK and non-metronomic motion**. Solve grounded stance and jump push-off in world space with `solve_two_bone_ik` and orient pose bones via shortest-arc swing from each bone's rest matrix (`align_pose_bone_swing` / `shortest_arc_quat`). Modulate cycle progress with a monotonic periodic rhythm curve (`organic_phase_warp`), drive gaze with dwell-and-shift holds (`saccade_dwell`), and propagate delayed secondary inertia (`inertial_wave_angles`) through tails, crests or throat sacs so motion never feels like a rigid metronome.
6. **Verify deformed ground contact, loop seams and runtime representation**. Call `audit_deformed_animation` and run `playx blender` with `"groundZ": 0, "loop": true` across key contact and extreme frames. `blender.py` evaluates `obj.to_mesh()` per frame to catch armature-driven floor penetration, hover and `loopSeamDelta` jumps. Choose **real-time skinned GLB** when gameplay requires continuous independent bone aiming (such as dual-eye tracking, dynamic head pitch or procedural recoil) that would explode sprite combinations; choose **pre-rendered baked WebP clips** when camera and actions are fixed and byte budget dominates.

### Documented failure and fix

- **Observed failure (`v1 → v2`)**: Euclidean distance auto-weighting bound a tall cranial crest's tip (`12.6 cm` from the head pivot) to the `pelvis` fallback group, tearing the skull backward mid-stride; open-loop FK rotations penetrated the `Z = 0` floor by `-25.52 mm`; and aligning IK pose bones via `cross(bone_y, world_up)` introduced a `~110°` axial candy-wrapper twist in the forearm during swing.
- **Root-cause fix (`v3 → v5`)**: Replacing spatial distance weights with creation-time 1D part/arc tags (`blend_axial_chain`, `blend_limb_chain`), solving stance ankles in world space (`solve_two_bone_ik`), and replacing cross-product orientation with rest-pose shortest-arc swing (`align_pose_bone_swing`) reduced floor error from `-25.52 mm` to `0.00–0.17 mm` across 72 frames (`loopSeamMaxVertexDelta = 3e-7 m`) and eliminated axial forearm twist completely—transferring unchanged to a Z-legged jumping amphibian with sprawling limb geometry.
