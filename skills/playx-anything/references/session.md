# One journal per game

Run Node 22+ with S pointing at the absolute Skill directory. Run in the new game's root, never in its runtime subdirectory. The agent operates the journal. Do not ask the creator to type commands.

    node "$S/scripts/session.mjs" init project "Turn the tide timetable into a one-handed puzzle"
    node "$S/scripts/session.mjs" offer .playx/ideas.json
    node "$S/scripts/session.mjs" status
    node "$S/scripts/session.mjs" handoff game.ts
    node "$S/scripts/session.mjs" choose 1 ferry "Use the ferry and keep the low tide window"
    node "$S/scripts/session.mjs" rewind idea "Try something without a timer"

Modes are idea, source, meme, project and remix. Use source for everyday events and media. For a meme that depends on a cultural reversal, use meme. It extends source with context, expectation and reversal in the idea mapping, withoutCaption on each idea (the gesture that reads when the text is hidden), and temptation and counterplay on the rules option. See [meme adaptation](explore.md#turn-a-running-joke-into-a-rule). Existing source journals still work. The base source and meme modes work as follows. Its idea offer includes mapping with three short strings: anchor (recognizable detail), tension (competing forces), payoff (what the player discovers). Each option also needs its own binding: how a decision reveals the tension. Use a fresh directory per project. Offer a JSON object with stage and options. Each option has a unique string id and the following non-empty string fields.

|stage|fields|quantity|
|---|---|---|
|idea|title, verb, signal, choice, consequence, risk|3+|
|rules|loop, input, feedback, end, retry, counterexample, test|1|
|prototype|build, observation, uncertainty|1|
|art|title, preview, direction, readability|2+|
|final|build, observation, limits|1|

Project mode also needs a top-level mapping with source, rule, boundary, keep, simulate, omit and a binding on each idea. Use a relative source locator without secrets. Mark untested observations explicitly. Only when the creator has already settled an idea or look, include the top-level field fixed with their actual instruction to allow a single direction. Never use fixed to avoid creative work.

If a single proof file contains multiple real choices side by side, use board:true on every art option, with a distinct id and direction per choice. Otherwise supply different files. Put the editable recipe outside the export. Save the selected look using the review page or use the chosen id when building.

For each offer, save the file locally, run offer, present the resulting version, then wait for a real selection. For choose use the pending revision, option id and the relevant non-sensitive part of the creator's reply. If delegated, prefix the reply with “agent under delegation” and cite the scope. If they combine options, rewind and offer the combination with their wording. Status shows the current proposal and active decisions. Read .playx/session.json for past alternatives or mapping. Keep it private.

Build and preview are real file paths relative to this game. Prefer versioned self-contained files. The journal fingerprints those files when offered and rechecks on choice. It cannot verify who spoke, whether a linked dependency changed, whether play is fun or whether the creator approved publication. Use one writer at a time. After final acceptance, keep the journal for revisions. Never include .playx in game.zip.

## Handing work to a fresh task

    node "$S/scripts/session.mjs" handoff story/game.ts --brief
    node "$S/scripts/session.mjs" handoff story/game.ts --brief --goal "Light all nine tiles. Undo is required."

--brief prints only the goal, settled decisions, entry, needed API, current failure and how to verify. It works before the entry exists. If the host can isolate tasks, start one with that text for a new game or after a long discussion. Otherwise open a new conversation with it. Do not paste earlier research, rejected options or logs. Put any decision that is not in the journal into --goal.

The read-only handoff also works before a journal exists. It summarizes current entry digest, plan, decisions and artifact drift. Keep it private. A handoff is not approval to publish.

## Locating the right replay

Use `node "$S/scripts/session.mjs" handoff <entry> [--root game-folder] [--id game-id] [--plan file]`. The catalog can name several works for a shared source. Prefer a specific player entry or supply the game id. If the result is ambiguous, inspect candidates before continuing. Without a catalog, use an explicit plan or an unambiguous sibling offline.json or <stem>-offline.json. Unrelated parent plans are ignored. A missing plan still permits editing. A handoff digest covers the named file, so use [quality check](quality.md) to validate a release against a rebuild.

Run handoff from the game root. It checks for a journal from the entry folder up to that working directory only. Choose --root when multiple journals apply or the game lives elsewhere. Check journal.status, decisions, pendingRevision and delivery separately from replay resolution. A missing journal is not a creator decision. Check file drift before reusing past choices.
