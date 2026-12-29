# 《钟楼听证会》发言、打断与举证 · 2026-12-29

[游戏源码](../../examples/hearing.js) · [离线验收](../../examples/hearing-offline.json) · [规则测试](../../tests/hearing.test.js)

|来源|做法与取舍|
|---|---|
|[Ink · Writing with Ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)|用分支和汇合表达选择的后果。游戏只有 12 段发言，直接实现开场、发言、举证和记录状态，不带叙事引擎。|
|[Godot · Timer](https://docs.godotengine.org/en/latest/classes/class_timer.html)|参考计时暂停和到期信号。在现有舞台的模拟时钟上计时，暂停时不会错误结算。|
|[MDN · Anatomy of a video game](https://developer.mozilla.org/en-US/docs/Games/Anatomy)|输入、规则更新和绘制分离，便于验证钟声到期和按键顺序。|

章程完全虚构，没有现实法律意义。先判断是否转述，再核对底账。转述即使碰巧与记录相符也要先问来源，提出矛盾后必须指出具体记录。发言时间用尽自动入册，举证到期则失败。暂停键 P，语言键 L，1/2/3 执行动作，空格继续，R 重开。

检查正常入册、错误打断、错引、传闻优先、两种超时、暂停和恢复。三场完成后可重开。没有真实听证程序或法律知识教学的验证。

## 密封底账

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/objection/ga.json)重点是发言时机、具体理由和放行，画面以高机位立体法庭组织角色。本作聚焦虚构小镇，增加彩窗议事厅、随发言举起的卷轴、衣领纹饰、分角色抬臂与眼神。没有真实法条和现实法律建议。

参考 [Ink 的一次性选择](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md) 和 [Choice 实现](https://github.com/inkle/ink/blob/master/compiler/ParsedHierarchy/Choice.cs)。开场按 S 切换密封章程并轮换证词顺序。亲历发言必须先点相关底账或按 A/B，只可启封一次。转述须直接追问，擅自开封会失败。迁移候选是让取证本身消耗机会，目前测试了漏查、越权与引用错误底账。

## 议员的整姿表演

[上一轮方案](sprite-forge-plan.md)记录了手绘轮廓试验。原先的耳根、眉眼与手腕可以分别移动，但从听到说、从挺身到失落时，三位角色仍在共用相似的正面脸形和袖口结构。本轮按角色分别绘制完整半身姿态，背景继续使用[彩窗议事厅](../../skills/playx-anything/assets/landscapes/hearing.webp)。钟针仍跟随游戏时间，桌沿遮住腰部。

|席位|辨识特征|角色动作|
|---|---|---|
|左席兔叟|白胡须、圆框眼镜、酒红丝绒、青羽笔|开口前举手，强调时提笔展掌，失落时耳朵垂下|
|中席赤狐|黑耳尖、青蓝织锦、红带纸卷|听讲时抱卷，开口前抬掌，核准后双手收卷|
|右席灰鸮|棕金面盘、琥珀眼、蓝金披风|吸气展开近翼，发言时举翼，失落时收翼低头|

### 方法与取舍

- [Agent Sprite Forge 整姿绘制](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L668-L694)、[根锚与裁切](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18)、[动作时长](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L350) 启发了本地的整姿、锚点与时序分离。未引入上游代码、素材或服务。每行共用固定座席和腰线。手工登记各画格的源坐标，允许垂耳、抬翼和耸肩自然改变轮廓，不按每帧的透明范围拉伸人物。
- [Synfig Switch Group](https://synfig.readthedocs.io/en/latest/layers/switch_group.html) 在同一时刻展示一个子层。[Ren’Py Layered Images](https://www.renpy.org/dev-doc/html/layeredimage.html) 将可选外观按属性组织。此处只保留互斥的整姿组，毛发、服装、指掌与手持物一次换画，防止道具从手上滑开。灰鸮原画朝右，整行固定镜像朝向厅内。试过让赤狐随发言人切换朝向，纸卷会突然换手，现固定持卷侧。没有为每一种邻座方向画独立侧脸。
- [Rhubarb Lip Sync 的口形简化记录](https://github.com/DanielSWolf/rhubarb-lip-sync/blob/master/CHANGELOG.md) 提醒短动作要留出读形时间。[本地姿势时序](../../skills/playx-anything/assets/pose.js) 按模拟时钟计时，每秒 60 拍。三位开口前分别停 13、9、19 拍，再进入强调、停顿和回落。发言循环只使用旁听、准备和发言三种姿势，不能提前泄露判断结果。核准和失落各自播放一次并保持末帧，旁听者错开点头。暂停冻结时钟，减少动态效果时直接选择代表姿势。没有对白音轨和逐音节同步。
- [第一轮表情方案](https://en.esotericsoftware.com/forum/d/18158-starting-help-different-character-expressions)及[分层动作工具](https://github.com/egorfedorov/spine-mcp)作为研究索引保留。当前未使用第三方角色运行时。

### 资产与复验

内置 imagegen 生成新的透明 [hearing-cast.webp](../../skills/playx-anything/assets/landscapes/hearing-cast.webp) 原稿，压缩时使用 cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv。图集为 1536 × 1024，体积 356,790 字节。回读 alpha 后确认 742,161 个像素全透明，其余透明度为 29、87、156、215 或 253。以 alpha 至少 25、面积大于 500 像素统计出 15 个独立主体。图集里的留白与等分线略有偏差，第三行举翼格右侧裁到源坐标 x=928，保留翼尖。调整后的图集仍为有损压缩，外缘的细毛和笔触在小屏上会变软。

在 1040 × 690 中文横屏和 420 × 800 英文竖屏逐帧查看准备、发言、停顿、举证、核准、失败。观察卷轴是否换手、羽毛是否裁掉、影子是否越过桌面。用 [原有离线操作](../../examples/hearing-offline.json) 对阶段 HTML 回放 88 步。该检查覆盖浏览器模拟和两种画幅，不代表真实设备验收。候选复用范围为画格登记、时序与无障碍状态选择，角色姿势、光向、道具和画风由每个作品独立设计。

### 图像生成提示原文

```text
Original high-end painted 2D character sprite sheet for a storybook game. Landscape 3:2 transparent PNG. EXACTLY 15 separate WAIST-UP anthropomorphic animal character busts in an invisible grid of FIVE equal columns and THREE equal rows. Five different sequential acting poses per character. Center all 15 individually, SAME scale throughout each row, generous clear transparent gap between all neighboring figures horizontally AND vertically, no touching, all ears and hands inside individual grid cells. Each waist has a straight horizontal hem at the bottom so it can be hidden behind a desk. Do not draw desks, scenery, backdrops, ground, shadows, numbers, letters, symbols, labels, logos, frames, or grid lines.
Painterly whimsical Vienna Art Nouveau animal parliament in a clocktower. Film-quality detailed watercolor gouache painting with fine dry-brush fur, warm amber soft light from upper left, cool sapphire reflected rim, rich dark accents, soft atmospheric shadows ON the clothing, believable animal paws attached to tailored sleeves, sweeping silhouettes, elegant lively eyes, readable expressive faces at a small size. Every bust includes shoulders and outfit down to the waist, not just head. No thick geometric outlines. Preserve exact outfit, facial features, markings, and proportions across poses of each animal.
TOP row all five images are the very same elderly ivory white rabbit scholar, long pink lined ears, tiny wire brass round spectacles, fluffy moustache, maroon velvet professor jacket, ivory cravat, turquoise feather pen always held in his right paw. Slightly facing screen RIGHT. 
MIDDLE row all five are the same sharp red fox with orange russet fur, ebony ear tips and cream cheeks, elegant teal blue brocade waistcoat, cream shirt and golden brooch, holding a small rolled parchment with red ribbon. Center frontal.
BOTTOM row all five are the same round brown and cream tawny owl magistrate, dramatic brow tufts, big luminous amber eyes, feathered wings instead of hands, dark sapphire cloak edged in gold with a round amber medallion. Slightly facing screen LEFT.
All three rows share these FIVE poses in this exact LEFT-to-RIGHT column order:
1. attentive listening, curious open eyes, beak or mouth closed, upright relaxed with paws/wing low.
2. preparing to speak, cautious eyebrow raise, lips parted a little, paw with prop or wing lifted to chest.
3. emphatic speech, wide open mouth or open beak with happy vigorous expression, lifting prop or wing in a strong clear argument.
4. disappointed, head bowed, weary eyelids, downturned mouth, drooping ears, prop or wing lowered.
5. delighted approval nod, warmly smiling with eyes closed peacefully, prop or wings folded to heart.
Final layout MUST BE five columns by three rows of 15 distinct complete animal busts, transparent all around and between sprites.
```
