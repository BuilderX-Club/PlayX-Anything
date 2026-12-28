# PlayX Studio · 本地改编工作台

[Download the standalone Studio / 下载单文件工作台](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html) · [Roadmap](../ROADMAP.md#studio) · [Contribute](../CONTRIBUTING.md)

PlayX Studio is an optional local editor for three playable examples. Pick a template, adjust the rules and look, compare the original, then keep a project file or export an offline HTML game. The editor UI is currently in Chinese. The games have English and Chinese controls. No account, server or paid inference is required.

## 第一次改编

1. 在浏览器打开下载的 index.html。选一款样例，直接点击中间画面试玩。
2. 比如选择《换乘潮》，把“额外排队空间”从 0 改为 2。每次改动玩法或画风都会重新开局。切到“原作”再尝试同一组选择，比较什么时候会堵站。
3. 选“保存一个版本”记下当前参数，再尝试新的方向。每个模板有一份独立草稿，最多保留 10 个版本。恢复时会先备份当前草稿。版本记录不包含游戏进行中的局面。
4. 用“保存项目”带走当前的 .playx.json 文件。换设备后可以重新打开。浏览器可能限制本地文件存储，清理缓存或移动文件前请主动保存。
5. 想让 Agent 接着改时，在说明框里写下目标，选“导出 Agent 任务单”，检查后自行交给 Agent。任务单含备注，不会自动发送。需要新规则时让 Agent 修改独立的源码副本。
6. “导出游戏”始终导出我的草稿。该 HTML 不含编辑器、版本历史或私有说明，可以直接打开。要提交活动，请另行测试玩家文件。

| 模板 | 可调整的玩法 | 画面 |
|---|---|---|
| Solar Grind | 障碍间隔 85–135%，可承受失误 1–3 次 | 两种孔版印刷配色 |
| Orbit Diner | 起始班次 1–4、原有盘数外再加 0–2 盘 | 薄荷或紫色餐厅，需 WebGL 2 |
| 换乘潮 | 初始时段 1–3、额外排队空间 0–4 人 | 午后或夜间，末班始终入夜 |

作品名称改变浏览器标题。游戏内已有的角色、关卡和品牌字样由样例源码控制。首版只导入 PlayX 工程参数，不执行来历不明的项目脚本。导出游戏与平台上传相互独立。

## Use with a coding agent

From the checkout with Node 22+:

```sh
node cli.js studio my-studio.html
node cli.js starter grind my.playx.json
node cli.js remix my.playx.json my-game.html
node cli.js check my-game.html
```

Use a fresh path for each output. The CLI does not invoke a model. To work on a new mechanic, ask your coding agent to edit a separate copy of the mapped source. The three template IDs are grind, diner and rush. A project contains no executable code. The CLI validates it against the same catalog and renders the same player bytes as the browser.

```json
{
  "format": "playx/1",
  "template": "grind",
  "revision": 1,
  "title": "Night session",
  "look": "dusk",
  "settings": { "lang": "en", "interval": 110, "lives": 2 },
  "brief": "Keep the jump timing forgiving."
}
```

Revisions identify a template's parameter contract. Unknown versions and unknown settings fail before changing the draft. Keep the same PlayX release alongside a project if you need byte-for-byte reproducibility across machines. A future template migration needs an explicit fixture and previous-version reader.

## Contribute a template / 新增模板

- Open a [proposal](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-01%20Template%20proposal) with the original premise, source rights, a first move and the tradeoff that changes when a parameter moves. Check for an existing proposal first.
- Put the game in examples/ID.js. Use createGame with settings = {} and look. Defaults must still produce a playable standalone game outside Studio. Keep all generated output offline. Use a real preview of your game at docs/images/COVER.png.
- Add one record to [catalog.json](catalog.json). Provide an id, version, cover, name, type, tip, language, two look tuples and controls. Each look is [id, label, color, color]. Each integer control is [key, label, min, max, step, default, unit]. Explain the range and test both extremes. Do not add an editor-only fork of the game.
- Add the source to package.json files for CLI exports. When npm packaging, include any additional runtime dependencies and their notices. No arbitrary remote scripts. A change to a template's settings must address older drafts.
- Run npm ci, npm run build, npm test and npm run studio:test in a trusted checkout. Browser tests require Chrome. Follow local launch conventions. Include both screen sizes, one valid project round trip, a rejected import, a change to an actual game outcome and an offline plan for the exported game.
- Commit the sources and regenerated index.html. Do not hand-edit the built HTML. Use the source review for code and the playable build for experience review.

## What stays separate

[project.js](project.js) is the shared data contract. [build.js](build.js) packages the local resources and supports the CLI. [client.js](client.js) handles draft and version state. [shell.html](shell.html) is the editor layout. The sandboxed preview loads a bundled game. The HTML exported to players contains only that template, its public settings and the runtime license. It does not contain a preview iframe.
