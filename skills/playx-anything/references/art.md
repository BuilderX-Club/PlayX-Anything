# Art direction and asset production

Choose the [dimension and style](visuals.md) first. For a game or standalone asset, infer the camera, display size, animation purpose, palette, silhouette, ground contact and interaction state. Ask only what would change the direction. Offer two small visual proofs if taste is undecided. Work at intended scale before producing a set. A rejected draft should change the recipe, not overwrite an accepted file.

For editable models and environments, use the [Blender workflow](blender.md) to compare the simplest working geometry and a detailed version through a common camera. Keep source, play representation and review lights independent.

## Commercial cartoon illustration

Start with an original silhouette and a shared physical action. Establish proportions with a neutral pose, an extreme pose and a phone-sized silhouette. Borrow the reference's visual grammar. Invent the costumes, character combination and setting.

1. **Silhouette.** Give each role a different dominant mass and line of action. A hat, asymmetrical ear, tool or tail should identify the character even without the face. Keep background edges away from eyes and hands.
2. **Ink and color.** Use a deliberate outer contour, quieter interior seams, grounded shadows and one key light. Design large cel-shadow shapes before gradients. Reserve small specular accents for glossy materials, focal eyes and props.
3. **Expression.** Construct iris, gaze, lids, brow, cheek and mouth as controllable features. Give the mouth an interior with teeth or tongue when appropriate. Eyelids change the opening while gaze follows a target. Establish a neutral read, anticipation, success, warning, mistake and recovery. Preserve anatomy across poses. Avoid stretching one flattened illustration.
4. **Acting.** Lay out shoulder, elbow, wrist and prop target. Solve reach, then draw the sleeve behind the hand. Animate the other actor on arrival. Follow the torso with a delayed braid, hat, scarf or antenna. Use a visibly different gesture when the player should stop. Check that resetting interrupts secondary motion cleanly.
5. **Delivery.** At thumbnail size check shape contrast and gaze. At full size inspect seams, hand contact, line joins and clipping. Recompose for portrait around the input target. Cache only truly static layers. Keep independent editable paths, or use authorized layered art or sprite frames.

For Canvas, call `mascotKit(ctx,{ink,line})` inside createGame to include the optional drawing helper. It provides `part(x,y,angle,sx,sy,draw)` for nested poses, `clip(path,draw)`, `shade(y0,y1,...colors)`, `paint(path,fill,stroke,width)`, `oval`, `star` and `eye(x,y,radius,{open,lookX,lookY,tilt,ratio,iris,lashes,side,squint})`. Angles are radians. Gaze is normalized to −1…1, aperture to 0…1. Author hair, hands, limbs and clothing in the project. Use [feedback timing](play.md#game-juice) to drive them.

## Choose the lowest-cost tool for the need

|Need|Method|Review|
|---|---|---|
|Rotating vehicle, collectible, building|Author a volume recipe or carve four views below|Inspect front, back, sides and diagonals. Preserve one asymmetrical cue|
|Character movement|Block contact, passing and extreme poses with a common foot anchor. Export a timed strip|Watch feet against a fixed guide and pause at loop seam|
|Particles and hits|Use a short anticipation, a strong contact and a fading tail. Use flat frames below|Check whether the player can still see hazards|
|Terrain|Design matching edges and corners, test a repeated 3 × 3 patch and rotated adjacency|Review seams and unintended repeated landmarks|
|Scenery|Separate far sky, terrain and foreground. Use slower drift and lower contrast at distance|Check at phone size with UI and actors on top|
|Interface|Draw default, pressed and unavailable states at target size. Keep text live, outside the image|Verify long labels, touch bounds and non-colour feedback|
|Full 3D or painted keyframes|Use the host's available authorized art tools, then export usable files|Do not claim rendering or send references to another provider without access and consent|

## Pixel renderer (optional)

With the repo installed via npm ci, call node "<skill directory>/scripts/art.mjs" recipe.json new-output. If only the Skill folder was installed, the renderer needs ply2d 0.1.1 resolvable from scripts/art.mjs. Use the complete repo for reproducibility. Local trusted files only. Paths are relative to the recipe. No paid model is required. The agent designs each recipe, the renderer turns it into assets.

Choose **one** input:

1. Volume. Integer axes x across, y along, z up. The coordinate origin is zero. Dimensions 1–128 each. Shapes paint over previous shapes. Box endpoints are inclusive. Sphere uses center and radius, cylinder uses center x/y, low z, high z, radius. Keep every part inside the volume. Pick a strong silhouette, then add one readable highlight and a directional cue.

       {"size":[13,13,20],"directions":16,"shapes":[
         ["cylinder","#246466",6,6,0,3,6],
         ["box","#fb7147",4,4,4,8,8,13],
         ["sphere","#ffd56c",6,6,15,3],
         ["box","#fffcdd",4,6,14,5,8,16]]}

2. Four tightly aligned transparent PNGs with the same pixel scale, no floor, shadow or perspective. Top points down, side points left. Top W×L, side L×H, front and back W×H. Each dimension ≤128. Inspect shared widths, transparent negative spaces and the top footprint. Carving recovers a silhouette hull. Hidden cavities require manual modeling. Supply {"views":{"top":"top.png","side":"side.png","front":"front.png","back":"back.png"}}.
3. An existing horizontal PNG strip with ground slice first, e.g. {"file":"tower.png","slices":12}. Local OBJ, GLB, VOX and Aseprite imports also route through ply2d. These are optional, unverified with real production files. Use small self-contained models.
4. Pixel rows. Dot is transparent. Equal frame sizes, 1–64 frames, each ≤256 × 256. Default timing 120 ms per frame. A zero-based anchor keeps the pivot stable, in pixels from the top left.

       {"palette":{"x":"#ff7143"},"frames":[["...",".x.","..."],[".x.","xxx",".x."]],"ms":[90,170],"anchor":[1,1]}

5. Existing equal-sized transparent PNG frames. Keep the same canvas, pose origin and margins. Use {"images":["idle.png","blink.png"],"ms":[700,90]}.

## Delivery

View preview.html, drag through the frames, and check sheet.png at game size. Read sprite.json for dimensions, anchor, timing, alpha bounds and edgeContactFrames (zero-based). Edge contact may be intended for tiles, but inspect it for props. Crop or redesign and rerun when necessary. Confirm the exported PNG decodes and is drawn in the game. For rotations also keep slices.png, a colour strip for later regeneration. Only the needed sprites enter the build. Tell the creator which files were generated and what remains untested.
