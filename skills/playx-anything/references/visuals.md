# Choose space and art separately

Keep the creator's two decisions distinct. What movement is possible? How should that world feel? A fixed board can look like painted paper, a comic, a clay miniature or a technical drawing. A perspective game can have pixel shading. Never default to a pixel sprite just because a local tool exists.

## Reuse an art direction

Search ../assets/styles.json by camera, space, medium and tags. Resolve a project artDirection ID into the full card, including motion and acceptance checks. In a checkout use `node cli.js styles pixel forest` or `node cli.js stylebook review.html`. A card guides production. It does not reskin a finished game.

For a visual reference record observable traits at the scale of play. Separate camera and sprite density, silhouettes and values, environment layers, effect priority, animation anchors and UI. Build a new scene with original materials. Compare identical action states at desktop and touch sizes. Check still, anticipation, impact and recovery. Record what did not survive scaling. Use a new card when the visual construction or readability rules change. Keep palette-only variants under their parent direction.

Use [the Blender workflow](blender.md) if the decision hinges on a 3D silhouette, material, hinge, camera path or repeated scene. Establish a world-space control and a fixed player-space shot before comparison.

## Spatial contract

|Player's main decision|Implementation|Proof to show|
|---|---|---|
|Read a silhouette, arrange cards or time an input on a plane|2D Canvas paths, gradients, curves, cut-paper silhouettes or authored raster layers|Check at small and large widths. Preserve sharp edges for vector art and use smoothing appropriate for the actual source.|
|Read a board, overlap or elevation, but move on a plane or lane|2.5D fixed orthographic projection with meshes, or explicit layers and depth ordering. Keep the simulated movement constraint separate.|Move behind and in front of a landmark. Check the same lane remains reachable.|
|Judge depth, fly over an obstacle, look around or steer in depth|3D perspective camera, world coordinates, geometry, depth buffer, lighting and world-space interactions|Demonstrate a different result at the same X and Z but different altitude, or prove a camera-dependent action. Orbiting an image alone does not count.|

Do not ask users about rendering engines. Match their existing engine. For small offline games, start with the paths above. To make a runnable spatial prototype from the standalone Skill, run:

    node "<skill folder>/scripts/flight.mjs" my-new-flight.html

This creates a self-contained original game from [mesh helper](../assets/miniature.js), [loop](../assets/flight.js) and [layout](../assets/flight.html). No npm install is needed for this command. Use this as a reference, not a mandatory genre. For a different world, use the mesh helper alone. It takes a fresh WebGL 2 canvas and returns null when unavailable. Use solid(x, y, z, width, height, depth, sixDigitHexWithoutHash, sides, topScale, yaw) for boxes or tapered solids. The y value is the base. Bake static geometry once. Submit a Float32Array with draw and a camera containing yaw, tilt (radians), target [x,y,z], halfHeight and perspective distance (omit for orthographic). X is right, Y up and positive Z faces the camera. The helper assumes a small scene about 10 units across. It does not load meshes, provide skinned characters or implement a physics world.

## Design a pair of visual proofs

Start with the same input and objective. Hold the game state constant and vary shape, composition, camera, material, light and typography. Ask which direction the creator wants to develop. Offer a hybrid constrained to one visual hierarchy. Respect an already selected look.

- **Editorial / cut paper**. Curved silhouettes, flat graphic shapes, overlapping color planes, restrained parallax. Check that the navigable plane cannot be confused with decoration.
- **Illustrated / ink**. Group forms by value. Keep negative space around actors and hand-drawn contours. Use original illustrations or authorized layers when available.
- **Miniature / clay**. Consistent scale, simplified mesh profiles, broad color blocks, small landmarks and planted contact shadows. Avoid artificial texture noise.
- **Comic / cel**. Separate foreground and terrain with line weight. Quantize diffuse values and test shadow readability.
- **Neon / abstract**. Use glow around events, keep collision silhouettes precise. Avoid flashes. Provide reduced motion.
- **Pixel**. Opt into [sprite recipes](art.md) when a grid, palette or turntable helps. Pixel styling is independent of movement dimensions.

For painted animation, photorealistic environments or complex rigs, explicitly check authorized tools and source availability before making claims. Record live 3D and pre-rendered imagery separately.

## Improve a specific moment

Use [visual diagnosis and matched evidence](visual-polish.md) to convert a reference into hypotheses about form, contact, surface, depth, motion and camera treatment. Name the cue that should survive a simpler rendering tier. A useful change for a wet reflective street can obscure a tiny projectile or a puzzle target. Keep the effect's purpose and adapt the implementation to the medium.

## Run a check

Test mobile touch and desktop input, a transition, reset, camera extremes, depth order, reachability and a missing WebGL context. Offer a deliberate 2D alternative if the same interaction survives. Otherwise report the graphics requirement before starting. Keep visual variants on one shared simulation. Only bundle the needed assets in a production export. Static file checks do not establish device or platform compatibility.

