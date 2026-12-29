# 独立小游戏的设计方法与取舍

2026-12-29。下列项目、教程与文档用于研究方法。六款小游戏在本地实现，没有引入这些项目的运行时代码、音轨或画面。完整对照见[游戏清单](game-anything-coverage.md)。另 18 款的笔记按作品 ID 放在本目录。

## 巡星灯塔 · 窗口与代价

[NASA 的轨道基础](https://science.nasa.gov/learn/basics-of-space-flight/chapter14-1/)、[FAA 的变轨示例](https://www.faa.gov/sites/faa.gov/files/about/office_org/headquarters_offices/avs/III.4.1.5_Maneuvering_in_Space.pdf#page=25)与 [poliastro 转移轨道示例](https://github.com/poliastro/poliastro/blob/main/docs/source/examples/studying-hohmann-transfers.myst.md)提供了相位差与两次变速的分析方法。[巡星代码](../../examples/periapsis.js)用无量纲平面圆轨道设定起点与目标。玩家可等待窗口或选择越过目标半径的椭圆，后者要额外抵消径向速度。对同一窗口改一档推进量，观察飞行时间和制动余量。用[守恒与可解性测试](../../tests/periapsis.test.js)区分计算错误与策略失误。省略多体摄动和有限推力。

## 潮间八季 · 把选择留到下一季

[OpenStax 的种群增长与限制](https://openstax.org/books/concepts-biology/pages/19-2-population-growth-and-regulation)和 [NetLogo 羊群模型](https://github.com/NetLogo/Sheep-with-brains/blob/master/Sheep%20with%20brains.nlogo)分别提供总量和个体两类思路。[潮间八季](../../examples/lagoon.js)用总量计算栖息地、鱼与鸟，以十个子步演算一季。画面中的几只鸟用来表现状态，数量并不等同于统计值。撤回同一季的决定再换一项干预，对比三个区域的最终结果。所有参数属于虚构湿地。

## 月翅标本室 · 让概率可见

[OpenStax 的遗传模式示意](https://openstax.org/books/medical-surgical-nursing/pages/30-2-patterns-of-inheritance-and-mutations)与 [Mendelian Inheritance Simulator](https://github.com/APonder-Dev/Mendelian-Inheritance-Simulator)启发了格子计数界面。[月翅标本室](../../examples/moonhouse.js)只使用两个独立的虚构图案属性，枚举 16 个等权结果，允许玩家把可能出现的图案留到下一轮。目标考察概率分布，不靠刷新碰运气。[测试](../../tests/moonhouse.test.js)检查 81 对输入。未模拟真实物种。

## 和弦渡船 · 让玩家知道错在哪

[Open Music Theory 的和声功能介绍](https://openmusictheory.github.io/harmonicFunctions.html)与 [Tonal](https://github.com/tonaljs/tonal)启发了音级与和弦功能的分开表示。[和弦渡船](../../examples/resonance.js)把时机、功能、目标音拆成不同判定。试着在正确的时间选一个功能相同却不包含目标音的选项，再提前按下正确选项，观察两类反馈。只在交互时合成基础三和弦。没有录制或接入外部作品。

## 风的留白 · 用一笔完成交互

[p5.js 噪声示例](https://p5js.org/examples/Repetition-Noise/)与 [OpenProcessing 创作案例](https://openprocessing.org/%40bourneidentity/2416043)提供了方向连续性与笔触疏密的思路。[风的留白](../../examples/pigment.js)用程序笔触画出三张画面，以轨迹长度消耗墨量。抬手、绕远、一次画完整分别进入不同状态。[操作计划](../../examples/pigment-offline.json)用一条连续折线模拟手指拐弯，避免用多段独立滑动掩盖抬手错误。

## 星钟回廊 · 让听辨可以复盘

[MDN OscillatorNode](https://developer.mozilla.org/en-US/docs/Web/API/OscillatorNode)与 [Ear Training Buddy](https://github.com/pianosnake/ear-training-buddy)提供了浏览器合成声音与听辨练习的思路。[星钟回廊](../../examples/echobells.js)以种子生成短小的音高对比题。每道题只改一处或保持相同，答错可重新听，完成一轮后再换题。关掉提示灯能专注听辨，静音时可用灯光练记忆。自动测试核对变音位置、静音流程与重来，没有验收扬声器音质。

## 迁移到新题材

- 《潮间八季》和《月翅标本室》共享背景裁切与离线打包。前者以远景水面为中心，后者保留近景展台，分别绘制鸟群、游鱼和振翅动作。改换新素材时，先在横竖两种窗口核对焦点，再检查同一物件是否同时出现在底图和动态层。
- 对《巡星灯塔》和《雾岭试车局》都先验证模型，再验证输入。前者核对守恒，后者核对承重。保留同一操作轻微改变后会失败的用例，避免只会播放预制成功动画。
- 对《星港修理铺》和《单核星港》分别验证不可抢占与可抢占。地图、人物和台词由各作品决定，按时间记录选择、支持复盘的方法可以复用。
- 连续触摸从《风的留白》迁移到登山游戏[《来都来了》](../../examples/stamps-offline.json)。前者按墨量和是否抬笔判定，后者按是否经过相邻站点判定。登山游戏保留分段滑动和直达漏站两条路径，再增加一次按住、九段转弯、集齐四枚印章的操作。更新后的 ZIP 在 360 × 660 浏览器触屏模拟中走完 28 步，网络尝试为零。

## 第二轮逐项对照与实作

2026-12-29。对照固定提交的 `ga.json`、PlayX 原版和本次增强版。仅逐项研究公开目标、规则和呈现线索，未把参考仓库里的游戏程序、角色、音频或关卡装入 PlayX。

|参考与目标|本地实现与可重复验证|仍有差距|
|---|---|---|
|[Space Courier](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/orbit/ga.json) 的窗口、制动与载荷|巡星灯塔按 F 进入货运。第一单载三箱会超出变速预算，减至两箱、经济档等待 0.7 即可抵达。飞船的侧喷口、灯塔展开件、轨道尾迹分别响应飞行。依照 [poliastro](https://github.com/poliastro/poliastro/blob/main/docs/source/examples/studying-hohmann-transfers.myst.md) 的分段变轨思路，把燃料比与实际发射窗口分开计算。测试扫描 84 份货单和三个推进档。|两次脉冲、归一化质量与排气速度。没有大气高度限制与多次追赶机动。|
|[Ten Winters](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/ecology/ga.json) 的延迟响应与承载量|潮间八季参照 [NetLogo 的地块倒计时](https://github.com/NetLogo/Sheep-with-brains/blob/master/Sheep%20with%20brains.nlogo) 做了围滩。按 5 后先减少两季鱼群空间，再恢复草滩。撤回第三季检查倒计时是否复原。苗圃可见，鹭翼按翼根、腕部、羽尖错时，鱼群沿中线游动。|三片湿地各八季。没有空间迁移模型与多年随机气候。|
|[What Will Bloom](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/genetics/ga.json) 的多代选择|月翅标本室沿用虚构图案。参考 [Punnett Square](https://github.com/k-yumin/punnett-square) 的结果频次展示，双委托要求两种花纹的比例同时达标。测试穷举最早可交付轮次为 1、1、2、3。前后翅错相、触角回摆、鳞片随展翅明暗变化。|仅独立图案和已知属性，没有隐藏谱系及连锁推断。|
|[Street Band](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/harmony/ga.json) 的和声功能与平行音程|和弦渡船借鉴 [Tonal 的音程和排列表示](https://github.com/tonaljs/tonal/blob/main/README.md) 与[普吉特湾大学的平行音程讲义](https://musictheory.pugetsound.edu/mt21c/ObjectionableParallels.html)。V 开启声部挑战，同向平行五度会失败。按 I 切换排列，重试相同功能。测试枚举三题的可行排列。三位乐手将接触点分别锁到鼓槌、吹口、指板。|基础三和弦练习。没有完整多声部写作评判和乐曲编配。|
|[A Flight Through Van Gogh](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/brushwalk/ga.json) 的色彩与笔触方向|风的留白按 B 进入调色。每一段须绕向指定颜料再接触星点，抬手、墨尽、错色分开判定。跟随指尖的燕子扇动两翼，颜料沿同一中线产生笔锋与多道丝纹。|三幅原创二维景物，没有第一人称三维画中飞行。|
|[Pip Sings](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/reef/ga.json) 的听觉记忆|星钟回廊参照 [Ear Training Buddy](https://github.com/pianosnake/ear-training-buddy) 的互动听辨练习。E 开启复敲，在选对变化位置后点对应钟，若两组相同就答末音。钟体和钟舌的摆动分别衰减，观星鸮会转头、眨眼与挥翅。关灯后暂停指向提示。|自制合成钟声与平面角色。自动测试核对状态和位置，未验证听力训练效果。|

### 可变宽度线条与动作

[perfect-freehand](https://github.com/steveruizok/perfect-freehand/blob/main/packages/perfect-freehand/src/getStrokeOutlinePoints.ts) 用笔画轮廓表达宽度变化。[Paper.js 的路径平滑与离散化](https://paperjs.org/tutorials/paths/smoothing-simplifying-flattening/) 区分输入几何与显示几何。[PixiJS Mesh](https://github.com/pixijs/pixijs-skills/blob/main/skills/pixijs-scene-mesh/SKILL.md) 提供沿点列变形的思路。PlayX 现有 Canvas 2D 可以直接绘制轮廓，因而没有引入依赖、GPU 网格、外部材质或新的许可文件。自写的 [ribbonKit](../../skills/playx-anything/assets/ribbon.js) 按弧长取样再沿法向给宽度与偏移，分别验证了输入笔迹、有关节的鱼鸟轮廓和轨迹历史。折返处可能自交，需主动分段。看[测试](../../tests/ribbon.test.js)和[调用说明](../../skills/playx-anything/references/visuals.md#variable-width-paths)。

参考 [Motion Canvas 的逐帧插值](https://github.com/motion-canvas/motion-canvas/blob/main/packages/docs/docs/getting-started/tweening.mdx) 和 [Godot Tween 的并行与串行动画](https://docs.godotengine.org/en/stable/classes/class_tween.html)。沿用现有 60 Hz 时钟与双段关节求解，分别指定预备、接触和回落。输入是否生效仍由游戏规则决定。没有附带引擎、远程播放器或音源。
