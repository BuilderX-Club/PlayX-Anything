# PlayX 游戏美术风格库

[下载完整离线风格库](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html) · [查看《雾海织星》源码与运行说明](../examples/mistweaver/)

创作者选定视觉方向，Agent 用这份说明制作可玩场景。打开 Studio 右栏「美术风格库」，搜索、选择，保存项目并导出任务单。命令行可以把整个样图库打成单文件。

```sh
node cli.js stylebook looks.html
node cli.js styles pixel forest
node cli.js styles 3D
```

风格说明与实际渲染分开。工作台的「美术方向」切换当前模板已实现的配色，「美术风格库」记录下一次制作采用的构图、造型和动效等要求。选中风格不会自动替换现有角色、镜头或玩法。工作台和命令行都读[同一份风格清单](../skills/playx-anything/assets/styles.json)。

## 先看同一款游戏的两种场景

| 海岛林地 | 月港星台 |
|---|---|
| ![海岛林地实机](images/mist-garden.png) | ![月港星台实机](images/mist-night.png) |
| 明亮草地，32 × 16 菱形网格。树冠、花簇和石灯集中在边缘。敌方投射物以双层红圈标识，冷色法术保留深轮廓。 | 21 × 12 错缝石砖，暖色灯火标记边界。降低地面星纹对比度，以法术光芯和暗部留白区分落点。 |

两张图来自原创样例《雾海织星》。共同约束为斜俯视、480 × 300 背景栅格、960 × 600 横屏逻辑画布、独立的文字和交互层。竖屏重新计算场地与按钮。法术位置、角色碰撞与换招规则无需因换场景而变化。目标是小屏上先读到危险，再注意装饰。任意视口缩放并不保证物理像素一一对应。

