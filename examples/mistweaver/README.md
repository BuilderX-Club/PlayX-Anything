# 雾海织星 · Mistweaver

[下载游戏 / Download HTML](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html) · [游戏源码 / Game source](game.js) · [验收脚本 / Test plan](offline.json)

![Mistweaver in action](../../docs/images/mistweaver.gif)

在浏览器里直接打开下载的文件。首页和暂停页可切换中英文。先点首页下方的署名，再点「点亮星灯」。守灯人自动攻击最近的敌人。连续施放同一个法术六次，抄咒者会学会它，并获得 65% 的同招抗性。红圈标出抄咒者和敌方弹道。

Open the downloaded HTML in a browser. Select English or Chinese on the home or pause screen. The arcade language takes precedence when opening a game. Standalone copies use the saved preference, then the browser language. Choose your signature at the bottom of the home screen, then press Enter. Attacks are automatic. After six consecutive casts, an enemy copies your spell and resists 65% of its damage. Switch to a different spell to break through.

| 输入 / Input | 操作 / Action |
|---|---|
| WASD / ↑↓←→ / 拖动 | 移动 / Move |
| Space / 闪避 | 沿当前方向闪避 / Dash |
| E / 点击符文 | 暂停编织，确认后装备 / Pause and edit a spell |
| Q / 换咒 | 切换甲乙两套法术 / Swap loadouts |
| B / 星谱 | 查阅、分享、导入法术 / Open the spellbook |
| P / Esc | 暂停、返回 / Pause or go back |
| L | 切换简体中文和英语 / Switch languages |
| M | 切换声音 / Toggle sound |
| R | 结束本局，返回首页 / End the run and return home |

每层任选一个符文。元素决定灼烧、减速、连锁或牵引。形态决定单发、扇形、环射或陨落。附咒提供裂变、穿透、回响或汲取。清场后挑一件遗物，每五潮有一个首领。战败会重置本局遗物，星谱和最远潮次保存在本机。

Pick one element, shape and modifier for 64 combinations. Clear a wave to choose a relic. Bosses arrive every fifth wave. Your spellbook and best wave use browser storage, which can vary by browser, file location and private mode. For a persistent copy, save and reopen the same HTML. Spell codes carry the discoverer's name. Existing local entries win on import. There is no global registry.

## Build and verify

From the repository root with Node 22+ and the project dependencies installed, run the following commands. Browser verification requires Chrome.

```sh
npm ci
node examples/mistweaver/build.js
node cli.js check examples/mistweaver/index.html
node cli.js release examples/mistweaver/index.html out/mist-check examples/mistweaver/offline.json
```

Use a fresh output directory for each release check. Run `npm run build` to refresh the arcade as well. The playable file is an independent Canvas project, separate from the three Studio remix templates.

[build.js](build.js) reads the garden-pixel and moon-pixel cards from the [style library](../../skills/playx-anything/assets/styles.json). It takes the grid dimensions and color palettes, binds six local sound effects and embeds the PlayX runtime. No model, network, generator or Python installation is required to rebuild or play it.

The effects were synthesized with local Earshot 1.0.0 in mono, seed 47. In filename order, book uses “page turn”, cast uses “short magic whoosh”, hit uses “soft button click”, hurt uses “a heavy punch”, storm uses “electric zap”, and win uses “crystal sparkle”. No third-party game sprites or soundtrack are included. See the [art study](../../docs/art-direction.md) and [repository notice](../../NOTICE.md).
