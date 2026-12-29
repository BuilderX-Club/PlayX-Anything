# Art direction and asset production

Choose the [dimension and style](visuals.md) first. For a game or standalone asset, infer the camera, display size, animation purpose, palette, silhouette, ground contact and interaction state. Ask only what would change the direction. Offer two small visual proofs if taste is undecided. Work at intended scale before producing a set. A rejected draft should change the recipe, not overwrite an accepted file.

For editable models and environments, use the [Blender workflow](blender.md) to compare the simplest working geometry and a detailed version through a common camera. Keep source, play representation and review lights independent.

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
