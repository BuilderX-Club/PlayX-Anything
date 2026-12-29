# PlayX Studio · 本地改编工作台

[Download the standalone Studio / 下载单文件工作台](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html) · [Roadmap](../ROADMAP.md#studio) · [Contribute](../CONTRIBUTING.md)

PlayX Studio is an optional local editor for three playable examples. Pick a template, adjust the rules and look, compare the original, then keep a project file or export an offline HTML game. Studio and the style library support English and Simplified Chinese. Open with #en or #zh, or use the language button. Changing the interface preserves the draft and the separate game language. The games have English and Chinese controls. No account, server or paid inference is required.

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

作品名称改变浏览器标题。游戏内已有的角色、关卡和品牌字样由样例源码控制。工作台导入 PlayX 模板项目、骨骼 JSON 与 PCM WAV，不执行来历不明的项目脚本。导出游戏与平台上传相互独立。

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

<a id="media"></a>
## 动作与音效 · Motion and sound

先选事件，再试听并试玩。同一段动作既能在 Studio 里用作过关反馈，也能交给 Agent 做成一款新游戏的主角。

| 事件 | Solar Grind | Orbit Diner | 换乘潮 |
|---|---|---|---|
| action | 出发、起跳、翻板、滑铲 | — | 选择闸机 |
| success | 通过障碍 | 满足订单 | 通关 |
| miss | 撞上障碍 | 上错菜 | 拥堵 |

在「动作与音效」选择机械风筝和掠过声，点预览，进入游戏触发同一个动作。可单独换动作、调节音量或清除此事件。默认使用游戏原来的反馈。声音只在手势后开启。导入动作后从下拉框选择片段，切换事件后若要选同一源文件的其他片段，请重新导入。项目保存选中的采样结果。原始骨骼文件和 WAV 请另存。带素材的任务单省略媒体数据，请把项目 JSON 一起交给 Agent。

### Build an original game using the same assets

Use Node 22+ from this checkout. All destinations must be new. These commands work offline with the included sounds.

```sh
node cli.js starter media empty.json
node cli.js bind empty.json fly.json action --rig studio/kite.json --clip soar --wav studio/wing.wav --volume 45
node cli.js bind fly.json mail.json success --wav studio/pop.wav
node cli.js perform mail.json examples/kite.js kite.html
node cli.js check kite.html
```

Open kite.html, hold Space or touch to climb, release to glide, collect mail. The source in [examples/kite.js](../examples/kite.js) shows a looping actor and two independent audio events. Use [the offline test plan](../examples/kite-offline.json) for release checks.

- Studio project `playx/1` supports the events in the table. Use `starter grind`, `bind`, then `remix` to edit it. `perform` can also reuse its media in your own Canvas source.
- CLI media bank `playx/media/1` supports custom keys such as double-jump or door-open. Use lowercase ASCII names starting with a letter, up to 40 letters, digits, underscores or hyphens. This format has no template, and cannot be opened as a Studio game.
- In your trusted createGame(api) source use `api.actor(event, seconds, x, y, radius, loop)` in draw, and `api.sound(event)` on the transition. For a short overlay with fallback oscillator call `api.cue(350, 150, 80, event, x, y)` instead. Bindings travel in the player, never the authoring engine. Prefer a non-audio success or error cue too.
- [Rigby2D](https://github.com/jaisurya-dev-art/rigby2d) JS core samples local bone transforms at 30 fps. Input is skeleton JSON with a skeleton header, ordered bones and animation bone timelines. Up to 64 bones and 4 seconds per clip, 1 MB input. The [example](kite.json) shows the optional PlayX extension playxParts, a draw-ordered list of bone name, six-digit hex color and flat XY polygon coordinates in local Y-up space. Up to 128 polygons, 64 vertices each. Unstyled bones draw as guides. IK and deform timelines are evaluated by Rigby2D at authoring time. Flat-tinted mesh triangles are baked behind vector parts, limited to 256 triangles per frame within the same total budget. No texture atlas or source editor is embedded in a game. Keep the .rigby source separately.
- WAV input accepts mono or stereo PCM, 16/24-bit, 8–96 kHz, up to 4 seconds and 2.4 MB. The player uses embedded mono 22.05 kHz signed PCM. Total normalized bindings are capped at 1.2 million JSON characters. Save to disk if storage is full.

### Optional Earshot synthesis

The browser includes two starter effects and accepts WAVs. Generating a new sound from words uses the local [Leonxlnx Earshot](https://github.com/Leonxlnx/earshot) command. Install separately in an isolated environment with Python 3.10+ and Git. Use the pinned repository to avoid similarly named packages. This installation needs network access. Playback does not.

```sh
uv venv --python 3.12 .cache/earshot
uv pip install --python .cache/earshot/bin/python "git+https://github.com/Leonxlnx/earshot.git@613c86743cc912c1dbbbf7a8c54ac472184b5b05"
export PLAYX_EARSHOT="$PWD/.cache/earshot/bin/earshot"
node cli.js sound "a quick airy whoosh" air.wav 37
node cli.js sound "a soft bubble pop" pop.wav 21
```

The two prompts and seeds above produced studio/wing.wav and studio/pop.wav. The adapter uses local make in mono mode. It does not run recording search or speech synthesis. Check which words matched, audition the result and keep the approved WAV with your source. On Windows set PLAYX_EARSHOT to the absolute path of Scripts/earshot.exe.

<a id="connections"></a>
## 可选制作工具与 MCP

单文件 Studio 和玩家包都不需要下列服务。仓库的 `node cli.js styles` 可以查制作说明，`node cli.js stylebook gallery.html` 生成带实机图的[本地风格库](../docs/art-direction.md)。工作台会把参考方向和选中的事件保存到项目。美术要求进入 Agent 任务单，不写进玩家包。

### Rigby2D

本机使用独立的上游编辑器。将 PLAYX_RIGBY 指向已安装依赖的 [Rigby2D 0.6.2 工作区](https://github.com/jaisurya-dev-art/rigby2d/tree/60bbd6a070858fc81e3883ea8d541e40a32a5591)。在该工作区按上游说明安装依赖。回到 PlayX 项目运行以下命令。

```sh
node cli.js editor 14321
```

进入终端所示的本机地址，打开自有工程或导入 studio/lantern.json。动画工具在独立页面操作。保留 .rigby 源工程，导出骨骼 JSON 后在 Studio 导入。也可在工作台选「悬灯」直接检查两节 IK 和网格飘带。部分编辑器扩展及示例可能需要下载。PlayX 不分发上游编辑器和示例角色。已测试本机编辑器启动、JSON 采样、矢量骨骼与纯色网格，尚未验证图集还原、所有第三方文件及编辑器全套功能。

### Earshot

以下命令用于新的本地环境。选择自己的 Python 路径。安装和首次获取听感模型需要联网，按上游估计模型占用约 2.2 GB。执行 listen 时要求本地权重。不要在玩家端安装这些依赖。

```sh
uv venv --python 3.12 .cache/audio
uv pip install --python .cache/audio/bin/python 'earshot[measure,listen,mcp] @ git+https://github.com/Leonxlnx/earshot.git@613c86743cc912c1dbbbf7a8c54ac472184b5b05'
export PLAYX_PYTHON="$PWD/.cache/audio/bin/python"
export PLAYX_EARSHOT="$PWD/.cache/audio/bin/earshot"
export EARSHOT_HOME="$PWD/.cache/audio/models"
"$PLAYX_EARSHOT" doctor --fetch
node cli.js listen studio/wing.wav
node cli.js listen studio/wing.wav 'airy whoosh'
```

第一条分析用于查看响度、峰值、削波和起音。第二条用于检查文字与听感的匹配。实际混音仍需在游戏中试听，特别是连续和重叠触发时。

### MCP 可选接入

```sh
node cli.js mcp-config /absolute/path/to/saved-projects
node cli.js mcp-config /absolute/path/to/saved-projects --upstream
```

命令只打印配置，不会注册客户端。默认使用本地 Python MCP SDK 2.x，仅读取指定文件夹顶层已保存的 .playx.json 项目。find_styles 查风格，inspect_project 查看选中事件及素材摘要，preview_volume 预览修改前后的数值，不会写盘。重新保存后才会看到最新选择。浏览器中未保存内容不会传输。

加 --upstream 之前先设置 PLAYX_RIGBY、PLAYX_PYTHON 和 PLAYX_EARSHOT。上游 [Rigby2D MCP](https://rigby2d.com/docs/mcp.html) 可读写指定项目文件并支持脚本， [Earshot MCP](https://github.com/Leonxlnx/earshot) 有独立的文件及模型能力。PlayX 的只读范围不适用于这两个服务。只在自己信任的环境下按需启用。测试覆盖三个服务的 stdio 初始化和工具枚举，以及 PlayX 的三个工具调用。
