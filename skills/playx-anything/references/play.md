# From a choice to a tested game

For finite levels, compare winning choices, dead ends and recovery with the [level graph check](field.md#rules-and-recovery).

Write the loop in one sentence. At an observable cue, the player acts, sees an immediate result, then faces a changed choice. Add a new variable only if it changes what someone might do. Select a fitting test, including for genres without scores or failure.

|Form|Decision to expose|Test|
|---|---|---|
|Action or rhythm|Act now or wait for a clearer window|Compare early, late and well-timed input, including held input|
|Strategy, cards or economy|Spend now or preserve an option|Trace a greedy policy and a delayed payoff from the same start|
|Puzzle or investigation|Commit a deduction or acquire evidence|Demonstrate a solution, a wrong move and a recovery|
|RPG or narrative|Whose account to believe or which cost to accept|Diverge from the same choice and check a later consequence|
|Sandbox or expressive play|Construct, erase or transform|Two intentions yield recognizably different outputs. Test undo|
|Social or cooperative|Who has information and who acts|Swap roles. For offline prototypes label simulated players|
|Other or hybrid|Invent a bespoke action and feedback relationship|State what would disprove the design, then attempt it|

## First playable

Derive one falsifiable question. Build the smallest real input and feedback needed to answer it. Present the same information a new player would receive. Give the player a reason to act before telling them the answer. For touch games preserve safe areas, readable targets, silent feedback and a clear retry. For an existing game preserve its input conventions.

## Challenge the rules

Try doing nothing, repeating one action, always taking the largest reward and following the cue. If the same blind policy always wins a decision game, change a consequence or remove the false choice. Where feasible enumerate short runs against the same code as the game. For an expressive toy test agency instead. Do not add arbitrary points or timers to force a win condition.

## Game juice

Start from a semantic event. Define the input edge, acceptance rule, physical contact, state change, reaction, recovery and cancellation. Keep these clocks independent. A mouse click and a touch should yield the same result, with one press accepted once. Ignore OS key repeat unless holding is the mechanic.

- **Input.** On press, move the control or pose in the first draw. Use brief tactile sound only after the gesture. A rate-limited press can still acknowledge input without granting a score.
- **Contact.** Use an impact pose, localized response or brief accent at the actual hit. A traveling object should not make its recipient flinch before arrival. Align sound onset with contact. Let a weak, strong and invalid action differ by more than amplitude.
- **Recovery.** Return through a bounded overshoot. Allow another legal action while secondary motion finishes. A fast repeat should retrigger cleanly. Keep routine events small so major ones stand out. Limit simultaneous particles, voices and shake. Avoid rapid full-screen flashes.
- **Decision.** Test idle, repeated presses, waiting for a signal, cancellation and immediate retry. In one-button play add a readable reason to wait or vary timing when skill matters. In a quiet puzzle try a settling tile, a shadow and a crisp state change.
- **Access.** Preserve the informative part under mute and reduced motion. Pause must freeze gameplay and feedback timers. Reset clears active effects and stale input. Verify portrait, desktop, touch and keyboard. Measure real play separately from deterministic playback.

Use the optional Canvas helper `feedbackKit({reduced,capacity,random})`. After a semantic event call `pulse(id,durationSeconds,strength)`. Sample the same event independently from actors and props with `sample(id,"impact"|"swell"|"spring")`. The first and last respond immediately, the middle builds to a peak. A new pulse replaces its own channel. `emit(x,y,{count,angle,cone,speed,life,gravity,size,kind,palette})` adds bounded particles in local units. Render them with the project's own shapes. Call `tick(dt)` only while active and `clear()` on reset. Reduced motion suppresses decorative channels. Keep rule state and hit tests independent of this helper.

## Verify the actual game

For a visual change, replay the same decision with effects reduced. Compare progress, score, outcomes and cue visibility. Check that switching quality while paused or in play does not advance the simulation, change collision or clear input. Capture the final state before hiding the interface. Follow [the matched comparison workflow](visual-polish.md) for evidence.

Use a trusted local build. Play with real keyboard, pointer or touch input. Capture first screen, a meaningful transition, ending and restart. Verify an observable change in game state as well as the rendered view. Inspect errors, unexpected remote requests, clipping and overlap. Test at intended mobile and desktop sizes. Re-run after changes. Keep helpers out of exports.

Invite a blind player to try without the solution. Ask what they thought would happen before a move and what convinced them afterward. Record observations separately from interpretation. A browser test cannot tell whether the player wanted another round. If testing is unavailable, list exactly which actions were not run.

## Give later play a purpose

For a full game or portfolio example, name the skill the player learns in the opening. Use it again under a changed constraint. A finale should force a choice the opening never required. If the request is a one-joke toy, prefer a compact payoff and contrasting replay instead of stretching the joke into levels.

For a puzzle or economy with a small state space, enumerate legal decisions. Record whether every reachable state can recover or lose explicitly, the shortest valid solution, the range of outcomes and the performance of the obvious shortcut. If the shortcut also clears the hardest scene, decide whether that undermines the idea. For open play, save two meaningfully different outcomes from the same initial state. Explain one missed opportunity in terms of the player's last choice. Offer another attempt without reinstalling or reloading.

## Replay beyond a fixed tutorial

Keep the first encounter stable. Offer a remix or a harder constraint after the player understands it. Repeating the same seed on retry should reproduce the same challenge. Changing only names or colors is not a new challenge.

Use `const {variant}=directionKit(motion)` with the canvas host, then `variant(seed, generate, accept, 48)`. Generate receives a seeded random function in [0,1) and the attempt number. Accept must measure a real property of the proposal, such as whether a solution fits the budget or a safe input window exists. Fall back to a known playable challenge on null. Never silently substitute the original rules when playing or grading the new variant.

Before featuring a remix, replay a fixed seed batch. Check determinism, diversity, solvability, and whether the result really uses the new rule. Keep game-specific generators and tests with the game. For short decision sequences find the last state that still admitted a win. Let a player retry from that decision or explain it without spoiling the whole solution.

## Deepening an existing decision

Find the shortest input sequence that exposes the old rule. Keep it as a control. Change one condition the player can see and influence, then run the same sequence. A different result should be explainable from the screen. Show the player where to try the change and let them recover without guessing.

- **Timing**. Show both the cost paid now and when the effect will arrive. Test early, late and never. Rewind across the boundary and verify pending effects.
- **Scarcity**. Check local and shared limits separately. Find a case where an efficient choice for one participant harms the group or a different participant.
- **Alternative strategies**. Compare the same input with both strategies and look for a reversal. For short finite games check reachability. Include remaining abilities, storage, active commitments and turn counters in the search state. Minimize steps only when each move costs the same.
- **Presentation**. Choose an actor or object whose behavior shows that condition. Capture anticipation, commitment and recovery. Use a different visual language in the second game. Promote the tested relationship and its counterexample to shared guidance only after it transfers.

Choose the smallest applicable change. Avoid attaching an extra mode, currency or universal upgrade tree when the existing controls can carry the decision.

See [quality checks](quality.md) for version-bound evidence, contrast routes, reference frames and relative contact measurements.
