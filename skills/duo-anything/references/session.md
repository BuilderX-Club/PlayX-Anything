# One journal per game

Run Node 22+ with S pointing at the absolute path of scripts/session.mjs beside this Skill. Run in the new game's root, never in its runtime subdirectory. The agent operates the journal. Do not ask the creator to type commands.

    node "$S" init project "Turn the tide timetable into a one-handed puzzle"
    node "$S" offer .duo/ideas.json
    node "$S" status
    node "$S" choose 1 ferry "Use the ferry and keep the low tide window"
    node "$S" rewind idea "Try something without a timer"

Modes are idea, project and remix. Use a fresh directory per project. Offer a JSON object with stage and options. Each option has a unique string id and the following non-empty string fields.

|stage|fields|quantity|
|---|---|---|
|idea|title, verb, signal, choice, consequence, risk|3+|
|rules|loop, input, feedback, end, retry, counterexample, test|1|
|prototype|build, observation, uncertainty|1|
|art|title, preview, direction, readability|2+|
|final|build, observation, limits|1|

Project mode also needs a top-level mapping with source, rule, boundary, keep, simulate, omit and a binding on each idea. Use a relative source locator without secrets. Mark untested observations explicitly. Only when the creator has already settled an idea or look, include the top-level field fixed with their actual instruction to allow a single direction. Never use fixed to avoid creative work.

For each offer, save the file locally, run offer, present the resulting version, then wait for a real selection. For choose use the pending revision, option id and the relevant non-sensitive part of the creator's reply. If delegated, prefix the reply with “agent under delegation” and cite the scope. If they combine options, rewind and offer the combination with their wording. Status shows the current proposal and active decisions. Read .duo/session.json for past alternatives or mapping. Keep it private.

Build and preview are real file paths relative to this game. Prefer versioned self-contained files. The journal fingerprints those files when offered and rechecks on choice. It cannot verify who spoke, whether a linked dependency changed, whether play is fun or whether the creator approved publication. Use one writer at a time. After final acceptance, keep the journal for revisions. Never include .duo in game.zip.
