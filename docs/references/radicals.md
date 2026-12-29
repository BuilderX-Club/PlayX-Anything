# 《纸鹤字坊》形旁、声旁与换位 · 2026-12-29

[可编辑游戏](../../examples/radicals.js) · [离线操作](../../examples/radicals-offline.json) · [最短路径测试](../../tests/radicals.test.js)

一列由两块活字组成。把形旁和声旁分到不同的行，交换同一行中任意两块不同部件。前两关固定声旁，第三关固定形旁，后面两行都需要换位。每步同时改变两列，在次数限制内完成三列。错误可以撤回。蓝绿色印出完整对应的字，空点只表示该组合未收录。

|来源|采用内容|
|---|---|
|[识记这几个带“青”的汉字](https://m.fx361.com/news/2022/0216/10031545.html) · [汉典 清](https://zdic.net/hans/清)|青声组「清、情、晴、睛、请」。声旁是近音提示，注意睛读 jīng。|
|[汉典 抱](https://zdic.net/hans/抱) · [泡](https://zdic.net/hans/泡) · [跑](https://zdic.net/hans/跑) · [饱](https://zdic.net/hans/饱)|包声组采用上文词语中的普通话读音。以「气泡」「奔跑」限定多音字。足用独立字形标注，在跑字里按足字旁书写。|
|[汉典 湖](https://zdic.net/hans/湖) · [蝴](https://zdic.net/hans/蝴)|胡声组，两字同为 hú，必须靠词义分开。|
|[Make Me a Hanzi](https://github.com/skishore/makemeahanzi/blob/master/README.md)|参考字形拆解与字源字段的区别。未引入该项目的数据、字体或笔画图形。|

仅收录 11 个简体常用字，按现代教学拆分和指定词语判定，非通用字源或全读音词典。键盘 1–3 选第一行，4–6 选第二行，Z 撤回，空格看规则或继续，L 切换界面语言，R 重开。英语界面保留汉字与拼音。单元测试穷举换位路径，六关都可恰好在预算内完成。

## 联印

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/hanzi/ga.json)以街市订单驱动拆字、书写和盖章。本作保留字义与读音的双重线索，改用纸鹤和刻版。纸鹤的远近翼、喙尖和下落的枫叶分别运动。桌面可见远山与塔楼，手机保留活字空间。未覆盖会意字、笔顺与客流。

点联印或按 B，两列的形旁和声旁一起换，要求两行都能换，每页只能成功发动一次。前三页有一行全相同，联印适合从第四页开始用。错误时可撤销，连同机会一起恢复。参照[开源拼图求解器](https://github.com/Sudharsan10/TilePuzzelSolver-App)的状态搜索，测试用广度优先搜索验证末关最短三步。可迁移候选是把一次性操作的可用性也写进搜索状态，避免误合并同棋盘的不同解法。

## 折纸与落印

[原参考](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/hanzi/ga.json)以纸墨、笔触和制字过程建立联系。这里改用宣纸山景、木刻边角和卷轴。组字完成后印章只落在刚换过且对齐的列，先等字块归位，再落章、抬章，留下朱印。

对照 [Blender 刚性折纸项目](https://github.com/asahidari/rigid_origami_folding_b3d) 与 [折叠和姿态分离的动画说明](https://superhivemarket.com/products/foldwright-procedural-origami-collection/faq)，将鹤颈、喙、远近翼按折痕分开运动，前后翼错相，鹤嘴随头转向。使用二维分面近似，未导入模型或求解折叠碰撞。


## 纸鹤字坊 · 落印与离纸

[游戏源码](../../examples/radicals.js) · [测试](../../tests/radicals.test.js) · [离线回放](../../examples/radicals-offline.json) · [参考方向](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/hanzi/ga.json)

对照 [折纸振翅鸟](https://www.origami-fun.com/origami-flapping-bird.html) 与 [传统折纸动作索引](https://www.origami.kosmulski.org/instructions/flapping-bird-traditional)。折纸纹理、朱砂色纸背与金线来自完整画格，保留浅色宣纸远景。旧版分面近似由六幅完整折纸画替换，纸鹤的颈、喙、尾与机翼共享同一个折面注册点。

活字换好后 0.32 秒开始落印，印面在第 0.536 秒接触纸面，纸鹤低头后展开。末页三只纸鹤错开离开卷轴。折翼画格由离散时序驱动，印章触纸与起飞轨迹用 [tweenKit](../../skills/playx-anything/assets/tween.js) 插值，未模拟纸张碰撞。印章只表现正确组合，撤回后不会重放先前的落印。

### 整姿与验证

本地研读 [Agent Sprite Forge 的注册点与裁切约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md#L3-L18) 与 [时长和循环方式](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L315)。按部位的实际位置登记锚点，使用 PlayX 的 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js) 切换整幅画格，未引入上游代码或运行时。

内置 imagegen 生成[独立图集](../../skills/playx-anything/assets/landscapes/radicals-cast.webp)的原始透明 PNG。以 `cwebp -q 89 -alpha_q 20 -m 6 -sharp_yuv` 压缩为 1536 × 1024 的 WebP，共 163,904 字节。回读得到 1,272,917 个全透明像素，alpha 至少 25 且面积大于 500 的主体有六个。压缩会削弱细部边缘。已检查中文横屏 1060 × 660 与英文竖屏 428 × 803 动作画面，离线 HTML 运行原有 77 步计划。浏览器模拟没有覆盖真实设备性能或用户验收。

### 生成提示原文

```text
Create a professional sprite atlas for a new original game. Landscape 3:2, true transparent background (RGBA PNG), exactly SIX isolated figures evenly spaced in a rigid THREE COLUMN by TWO ROW invisible grid. Each of its SIX square cells shows exactly one COMPLETE pose surrounded on every side by transparent margin. Keep each silhouette inside its own cell with 9% padding. No overlapping neighboring figures. Same scale, proportions, and lighting in every pose. All subjects are separate; absolutely no labels, ground shadows, backdrops, water, textures outside the figure, platform, grids, frames, text or numbers. 
A single delicate Japanese origami paper crane in side view facing right made of textured warm ivory fibrous paper with cinnabar vermilion underside and a small gold foil crease. Crisply folded angular triangular neck, pointed beak, classic origami long spike tail. Absolutely no real feathers, no eyes, no legs. Hand pulled woodblock print flavor with soft colored ink marks on planes of folded paper, red shadows, muted dark umber fine keylines. TOP row left to right: (1) crane at rest, upright pointed neck, wings folded to body; (2) wings half open, head lifted; (3) wings high in full upstroke. BOTTOM row left to right: (4) flying, wings open flat with red lining; (5) downstroke, wings pointing below the torso; (6) a respectful curtsy, folded wings and long neck bent forward beak pointed down.
Final strict count: exactly three across by two down, on pure transparent empty background.
```
