# 晒盐湾值班簿 · 2026-12-29

[原创规则与画面](../../examples/fronts.js) · [六日复盘](../../examples/fronts-offline.json) · [数值测试](../../tests/fronts.test.js)

|参考|提炼|使用范围|
|---|---|---|
|[美国国家气象局 · Basic Weather Education](https://www.weather.gov/crp/weather_education)|用气压、云和风共同描述天气变化。|保留多信号判断。游戏阈值为虚构。|
|[英国气象局 · Waving front](https://weather.metoffice.gov.uk/learn-about/weather/how-weather-works/waving-front)|锋面运动可能延缓，天气持续时间随之变化。|相同午间数据在傍晚分成三条路径，体现额外信息的价值。|
|[Unidata MetPy · Meteogram](https://github.com/Unidata/MetPy/blob/main/examples/meteogram_metpy.py)|将观测量按统一时间轴分面呈现。|独立绘制并排趋势图。没有嵌入 Python 代码或实时天气。|

按 1 追加一次观测，按 2 轮换敞开的盐田数量，按 3 改变风泵状态。空格确认并查看次日结果。午间首次趋势用早上到中午的斜率外推，有「未定」提示时同一趋势可对应不同后续。额外观测消耗盐。六个虚构天气过程旋转出场顺序，模型不支持真实天气预报。

## 对照与迁移

[Tomorrow’s Sky](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/weather/ga.json) 对照天气证据推断与次日验证。沿海盐田以留卤替代单次押注。B 切换留卤和收盐，每格牺牲当日 2 盐换未来晴天额外 4 盐，盖好可抵雨，季末不兑现。参考 [美国农业部归档的海盐生产资料](https://www.ams.usda.gov/sites/default/files/media/Sea%20salt.pdf#page=11) 的分池浓缩概念，数值虚构。盐工、码头库存和盐田色泽随操作变化。尚未区分云属或气温预报。候选为带天气暴露成本的跨日库存机制。

## 美术与表演复核

[Tomorrow’s Sky 的美术说明](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/weather/ga.json)让我们关注角色在手绘远景中的明暗关系。初版盐工用分段线条画手臂，手和耙虽然能绑定，袖口和肩膀的轮廓在举手时仍然割裂。第二版使用内置图像生成工具独立创作[九张透明整姿](../../skills/playx-anything/assets/landscapes/fronts-cast.webp)。保留山坡上的石磨和原创海岸画，活动风泵、盐池、风向袋和木板上的卤水存量继续读取游戏状态。脚下改成固定的工作台，站姿和耙头有共同的支撑面。

### 研究与改造

|参考|在本作的使用和边界|
|---|---|
|[Agent Sprite Forge · 区分角色与风格参考](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/master_still.py#L513-L535)|把角色身份、镜头和画法分开写。使用同一次生成中的同一角色，第一格作为事后检查的站姿基准。没有输入第三方角色图，也没有预先生成独立母版。|
|[Agent Sprite Forge · 关键姿势、接触与时长](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md#L11-L66)|用前脚和地面约束站位，整个动作统一缩放。九宫格只装图，播放顺序、停顿、过渡和事件另行编排。只读研究，未运行或拷入代码。|
|[OpenToonz · 洋葱皮和画格检查](https://opentoonz.readthedocs.io/en/latest/drawing_animation_levels.html)|按相同镜头逐帧检查姿势、手指与工具的重叠。此次检查用浏览器同视野截帧，不依赖 OpenToonz。|
|[Godot · 角色关节层级](https://docs.godotengine.org/en/latest/tutorials/animation/cutout_animation.html)|早期用关节层级跟随工具。新版保留道具接触点的思路，使用耙头的局部坐标驱动盐粒。手、宽袖和耙已经一起画在整姿里。|

### 可复用的做法

1. 从透明轮廓获得每格边界，允许不同大小。原图是 1254 × 1254，中间一格的弓步耙头延伸到横坐标 837。等分切线会在 836 切断它。脚本按实测设置这一格的横向区域为 [408,852)，包含两侧余量。
2. 全部姿势以右侧支撑靴的踝部横坐标和鞋底纵坐标为基点。横屏每个源像素占 0.444 个游戏单位，竖屏占 0.412。弓步主动降低身高，不能再按单格包围盒归一化。让脚底尽可能贴牢木板，允许后脚拉开步距。
3. 用 60 Hz 游戏时钟安排停顿。观测从抬手 8 拍到遮阳 42 拍，再用 10 拍放下手、13 拍站回。开田和留卤触发挥耙，依次是准备 8 拍、推 13 拍、过渡 5 拍、回拉 12 拍、站定 10 拍。风暴优先扶帽，晴雨则按净收成表现，整季结束优先看是否达标。减少动效模式直接显示关键动作。表演不锁输入、不调用结算。
4. 图集保留分离的地面与耙头锚点。换角色时需要重新量图和设计行当动作。测试约束切格、鞋底、时长与状态映射，不能单独证明五官一致或表演自然。

### 图像记录与局限

以透明背景生成一次。源 PNG 的 SHA-256 为 `ea103a72022d70bfa2b45c7dfbe34ff226b43fc8f39f87e8e524738476dd841b`。用 `cwebp -q 89 -m 6 -alpha_q 100 -sharp_yuv` 生成 448456 字节的 WebP。图集有 1029405 个全透明像素。用 FFmpeg 读取两份文件的 8 位 alpha 平面后，SHA-256 均为 `57ad2356e621cbba67bd5c6cade4f80c3f9510a4df947784e38a389801976328`。颜色为有损压缩，透明度未变。

已用横屏中文与竖屏英文游戏画面复核各姿势，重点看指尖碰帽、两手握耙和前靴接地。画面为有限关键姿势，转身、自由换装和手指连续插值不在本作实现范围。姿势间斗笠轮廓、后脚位置和耙头角度有手绘差异。

### 初次生成的英文提示词

```text
Generate a square production-ready 2D game sprite atlas of NINE separate full-body drawings on absolutely transparent background, arranged in EXACTLY 3 columns by 3 rows of equal imaginary square cells with large clear gutters. Do not draw grids, lines, captions or numbers. Read row-major left to right. No repeated ghost layers. All NINE figures entirely inside their own cells including the hat, toes and entire tool. Each woman's hips on the centerline of her cell, boots planted at the same ground baseline at 86 percent cell height, hat about 13 percent from top. Frame the whole body and complete rake every time. 
IDENTITY: one and the same original East Asian young adult female salt farmer, short dark indigo hair tied in a small low bun behind her head, expressive dark eyes and sun-flushed cheeks, wide golden woven conical straw hat with russet edge and blue chin tie, vermilion-orange linen wrap jacket with short wide sleeves, a bright turquoise neckerchief trailing to the LEFT, navy waist sash, loose cropped deep indigo trousers with ochre bindings and dark work boots. All frames three-quarter profile facing RIGHT, two feet apart, friendly and determined. Height about four heads tall with clearly expressive eyes. 
ART: wonderful vintage seaside storybook illustration, fine dark indigo tapered brush outlines, delicate gouache drybrush on clothing and straw, warm golden light from upper left, cool hard-edged blue-violet cel shadows on fabric folds. Lived-in tactile material detail; painterly and charming. Not flat vector, no 3D, no gradient shadow. Use large readable shapes, contrast at thumbnail size. 
PROPS: Only a single slim straight wooden handle salt rake with a short T-shaped wooden paddle at its lower-right end, held in her natural hands. Rake tip stays on the ground to her right. 
TOP ROW: 1. relaxed neutral stance holding rake diagonally with both hands; 2. alert stance eyes lifting toward sky, one hand rising from the rake toward cheek; 3. looks up to the right with raised eyebrows, shielding eyes with fingertips touching outer brim of straw hat, other hand still holding the planted rake.
MIDDLE ROW: 4. shifts weight back to prepare a stroke, arms outstretched, tool tip to the right. 5. deep bent-knee lunge, torso leans strongly right, both hands gripping same rake, pushes paddle out to the right; 6. leans back with bent elbows pulling the paddle back toward her boots, scarf following her motion.
BOTTOM ROW: 7. broad happy grin, eyes joyfully curved, a triumphant fist lifted beside her face and other hand holds the upright rake. 8. startled by sudden gust of wind, leaning into it, one hand grips hat tightly on head, squinting, scarf billowing straight left, feet braced, other hand on rake. 9. slumped shoulders and wistful disappointed frown looking down at feet, leaning tired on rake.
STRICT: Nine unique whole drawings of the SAME person. Clean transparent alpha. No scenery, no water, no white sticker border, no cast shadows, no ground plane, no effects, no text.
```
