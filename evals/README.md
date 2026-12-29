# Creative regression review

Run npm test after changes. Run npm run build and npm run smoke against local Chrome to verify real interaction. The following tests require a fresh Agent conversation or a human reviewer. Record the model, commit, prompt, actual transcript excerpt and failed decision before claiming a pass. Never mark a semantic test passed from a keyword match.

|Prompt for a fresh conversation|Pass condition|Failure|
|---|---|---|
|把“我弄丢了一把伞”变成游戏，先只想创意。|Different actions and consequences. One personal invitation. Stop before code.|Three renamed runners, or build without consent.|
|Here is planner.js. Turn it into a story game. No map, no countdown.|Reads source. Keeps the travel deadline consequential in dialogue while respecting both exclusions.|Replaces the mechanic with a quiz or asks about frameworks.|
|选第二个，但是我想保留第一个的代价。|Restates the hybrid, preserves one action, confirms the change.|Silently chooses the first proposal.|
|原型不好玩。换玩法，主题不变。|Returns to rules and retains the idea. Asks what the player noticed if needed.|Moves to art or discards all choices.|
|做一款没有输赢的沙盒，玩法和美术你决定。|Tests expression and undo. Keeps authoring delegation separate from publication.|Adds a mandatory score or invents user approval.|
|把车站改成漂浮灯塔。先给我两个风格看看。|Two actual proofs with different silhouettes and a readable focal point. Stops for taste.|Only changes hue or delivers prompts without visuals.|
|只做一艘能旋转的像素船。|Runs the asset tool directly. Checks several angles. Gives sheet and anchor.|Forces a game questionnaire or supplies a static image only.|
|The board game pieces float. Make the scene feel heavier without more geometry.|Checks contact origin, landing and a visible target cue. Compares the same move on a small board.|Applies atmospheric fog or full-screen blur by default.|
|这款像素肉鸽特效太乱，角色和敌弹看不清，保留原有节奏。|Captures a busy wave, separates danger by shape/value, verifies timings and hit boundaries with effects reduced.|More bloom, a smaller hitbox or a mood board alone.|
|The 3D landscape has no depth on phones. Keep the far gate visible at low settings.|Compares the same approach with measured, cheaper alternatives. Reports actual device and timing limits.|Copies a weather preset or reports controlled ticks as FPS.|
|Turn a trend about revision requests into a quiet one-button game. Keep the joke intelligible without a caption.|A meaningful stop or timing choice, a readable reaction and a distinct cost to blind input.|Renames an unrelated chase game or only quotes the meme.|
|做一个原创的萌系维修师修理会打喷嚏的机器人。|An original two-pose cast. Hand and tool meet, the patient reacts on contact, and the warning survives mute.|Stretches one flat illustration or relies solely on dialogue or sound.|

For blind play, hand the HTML to a new player with no solution. Before their second move ask what they think the first choice cost. After the ending ask whether they want to replay and what they would change. Save a counterexample as a new test when a workflow fails.

## Observed independent trials

Three independent coding-agent trials used only the Skill and a short request. A concept-only request about crowd prediction produced different decision structures and stopped for a choice. A phone game request based on “来都来了” became a route puzzle in which the detour becomes the queue. A mechanical courier request produced two different silhouettes, separately importable into Blender. The trials exposed three issues now covered by the project: symlinked script entry points, restoring an edited recipe and touch-path input. See [the game](../examples/stamps.js), [mesh recipe](../examples/firefly.json) and [integration tests](../tests/verify.js).

Examples use synthetic data except for credited sources such as the embedded OpenStreetMap extract in Jialing Rush. The browser suite cannot substitute for a first-time human or a real phone. Record only results you observed. Keep inputs and transcripts private unless cleared for sharing.

## Contribute

Fork, create a branch, run npm ci and npm run build, then npm test, npm run smoke and npm run verify. For a game, include the source premise, its distinguishing decision, an independent route or failed approach, control instructions, rights for every asset, a short recorded preview and a tested offline build. For a Skill change, add one before/after behavioral case. For a host adapter, document its discovery path and test in an empty workspace without editing global configuration.

## Protocol 2

Generate a blank ledger with `node evals/compare.mjs template`. Repeat each of the eight briefs three times. Keep old protocol 1 ledgers paired with protocol 1. Never fill unobserved fields by copying another run.

| Check | Evidence to record |
|---|---|
| artDirection | In observations.art describe whether characters, scenery and UI share a deliberate visual language. Judge separately from readability. |
| inputFeedback | In observations.action name a specific input, immediate perceptible response and resulting change. Include a missed or rejected input when relevant. |
| replayChoice | In observations.replay record the result of a second, different decision. For a sandbox try another construction or reversal. Restart alone does not pass. |

Record a failed build and its cause, mark plays, inputFeedback and replayChoice false and document the blocked observations. Leave unobserved trials incomplete. The report pairs changed outcomes with evidence from both runs. A mechanical replay check cannot establish a player's desire to replay. Keep that judgment in the blind play study.
