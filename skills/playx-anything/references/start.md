# TypeScript starter

`playx` means `node "$S/scripts/tools.mjs"` run from the creator workspace. If the tools are not installed, run it once with `setup <trusted-local-tgz-or-https-url> <verified-sha256>`, never inside S. With no matching compiler, say so and use the JS builders in [build.md](build.md).

    playx create story
    playx build story/game.ts preview.html
    playx verify story/game.ts --quick
    playx verify story/game.ts --full
    playx release story/game.ts release-v1

create writes a blank **Phaser 4** scene. First replace only its rule in game.ts, about 100 lines with plain shapes, and run --quick: the wait is what you write before that. Then add levels, art, sound and the replay in offline.json. Use --full once before release.

`playx <command> --help` is the reference, not the source: files under create, limits and shared modules under build, replay steps under plan. S/starter is only the Canvas template.

**Scene API.** Use only Phaser's input, clock, sound and Arcade Physics. Write short status to #state. `import hero from "./hero.png"`, then `this.load.image("hero", hero)` in preload; WAV, MP3 and WOFF2 import too. No URLs, Matter or World3D. For an unfamiliar API run `playx phaser read <topic>`. Before making art or sound, run `playx assets <folder>`.
