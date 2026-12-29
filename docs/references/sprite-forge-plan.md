# PlayX 人物美术与表演改造方案

2026-12-29 · 方案评审稿。先修《和弦渡船》和《晒盐湾值班簿》的全身动作，再用《海港议息会》和《钟楼听证会》验证表情和视线。保留现有离线交付、单一 Skill 入口和每款的审美选择。本轮只做源码研究与现状复核，不将下述方案算作已接入能力。

## 一、当前问题出在哪

[上一版动作对照](../../out/PlayX-24-Review.html)中的两侧都是 PlayX。它可以定位问题，不能当成与竞品的同机比较。以下判断来自现有截图、动作代码、[GA 逐项核对](game-anything-coverage.md)及其固定版本公开资料。没有重新跑 24 个竞品或委托真人打分。

|看哪里|能复现的问题|先试的改法|
|---|---|---|
|[乐队实机](../../out/studies/resonance/captures/band1.png) · [源码](../../examples/resonance.js) 262–267、373–450|三块精细头部与简化衣身、折线胳膊、圆掌共存。点错和命中改变头角，鼓手仍露齿笑。|保留网印画风，重新定到腰胯、衣摆和鞋底的全身稿。吹口继续随唇，握槌手要画出拇指和杆的前后关系。|
|[盐场实机](../../out/studies/fronts/captures/storm.png) · [源码](../../examples/fronts.js) 305–405|握点虽沿耙杆分配，袖口、手腕、下巴和杆仍可能挤成一个轮廓。|把扶帽、压耙、离手画成不同承重姿势。握住时两手约束在杆上，扶帽时只释放对应手。|
|[报读实机](../../out/studies/ledger/captures/middle0.png) · [源码](../../examples/ledger.js) 208–303|讲话时下颌主要由周期函数推动。侧脸、读稿视线和抿嘴停顿的信息不足。|画读稿、抬眼、迟疑与决定四个表演瞬间。按事件停顿，镜框遮挡随头向变化。|
|[听证实机](../../out/studies/hearing/captures/fox.png) · [源码](../../examples/hearing.js) 424–658|兔、狐、鸮的轮廓区分已有进展，但转头和情绪仍共用部分正面结构。|按物种分别画脸向、耳根、吻部或面盘。发言人先吸气再举证，旁听者视线跟随，判错时松肩收笔。|
|[星钟实机](../../examples/echobells.js) 284–350|成功与失误都可能选同一闭眼头帧。仅靠冠饰和文案区分不够。|成功昂首舒展，失误收翼低头，复听回到中性。关提示后，不得用眼神提前泄露答案。|

对 [catalog](../../examples/catalog.json) 中 24 条 study 源文件做直接调用扫描，18 款用到 backdropKit，2 款用到 .part，1 款用 motionKit，0 款直接调用 figureKit、puppetKit 或 actingKit。这是源码统计，不等于动态依赖追踪。因此同时要给定制 draw 函数留出接入口，不能期待只改默认骨架就改变 24 款。

## 二、Agent Sprite Forge 的源代码路径

