# 24 款原创游戏 · 第三轮美术与表演

2026-12-29。对照 Game-Anything [公开目录](https://github.com/HKUDS/Game-Anything/tree/e6ae89180eda4937193448948601775b6346e087/games)的玩法描述、可见画面及 PlayX 上一版。每款的参考条目、操作、差距和研究链接可从[逐项表](game-anything-coverage.md)查阅。比较页 A、B 均为 PlayX 同组输入的本地录制，不是参考游戏实机。没有逐款同机运行竞品，也不据自动测试推断审美等价。

- [并排回放](../../out/PlayX-24-Review.html)包含 48 段 4 秒无声短片。用半速和逐帧键检查手、道具、关节和衣角。原始游戏按 60 Hz 推进，每三个模拟帧捕获一帧。片段中包括练习和失败，未覆盖所有动作。
- [24 秒四格回放](../../out/PlayX-24-Motion.mp4) · [24 款实机图](../../out/Worlds-640.jpg) · [本地试玩](../../out/PlayX-24.html) · [验收记录](../../out/studies/report.json)
- 验收脚本在减弱动态设置下验证输入和结果。回放单独在正常动效下录制。新版回放使用的 HTML 与 24 个实际 ZIP 里的游戏文件均逐字节核对。移动端是浏览器模拟。
- 生成画面使用内置 imagegen。[原始提示词](art-prompts.json)与[实际 WebP](../../skills/playx-anything/assets/landscapes/)留在项目内。四幅画各含四个环境，按区域分别转为 WebP。第五幅透明图为两排头部，分别作为乐手和猫头鹰图集。离线单款只带自己使用的图。以前的湿地、月翅画面继续使用。图集的布局属于具体项目，不进入通用规则。

## 研究和转化

|来源|采用方式|局限与取舍|
|---|---|---|
|[Godot 分层角色动画](https://docs.godotengine.org/en/stable/tutorials/animation/cutout_animation.html)、[OpenToonz Plastic](https://opentoonz.readthedocs.io/en/latest/create_animations_using_plastic_tool.html)|明确角色的关节和遮挡，按前后肢、手持物和表情分别组织。刚性部件随局部支点转动，抓握点由同一个变换求出。|没有移植引擎，普通 Canvas 角色可使用。衣料与柔性翅片用单独绘制的形状和骨节。|
|[Spine 权重说明](https://en.esotericsoftware.com/spine-weights)、[Verlet.js](https://github.com/subprotocol/verlet-js)|对照关节影响范围、角度约束和距离约束。接触点用现有双段关节，飘动部位按需要做滞后。|Spine 是商业工具，仅参考公开资料。这里没有装配网格蒙皮、引入第三方运行时或整套物理求解器。|
|[Krita 洋葱皮](https://docs.krita.org/en/reference_manual/dockers/onion_skin.html)、[Aseprite 动画预览](https://aseprite.org/docs/animation)、[Alan Becker 动作跟随讲解](https://www.youtube.com/watch?v=4OxphYV8W3E)|把相邻帧对照和循环回放用于检查手部接触与落地。视频链接按主题索引，未逐秒核对。|本次实现是双片同位置对照和逐帧跳转，未实现洋葱皮叠图。|
|[GIMP 图层模式](https://docs.gimp.org/2.2/en/gimp-concepts-layer-modes.html)|保留不同画面的明暗结构。场景底色、笔触、环境运动分开。|避免同一滤镜盖在所有游戏之上。|

[复用的部件接口](../../skills/playx-anything/references/motion.md#painted-parts-and-contact)和[动作对照方法](../../skills/playx-anything/references/visual-polish.md#compare-the-performance)已进入原 Skill。锚点、姿态选择、判定与故事由各游戏提供。前后两轮游戏成品不进入 Skill 包。

## 六个实例的具体处理

- **巡星灯塔**。对照 Space Courier 的轨道决策，保留目标圈和路线层级。参考 [Three.js Journey 的开源示例集](https://github.com/pmndrs/threejs-journey)，分开星云、辉光、飞船和前景仪表。飞行员用当前飞船位置控制视线，抵达和错过时改变神情。未引入三维依赖。
- **潮间八季**。对照 Ten Winters，玩家要读出捕食和承载力。参考 [Cornell 大蓝鹭外形和姿态](https://www.allaboutbirds.org/guide/Great_blue_heron/id)，把足、颈和眼分开计算。颈部探水受上季捕食结果触发，脚部保持在水边。动作属于状态提示，非真实鸟类行为模拟。
- **月翅标本室**。对照 What Will Bloom 的视觉识别目标。参考[柔性蝶翼研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC7879755/)，让翅面收拢快慢不一，翼尖与后翅有时差。鳞片反光和触角随动作变化。小卡片保留稳定轮廓方便比较。这是美术近似。
- **和弦渡船**。对照 Street Band 的合奏反馈。人物采用旧唱片网印肖像与独立身体。吹奏者嘴唇通过头部局部坐标投影，吹口从该点出发。不同乐器使用不同肘向和臂长。手机上把声音和语言键移到演奏区，避免压住头巾。固定肖像仍未支持逐音节口形。
- **风的留白**。对照 A Flight Through Van Gogh 的方向和色彩阅读。首幅用油画麦田，另两幅保留原有风谷和夜色笔触。前景麦穗按根部受风，指尖燕子转向并错开远近翅与尾羽。画面仍是二维，完成后可收起提示观察笔迹。
- **星钟回廊**。对照 Pip Sings 的听辨。猫头鹰从转头、闭眼三幅独立姿态选择，成功冠饰跟随同一头部锚点。关提示时不按正确音高转头。没有把提示姿态与音频合成写入通用工具。

## 本轮检查点

|作品|画面与动作检查点|离线步骤|
|---|---|---:|
|[钟楼听证会](hearing.md)|听证时关注发言者的口形、耳朵和举证手势，以及旁听者的视线。|88|
|[海橙大道](offset.md)|对照红巴进站，看看路边的交通猫何时转牌。|58|
|[纸鹤字坊](radicals.md)|观察纸鹤前后翼的折角，字块先归位，印章随后才落下。|77|
|[巡星灯塔](new-studies.md)|看领航员如何跟随飞船转头，留意推进器和货舱的变化。|65|
|[月翅标本室](new-studies.md)|看蝶翼从根部展开，前后翅的节奏、鳞光和触角分别变化。|87|
|[星港修理铺](queuecare.md)|盯住夹爪和锡皮机器人，观察焊接及工单中断时的姿态。|90|
|[雾岭试车局](span.md)|检查司机握杆、车轮连杆，以及车身通过桥面时的倾斜。|59|
|[潮间八季](new-studies.md)|在白鹭低头与起身时看足部位置、水纹与鱼群。|97|
|[海港议息会](ledger.md)|对照发言人的口形、讲稿和表态，观察画面能否传达政策变化。|70|
|[潮汐灯塔](gridlight.md)|检查灯塔位置与海岸透视，注意救援船如何响应通电。|63|
|[和弦渡船](new-studies.md)|暂停看鼓槌是否落在鼓面、吹口是否跟着嘴唇、手是否握住琴颈。|73|
|[星砂铸造局](stoich.md)|比较料仓夹爪和工坊猫头鹰的反应，留意开炉动作。|63|
|[风鲸航线](lift.md)|看鲸的鳍与尾尖，检查飞行员收腿和滑翔翼姿态。|49|
|[晒盐湾值班簿](fronts.md)|留意盐工迎风扶帽、收耙与盐田颜色变化。|64|
|[潮汐编队](sequence.md)|比较前后船帆形态与船体在水上的姿态。|49|
|[浮光守夜](reserve.md)|看补光如何引发水母收缩、上浮和触须延迟。|58|
|[风的留白](new-studies.md)|看燕子转向和收翼，留意前景麦穗与指尖移动的层次。|30|
|[星钟回廊](new-studies.md)|观察钟体、钟舌和猫头鹰视线如何先后响应。|48|
|[风中纸翼](gust.md)|对照折翼和开伞，看绳索如何被拉直。|45|
|[云雾茶坊](pour.md)|注意倒水时茶壶的倾斜、壶嘴与水流衔接。|118|
|[雾岬灯语](beacon.md)|留意灯塔闪烁、举灯船员与海面反光。|130|
|[猫咪抽抽乐](balance.md)|看布偶猫蹲伏、收爪、落地，留意尾巴与领结跟随。|57|
|[单核星港](scheduler.md)|比较飞船机翼、起落架和驻留时的不同姿态。|124|
|[铜色山口](slalom.md)|看路面纵深、路缘和车身过弯的侧倾。|92|
