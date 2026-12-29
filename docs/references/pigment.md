# 风的留白 · 画笔与飞燕

[游戏源码](../../examples/pigment.js) · [测试](../../tests/pigment.test.js) · [离线回放](../../examples/pigment-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/brushwalk/ga.json)

参考 [康奈尔鸟类学实验室的家燕资料](https://www.allaboutbirds.org/guide/Barn_Swallow)，用深叉尾、低飞和滑翔停顿突出方向。蓝黑厚涂与橘色喉羽融合油画田野。没有使用鸟类照片或其它游戏的精灵。

胸部是注册点，画笔命中点仍由玩家轨迹决定。上拍、半收、滑翔、下拍、最低点和回收组成变化节拍。经过节点时 [tweenKit](../../skills/playx-anything/assets/tween.js) 为飞燕添加短促上升，断笔或墨尽时收为滑翔。完成画面后飞离，隐藏界面时不留鸟影。转向使用整姿水平翻转，未绘制迎面转弯。插值完全不参与墨量、调色与命中计算。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/pigment-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 163,098 字节。回读得到 1,250,077 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 30 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
A single swallow flying RIGHT. Complete side view of a barn swallow with long forked tail and dark navy wings, cobalt and gold impasto strokes, warm orange throat, pale cream breast, ivory bristle marks. Paint it as a striking oil painting built with thick palette knife dabs and visible directional oil brushwork, just the bird, clear silhouette. Wingbeat cycle of the SAME swallow in each pose. Eye, beak and body always level facing right and the same size across frames. TOP row left to right: (1) both wings highest over back in V; (2) wings lifting to half height; (3) wings swept back out in streamlined glide. BOTTOM row left to right: (4) wings lowered under body on power stroke; (5) wings fully DOWN, lowest point; (6) recovery, swept back with primary feathers spread in fan.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
