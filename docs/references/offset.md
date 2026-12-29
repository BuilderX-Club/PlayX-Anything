# 海橙大道 · 2026-12-29

三处路口各自决定八拍内的主街起始格和绿灯长度。车在上游放行后，按路段拍数进入下一队列。小巷车辆在主街非绿灯时通过。数字键 1、2、3 改时差，Q、W、E 改主绿，A 依相邻行程对齐起点，C 恢复默认，空格试跑、快进或进下一关，L 切换语言，R 重开。手机操作对应按钮。

|来源与位置|可迁移方法|采用情况|
|---|---|---|
|[FHWA · Traffic Signal Timing Manual 第六章](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter6.htm)|周期、相位偏移及绿灯分配共同决定协调效果。行程时间影响连续放行。|将时间离散为八拍的公共周期，偏移和主绿独立调节，按行程对齐只改偏移。|
|[Eclipse SUMO · Traffic Lights](https://github.com/eclipse-sumo/sumo/blob/main/docs/web/docs/Simulation/Traffic_Lights.md)|仿真可以将信号时序、起始偏移和相位时长分开表述。|参考公开文档。PlayX 自行以单车道队列计算，未引入 SUMO 依赖或代码。|

算法每拍先到车再放行，放行后仍排队的车各记一个车拍。前三个周期生成需求，之后继续跑到所有车辆离开，避免末拍截断。画面按比例省略过长队列，用橙色数字显示该路口排队总量。主路仅单向，支路一次通过，没有黄灯、全红、行人、路段溢出、转弯或事故。车流与路网虚构，仅作游戏。

[回归](../../tests/offset.test.js) 每拍核对累计到车数等于排队、在途和离场车辆数之和，独立重算总等待。第三关相位 0、2、4 对齐后，三处主绿均设 5 拍的总等待为 211，均设 3 拍降为 35。第四关可从默认的 237 降到 101。运行时只使用当前参数和同一批车流，不读取标准解。

[源码](../../examples/offset.js) · [移动端全路径](../../examples/offset-offline.json)

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/traffic/ga.json) 强调协调信号与拥堵。此版本采用街区俯视与独立的公交发车挑战。参考 [FHWA 信号时序第九章](https://ops.fhwa.dot.gov/publications/fhwahop08024/chapter9.htm) 和上文 SUMO 工程，保留基础时序，改成在车流中选择发车拍，不授予红巴抢行权。B 从第 0 拍循环至第 7 拍，再按关闭。红巴与小车一起排队，同拍排在普通车之后，额外目标为红巴累计等待不超过一拍。迁移候选是追踪单个排队对象，比较总等待与个体体验。尚未支持变周期或排队回溢，路边人物仅参与动画。

## 第三轮画面与动作

对照 Green Wave 的街区俯视图和前版平屋顶，参考 [City Atlas](https://github.com/CatsJuice/random-city) 的微缩城区分层。保留车道和排队模型，用侧墙、铺面、屋脊、街边橙树与第四关夜灯做出前后层次。路口 C 的交通猫跟随实际信号，摆臂沿肩关节转动，牌柄与手腕共用坐标。拥堵时皱眉，通关挥牌。不是摄像头识别或额外控灯逻辑。只参考项目公开介绍，未复制资产或引入依赖。

## 整姿绘制与实机复核

绘本交通指挥员。以鞋底为锚点，身体连同手套和帽子整幅转向主路。编辑时敬礼，C 路口转绿时先吹哨后放行，红灯时举掌，队列过长和挑战结果有独立情绪。表演只描述既有信号状态，不回写相位。

参考 [Forge 的动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md#L53-L66) 和 [Godot 动画帧](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html)。手套动作的开端按交通模拟拍号取样，暂停和快进无需等待动画完成。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/offset-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 1179766 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
A charming compact adult female traffic marshal in a warm yellow-orange peaked cap with a tiny round brass button, navy dark bob haircut, round friendly face, navy blue uniform with saffron high visibility vest and white gloves, dark trousers and black shoes. Bright mid-century European illustrated children's boardgame look, a delicate hand-painted printed toy figure, slightly chunky graphic shapes, playful dark ink contours, simple two-tone cel highlights and warm light. Short 2.5 head tall chibi proportions with LARGE expressive face and readable gloved hands. Face camera in all drawings. SAME uniform, hat, hair length. Six individually distinct full body traffic signals. TOP LEFT waiting calmly with a white-gloved hand at brim in salute. TOP RIGHT directing traffic to the right of the image with left arm stretched sideways, gaze follows. MIDDLE LEFT stop sign gesture: raises open palm toward viewer, stern look. MIDDLE RIGHT blows silver whistle, one hand signalling through. BOTTOM LEFT great job, triumphant thumbs up, broad grin and curved closed smiling eyes. BOTTOM RIGHT jammed traffic, worried frustrated wide eyes, gloved hands at sides of head. No cars, buildings, signs or other items, just the whole person in each cell.
```
