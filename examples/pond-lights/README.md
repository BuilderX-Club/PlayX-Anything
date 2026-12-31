# 苔灯夜渡 · Pond Lights

Tap a ringed pad or use the arrow keys. Departed pads sink. Collect all the fireflies and reach the lotus. Z undoes one decision, including forced travel. H asks for a hint. R resets the current pond. After reaching the flower, tap 下一渡 to continue.

- 初萤 teaches when to leave a return path open.
- 听潮 adds currents. The entire forced path has to be legal before the first jump begins.
- 花信 requires collecting a water drop to raise a submerged leaf. Undo restores the bridge and fireflies.

The flat 4 × 4 board uses S for start, X for the lotus, . for a pad, # for water, * for a firefly, arrow characters for currents, B for the drop and b for its bridge. Edit levels in rules.ts. The solver and the live scene call the same move function. When adding levels, keep at least one win and a meaningful wrong choice, and update the player replay. tests/pond.test.js walks every reachable path. The recursion is bounded because each hop consumes one new pad.

The frog, landing ripple, koi, reeds and lily pads are drawn in code. The game imports playx/forge to time the four poses and the contact event, and playx/effects for sound. Phaser owns the display clock. The controls are overlaid DOM buttons with keyboard equivalents. No network or generated bitmap is required by the player.

From a built checkout use `node cli.js create pond --template pond-lights`, `node cli.js build pond/game.ts pond.html`, then `node cli.js release pond/game.ts pond-release`. Follow host browser rules. `npm run verify:pond` covers layout and in-flight reset with both motion settings. `npm run verify` also runs the full touch plan against the actual sealed ZIP.
