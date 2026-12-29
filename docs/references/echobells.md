# 星钟回廊 · 聆听和反馈

[游戏源码](../../examples/echobells.js) · [测试](../../tests/echobells.test.js) · [离线回放](../../examples/echobells-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/reef/ga.json)

参考 [康奈尔鸟类学实验室的鸮类转头介绍](https://academy.allaboutbirds.org/can-owls-turn-their-heads-360-degrees/) 和 [大角鸮观察资料](https://www.allaboutbirds.org/news/bird-cams-faq-great-horned-owl-nest/)。星纹披风与绿松石吊坠属于原创幻想设计，双脚与栖木固定。号钟声波在角色后方展开，防止高亮线穿过眼睛。

视觉提示打开时，听到钟声先短促展翼，然后转头。纯听期间五个钟位使用同一中性姿势，不提前显示答案。正确时先小幅振翅再昂首欢呼，错误时收翼低头。减少动态效果时直接显示对应结果。姿态采用左、中、右三个方向，不能替代音高标记。没有变更原音频或出题方式。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/echobells-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 297,784 字节。回读得到 866,005 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 48 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
One and the same plump little owl astronomer, whimsical hand-painted fantasy storybook creature in moonlight. Midnight indigo and cream feathers with tiny gold accents, little ear tufts, huge amber eyes, tiny golden beak, a single luminous turquoise pendant on the chest. Detailed gouache, delicate highlights in individual feathers, warm golden top rim set against cool cobalt shadows. EACH pose is a whole owl from ear tufts to both visible feet, always perched at same foot level, feet planted close together, no branch shown. TOP row left to right: (1) looking up LEFT with open attentive eyes; (2) looking straight ahead, calm neutral eyes open; (3) looking up RIGHT with open attentive eyes. BOTTOM row: (4) beak slightly open, both wings half spread, startled by sound; (5) jubilant victory cheer wings raised high and head high, delighted open mouth, eyes closed with joy; (6) sad and disappointed, head lowered, wings droop, half-lidded downcast eyes, mouth closed.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
