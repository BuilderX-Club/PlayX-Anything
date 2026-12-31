# Phaser 4.3.0 in PlayX

For a specific Phaser API question or compatibility issue. S is the installed Skill directory. The shipped 2D build uses the Arcade Physics entry with World3D removed. Keep one clock and one input owner. Use local TS asset imports. See [build](build.md) and [production](production.md) for the actual starter, gallery, Forge events and sound.

## Read only what affects this task

- Run `node "$S/scripts/phaser.mjs" route "camera follow touch drag"` or `playx phaser route "横版跳跃 镜头跟随 触屏 发光"`. Use short non-private task terms. The independent reader requires Node only. Results include the core and up to five related cards. Remaining matches are in also. Skip irrelevant suggestions.
- Use [core](phaser/phaser4-core.md#the-rules) for lifecycle or version questions only. Read the appropriate card's reference path under S, or `playx phaser read cameras "Screen and world"`. Run `playx phaser list` for the complete inventory. The [rendering appendix](phaser/rendering-tables.md) is available for custom GPU work. The vendored upstream examples are API documentation. Resolve source paths against Phaser's tree. PlayX build and permission constraints still apply.
- In the matching CLI run `playx phaser audit game.ts` before shipping a Phaser change. Review the reported locations, then run the actual [sealed replay](quality.md). Audit uses TypeScript definitions and direct API references. A review warning needs judgment. Failed typing or excluded API hits give nonzero audit status. This does not certify dynamic JS, devices or visual quality. Standalone readers do not compile TypeScript.

## Compatibility first

| Profile | Use |
|---|---|
| core | General 2D topics. Check individual renderer limitations inside each guide. |
| adapt | Use PlayX asset, timing, input and audio ownership rules over generic snippets. |
| webgl | Guard the renderer and design readable Canvas artwork or controls for essential states. |
| reference | Migration or release information. Follow up with a feature-specific topic. |
| excluded | Matter and World3D are upstream references only. Type declarations include both. Do not import them into this build. |

Never copy CDN or relative loader paths into a sealed single-file product. The Phaser loader HTTP path has been removed. Prefer embedded PNG/WebP/SVG/JPEG/WAV imports. A WebGL mask needs a different fallback from a Canvas geometry mask. Test actual controls after Scene restart. Release external listeners during SHUTDOWN. Do not advance game logic from a decorative tween. PlayX controls RAF; Phaser 4.3 TweenManager uses wall time. For reproducible contact and capture, advance critical transitions from the authoritative delta and compare equal ticks at different wall delays.

## Typical routes

- Jump and land: physics-arcade, input-keyboard-mouse-touch, cameras, animations. Verify ledge hits, fall, reset and interrupted holds.
- Serve a dish or move a puzzle token: sprites-and-images, time-and-timers, tweens, scale-and-responsive. Verify contact, replay pace, tap and undo.
- Rain, neon or fog: particles, lighting, filters-and-postfx, masks-and-stencils. Check visibility without effects and under reduced motion. Consider custom-rendering only after profiling.
- Old examples: v3-to-v4-migration, v4-new-features. Check preFX, setPipeline, tint and mask behavior before adding plugins.

[Upstream MIT notice](phaser/LICENSE.txt) · [Version and checksums](phaser/index.json)
