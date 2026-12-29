# 巡星灯塔 · 座舱肖像

[游戏源码](../../examples/periapsis.js) · [测试](../../tests/periapsis.test.js) · [离线回放](../../examples/periapsis-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/orbit/ga.json)

参考 [NASA 任务控制中心的职责介绍](https://www.nasa.gov/johnson/jsc-mission-control-center/)，区分发射前观察、点火、航行和结算反馈。游戏里的复古网印飞行员是原创虚构角色，不指代真实乘组。太空头盔、耳机、目光和肩带在同一张半身姿势里，避免活动头部滑出头盔。没有引入 NASA 图像。

发射等待时间尚未结束时，目光朝飞船实际所在的左、中、右区间。进入转移轨道才开始 5、19、8 拍的准备、承压和恢复。到站成功才允许展眉举拇指，晚到、擦肩或燃料不足时低头。头像使用独立圆窗裁切，不改变轨道或操作区域。它只给出分段表情提示，目光没有精确跟踪每一个像素，个别姿势的耳麦造型略有差异。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/periapsis-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 397,798 字节。回读得到 721,358 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 65 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
A retrofuturist space-program mission control portrait. Bust of one young woman with curly black hair, brown skin, dark eyebrows and bright eyes, inside a round polished ivory space helmet with burnt orange accents, teal headset and deep blue pressure suit. Inked and screen printed vintage space travel poster art, bold cobalt shadow shapes, apricot edge lights, tiny tactile halftone, clear silhouette. Preserve her face, helmet ring and shoulders in every bust. All busts must include ONLY head, helmet, and upper torso cut at mid chest, no circular backing. TOP row left to right: (1) eyes OPEN facing slightly left, calm focus; (2) eyes OPEN focused frontal serious; (3) looking right eyes OPEN. BOTTOM row: (4) teeth clenched, visibly braced for launch; (5) successful arrival, delighted broad grin, thumb up close to chest; (6) missed, mouth turned down and eyes cast down in frustration.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
