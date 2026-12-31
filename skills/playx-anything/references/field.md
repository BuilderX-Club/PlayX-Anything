# Check the decision that could fail

Use the smallest relevant check. Commands below use the matching CLI. In a project with an installed Skill replace playx with `node "$S/scripts/tools.mjs"` (S is the Skill folder). Run browser commands through the host's browser launcher, with trusted games only. Keep author evidence outside the player. Never reach into a CLI's node_modules or the maintainer checkout.

## Before production art

When style is open, name one difficult player decision. Mock the same playable moment cheaply before finishing the environment or producing an asset set. Keep the screen size, task and known constraints fixed. Vary framing or spatial composition alongside material, silhouette or motion. Check at actual play size. A recolor or swapping the hero in an otherwise finished scene only answers that local question. If the reference is fixed, skip the fork and compare the subject to that target instead.

For two uncertain directions, save two PNGs at equal viewport size beside drafts.json. Pick only relevant dimensions from silhouette, composition, material, motion and camera. Supply at least two contrasting dimensions for this comparison. Run `playx quality directions drafts.json choice.html` before commissioning the remaining art. No release required. Inspect actual differences, including grayscale and narrow views. Text differences only describe intent. If motion matters, compare moving builds too.

```json
{"action":"Spot the safe step","constant":"Same decision at 390 × 844","risk":"Edge blends into background","options":[
 {"title":"Diorama","preview":"a.png","composition":"angled steps","material":"painted wood","readability":"check the back edge"},
 {"title":"Paper stage","preview":"b.png","composition":"side cutaway","material":"cut paper","readability":"check overlapping shadows"}]}
```

## Rules and recovery

For a bounded choice game, export the legal transitions from its real rules. Use separate state ids for time, inventory or history that changes future choices. A state key can be a short string. Each edge is [from, action, to]. Goals are terminal. An optional recovery pair is a real undo, retry or other rescue from one reachable state to another. List only actions that the design actually needs under required. shortcut tests a specific sequence that should not win. Compare an early and late encounter. Use the first wrong fork to explain a consequence before offering the next button. For a sandbox prefer contrasting intentions in a [probe](quality.md).

```json
{"key":"COPY_RELEASE_KEY","claim":"The key must be used and a mistake can be undone","levels":[
 {"id":"hall","start":"s","goals":["finish"],"edges":[["s","key","open"],["open","exit","finish"],["s","rush","blocked"]],"recovery":[["blocked","s"]],"required":["key"],"shortcut":["rush"]}]}
```

Run `playx quality design release graph.json design-run`. Read distance, shortest action sequence count (paths), a witness, states with no remaining winning route, recovery cost and bypasses. Missing recovery edges mean unknown. These are measurements of the supplied graph. Replay the witness and at least one alternative in the sealed game. Neither uniqueness nor a jump in cost proves poor design. Explain what new decision is taught, where players can see it, and what they can recover. Test an unintended successful shortcut before changing the rules.

## Browser checks on the player ZIP

Use `playx quality journey release journey.json device-run`. Copy the release key from report.json → quality.key. Each case gets a fresh offline context. Use the [replay operations](build.md) and controlled ticks. Declare the actual touch flag and CSS viewport separately. A layout list names controls expected to be present at this point. All matches must be visible, in bounds, and reachable at centre. Select only interactive controls in that mode. After resize, allow the game time to react and check the new controls and state. A hit test does not measure tap comfort.

```json
{"key":"COPY_RELEASE_KEY","claim":"A jump survives rotation","cases":[
 {"id":"hop","mobile":true,"size":[390,844],"reducedMotion":false,"contains":"1 play 4",
 "steps":[{"tick":10},{"layout":["#hint","#pad4"]},{"capture":"start"},{"tap":"#pad4"},{"tick":7},{"capture":"arc"},{"tick":23},{"capture":"land"},{"resize":[844,390]},{"tick":12},{"layout":["#undo"]}],
 "action":{"subject":"frog","trigger":"tap lily pad","cue":"takeoff, arc and planted landing","frames":["start","arc","land"]}}]}
```

Use up to 12 cases and 640 steps per journey case. The optional three captures must bracket actual input on distinct ticks. Inspect actions.html and the final screenshot. Check that anticipation, response, consequence and recovery are visible. The observation selector defaults to #state. Its text alone cannot establish readability. A failed layout or outcome records a counterexample. A malformed plan, offline fault or failed intermediate expect stops execution. Check result.status in CI.

Choose the risks that apply. Try the smallest supported screen, an interrupted hold (touchDown → tick → touchCancel), switch from tap to keyboard and back, and include a different outcome and recovery. Verify the consequence of switching language or sound. Check native audio, real latency, safe areas and simultaneous fingers separately on hardware. Record what wasn't tested.

For physical contact use [motion samples](quality.md) with an action object naming subject, trigger, phase and anchor. Track the actual moving contact against its support. A stationary marker can validate placement only. For a puzzle without a physical rig, use action frames and readable cues instead of arbitrary contact statistics.

## Handoff

Consolidate separate cases with `playx quality check release design-run device-run --entry game.ts` and `playx --lang zh quality report release review.html design-run device-run`. Additional proof folders may share a kind. Identical receipts are rejected. Preserve counterexamples. Separate languages or builds use separate reports. After editing, re-release and re-run affected cases.

The full CLI appends local production events in the working directory under .playx/activity.jsonl. It stores versions, operation, timing, success and available artifact digests. Use PLAYX_ACTIVITY=off to disable. Standalone scripts, host dispatch, creator choices and external actions are not inferred. Keep this history private. Use [session handoff](session.md) for creative decisions.