从[参考作品的 Steam 画廊](https://store.steampowered.com/app/3176500/Wizard_Cats/?l=schinese)观察到斜俯视草地、菱形地块、密集林缘、紧凑状态信息和明亮魔法。可迁移的是视觉层次与阅读顺序。角色剪影、地标、界面排布、动画和实际色值由本项目独立制作。没有提取参考游戏的素材或程序，也没有把观察值当成对方引擎的参数。

## 分类原则

先分开回答三个问题。允许怎样的运动，由空间与镜头决定。画面如何生成，由媒介和生产方式决定。玩家首先要看见什么，由当前操作与危险决定。题材、场景和情绪可交叉检索。像素可以用于策略或肉鸽，斜俯视可以用在矢量剖景或立体模型中。

| 样例 | 空间与镜头 | 媒介 | 验收重点 |
|---|---|---|---|
| [海岛林地](images/mist-garden.png) | 2D 斜俯视 | 像素 | 同屏弹幕和脚底 |
| [月港星台](images/mist-night.png) | 2D 斜俯视 | 像素 | 夜景亮度和敌弹光圈 |
| [套色海报](images/grind.png) | 2D 侧视 | 套色与网点 | 关键姿势和障碍轮廓 |
| [单色版画](images/cable.png) | 2D 正视 | 抖动与排线 | 缩小时文字和焦点 |
| [玩具微缩景](images/diner.png) | 3D 斜俯视 | 卡通着色 | 遮挡与投影标注 |
| [分层剖景](images/flow.png) | 2.5D 斜俯视 | 矢量 | 方向和人群分层 |
| [低多边形空间](images/field.png) | 3D 透视 | 切面着色 | 深度、转弯与近裁面 |
| [萌系卡通插画](images/feast.png) | 2D 正视 | 分层角色插画 | 表情、接触和触发时机 |

## 参考项目和采用的做法

| 一手材料 | 对 PlayX 的启发 | 采用程度 |
|---|---|---|
| [Game-Anything 的风格包清单](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/games/sorter/game/style-pack/pack.json) | 风格描述可以同时携带维度、渲染、动作、规则与资产约束 | 采用结构化制作说明，保留渲染器独立性。没有复制素材或规则文件 |
| [OhMyGame](https://github.com/WhiteTowerAI/ohmygame) | 专项技法可由 Skill 复用，工具可以由不同 Agent 调用 | 保持一个创作入口。新增视觉方向优先改数据，只有确实需要新能力时才加代码 |
| [Blender Asset Browser](https://docs.blender.org/manual/en/latest/editors/asset_browser.html) | 目录帮助浏览，标签支持跨类别检索，预览图帮助判断适用性 | 同一清单驱动关键词、空间、镜头和媒介筛选 |
| [Aseprite 精灵表](https://aseprite.org/docs/sprite-sheet/) | 按图层与标签导出所需帧 | 将动作名、时序、锚点和来源列为资产交接信息。没有把 Aseprite 编辑器打入游戏 |
| [Godot 分辨率策略](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html) 与 [Unity Pixel Perfect Camera](https://docs.unity3d.com/cn/Packages/com.unity.render-pipelines.universal%4012.1/api/UnityEngine.Experimental.Rendering.Universal.PixelPerfectCamera.html) | 基准分辨率、素材密度和最终显示比例需要一起决定 | 记录参考栅格和画布。先检查整数倍率，再检查手机非整数缩放和字重 |
| [Phaser 渲染配置](https://docs.phaser.io/api-documentation/4.0.0/constant/core) 与 [ply2d](https://github.com/danielwh2/ply2d) | 采样与渲染方式会影响像素轮廓。多角度素材也能用在 Canvas 上 | 像素图使用近邻缩放，UI 另绘。按需要采用已有 ply2d 路径 |
| [Rigby2D 运行时](https://github.com/jaisurya-dev-art/rigby2d/blob/main/docs/runtimes.md) 与 [Earshot](https://github.com/Leonxlnx/earshot) | 生产工程、姿态结果和试听素材可以独立管理 | 把控制器留给制作者，把审核过的动作与声音交给玩家 |

## 新方向进入风格库的条件

1. 先写一个玩法瞬间。例如一次冲刺中，玩家必须看清起点、预警圈和安全落点。保持同一相机、同一输入和同一敌人位置，对照两种处理。只换颜色时沿用原方向。
2. 记录参考链接、可观察特征和不采用的部分。提交原创或有明确再分发授权的样张。保留角色正侧面与比例、脚底锚点、主光方向、边线宽度、动效关键帧和音效触发点。外部参考截图不能作为可发布的素材。
3. 在清单加一条稳定 ID。空间、镜头和媒介独立填写。给出画布、可选网格、调色板、构图、剪影、动效、危险反馈和一条可复查的验收要求。放入同名实机 PNG，并更新 npm 打包清单。无需每款游戏建一个 Skill 或目录。
4. 交付静止、蓄力、命中、恢复四个时刻的证据。至少保留一张实际运行画面。用窄屏、正常桌面、灰度或低饱和、减少动态效果、密集敌群检查可读性。检查 HUD 遮挡、接触点、碰撞时刻与掉帧。自动检查只负责数据和文件完整性。
5. 运行 npm run build 和 npm test。打开导出的图库检查缩略图与下载内容。在另一种玩法复用后，记录需要修订的约束。出现新模型时，保留同一任务和输入，盲评首轮可读性、风格一致性、改稿次数与首次可玩时间。

当前八项是可检索的制作参考。实机证据覆盖展示的场景，尚未完成全部方向的独立美术评审、灰度测试或跨模型对照。

## 万物邮局 · Elsewhere Post

在风格库里打开「万物邮局 · 16 站」。选一站试玩，点「选用当前风格」回到制作说明。Studio 也能从「美术风格库」试玩并选择一个方向。导出的 Agent 任务单保留色板、人物造型、构图、动效和验收要点，当前模板的玩法保持不变。

|站点|美术方向|玩家要做的事|
|---|---|---|
|01 会迟到的早餐|枫糖玩具店|看传送带顺序，把信件、包裹和点心送对柜台|
|02 潮汐渡口|折面水埠|算上逆流和顺流，划过暗礁|
|03 寄一个字|朱砂行卷|配上右半边，拼成收件人要的字|
|04 星环慢递|星际套印|沿环形航线走三步，在星标停下|
|05 把春天寄出去|花笺水彩|每次同时浇两盆，让三株花各得所需|
|06 零点来电|紫夜赛璐璐|转动旋钮，接住午夜的晚安留言|
|07 七格渡桥|峡谷像素砖|选梁长，避开不能接缝的岩石|
|08 雪线之前|叠纸牧原|带狼、羊和草过河，考虑每次离岸后留下的组合|
|09 海关奇谈|报刊连环画|核对重量和印章，决定放行或退回|
|10 送一街灯火|靛蓝霓虹街|利用相邻开关的联动点亮整条街|
|11 滑过这一拍|撞色动感印花|在移动光点经过黄区的瞬间交棒|
|12 铜雀报时|黄铜油彩|调节联动的两只齿轮，让指针同时归位|
|13 云层收件人|粉彩升流|预判气流，依次穿过云门|
|14 风向回执|晴云绘本|根据风向选投放点，让信落到中间|
|15 末班分拣线|炭黑工程图|依次从队首或队尾取出亮灯滑道要的包裹|
|16 晚安卧铺|毛毡车厢|交换相邻车票，在三步内排好座位|

### 用一张场景做新玩法

在风格库点「创作源码」，将下载的 JS 文件放到项目目录。以花笺水彩为例，下面两条命令分别查看制作说明、把起步文件编译成离线 HTML。

```sh
node cli.js styles pressed-petals --lang zh
node cli.js canvas pressed-petals.js my-greenhouse.html
```

每个起步文件都以顺序点选三个标记演示素材连接，可独立重写规则和交互。使用 `sceneKit("pressed-petals")` 获取场景，按 960 × 540 逻辑坐标绘制。只内嵌所引用的四格图集。建筑、地貌使用固定机位插画。角色按骨架绘制，前后遮挡、道具和环境单独处理。可以换掉角色外观或整套骨架。自由转动三维镜头仍需要独立三维资产。

From the style library, choose **Starter JS**. Compile the downloaded file with the second command above. Change the three target coordinates or replace the interaction entirely. The matching plate, palette and material notes work independently from the anthology. See the [visual guide](../skills/playx-anything/references/visuals.md#playable-style-studies) for the drawing API.

维护者运行 `npm run build` 后可用 `npm run dispatch:test` 检查双语和两种屏宽。只有显式传入 `npm run dispatch:test -- --refresh` 才会覆盖实机缩略图，更新后再运行 `npm run studio`。


### 角色与环境怎样复用

新游戏从一个动作开始。例如，角色把东西递给另一个人时，先定接触位置，再决定角色是否需要走近。把目标坐标、时长和玩法后果放在游戏里，把关节求解、脚底落点、时间采样和投掷轨迹留给 [motionKit](../skills/playx-anything/assets/motion.js)。人形角色可以用 [puppetKit](../skills/playx-anything/assets/puppet.js)，也可以完全自己画。[潮池修复师](../examples/reef.js)只用动作层驱动两条不同长度的机械臂，不加载邮局的角色和图集。

从仓库运行 `npm run build` 后，可以打开 `out/dispatch.html` 和 `out/reef.html`。安装 FFmpeg 后运行 `npm run acting`，从浏览器里的 16 个场景各录制 80 帧，生成 `out/PlayX-Acting.mp4`。录制使用受控时钟、两次操作和游戏画布，不含 HTML 按钮和声音。代码检查画面是否发生变化，具体动作是否自然仍需看回放。


## 让人物和场景属于同一个世界

每张邮局风格卡包含中英文的角色说明和可编辑的体型、衣片、材质、动作参数。选中风格后，Studio 在任务单中保留这些要求。导出的 Canvas 起步源码只带该方向引用的场景图集和主角头像。适配新项目时先用剪影确定身材和动作，按环境选择笔触、硬边、像素尺寸和织物纹理，最后检查抓握和遮挡。头像是独立的平面部件，跟随颈部转动，部分有眼睑和口型细节。

[守夜星图](../examples/skywatch.js)没有引用邮局图集。在同一台望远镜前，按 C 或点「换人」切换剪纸夜鸮和金属观测器。左右调方向，按空格记录星位。两套造型独立定义头部、身材、服装和节奏，在同一操作点工作。可用 `npm run release:example -- skywatch out/my-skywatch` 验证。

The [figure renderer](../skills/playx-anything/assets/figure.js) accepts scene-independent profiles and custom art callbacks. The owl and the clockwork observer share a telescope and simulation state. Their head geometry, garments, limb proportions and drawing cadence are independent. For a different anatomy, use [the motion primitives](../skills/playx-anything/assets/motion.js) directly.


### 表演与衣物

移动指针到角色另一侧，或轻触场景，让角色看向新的位置。空闲角色可以转身，正在操作道具的角色以保持接触为先。转向使用独立正面、侧面和反向侧面，适用于固定机位的二维场景。角色没有连续三维背面。

新作品应为每个演员指定稳定的 actorId。先定行动意图，再单独调整视线、重心和衣物弹性。角色卡里的 acting 控制动作快慢、摆幅、回弹和阻尼，face 与 frontFace 分别描述两种视角的面部细节。试试让同一角色停步、看向身后并再次伸手，观察包带和衣摆是否在主体停下后逐渐收住。说明见[动作指南](../skills/playx-anything/references/motion.md#gaze-turning-and-cloth)。
