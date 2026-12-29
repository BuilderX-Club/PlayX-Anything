# 潮间八季 · 白鹭觅食

[游戏源码](../../examples/lagoon.js) · [测试](../../tests/lagoon.test.js) · [离线回放](../../examples/lagoon-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/ecology/ga.json)

依据 [康奈尔鸟类学实验室的大白鹭辨识页](https://www.allaboutbirds.org/guide/Great_egret/id) 和 [觅食行为资料](https://www.allaboutbirds.org/guide/great_egret/lifehistory)，保留 S 形长颈、锐喙、细腿和伏击姿势。用白羽水彩配合暮潮水面，脚趾按水线登记，倒影限制在水面以下。远处的飞鸟仍用小尺度剪影，近景白鹭用整姿。

上一季模型中的捕获量大于 4 时依次展现观察、俯视、瞄准、入水、回提、仰头和站定。第 25 拍之后，涟漪在入水画格的喙尖处展开，随后保持触水位置。撤回后不重播捕食。该动作只表现已结算事件，鱼群数量由原模型决定。触水时刻是游戏节奏设计，未测量真实白鹭的动作速度。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/lagoon-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 124,812 字节。回读得到 1,302,835 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 97 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
One majestic white egret at dawn, slender full-body naturalistic East Asian watercolor wildlife illustration, luminous white silky plumage with pearl gray-blue feather shadows, warm gold reflections, long amber beak, thin dark legs, pale amber feet. All poses side view facing LEFT. Feet always planted in the same place, no perch. Entire bird fully visible in every frame including legs and toes. A single sequence of feeding behavior, not six different birds. TOP ROW left to right: (1) upright tall S neck looking out; (2) chin tucked looking down; (3) lowering neck to aim with bill pointing down. BOTTOM row left to right: (4) striking DOWN beak touching the same horizontal baseline as the feet with feet remaining planted, head low and neck folded forward; (5) pulling back with beak at knee level; (6) beak tipped slightly UP into the sky gulping a catch, no fish visible.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