For a character-led game, use the [commercial cartoon guide](art.md#commercial-cartoon-illustration) for poses and [game juice](play.md#game-juice) for timing. Prefer a reaction at the point of action to additional camera movement.

## Production tools

Choose based on what the player must notice. Use these from an authored createGame function in [the canvas builder](build.md). Calling inkStudio(...) or toonStage(...) by that literal name includes only the corresponding local helpers. No server, font download or external assets are required. Use imaginative subjects and rules of your own. A technique is not a game template.

### High contrast / ordered dither

Use two values plus one semantic signal color. Define the paper, ink, sunlit edge, mid-tone, contact shadow, and the one decision that receives color. Work at logical resolution and anchor textured areas to their objects. Broad value groups should be legible when the screenshot is reduced to 240 px. Try hiding the accent as a final test. Shape and contrast must still identify the interactive objects.

    const press = inkStudio(ctx, {paper:'#fff4d4', ink:'#17101d'})
    const distance = press.dither(.25, 2)
    const shade = press.dither(.68, 2)
    const detail = press.dither(.5, 1, '#17101d', null)

Coverage uses an ordered 4 × 4 threshold matrix. The second argument is logical cell size. Use the resulting patterns as fillStyle. Keep active silhouettes and text on solid plates. Separate repeating detail from moving objects. Do not quantize a complete screen as a last step. Check for moiré, thin lines and unreadable type at both viewport sizes.

### Risograph / illustrated motion

Assign a separate job to each ink. Pick one deep key color, two competing action colors, a high-value highlight and unprinted paper. Build a recognizable foreground silhouette, a second plane of reacting characters and a cached environmental plate. Use body posture, not costume alone, to distinguish actions. For illustrated sprites, use original art or supplied references, keep a frame and palette ledger, and preserve one anchor across states. For drawn rigs, pose extremities separately and keep contact points planted.

    const p = inkStudio(ctx, {seed:33, ink:'#27183c', paper:'#fff4d4'})
    const back = p.plate('back', 960, 600, (g,w,h)=>{ /* paint only static scenery */ })
    ctx.drawImage(back,0,0)
    p.print('M10 50L90 5L88 88Z','#ef5480',{
      under:'#fed443', register:[3,-2], screen:p.dots('#261b4855',7,1.4)
    })
    const motionName = p.pose([[90,'prepare'],[170,'rise'],[140,'land']],elapsedSeconds)
    p.print(p.burst(200,140,58,40), '#fed443')
    p.grain(0,0,960,600,.14)

Use unique plate keys for each layout and palette. Call clear() after changing colors. The third pose parameter enables loops. Combine timed poses with real feedback states. Keep grain behind HUD text. Include reduced motion and verify a success and a failure on the same time axis. Audio must not be the sole cue.

### Toon stage / ensemble performance

Use for a room, ensemble or shared board where multiple characters must remain readable. Build broad silhouettes and flat volumes first. Make each actor recognizable without text. Show at least neutral, success and setback poses with distinct brows, hands, timing or stance. Stage the consequence before switching to results.

    const set = toonStage(960,540,{outline:'#241638',weight:1.4,strength:.92,background:'#ffc970'})
    set.solid(0,-.1,0,10,.1,8,'da8a54')
    const room = set.bake()
    // On each draw:
    const cam = {yaw:.2,tilt:.33,target:[0,1,0],halfHeight:3.4,distance:17}
    const bob = set.reaction(time,secondsSinceAction,mood,actorPhase,reducedMotion)
    set.ball(0,1+bob,0,.6,.8,.6,'ff915c',12)
    ctx.drawImage(set.draw(cam,room),0,0,960,540)
    const tags = set.labels([[0,2+bob,0]],cam,{width:960,scale:1,x:0,y:0,gap:8},[125])

This helper uses WebGL 2, stepped lighting, a color and depth pass, and depth-edge ink. Weight is a sampling distance in framebuffer pixels. Solid and ball use six hex digits without #. Ball dimensions are radii. Bake static objects once. Dynamic geometry is consumed by draw(). Reaction mood is negative, zero or positive. The returned label center accounts for neighbors. Draw a tail to the original projected x/y. Use the real viewport offset and scale; shorten text or reduce label count before a row cannot fit. Review in portrait as well as landscape. Provide a readable fallback when WebGL 2 is absent. For complex custom assets use the separate mesh recipe and GLB workflow.

### Acceptance

Show a still and a real input sequence. Judge foreground separation, one purposeful motion, two distinct reactions, the consequence of a bad action and how to retry. Check English and Chinese for overflow, verify touch regions after resizing, and rerun offline on the delivered archive. Distinguish an automated path from a human judgement of clarity or fun.

## Directing a performance without a fixed cast

Call `directionKit(motion)` from createGame. The canvas builder includes [direction.js](../assets/direction.js) only when used. Here motion is the host's reduced-motion preference. Design the performance around the player's inputs, not around any sample's characters.

- Mark a silhouette at rest, anticipation, contact, follow-through and recovery. Keep a planted hand or foot fixed. At least one small secondary detail should lag the body. Offset crowd reactions by character, and have each react to what actually happened to them.
- Use `track(elapsedSeconds, [[0,0],[.1,-3],[.26,12],[.5,0]], 0)` for a continuous offset. Keep times increasing. The final parameter is the still value for reduced motion. Show feedback through shape and text even when animation is disabled.
- Use `bend([hipX,hipY],[footX,footY],upper,lower,side)` to place a joint between two target points. Switch side between +1 and -1 to reverse the bend. Keep target separation within the lengths. This is a two-segment 2D placement helper, not a full skeleton.
- Separate physical state, pose time and interface time. When the player acts, let the world react first. A result screen should never hide the moment that explained the outcome. Watch a real frame sequence, not just the opening artwork.
- Plan detail by scale. Check one large story landmark, medium repeated features, and a small set of asymmetric details up close. At phone size remove noise competing with the primary signal. Cache the still artwork and inspect the live composite against the reference pose.
