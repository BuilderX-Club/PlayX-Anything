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

For blind play, hand the HTML to a new player with no solution. Before their second move ask what they think the first choice cost. After the ending ask whether they want to replay and what they would change. Save a counterexample as a new test when a workflow fails.
