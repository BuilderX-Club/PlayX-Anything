# PlayX-Anything · Community roadmap / 社区路线图

[**现在最重要的事 · Next up**](#next) · [国际化与建模 · Languages and Blender](#languages-blender) · [Studio 贡献入口](#studio) · [领取任务 · Pick a task](#tasks) · [提交方式 · Contribute](CONTRIBUTING.md) · [模型对照实验 · Evaluation](#models) · [作品传播 · Showcase](#showcase) · [Issues](https://github.com/BuilderX-Club/PlayX-Anything/issues)

**目标是让每个人都能把自己的经历、创意或项目变成游戏，并保留创作决定权。** BuilderX 维护一个入口、一套可替换的工具和一组可以复验的作品。贡献可以是一条失败录像、一张分镜、一条测试或一个小型可玩作品。

**PlayX evolves through playable evidence.** Give a stronger agent room to invent. Keep contracts for authorship, inputs, offline delivery and testing. Compare outputs on matched tasks. Retire constraints that stop helping. Contributors can start with a playtest, translation or asset review. The phases below are proposals, not delivery promises.

<a id="next"></a>
## 现在最重要的事 / Next up

2027-01-02 更新。issue 和 PR 已清空，剩下的事大多需要人、设备或授权。排序依据是：先让别人用得上，再证明真的好用，最后做得更好。完成一项就在这里写上日期和证据链接。

What matters most now: a first install by someone else, people and phones that are not ours, and proof that the Skill makes better games. Code comes after that.

### 先做 / First

| 没做完的事 | 为什么重要 | 做到什么算完成 | 需要 |
|---|---|---|---|
| **1. 外人装得上、用得起来** | 有公开安装包，Skill 会自己下载同版本工具。有人试用后发现 0.1.0 在 Windows 上构建不了，也离不开 Chrome，0.1.1 已修。还没有人从头到尾记录过一次 | 一位没参与开发的人在干净电脑上，照 README 做出并导出一个游戏。记录下载时间和卡住的地方 | 一位没用过的人，可与第 2 项一起做 |
| **2. 真人试玩** | 目前只有自动回放和维护者看截图，没有独立玩家的证据 | 至少 3 位非作者，各玩一款二维和一款三维。记录第一次操作、卡在哪里、想不想再玩 | 试玩的人，见 PX-02 |
| **3. 真机** | 电脑上的 Chrome、Edge 测过。Safari 和 Firefox 只在电脑上用它们的内核跑过一次全部 52 款的回放。手机帧率、首次加载和 iPhone 出声都没验证过 | 一台 iPhone（Safari）和一台安卓（Chrome），各跑一款二维和一款三维。记录加载时间、帧率、出声、转屏和切后台 | 两台手机，见 PX-08 |
| **4. 证明 Skill 让游戏更好** | [对照实验](evals/abc/results.md)里，带 Skill 的费用约是不带的 1.2 倍，共同验收都是 6/6。已证明的好处是离线封包从 0/6 提高到 6/6。好不好玩没有盲评 | 同一需求的两组作品匿名两两对比，至少 3 人。看不出差别，就继续删减指引 | 试玩的人，可与第 2 项一起做，见 PX-06 |

### 然后 / Then

| 没做完的事 | 现状 | 做到什么算完成 | 需要 |
|---|---|---|---|
| **5. Windows 能构建** | 2027-01-02 完成。CI 在 Windows 上构建、跑 Node 测试，再只用 Edge 安装工具、做游戏并导出 | 已完成，见 [CI](.github/workflows/verify.yml) 的 windows 一项 | 无 |
| **6. 重测起步指引** | 已改成先写一小块规则就试玩，效果没测。首玩前 98.5% 的时间是模型在写 | 同样两个需求各跑 3 次，比较首玩前写了多少 tokens、返工次数和费用 | 付费授权，上一轮 6 次共 12.85 美元 |
| **7. 三维起步少写重复代码** | [3 次实测](evals/abc/results.md#三维指引实测)每次都重写循环、输入、声音和重来的接线（169 到 459 行），以及夜空（203 到 230 行） | 接线放进起步模板，用两个题材验证。会话里不再重写 | 开发 |
| **8. 第二个三维角色** | [人物流程](docs/references/character-making.md)只做过一个角色，不能算通用能力 | 再做一个体型和画风都不同的角色。两份代码重合的部分才抽成公共模块 | 开发、美术盲评 |
| **9. 守住 main** | main 没有分支保护。生成文件过期也没有检查，#1 就漏交过一个 | 检查通过才能合并。CI 重新构建后，生成文件有变化就报错 | 仓库管理员 |

### 不再追的目标 / Not pursued

- **首玩 30 秒、1 万 tokens。** 实测完整作品做不到，[原因和数据](evals/abc/results.md#首玩之前时间花在哪)。以后只记录，不当验收标准。
- **5 个候选组件**（辉光、水花、树木生成、镜头控制、ZzFX）。[试过，都不比现有实现好](docs/references/game-components-motion.md#试接结果)。有新的具体缺口再试。

## 从哪里开始

公开版本和改动见 [CHANGELOG](CHANGELOG.md)，在 [Releases](https://github.com/BuilderX-Club/PlayX-Anything/releases) 下载。之前内部候选版用过 0.8.0-rc.1 到 rc.8 的编号，没有公开发布过。项目采用 [Apache-2.0](LICENSE)。试玩馆收录 13 款游戏和 2 个工具。[《嘉陵夜驰》](examples/jialing/)展示如何把地理数据改编为游戏，并用同一时刻的不同画质档位检查关键信号。《雾海织星》演示法术编织、敌方反制与本地星谱。首页的游戏动图来自浏览器实录。游戏与 Skill 源码分开，样例规则不决定下一款游戏的题材。现有自动检查覆盖可玩路径和特定输入，无法替代新人试玩。模型升级、品牌触达和用户增长仍需用后续数据验证。

| 阶段 | 提议周期 | 社区交付 | 进入下一阶段的条件 |
|---|---|---|---|
| 交接与基线 | 0–30 天 | 确认授权、维护人、安装说明、设备清单、基准样本和首次试玩记录 | 至少两人分别从干净工作区安装并完成一次交付。确认主维护与备份，发布一次带失败案例的基线 |
| 稳定创作 | 31–90 天 | 改进梗与项目改编、关卡递进、动作表演、触屏和无障碍体验 | 三种来源各有一个独立贡献者做出的可玩案例。每个案例经过首次试玩、修改和复测 |
| 模型和工具可替换 | 第 3–6 个月 | 跑一次同题模型对照和一次删减规则实验。开放新引擎与美术工具的适配说明 | 给出升级、保留或回退结论。至少一个能力在两个不同项目中复用，离线与创作者决定权无损 |
| 社区主导发布 | 第 6–12 个月 | 轮值发布、双语作品季、社区评审、独立平台适配 | 两位维护人分别完成一次发布与回滚演练。形成公开的版本记录、作品授权和传播复盘 |

提议周期从维护团队确认接手起算。只有达到验收条件才进入下一阶段。每月调整优先级，不把版本号当作截止日期。

<a id="tasks"></a>
## 可认领任务 / Open work

在 [Issues](https://github.com/BuilderX-Club/PlayX-Anything/issues) 搜索编号，已有任务先在原帖认领。没有时用表中的入口建帖。通过 PR 后更新此表，写出链接、负责人和验证日期。下列均待认领，未代表任何团队已承诺。

| 编号与入口 | 适合谁 | 第一份交付物与验收 |
|---|---|---|
| [PX-01 授权与交接](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-01%20Licensing%20and%20handover) | BuilderX 仓库所有者 | 代码许可已选 Apache-2.0。核对插画、字体、录屏、社区作品各自许可。公布两名自愿维护人和交接清单。先看 [NOTICE](NOTICE.md) |
| [PX-02 新人盲测](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-02%20First%20play) | 不写代码也可 | 让未看过解法的人试一关，记录第一次操作、误解、是否主动重玩。先交一条匿名观察即可 |
| [PX-03 题材转换](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-03%20Premise%20to%20mechanic) | 创作者、策划 | 为一句话做三种行动。去掉标题后玩家仍能说出原来的矛盾。用另一主题复验创作方法 |
| [PX-04 插画与表演](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-04%20Character%20acting) | 插画师、动画师 | 交角色轮廓、表情、动作节点和手机录屏。静音时能看出预备、得手和失误，保留素材来源 |
| [PX-05 玩法与难度](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-05%20Balance%20and%20replay) | 游戏设计、测试 | 找到一个无脑必胜或无解种子，提交重放、修复与同输入对照 |
| [PX-06 模型评测](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-06%20Model%20comparison) | 模型研究者 | 认领下方八题中的一题。记录三个独立生成结果及失败样本，维护者汇总完整对照 |
| [PX-07 多宿主](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-07%20Agent%20compatibility) | 工具开发者 | 选一个仅验证路径的客户端，记录版本、发现、生成和清理结果。更新 [安装矩阵](docs/install.md) |
| [PX-08 真机与离线](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-08%20Device%20coverage) | 移动端、QA | 一部真机上的冷启动、触控、切后台、恢复、重开以及弱 GPU 降级，按机型和浏览器记录 |
| [PX-09 作品与传播](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-09%20Playable%20showcase) | 视频、翻译、运营 | 一个可下载游戏、双语说明、实机动图、竖屏片段、署名和授权记录。交给另一人从链接完成试玩 |
| [PX-10 平台适配](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=PX-10%20Platform%20adapter) | SDK 与社区伙伴 | 用模拟回执测试作者授权、草稿、拒审、重试、防重复和链接核验。真实平台联测另列证据，不将模拟写成已上线 |

### 工程边界

- 保持一个主 Skill。优先修复现有路径，游戏数据和美术角色留在 examples。新增工具先说明至少两类作品如何获益。生成式图片、3D、音效和第三方模型均可替换。
- 让模型负责理解来源、发散创意、选风格、写代码和读图修正。创作者决定价值取舍。静态检查、构建、输入回放、资源预算、授权及错误恢复由明确的工具处理。
- 把平台协议与离线游戏分开。导出物不含密钥、联网加载器或运营追踪。账号授权、投稿和查询结果发生在发布工具里。
- 不把某个模型、商业 API、固定美术或专属平台设为默认前提。弱设备可选择降级，缺能力时说清限制。

<a id="models"></a>
## 如何跟上更强的模型 / Model evaluation

新模型不自动接管默认流程。每次更换模型、宿主能力变更、出现重复失败或准备删减一条指令时，选一项变量复测。由人授权运行付费模型，比较脚本仅在本地整理证据。

1. **固定条件。** 采用 [8 个公开任务](evals/briefs.json)，每题 3 次独立生成，每组 24 份。锁定宿主、工具、设备、时间预算、提示和素材。保留所有失败，额外留两道未公开题防止针对样例优化。
2. **分别比较。** 固定 Skill 和模式比较新旧模型。再固定模型比较 guided（创作者逐步选择）、free（只给目标和约束）或 minimal（去掉某条具体引导）。每对只改变一个变量，不能混进新的素材预算。
3. **记录结果。** 冷启动、完整一局与重开、原题规则是否真的改变结果、移动端能否读懂、是否尊重用户已做的选择、首次可玩时间。保存证据位置，不公开原始私聊、密钥或未经许可的素材。
4. **匿名试玩。** 随机交换 A/B 展示顺序，至少 3 名非作者逐人独立试玩。先问第一次想做什么，再问哪个结果意外、愿不愿再玩。按题展示人数、平票、未完成、误操作和偏好原因。模型自评不能冒充玩家。
5. **决定。** 出现离线失败或越过用户决定权时阻止升级。其他单项退步逐一复盘，修复后复测。若两轮新题中更短的引导没有降低成功率和盲测体验，就删掉多余限制并记录回退点。证据不足时保留为可选路线。

```sh
node evals/compare.mjs template > baseline.json
node evals/compare.mjs template > candidate.json
# Fill both files from actual runs. Keep them local.
node evals/compare.mjs baseline.json candidate.json
```

填写 host、skillCommit、budget、device、model。每次记录 mode、offline、plays、creatorControl、sourceRule、visualRead、minutes 和 evidence。新版评测还记录美术一致性、操作反馈和第二次选择的结果，并要求填写对应观察记录。不同协议版本不能混比，详见 [评测说明](evals/README.md)。时间为首次可玩的分钟数，超时填预算上限并把 plays 记为 false。比较器验证配对和缺项，不能确认人工打分真伪。变强的标准是同样预算下更容易得到好玩的成品，而非生成更多代码。

<a id="showcase"></a>
## 从作品到品牌 / Showcase

| 节奏建议 | 内容 | 目的与衡量 |
|---|---|---|
| 每周一次 | 从社区收一条真实问题或一个梗，选两种解法做短实机。保留作者落款 | 让人认出 PlayX 的创作方法，记录有效选题、首次贡献和试玩反馈 |
| 每两周一次 | 公开一份从题目到玩法的复盘，含失败版、修改理由和 Agent 指令 | 用 GitHub、B 站、YouTube 展示过程，跟踪教程完成、复刻 PR 和提问 |
| 每月一次 | 中英双语主题挑战，社区投票和无提示试玩分开。展示不同模型和美术解法 | 小红书、X、Reddit、开发者群按渠道规则发布。记录去重作者、有效作品与二次投稿 |
| 每次版本发布 | README 轮换三个实机案例，选一款做 15 秒竖屏短片。展示贡献者和对应提交 | 对照上一版本下载、安装成功反馈、首次可玩、回访与贡献者留存 |

**案例素材包。** 一句玩家能听懂的冲突、一段看得见结果的操作、可独立打开的游戏、源码与复现命令、横竖版画面、作者与授权。优先展示不同来源和玩法。避免全是同一模板。经作者单独确认再公开个人资料或二次传播。

**复盘口径。** 页面曝光、访问、下载、安装、首次成功生成、首次投稿、次月再次贡献各有独立分母。GitHub Star 不等于安装。离线游戏不回传数据。安装和游玩依靠自愿报告或获授权的平台汇总，缺失写未知。按周汇总渠道，按 30 天追踪同批次。每次只试一个传播变量，保留失败内容及原因。未经同意不自动发帖。

## 交接与治理

每条任务由认领者和另一位复核者共同完成。建议维护组设置发布、体验、美术、生态四个职责，允许一人兼任，但不得单人审批自己的版本。轮值维护者每周整理新问题，每月核对一次兼容矩阵和展示页。两次轮值未响应时，由备份维护人接管并公开交接状态。

[提交与维护清单](CONTRIBUTING.md) · [行为评测](evals/README.md) · [美术与原型依据](docs/visuals.md) · [提交新建议](https://github.com/BuilderX-Club/PlayX-Anything/issues/new)

<a id="studio"></a>
## PlayX Studio · 从本地样例走向社区工作台

<a id="languages-blender"></a>
### 国际化与 Blender · Languages and Blender

**已完成 / Shipped**　创作者可以用中文编辑并交付英文游戏。Studio 的界面语言、游戏语言和 Agent 任务说明各自保留。试玩馆向作品传递语言选择，八张风格卡可用中英文检索。CLI 支持 `--lang zh`、`--lang en` 和 `PLAYX_LANG`。项目标识、作者署名和自定义原文保持不变。

Studio separates editor and game languages. The arcade, style library and model viewer support English and Simplified Chinese. [CLI language settings](docs/install.md) · [Bilingual Studio tests](tests/studio.js) · [Style card tests](tests/studio-i18n.test.js)

[![八方潮灯 · PlayX 模型查看器旋转与拆解实录](docs/images/tide-lantern.gif)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html)

[八方潮灯 · Interactive HTML](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html) · [GLB](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.glb) · [Recipe](examples/tide-lantern.json) · [Blender review](skills/playx-anything/references/blender.md) · [改稿对照](docs/blender-workflow.zh-CN.md)

**建模基线 / Model baseline**　共享导出保留 97 个可见物体、2,652 个三角面和两个挂点，使用 23 份独立网格。与同配方普通 GLB 对照，文件缩小 47.9%。Blender 后台检查覆盖保存、重开、多视角渲染、接地高度和预算告警。浏览器检查覆盖查看器的视角切换、拆解、语言切换与导出。

Run `npm run build` to rebuild the viewer and GLB. With Blender installed, set `PLAYX_TEST_BLENDER=1` when running `npm test` for the optional native checks. Run `npm run verify` for the offline browser path and `npm run showcase -- tide-lantern` with Chrome and FFmpeg to refresh the capture.

| 下一步 / Open work | 验收条件 / Acceptance |
|---|---|
| L10N-01 · 语言回退与第三语言 / Locale fallback | 增加一套社区语言包。字段缺失时回退到英文，保存再读回后不改动用户原文、游戏语言和稳定 ID |
| L10N-02 · 长文本与触屏 / Text expansion | 用长文本在 375 px 和桌面检查菜单、控制提示及工作台。提供键盘焦点和切换语言前后的对照截图 |
| BL-01 · 跨版本工程 / Blender portability | 在另一台设备或另一个 Blender 版本打开含贴图和动画的工程，记录缺失依赖、材质和连续帧差异 |
| BL-02 · 真机性能 / Device benchmarks | 固定模型、镜头和动作，比较普通与共享网格的加载时间、峰值内存、帧时间和画面误差。文件大小单独列出 |
| BL-03 · 批次恢复 / Render recovery | 两个任务争用资源时限制并发。模拟中断，只补缺失帧，保留原工程和成功帧 |

**0.7 · 本地制作与美术方向**　[美术风格库](docs/art-direction.md)支持分面搜索与导出。Studio 项目和 Agent 任务单可以保留创作者选择的风格。Rigby2D 外部编辑器、IK 和纯色形变网格、Earshot 本地测量与听感匹配已有入口。[连接与验证说明](studio/README.md#connections)

| 产品部分 | 目前可用 | 社区下一次验收 |
|---|---|---|
| Studio | 从样例改编、选择参考、保存版本、预览骨骼与音效 | 同一玩法比较两个方向，作者锁定其中一个后，后续修改保留未选中的原稿 |
| Agent | Skill、CLI、可选 MCP 读取已保存的项目摘要 | 用两个模型处理相同目标，比较修改范围、误改、首次可玩时间。实时连接须可随时断开 |
| 创作工具链 | 本地 Rigby2D 入口、骨骼与纯色网格采样、Earshot 本地音效与分析 | 验证带图集的加权网格、遮挡顺序、音频混音和配音授权，保留源工程 |
| 游戏发行 | 离线 HTML / ZIP、实机操作验证、交付报告 | 由创作者明确批准才提交到外部平台。以真实回执和离线复测为准 |

**已交付 / Shipped · 0.6**　[动作与音效制作](studio/README.md#media)已接入 Rigby2D 骨骼采样和 Earshot 音效生成。Studio、CLI 和 Agent 共用事件与素材。独立游戏可以使用自定义事件、循环角色和单次反馈。用《风筝信使》检查输入、取件、结算与重玩。

| 可认领任务 | 验收方式 |
|---|---|
| ART-05 · 跨类型画面复核 | 在[画面诊断](docs/visual-polish.md)的竞速、跳跃案例之外，增加一款回合制或无障碍样例。用同一操作对照，分别记录可读性和真机帧时间 |
| ART-06 · 纹理与网格动画 | 在原创分层角色上验证图集、遮挡、网格变形和缺图提示。比较源编辑器和离线游戏的同一帧 |
| ART-07 · 声音设计 | 对同一动作试听三种音色，保留制作参数，测试同时触发、静音和移动端音量。角色配音与音效单独处理 |
| ART-08 · 可替换的 Agent 工具 | 用两种模型读取同一份事件清单，保留已选动作，只替换指定声音。检查两次导出都可离线重玩 |
| ART-09 · 素材编辑与交接 | 让创作者可视化调整骨骼、挂点与时间线，保留可修改源文件，在工作台重新导入自定义事件项目 |

**已交付 / Shipped · 0.5**　[本地工作台](studio/README.md)已有三个可改编样例、横竖屏预览、原作对照、草稿与版本恢复、JSON 导入导出、Agent 任务单和单文件 HTML 导出。可继续仅使用 Skill 或 CLI。当前没有内置模型、云端工作区、账号系统或真实平台上传。

**运作方式 / How to contribute**　下面是候选任务，尚未分派。先按编号检查 [现有 Issues](https://github.com/BuilderX-Club/PlayX-Anything/issues)，没有重复再用任务链接建帖，说明认领范围和验收办法。维护人确认范围后小步提交。每个 PR 关联一个任务，附操作录屏、失败路径和复现命令。另一位贡献者在新工作区复测，合并后在此处补 PR、版本和署名。设计参考 [OpenGame 的改编和验证流程](https://github.com/nexu-io/opengame)。本项目保持独立实现，优先验证从选题到第一局的体验。

| 顺序 | 任务与提案入口 | 合并前的验收条件 |
|---|---|---|
| Now · 入门 | [ST-01 新增一个模板 / Template](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-01%20Template%20proposal) | 用现有注册表增加一款有授权的作品。至少一个玩法参数影响结果，两种视觉方向，原作可复原，含离线回放 |
| Now · 入门 | [ST-02 国际化与无障碍 / Accessibility](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-02%20Studio%20accessibility) | 双语界面下验证键盘操作、窄屏排版和预览焦点退出。与 L10N-02 共用截图 |
| Now · 入门 | [ST-03 首次改编盲测 / First remix](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-03%20First%20remix) | 一位新人从试玩到导出，记录用时、第一处误解和改前改后的实际差异。先征得记录授权 |
| Next | [ST-04 项目迁移与分支 / Project migration](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-04%20Project%20migration) | 两个版本的项目可显式迁移，保留原件、来源与改动对比。旧项目遇到未知模板能恢复 |
| Next | [ST-05 项目变游戏 / Project to Game](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-05%20Project%20to%20game) | 用户选择允许读取的文档与数据，给出不同玩法并确认一条核心规则。反例能改变结果，私有输入不进入分享包 |
| Next | [ST-06 Agent 工具接口 / Tool API](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-06%20Tool%20API) | 先用 CLI 覆盖读写、试玩和验证，再评估 MCP。至少两个宿主复现相同项目，关闭模型后依然能玩和导出 |
| Next | [ST-07 作品传播 / Share kit](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-07%20Share%20kit) | 从实机生成封面、短片和双语作品卡。保留作者、改编来源和署名，宣传授权独立确认 |
| Next | [ST-08 平台适配 / Publishing](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-08%20Publishing) | 与 PX-10 合并跟踪。优先验证哆米游的作者授权、提交、审核状态、重试、链接与撤回规则。未获接口时只交本地材料 |
| Later | [ST-09 可选的模型与素材服务 / Providers](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-09%20Providers) | 有明确需求再引入。展示传出内容和费用，允许拒绝与替换供应商，用相同任务比较增益。无密钥仍可本地运行 |
| Later | [ST-10 团队与云端协作 / Team workspace](https://github.com/BuilderX-Club/PlayX-Anything/issues/new?title=ST-10%20Team%20workspace) | 先记录本地工作流的真实协作障碍。后续方案须覆盖权限、冲突、撤销、成本和完整本地导出 |

**暂缓**　多平台广告网络、交易市场、通用大型引擎编辑器与托管模型计费。出现可复现的需求后再提案。未通过真实作者授权和平台回执验证的功能不得宣称已上线。
