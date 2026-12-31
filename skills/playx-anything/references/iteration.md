# Keep the right work, then prove the change

Run from the creator root. S is the installed Skill folder. Replace playx below with node "$S/scripts/tools.mjs" when installed locally. Keep browsers on the host's development launcher. Never import a cached CLI's dependencies or another edition's rules for a new test.

## Identify the game

A sketch can stay unregistered. On a remake, preserve the prior release and register its own typed entry first. Use a new sibling entry, a stable quality.id and an edition-specific quality.variant for new releases. Store a local binding after a successful release. Example:

    playx project env classic/game.ts
    playx project bind classic/game.ts exports/classic classic
    playx project bind remix/game.ts exports/remix remix classic
    playx session handoff remix/game.ts
    playx quality check exports/remix --entry remix/game.ts

Check matching and runtime origins, then identity.current, drift and SHA. The registry is local under .playx/versions.json and uses relative paths. Bind appends a revision after imported files match the archived source. A new branch does not inherit the parent's approvals. If an older edition used different tools, distinguish historical file checks from a rebuild with its pinned version. Missing, ambiguous or stale records must stay explicit. Use project env before mixing installed and workspace commands. Do not overwrite modified Skill files to resolve a mismatch.

## Consult prior experience

Use playx quality lessons <short-keywords> for relevant counterexamples (e.g. touch, animation, puzzle, recovery). Use the symptom and check when applicable. Keep the exception. Add new transferable failures with their originating work and a repeatable test in references/lessons.json. Leave puzzle solvers and individual level layouts in the game.

## Before adding levels

Describe a new player choice, a visible signal, a likely mistake and recovery for each meaningful change. Supply lesson fields learn, signal, mistake and recovery on a design graph level. Compare at least two strategies including one plausible mistake. State what the graph covers. A sampled branch is not an exhaustive search. Do not choose a level solely for its length.

Use guidance(previous,deadEnd) and hintCost from playx/coach where an unassisted challenge fits. Show new information on the first request. Explain cost before a direct solution or assisted recovery. Offer rescue only if a real state is recoverable. Keep the terms visible in both orientations. Continue after recovery to the actual goal without restarting. Compare the same successful inputs with a clue and a direct answer.

## Preserve the visual language

Keep a creator-side art.json with key, direction, keep, palette and assets. Each asset has a master (relative to the record), output (inside source.zip), rights and recipe. Record references, rejected directions and conversion commands when known. Do not invent lost prompts. Run playx project art release art.json art-proof. This hashes masters, output files and the recipe, leaving actual provenance and character continuity for review. Keep private references out of the player.

For trimmed sprites give playx atlas a fifth argument, a JSON array of [x,y] points in original whole-sheet pixels in frame order. Check normalized anchors with pose(sprite,index,anchors) after setting flipX. Use ActionTrack from playx/stagecraft for presentation only. Submit a transition and duration in ms. Queue ordinary actions, interrupt on important state changes, and snap on reset. Bound the queue. Never drop logical player input or introduce a second clock.

## Evidence

For an explicit coverage goal, declare unique checkpoint ids under quality.expected in offline.json before release. In a journey use {"expect":{"id":"recover","selector":"#state","text":"won"}} after the recovery. The report counts only successful cases. A failed case sharing an id keeps the gap open. Use separate ids for language and mode. Up to 640 operations per journey allow traversing unlocked rooms in one isolated context. The standard release replay remains limited to 160 steps. Combine art, design, probe and journey proof folders with quality report. Check coverage.status separately from process exit. A passing route does not prove appeal or physical device compatibility.
