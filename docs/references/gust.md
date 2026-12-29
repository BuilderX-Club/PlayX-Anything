# 风中纸翼 · 2026-12-29

[独立实现](../../examples/gust.js) · [试投记录](../../examples/gust-offline.json) · [对照测试](../../tests/gust.test.js)

|参考|方法与取舍|
|---|---|
|[NASA Glenn · Drag equation](https://www1.grc.nasa.gov/wp-content/uploads/drag-equation.slide_.pdf#page=1)|采用与相对气流速度平方相关的阻力，把常数压成体验参数。|
|[Projectile](https://github.com/notaroomba/projectile)|借鉴模拟和可视化分离的思路。纯 JS 轨迹函数不引入 Rust、WASM、框架或外部素材。|

俯视图里，轨迹记录的是地面投影。白虚线为相同姿态下的无风对照，红色保留上一次的投影。过 40 刻度后横风可以换向。终点按与地面的交点判定，暂不模拟升力、姿态控制、湍流和真实纸张变形。仅作游戏演示。

## 对照与迁移

[Air Mail](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sky/ga.json) 对照横风与落点，仍以俯视航迹、影子与垂直高度表达空间。发射后再次按空格或发射按钮打开阻力伞，后续阻力系数按游戏参数放大，风会持续推着它走。参见 [NASA 阻力系数](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/drag-coefficient/)。伞衣、伞绳与机翼、双飘带和渔船帆独立运动，目标浮标与落水波纹标记位置。没有模拟三维舵面或真实伞衣动力学。候选为从状态轨迹的确定时刻切换控制，并保留之前的全部历史。

## 美术与表演复核

Air Mail 的清单指明三维横风轨迹和上次飞行反馈。旧版两岸重复的海岛和三角飞机在缩略图里缺少尺度感。现在用群礁、浅滩、水下鱼群、微型渔舍和船形成纵深。参照 [Krita 的笔刷用途分类](https://docs.krita.org/en/reference_manual/krita_4_preset_bundle.html) 将水洗底、干刷植被和纸纤维分层缓存，未引入笔刷文件。纸鹤左右翼沿折线独立收展，开伞时先拉直绳索，再鼓起伞衣。方法可迁移至有展开时序的织物，飞行轨迹仍由原积分决定。

## 整姿绘制与实机复核

手工纸艺。鸟身胸骨对准轨迹，左右两翼不对称的金箔与色纸保留朝向差异。开飞、顺风、侧倾、收拢和落水有各自关键画。减速伞用两条数值通道控制绳长和开度。图上的折翼仅提供反馈，不增加额外控制力。

参考 [Forge 的图集切分检查](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L654-L687) 和 [Godot Tween 属性补间](https://docs.godotengine.org/en/stable/classes/class_tween.html)。投影与实体共用相同画格，沿胸骨注册。用独立数值通道展开伞，不拉伸纸鹤。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/gust-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 1237829 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
Subject is a highly stylized beautiful folded origami courier CRANE seen directly from ABOVE. Full wings spread left and right with central head and needle beak pointing straight UP toward TOP of picture, tail pointing DOWN toward bottom picture. Bold, crafted angular silhouette readable at tiny size. LEFT wing cream ivory Japanese washi with a red sun dot, RIGHT wing deep vermilion washi with golden foil wave motifs. Fine navy blue paper fold shadows, printed ink texture. Same crease pattern, same asymmetric colours in every drawing. Precise origami folds, flat faceted paper, not realistic bird. Six drawings using ONLY the paper crane. All beaks point straight UP! TOP LEFT poised, both wings half open. TOP RIGHT both wings wide open symmetrically. MIDDLE LEFT wind presses the right wing back while left extends. MIDDLE RIGHT bank opposite way, wind presses the left wing while right extends. BOTTOM LEFT head pitched down and swept wings folded tightly back during landing. BOTTOM RIGHT crouched still landed with open wings bent downward at the crease. No parachute, no equipment or shadow, transparent.
```
