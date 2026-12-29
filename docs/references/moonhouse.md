# 月翅标本室 · 展翅与性状

[游戏源码](../../examples/moonhouse.js) · [测试](../../tests/moonhouse.test.js) · [离线回放](../../examples/moonhouse-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/genetics/ga.json)

参考 [北美蝶蛾图鉴的翅斑位置描述](https://www.butterfliesandmoths.org/species/Papilio-ornythion)，将色相、翅脉和可辨认斑点分开设计。绘制参考图鉴版画的质感，物种、配色和遗传模型均为游戏设定。没有复用图鉴照片。

三列对应蓝、紫、红，第一行展翅，第二行收翅。按胸部定位，六个 S 眼斑分别登记在两种翅姿的局部坐标，再随胸部角度换算。ss 不画眼斑。大图斑缘按鳞纹起伏，小图提高对比并固定展翅，保留基因字母。选中亲本或后代时用两张姿态切换，重心和微转角用 [tweenKit](../../skills/playx-anything/assets/tween.js) 在 0.55 秒内回落，避免为了拍翼拉伸斑点。只设两个翅膀开度，不能据此推断真实蝶类的飞行动力学。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/moonhouse-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 329,772 字节。回读得到 1,022,772 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 87 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
A strict natural history butterfly specimen plate, dorsal view with head UP. Six full butterflies, entire wings and antennae. All are the SAME beautiful elongated swallowtail butterfly species with crisp black vein tracery and fine light-iridescent scales on luminous wing panels and slim dark fringes. NO eyespots, no circles, no polka dots, no decorations on wings, only black vein lines. Variations needed ONLY in the ground color and angle of opening. Top row LEFT: BLUE fully spread front-facing symmetrical butterfly. Top row CENTER: PURPLE fully spread. Top row RIGHT: RED fully spread. Bottom row are the same exact butterflies in the same order (sapphire BLUE, violet PURPLE, crimson RED) with both wings raised halfway toward each other, making narrower silhouettes with the same head size and vertical abdomen, 3D foreshortened wings catching glints. Exquisite 19th century hand-engraved entomology folio with rich saturated hues, soft watercolor and detailed scale texture. No paper background.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
