# TypeScript starter

`playx` means `node "$S/scripts/tools.mjs"` run from the creator workspace. If the tools are not installed, run it once with `setup <trusted-local-tgz-or-https-url> <verified-sha256>`, never inside S. With no matching compiler, say so and use the JS builders in [build.md](build.md).

    playx create story
    playx build story/game.ts preview.html
    playx verify story/game.ts --quick
    playx verify story/game.ts --full
    playx release story/game.ts release-v1

create writes a blank **Phaser 4** scene. Replace the rule in game.ts, then the replay in offline.json. Use --quick while editing and --full once before release. A failure prints step, last input, expected and actual.

`playx <command> --help` is the full reference: files under create, bundling limits and shared modules under build, replay steps under plan. Look there, not in the source. S/starter is only the Canvas template.

**Scene API.** Use only Phaser's input, clock, sound and Arcade Physics. Write short status to #state. `import hero from "./hero.png"`, then `this.load.image("hero", hero)` in preload; WAV works the same way. No URLs, Matter or World3D. For an unfamiliar API run `playx phaser read <topic>`. Before making art or sound, run `playx assets <folder>`.
