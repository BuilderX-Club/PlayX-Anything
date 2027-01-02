# Install PlayX-Anything · 安装与验证

[English README](../README.md) · [中文首页](../README.zh-CN.md) · [Skill](../skills/playx-anything/SKILL.md)

## Quick start · 快速开始

Use Node.js 22.20+ and npm in the project folder. Choose your coding agent and confirm the project location when prompted. Reopen your workspace after installation. On the first new game the agent also installs the [PlayX tools](#tools).

使用 Node.js 22.20 或更高版本和 npm。在项目目录运行命令，按提示选择客户端，确认安装到当前项目，随后重新打开工作区。做第一个游戏时，Agent 会再安装一次[完整工具](#tools)。

```sh
npx skills add BuilderX-Club/PlayX-Anything
```

This uses the [Vercel skills CLI](https://github.com/vercel-labs/skills). Keep using the same installer for updates. The PlayX CLI below is an alternative for managing host directories. Do not mix them in one destination.

使用同一种安装工具管理后续更新。下面的 PlayX 安装器适合自行指定客户端目录，已用上面的命令安装时可跳过。

[Creator guide](guide.md) · [创作指南](guide.zh-CN.md)

## Alternative installer · 可选安装方式

Open a terminal in an existing game workspace. The command uses Node.js 22+ and npm. The first download uses the network. The exported games run locally. The coding agent still uses whatever model access you configure separately.

请在**打算制作游戏的工作区**运行下面的命令。第一次下载需要联网。编程 Agent 负责理解提示词，安装器不会修改模型设置、启动付费会话或上传游戏。

```sh
npx --yes --package=https://github.com/BuilderX-Club/PlayX-Anything/releases/download/v0.1.1/playx-anything-0.1.1.tgz playx init --all
```

For one host, replace `--all` with `--agent codex`, `--agent claude`, or an ID below. Use `--agent codex,claude` for several. Omit both to install only under `.agents/skills`. Reopen the workspace. If a host asks about workspace trust, review the files before enabling them.

只装一个客户端可将末尾的 `--all` 换成 `--agent codex` 或 `--agent claude`。日常只用一种 Agent 时优先选单个目录，避免某些版本同时发现兼容目录里的相同 Skill。重新打开工作区后，在 Agent 中输入下列提示。

> Use playx-anything. Turn a three-minute lunch break into a game. Pitch three different ways to play before writing code.

> 用 playx-anything，把“就眯五分钟”做成一个单手玩的小游戏。请让我先选玩法。

Codex can use `$playx-anything`. Claude Code can use `/playx-anything`. If automatic discovery fails, point the agent directly at the installed SKILL.md. No global configuration, MCP server or instruction file is required by PlayX.

## CLI language · 命令行语言

PlayX uses English by default. Set `PLAYX_LANG=zh` for subsequent commands in your shell, or use `--lang en` or `--lang zh` anywhere before the `--` separator. The flag overrides the environment. These commands are for a source checkout. When using npx, put the language flag after `playx`.

```sh
node cli.js --lang zh --help
node cli.js styles 林地 --lang en
node cli.js --lang=zh styles pixel forest
node cli.js check game.html --lang zh
node cli.js blender courier.glb courier-review --lang zh
```

Labels and descriptions use the requested language. Style search matches English and Chinese names and tags in both modes. New Studio starters take the selected language. Existing project text, paths, event identifiers, status codes and JSON field names stay intact. Third-party tools and standalone Skill scripts can report their own messages. The browser interface and in-game language use separate controls.

命令行默认英文。用 `PLAYX_LANG=zh` 设置当前终端的偏好，或在单次命令中使用 `--lang zh`。单次参数优先。中英关键词都能搜索风格，与返回语言无关。新建模板项目采用所选语言。检查报告中的说明会切换语言，状态码、字段名、路径和已保存的用户原文保持不变。浏览器界面与游戏语言单独设置。第三方工具和独立 Skill 脚本可能保留原始提示。

The optional Blender command needs a local Blender installation. Use a new output folder. The style MCP tool `find_styles` accepts `lang` with either `en` or `zh`, defaulting to the language you chose for `mcp-config`.

可选的 Blender 命令需要本地安装 Blender，并使用新输出目录。MCP 工具 `find_styles` 可单独指定 `lang` 为 `en` 或 `zh`，默认采用生成 `mcp-config` 时的语言。

## Host matrix · 适配范围

Each root below contains **one** `playx-anything/SKILL.md` and its support files. Shared means `.agents/skills/`. The table distinguishes local discovery from knowledge of the folder layout. No paid generation call was used for these host checks.

| Host | ID | Workspace root | Evidence / 验证 |
|---|---|---|---|
| [Codex](https://developers.openai.com/codex/skills) | codex | Shared | app-server skills/list found and enabled the Skill · 0.180.0-alpha.5.1 |
| [OpenCode](https://opencode.ai/docs/skills/) | opencode | Shared | debug skill listed it · 1.2.10, optional default plugins disabled |
| [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) | pi | Shared | SDK DefaultResourceLoader found the Skill · 1.10.0 |
| [Claude Code](https://code.claude.com/docs/en/skills) | claude | .claude/skills/ | Documented path · 目录已测 |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | gemini | Shared | Documented alias · 目录已测 |
| [Cursor](https://cursor.com/docs/context/skills) | cursor | Shared | Documented path · 目录已测 |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/customizations/agent-skills) | copilot | Shared | Documented path · 目录已测 |
| [Windsurf](https://docs.windsurf.com/windsurf/cascade/skills) | windsurf | Shared | Compatibility path · 目录已测 |
| WorkBuddy / CodeBuddy | workbuddy | .codebuddy/skills/ | Reference mapping only · 仅测试文件布局 |
| Antigravity | antigravity | Shared | Reference mapping only · 仅测试文件布局 |
| DeepSeek Harness | deepseek | Shared | Reference mapping only · 仅测试文件布局 |
| nanobot | nanobot | Shared | Reference mapping only · 仅测试文件布局 |

The last four mappings follow the [Game-Anything host table](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/integrations/HOSTS.md). Host versions, workspace trust and discovery settings vary. PlayX does not install Game-Anything's host automation, model providers or an agent reviewer.

**文件安装通过**表示 Skill 已正确复制、摘要一致。**宿主发现通过**表示客户端或其加载器列出了该 Skill。各宿主真实生成游戏的质量仍需独立评测。

## Source checkout · 从源码安装

Use a trusted checkout. Replace the last path with an existing game folder. Relative and absolute paths work. Quote paths containing spaces. Node can run init directly, with no shell installer. On Windows use the same Node commands with your own path.

```sh
git clone https://github.com/BuilderX-Club/PlayX-Anything.git
cd PlayX-Anything
node cli.js init ../my-game --agent codex --dry-run
node cli.js init ../my-game --agent codex
node cli.js doctor ../my-game --agent codex
```

If your agent has no Skill installer, copy the **entire** [Skill folder](../skills/playx-anything) into a location your agent supports. Keep scripts, references, assets, package.json and the host metadata together. Manual copies remain unmanaged. Or ask the agent to open this checkout's SKILL.md directly.

### Updates and removal · 更新与移除

Run from the checkout after pulling a reviewed update. Use the same target and the same host flags as before. With npx, replace the final `init --all` with the command and flags you need.

```sh
node cli.js update ../my-game --agent codex --dry-run
node cli.js update ../my-game --agent codex
node cli.js remove ../my-game --agent codex --dry-run
node cli.js remove ../my-game --agent codex
```

The installer refuses to replace unmanaged folders, local edits or symbolic links in the destination chain. It leaves existing AGENTS.md, CLAUDE.md and GEMINI.md alone. All hosts sharing one folder share its updates and removal. Preserve edits elsewhere before replacing a manual copy. Legacy decision history is read on first use and new changes go into `.playx/`.

### What can run offline? · 离线范围

- **Jialing Rush / 嘉陵夜驰** — [Download the offline sprint](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html). Requires WebGL 2. Three.js is bundled. [Controls and OSM attribution](../examples/jialing/).
- **Mistweaver / 雾海织星** — [Download the game](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html) or open the first card in the arcade. [Controls and source](../examples/mistweaver/).
- **Style library / 风格库** — [Download the standalone gallery](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html) to inspect 24 directions, play 16 interactive studies and save their production briefs.
- **Player / 玩家** — save [arcade.html](../examples/arcade.html) and open it locally. No npm, credentials or server. Spatial games need WebGL 2. On mobile, a chat file preview may block scripts. Open the file in a browser.
- **Skill / 创作** — the Canvas, model and first-person builders need only Node 22+ and the Skill folder. AI reasoning depends on the host. The optional pixel pipeline uses ply2d. Run it from a full checkout with npm ci.
- **Delivery / 交付** — run npm ci in the checkout, then `node cli.js doctor ../my-game --agent codex --require-browser` to check the local browser. The command launches and closes Chrome or Edge without a window. Use your environment's browser launcher where required. An offline test runs only trusted code.
- **Reproducibility / 复现** — `npx skills add` takes the Skill from main, which moves on. To keep one release, run `npx skills add 'BuilderX-Club/PlayX-Anything#v0.1.1'`. The Skill of a release always asks for the tools of that release.

## Troubleshooting · 排查

| Symptom / 现象 | Next check / 建议 |
|---|---|
| npm download fails | Clone the repo, use the local installer or manually copy the Skill directory. Check Node with node -v. |
| Agent cannot see it | Open the same workspace you installed into. Check the matrix, restart or reload, then open the actual SKILL.md. |
| Local edits or unmanaged | Keep the existing work. Compare the installed folder with the checkout. Never delete custom files to make an installer pass. |
| No browser for the check | Install Chrome or Edge, or run the command in the message, which downloads a Chromium. `PLAYX_BROWSER=<program file>` uses another Chromium browser such as Brave. A draft is not a verified release. |
| A 3D game stays dark or asks for acceleration / 三维游戏一片黑或提示加速 | The browser has graphics acceleration off. In Edge or Chrome open Settings, search for “acceleration”, turn it on and restart the browser. 在 Edge 或 Chrome 的设置里搜索“加速”，打开后重启浏览器。 |
| Pixel dependency missing | Run npm ci from a complete checkout, then npm run art -- examples/harbor/boat.json boat-review. |
| Runtime reports network APIs | Remove unused loaders or embed authorized local resources. Recheck the exact exported bytes offline. |
| No WebGL 2 | Choose an independent 2D game or the 2D view of Last Light. A 3D game needs graphics support on its target device. |

## Optional local Studio / 可选本地工作台

You can [download Studio](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html) without installing a Skill. From the checkout with dependencies installed, these commands exercise the same project contract. Use a new output path for every command.

```sh
node cli.js studio my-studio.html
node cli.js starter grind my.playx.json
node cli.js remix my.playx.json my-game.html
node cli.js check my-game.html
```

The Skill installer installs the Skill only. The Studio interface is a separate offline file. [工作台操作说明、模板贡献和版本兼容](../studio/README.md)。

[动作和音效配置 / Motion and sound](../studio/README.md#media) covers the bundled Rigby2D core, optional local Earshot installation and a complete offline example.

<a id="tools"></a>
## PlayX tools · 完整工具

The Skill is the guide. Building, testing and packaging a TypeScript game also needs the `playx` tools of the same version. The agent installs them on the first new game. To do it yourself, run this in the project root, where S is the installed Skill folder.

Skill 是做法，构建、试玩检查和打包由同版本的 `playx` 工具完成。第一次做新游戏时 Agent 会自己安装，也可以在项目根目录手动运行，S 指向安装好的 Skill 目录。

```sh
node "$S/scripts/tools.mjs" setup
node "$S/scripts/tools.mjs" doctor --require-browser
node "$S/scripts/tools.mjs" create story
node "$S/scripts/tools.mjs" build story/game.ts preview.html
node "$S/scripts/tools.mjs" release story/game.ts release-v1
```

`setup` downloads about 40 MB from [GitHub Releases](https://github.com/BuilderX-Club/PlayX-Anything/releases) and the dependencies from npm. Everything stays in `.playx/tools` of this project, about 210 MB on disk. Delete that folder to remove it. Testing and release need Google Chrome or Microsoft Edge. Windows comes with Edge. FFmpeg is optional and makes the trailer.

`setup` 从 GitHub Releases 下载约 40 MB，再从 npm 下载依赖，全部放在本项目的 `.playx/tools`，装好后约占 210 MB，删掉这个目录就是卸载。试玩检查和导出需要 Google Chrome 或 Microsoft Edge，Windows 自带 Edge。FFmpeg 可选，用来剪预告片。

The SHA-256 comes from the same release, so it finds a broken download, not a changed release. To check against a digest you got elsewhere, or when the download fails, fetch the archive yourself:

摘要和安装包来自同一个发布页，只能发现下载损坏，不能证明发布页没被改过。想用另外核对过的摘要，或者自动下载失败时，先自己下载再安装：

```sh
curl -LO https://github.com/BuilderX-Club/PlayX-Anything/releases/download/v0.1.1/playx-anything-0.1.1.tgz
node "$S/scripts/tools.mjs" setup playx-anything-0.1.1.tgz "$SHA256"
```

From source, run `npm ci --ignore-scripts`, `npm run build` and `npm pack` in a checkout, and use the Skill of the same commit.

从源码打包：在仓库里运行 `npm ci --ignore-scripts`、`npm run build` 和 `npm pack`，并使用同一提交的 Skill。已缓存依赖时可加 `--offline`。doctor 分别报告匹配的外部安装、自有安装与本地修改。重开工程可以运行 `session handoff`。工具不会自动读取云账户或发布作品。

### Cold offline install / 首次断网安装

On a connected build machine with the same OS and CPU as the target, run `npm run build` then `npm run pack:portable`. This produces a platform-specific archive and SHA-256 under out/portable, and checks a cold installation with npm offline. Keep the CLI and Skill revision together. It does not bundle Node, Chrome, FFmpeg, Blender or cf.

在同系统、同架构的联网机器生成便携包，把完整 Skill 和对应归档带到目标工作区，使用核验过的 SHA-256 值执行以下命令。发布工具 cf 由独立命令安装，不随便携包分发。

```sh
node "$S/scripts/tools.mjs" setup "$ARCHIVE" "$SHA256" --offline
```

## Phaser 4 离线创作

`playx create story` 默认生成空白的 Phaser 4 TS 项目，只含一个可点按的圆和对应回放，不带示例角色、路线或文案。从 game.ts 写规则，再改 offline.json。轻量作品仍可用 `playx create story --canvas`。Phaser 项目可从入口或任意场景子模块导入 phaser，保留 shell.html 中的游戏插槽。构建使用 CLI 自带的离线引擎，修改玩法、画面与 offline.json 后重新运行 `playx release story/game.ts releases/v1`，先创建 releases 父目录。已有项目不用迁移。离线包不支持远程加载、Matter 或 World3D。声明文件来自 Phaser 官方完整版，实际可用范围以离线配置为准。

### Phaser 项目如何续作

画图或生成素材前，先用 `playx assets story/game.ts` 或 `playx assets <目录>` 查看已有的图片、声音和模型，以及哪些已使用、哪些缺少署名。来源与授权写进 game.ts 旁的 CREDITS.md，它会随玩家包和源码包一起交付。

用 `playx plan story/game.ts story/draft.json` 自动试玩并生成验收与宣发草案，再补充预期结局、对照结果和精彩时刻。编辑时用 `playx verify story/game.ts --quick` 快速检查，发布前用 `--full` 检查完整回放、四种屏幕、旋转和宣发物料。

示例需要显式选择。`playx create post --template cloud-post` 生成《云层邮差》两关项目，`playx create pond --template pond-lights` 获得独立的三关路线谜题。之前创建的项目不受影响，可继续构建。用 `playx build pond/game.ts pond.html` 预览，`playx release pond/game.ts pond-v1` 生成玩家包与可编辑源码。两套示例共用 playx/forge 和 playx/effects，源码包仅携带该项目使用的模块、声明和署名。复开时优先解析项目里的 vendor/playx。请保留其中的许可。使用与 BUILD.txt 对应版本的 CLI 复验。

## Three.js 离线创作

真实空间、可转动的镜头或三维模型，用 `playx create place --template blank-3d` 起步，之后的 build、verify、release 与二维项目相同。入口导入 `three` 即可，版本随 CLI 固定，无需 npm。模型用 `import model from "./hero.glb"` 内嵌。可用的附加模块和体积上限见 `playx build --help`，写法见 [Skill 三维起步](../skills/playx-anything/references/three.md)。一个作品只能选一个引擎。

可以走进去的地方，用 `playx create night --template moonbloom` 起步。这是《月下开花》的完整源码：第一人称走过夜里的沙丘，碰一下种子石，花从手边一路开到远处。规则和地形在 dunes.ts，颜色、形状和疏密在 view.ts，操作和文字在 game.ts。走路、环视、触屏摇杆、碰撞和时钟来自 `playx/walk`，光照、薄雾、成片植物和画面分辨率来自 `playx/vista`。

更大的例子是《风起草生》（`examples/meadow`）：一片长出来的草地、一个会跑会爬会滑翔的人物、一座可以登顶的石崖。它是完整作品，不是模板。在仓库里用 `playx verify examples/meadow/game.ts --full` 试玩并检查，记录见[可走进的场景](references/walkable-places.md)。

这类作品的 offline.json 可以写三种步骤：`view` 检查主体是否在画面里，`walk` 用真实的摇杆或按键走到一个地标，`film` 在变化过程中连续截图。`playx verify night/game.ts --full` 会在竖屏和横屏各走一遍，报告走路用时、文件大小和本机显卡的每帧时间，并把所有画面拼成一张 scene.png。新增地标时，在 view.ts 的 `showSights` 里起个名字。帧时间量的是开场画面，来自这台电脑，不代表手机。