[上游仓库](https://github.com/0x0funky/agent-sprite-forge)已完整克隆至同级目录 agent-sprite-forge。本次固定 [76e432e](https://github.com/0x0funky/agent-sprite-forge/commit/76e432ef1901038731ef4404508fe63ab9468342)。对照代码、说明、测试和仓内示例读关键链路，未运行其脚本、安装依赖、调用外部生成服务或引入代码。下列路径有并列分支，实际创作按需要选择。

|环节与代码定位|读到的机制|PlayX 采用建议|
|---|---|---|
|[代码绘制的适用范围](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/codeart2d/references/style-envelope.md#L8-L24)|按实际显示高度与画风选择制作方法，区分代码美术、引导图和精绘资产。|先看游戏实寸。不要套用它的像素高度门槛，也不要强迫每个题材做整套表情。|
|[身份与画风](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/master_still.py#L512-L536) · [定稿记录](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/master_still.py#L1462-L1499)|身份参考保留体型、服装与道具，风格参考描述同一世界的线条与材质。定稿保留朝向、裁切、转换与来源。|从单颗头升级为全身母版。单独保存角色不变量、镜头、场景用光和道具关系，换装时保留原身份。|
|[姿势与成稿分离](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/key_poses.py#L224-L245) · [关键画](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L668-L694) · [过渡画](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L802-L817)|姿势给几何，定稿给人物与光向。先做有意义的关键姿势，再用相邻姿势约束过渡。|动作解算用来给姿势和接触位置。大转身、前后手交换、抬臂遮脸要重画相应躯干与衣袖；细小摆动可用分层。|
|[局部返修](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L2301-L2350) · [局部修改检查](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dmap/scripts/edit_locality_check.py#L101-L199)|在像素路线中，手部放大后按原轮廓和握柄关系返修；地图工具处理前后图的坐标对应。|记录坏帧、改动区域和前后相邻帧。修手时同时看掌心、袖口和柄，保住区域外脸和服装，避免整套重抽。|
|[视频分支](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/sprite_set.py#L483-L505) · [调色](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/colour_lock.py#L243-L329) · [时间重排](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/retime.py#L498-L590)|一个视图一个动作，处理颜色漂移，把原始时间重排为游戏事件时间。|有授权素材时才选择这条路。把衣服漂色和合理的环境变光分开。画面对齐玩法时钟，不能为了演完动画延迟按键反馈。|
|[帧装配](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L745-L828) · [时长与事件](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L350) · [运行时约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18)|区分画格、注册点、局部接触点和物理碰撞。对关键时刻和帧时长单独记录，打包后回读。|统一整段动作的裁切基准，保留腾空、呼吸与反冲。不能每帧按脚底重新拉齐，也不能从透明边界自动改碰撞体。|
|[地图光源](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dmap/scripts/extract_scene_lights.py#L126-L222) · [场景后处理](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dmap/scripts/hd2d_stage.py#L194-L240)|场景灯、发光、整体颜色分别处理。|先对齐同一镜头的主光、暗面、轮廓厚度与接触阴影；亮点只能作为光源候选。衣纹和网点跟随服装局部，HUD 单独处理。|
|[审阅](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/animation_review.py#L150-L177) · [导出回读](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/export_engine.py#L1014-L1057) · [局限](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/docs/known-limitations.md#L5-L26)|回读能发现坏包、漂移和重复帧。作者区分数值检查和视觉认可。|在 Studio 里并排看实寸、轮廓、接触帧和整场。最终验证放在真实 ZIP 解出的文件上，分开记录自动通过和人工认可。|

值得直接打开的上游仓内示例有 [全身母版到像素成稿](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/src/hibit/hibit-master-to-pixels.png) 与 [接触时刻重排](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/src/v040/attack-before-after.png)。后者展示了怎样让一次蓄力动作更早到达关键接触帧，不能把示例时长套给所有游戏。

上游有五个技能目录。[共享文件清单](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/shared/VENDORED.json)说明它为独立安装复制了共享工具。PlayX 保持单入口和一份公共实现。仓库标注 [MIT](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/LICENSE)，另有[第三方说明](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/THIRD_PARTY_NOTICES.md)。若后面移植代码，逐文件记录版本、改动和许可通知。展示媒体、字体、模型输出另核授权，不把参考图打进模板。核心研究不需要引入 Python、NumPy、Pillow、SciPy 或新的服务端。

## 三、接入现有系统的建议

1. **创作入口**。在原 [Skill](../../skills/playx-anything/SKILL.md) 的美术诊断分支下选择路径。先看实寸镜头，列出最要紧的一次动作。产出一张全身入景稿、三到五张关键姿势和一个失败反应。同一角色可以有不同服装与朝向，不从项目名推断画风。
2. **资产记录**。复用现有工程媒体清单的版本机制，新增可选角色条目。记录身份来源、风格来源、比例、视角、部件遮挡、各帧局部支点、握点、帧时长和事件。文件和参数由作品提供。源图、审查记录、失败样本留在创作端，游戏只嵌入用到的裁片。旧项目无需迁移才能运行。
3. **身体与动作**。延用 [motion](../../skills/playx-anything/assets/motion.js) 的关节、支撑、握点与动作相位。复用 [figure](../../skills/playx-anything/assets/figure.js) 的 drawLimb、drawSuit、drawHead 和 [backdrop](../../skills/playx-anything/assets/backdrop.js) 的局部坐标投影。小角度用连续衣袖或带权重的表面，肘部保留褶皱及体积，整姿变化用画好的关键帧。固定手柄先放道具再求双手，随身道具从主手推导副握点，防止互相牵引。
4. **面部与表演**。上游最值得借的是整姿一致性。未见可直接解决 PlayX 各种脸型的通用表情解算器。扩充 [acting](../../skills/playx-anything/assets/acting.js) 的注视、眨眼、情绪、下颌通道。将视线目标、眼睑、眉形、嘴形和头姿独立控制。对角色定义可用组合和缺帧回退。转向时先看目标、再转头、再带肩；动作打断时从当前姿态过渡。表情同步肩部、呼吸与抓握。无对白用意图和停顿，不宣称音素同步。
5. **运行时与 Studio**。在 [stage](../../skills/playx-anything/scripts/stage.mjs) 按需内嵌资产。复用 60 Hz 模拟时钟，给图集动作增加可变帧时长，不改变旧 [特效采样](../../skills/playx-anything/assets/performance.js)。事件仅向表现层同步。复用 [双片对照](../../skills/playx-anything/scripts/compare.mjs)，新增实寸、灰度、前后帧叠加和握点显示。保持 Studio、CLI 和独立游戏采用同一份角色数据。
6. **验证与发布**。保留原 [断网验证](../../src/offline.js) 和现有操作路径，加普通动态与减弱动态双回放。检查分辨率、透明边缘、镜像、关节、超界和文件回读。再由人看全身轮廓、跨帧身份、接触、情绪和材质。只从通过的成品更新实机物料。保留单款 8 MB 本地检查口径，合集体积另列。

### 互补调研

- [Godot 的二维骨骼](https://docs.godotengine.org/en/stable/tutorials/animation/2d_skeletons.html)和 [Inochi2D](https://github.com/Inochi2D/inochi2d)提供连续表面与分层变形思路。先试肘部、肩头的小范围形变，避免用一张正脸强转出侧脸。
- [Synfig Switch Group](https://synfig.readthedocs.io/en/latest/layers/switch_group.html) 与 [Ren’Py LayeredImage](https://www.renpy.org/dev-doc/html/layeredimage.html)用于理解姿态组替换、互斥部件与缺图回退。[Live2D 表情机制](https://docs.live2d.com/en/cubism-editor-manual/facial-expression-system/)仅参考参数混合思路，不引入商业运行时。
- [Krita 局部裁切与透明度继承](https://docs.krita.org/en/tutorials/clipping_masks_and_alpha_inheritance.html)和 [OpenToonz 逐帧绘制](https://opentoonz.readthedocs.io/en/latest/drawing_animation_levels.html)适合检查袖片材质跟随和轮廓跨帧稳定。
- [Godot SpriteFrames](https://docs.godotengine.org/en/stable/classes/class_spriteframes.html)和 [Aseprite Frame](https://aseprite.org/api/frame)比较帧时长表达。[Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync)只在有授权的实际对白时再评估。辅助来源以公开文档和项目描述为主，未逐一安装测试。

## 四、24 款的改造顺序

首批 A 验证两种不同画风下的身体和接触，B 验证面部与物种差异。后续按主体分类，C 为小角色，D 为动物或拟人主体，E 为器物及机械。批次是研发建议，不应写入游戏运行时。每行链接到 PlayX 已有源码。参考项目链接见[原清单](game-anything-coverage.md)。

|批次|Game-Anything 参考|PlayX|要解决的问题和实机观察点|
|---|---|---|---|
|A|Street Band|[和弦渡船](../../examples/resonance.js)|网印全身稿，演奏前屏息、落槌、反弹、失误收手，查吹口与琴颈。|
|A|Tomorrow's Sky|[晒盐湾值班簿](../../examples/fronts.js)|水彩盐工侧身承重，扶帽和推耙切换时验证另一手不脱杆。|
|B|Twelve Months at the Bank|[海港议息会](../../examples/ledger.js)|报刊人物从读稿到抬眼，遮住文案分辨犹豫和决断。|
|B|Objection!|[钟楼听证会](../../examples/hearing.js)|兔、狐、鸮分别设计头向与握笔、举卷、展翼，区分举证和答错。|
|C|Green Wave|[海橙大道](../../examples/offset.js)|帽檐、旗杆和手形服务小尺寸停放信号，避免遮住车队。|
|C|Space Courier|[巡星灯塔](../../examples/periapsis.js)|用头盔内的眉眼和点头表达偏航与抵达，不占轨迹空间。|
|C|Truss Me!|[雾岭试车局](../../examples/span.js)|司机制动手和杆对准，车体随桥面倾斜时司机不漂移。|
|C|Glide Home|[风鲸航线](../../examples/lift.js)|人与吊带、翼面共同承重，失速时腿和肩有反应。|
|C|Light the Town|[潮汐灯塔](../../examples/gridlight.js)|船员举灯与支路通电同步，检查暗背景下剪影可读。|
|C|Relay 09|[雾岬灯语](../../examples/beacon.js)|船员发信动作与亮灯节奏一致，提前动作不能提示答案。|
|D|Pip Sings|[星钟回廊](../../examples/echobells.js)|换独立成败表情并区分收翼与舒展，盲听不泄题。|
|D|WRECK IT!|[猫咪抽抽乐](../../examples/balance.js)|软布偶落地压缩、耳尾滞后和爪下阴影一致，着地不滑脚。|
|D|What Will Bloom|[月翅标本室](../../examples/moonhouse.js)|展翅与收拢时翼面有曲度，属性斑点与翼脉共同运动。|
|D|Ten Winters|[潮间八季](../../examples/lagoon.js)|鹭脚锁水面，探水时颈部和喙、涟漪与捕食时刻对应。|
|D|Auntie Chen's Pills|[浮光守夜](../../examples/reserve.js)|水母各自响应补光，触须延迟与明暗变化分开，数值仍清楚。|
|D|A Flight Through Van Gogh|[风的留白](../../examples/pigment.js)|飞燕转向时重画远近翼交叠，指尖命中位置保持稳定。|
|D|Not One Atom|[星砂铸造局](../../examples/stoich.js)|机械鸮起跳、夹爪锁料和落炉有先后，金属反光跟随炉光。|
|E|Who's Next|[星港修理铺](../../examples/queuecare.js)|机壳分层和工位遮挡明确，焊臂停在工单目标而非脸上。|
|E|Piece by Piece|[纸鹤字坊](../../examples/radicals.js)|折纸折痕随翼面移动，印章压下与字块对齐。|
|E|Big-O Warehouse|[潮汐编队](../../examples/sequence.js)|船帆受风与交换轨迹分开控制，船体在水面保持吃水感。|
|E|Air Mail|[风中纸翼](../../examples/gust.js)|纸翼倾侧、伞绳张紧与投影同步，上一条轨迹保持清晰。|
|E|Three Glass Jars|[云雾茶坊](../../examples/pour.js)|把壶嘴作为水流起点，液面保持水平，收流后再回位。|
|E|Clinic Scheduler|[单核星港](../../examples/scheduler.js)|区别等待、阻塞、唤醒的机翼轮廓，喷口不盖住槽位。|
|E|Sunset Run|[铜色山口](../../examples/slalom.js)|车身侧倾与轮胎触地分开，抓地变化可读，弯道不漂浮。|

## 五、何时可以进入共享 Skill

- A 组先拿同组输入下的旧版、全身关键姿势版、关键姿势配局部动作版比较。保留原有头部支点方案为基线。横屏、窄屏都查准备、接触、回收、失败和中断。手到握柄的误差在有效接触时间内按角色实寸记录，释放后不再强锁。初次只给手工标注的容差，不把某款的像素阈值推广到其他作品。
- B 组隐藏文字和结果图标观察角色反应，让未看过设计稿的人判断谁在听、谁在发言、是迟疑还是失落。记录误读与截图，不用色差或骨骼通过率替代审美验收。保留不适合形变的失败例。
- 新方法至少在另一题材复用，第二款仅提供作品数据即可工作，且共享代码不增加角色名、游戏 ID、固定脸型分支。不能转移的画法留在作品。两组试作未验证前，保留在实验层。
- 并行分工建议为全身与道具、脸部与表演、场景合成、引擎与实机验证。第一批评审物是两款全身入景稿和原速短动作。若还像贴头人偶，先回到母版和服装轮廓，不批量扩到 24 款。
