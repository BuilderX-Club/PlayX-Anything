# Evidence for a game decision

For independent level graphs, repeated proofs, viewports, mixed input and visual drafts, see [field checks](field.md).

Use the smallest check that can disprove the requested improvement. Keep local observations private. The creator owns design and appearance. Commands below use the full CLI as `playx`. With the independent Skill, `node "$S/scripts/quality.mjs"` supports route, trace, visual, motion, report and check without --entry. The full CLI is required for release, browser probes and rebuilding. Follow the host's browser storage rules. Never install tools just to answer a review.

## Pick the right scope

Use the existing brief. Do not reopen settled choices. Record one expected result, one way to disprove it, the files/rules to preserve and the most uncertain observation. Keep brief notes in the working directory outside the player. Follow [session.md](session.md) if a decision journal exists.

- Review or ideas only: inspect the evidence and stop. No gameplay edits or deployment.
- Continuing work: `playx session handoff game.ts`. Resolve missing or ambiguous plans with --id or --plan. Use the returned entry and plan hashes to identify drift.
- Character-only repair: compare the original and candidate at the same camera, ground contact, pose and light. Verify idle, repeated frames, transitions, contact and recovery. Check protected rules and an adjacent playable route.
- New work: before polishing, try two choices from the same start. For action games vary timing, hold, cancel and repeat. For puzzles try a dead end and recovery. For exploration remove an ability or use a shortcut. For a life story hide the title and check whether the original tension changes outcomes. For a sandbox compare two intentions and undo. Do not add a loss condition for the test.
- Delivery: use `playx quality check release-dir --entry game.ts`. The entry check rebuilds the trusted source; without it the check only validates the supplied release folder. For HTML, rebuild it first if the original build inputs changed.

## Contrast on a real ZIP

After `playx release game.ts v1`, copy report.json → quality.key into a separate local test file. Use the existing game's neutral state selector, controls and step lengths. The following example applies to the Cloud Post starter.

```json
{
  "key":"REPLACE_WITH_THE_RELEASE_KEY",
  "category":"action",
  "claim":"Release timing affects the first landing",
  "selector":"#state",
  "cases":[
    {"id":"aim","kind":"reference","steps":[{"down":"Space"},{"tick":43},{"up":"Space"}],"wait":130,"contains":"1 next"},
    {"id":"early","kind":"alternative","steps":[{"down":"Space"},{"tick":8},{"up":"Space"}],"wait":130,"contains":"1 miss"},
    {"id":"tap","kind":"repeat","steps":[{"key":"Space"},{"tick":140}],"repeat":3,"forbid":"next"},
    {"id":"idle","kind":"idle","wait":90,"contains":"1 ready"}
  ]
}
```

Run `playx quality probe v1 cases.json run-1`. Only trusted games. Each case runs in a new offline context with the same optional prefix and controlled ticks. Final state text and PNGs are private author evidence. Categories are action, puzzle, sandbox, life, narrative or other. For a shortcut or limited policy use kind shortcut or limited with explicit steps. Each case needs contains or forbid. Preserve contradictions; a counterexample challenges a hypothesis and need not fail a sandbox. No debug setters. A failed setup, unexpected console error or failed intermediate expect stops the probe. Read the actual screenshots.

## Visual and motion

Run `playx quality visual v1 visual.json look-1`. Relative reference and before paths start beside visual.json. Example:

```json
{"before":"v0","reference":"target.png","shot":"jump","action":"Judge landing distance","camera":"same side camera and crop","risk":"wire visibility"}
```

Use a matched local PNG and two versioned release folders. The checker verifies the release identities, dimensions, tick, locale, browser and input prefix. Inspect camera, lighting and composition yourself. An older concept may be a reference but must not be called user-approved. Open compare.html and try reference/B, A/B, grayscale and narrow view. It embeds the reference so keep it out of releases.

Run `playx quality motion v1 contacts.json motion-1`. Use the active interval of the specific contact. Measure both vectors in the same world or screen coordinates, with time in seconds. The anchor follows the support, not the drifting limb. Exclude flight. Supply observed samples only. The illustrative data below describes a hand and a moving grip.

```json
{"key":"REPLACE_WITH_THE_RELEASE_KEY","unit":"px","tracks":[{"name":"hand","tolerance":1,"samples":[{"time":0,"point":[2,5],"anchor":[2,5],"active":true},{"time":0.02,"point":[4,5],"anchor":[4,5],"active":true}]}]}
```

Units are m, mm or px. Report maximum point-to-anchor offset and frame-to-frame relative drift. Without a justified tolerance, report measurements only. Missing adjacent contact frames are inconclusive. Measure planted feet, moving platforms or grips relative to the intended support. A skidding vehicle or floating body may legitimately move.

## Summarize and qualify

`playx quality check v1 run-1 look-1 motion-1 --entry game.ts` combines only evidence for that build and replay. Use `playx --lang zh quality report v1 review.html run-1 look-1 motion-1` for a local, shareable-with-permission HTML summary. Missing dimensions remain unmeasured. Re-run affected checks after edits. Old releases without evidence metadata need a fresh release for these commands; they remain playable. Never publish screenshots or a trace by attaching it to the player.

`playx quality trace observed.json` checks a supplied sequence of actions against a scope from route. Use an observed host record if available. Provide action, ok and evidence for each event. For character repairs include protectedBefore and protectedAfter maps with file digests. Set invoked to null if host discovery was not observed. Keep raw prompts and user identities out. The check validates a record, not the truth of the author or whether a player liked the result. Human feedback and device observations are separate.

## Player observations and agent scope

Run `playx quality players v1 private-notes.json observations-1` only for observed independent sessions. Put the release key in key, use source independent-human, and provide observations with a nonempty firstChoice and a voluntaryReplay value of true, false or null. Use no identifiers. This imports aggregate counts as author-supplied observations. It cannot establish independence or approval. Include observations-1 alongside your other proof directories. A model exercise must never use this command.

To check an observed workflow, use `playx quality route "review only"` and `playx quality trace trace.json`. The trace has a scope, invoked (true, false or null) and an ordered events array. Each event needs action, ok and a short evidence locator. Use the route's required actions. The local harness can check the recorded sequence; it cannot witness an unavailable host. Do not run shell commands with private briefs in their arguments.
