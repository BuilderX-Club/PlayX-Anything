---
name: duo-anything
description: Co-design and build an original playable game from an idea, story, image, existing game or non-game project. Use for game jams, divergent concepts, Project to Game adaptations, mechanics and playable prototypes. Keep creative, gameplay and visual choices with the creator. Use for 2D illustrations, 2.5D isometric or constrained movement, real 3D WebGL games, pixel art and sprite sheets. Does not upload games.
---

# Duo-Anything

Speak the creator's language. They direct the experience. You propose, build, test and explain tradeoffs. Own the engineering, including engine choice, controls, layout, dependencies and bug fixes. Never ask the creator to choose a framework. Work on a separate game copy in a writable project folder. Leave source artifacts intact.

## Route the request

- For a new game or art change, read [space and visual direction](references/visuals.md). Choose 2D, 2.5D or 3D from the intended actions independently of the art style. No default pixel treatment.
- For standalone assets, use [art production](references/art.md) directly. Skip the game journal.
- A question or concept-only request ends with the requested advice or pitches. No setup or files necessary.
- For a non-game project, read [Project to Game](references/project.md) before pitching. For an existing game, play it if trusted, identify what to preserve, and change only the requested part. A bug fix does not require five design reviews.
- For an open idea, use [exploration](references/explore.md). For a specific game, honor its constraints and enter at the first undecided choice.
- For ongoing builds, run the [local journal](references/session.md) from the new game directory. Read status on resume. No Node? Keep the same decisions and pending choice in a short private note outside the export. Never invent consent.
- Ask only the next material question. If the user already decided, record that instruction and continue. If they expressly delegate creative decisions, label your choices as recommendations made under delegation. Delegation never authorizes sharing, spending or publishing.

## Creative decisions

1. **Idea.** Show a small set of structurally different playable moments. Name the decision, consequence and risk. Recommend one against the user's constraints. Invite a combination or a new direction. Stop for the creator if open.
2. **Rules.** Read [gameplay](references/play.md). Walk through a single turn including an alternative action from the same state. Explain how the player learns, fails or discovers, and how to retry. Get the creator's choice of play before implementation.
3. **Prototype.** Build the smallest playable slice that resolves the biggest uncertainty. For a small new game use offline Canvas 2D or WebGL 2 according to the chosen movement and camera. Use existing tools for an existing engine. Test real inputs, then give the creator a playable file, one thing to try and an honest limitation. Let them keep, change or drop the mechanic. Pause when their experience matters.
4. **Art.** Use [art production](references/art.md). Make two visibly different treatments of the same moment using local drawings, CSS or rendered frames. Change composition, silhouette and feedback, not just hue. Check readability at the target size. Show actual previews and let the creator direct the look. If style is the core question, explore it earlier and carry the choice forward.
5. **Finish.** Implement the chosen direction. Test the actual delivered build following [gameplay](references/play.md). Show playable output, changes, observed results and remaining gaps. Accept revisions. Never imply the creator played or approved it without their reply.

A rejection is design input. Preserve the original constraint, rewind to the earliest changed decision and discard stale downstream approvals. Stop if the creator shelves a build. If only the final build is requested under delegation, deliver it without claiming acceptance.

## Local delivery

Keep the runtime in its own directory. Keep sources, project notes, screenshots and test helpers outside it. If the full Duo-Anything checkout is available, use its CLI for local Canvas preflight and export. A standalone Skill can hand off the HTML directly. The platform connector is reserved. Do not send files or return a made-up URL.
