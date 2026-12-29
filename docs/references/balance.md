# 猫咪抽抽乐 / Pocket Circus

- [OpenStax · Conditions for Static Equilibrium](https://openstax.org/books/university-physics-volume-1/pages/12-1-conditions-for-static-equilibrium) 讲解力与力矩平衡。我们用总力矩除以总重量求上部玩具的重心投影，三层各自判断投影是否在剩余支撑的左右边缘之间。每层先计入托板和上部载荷，当前积木的重量只影响更低层。
- [Matter.js · Issue 211](https://github.com/liabru/matter-js/issues/211) 提醒绘制基准和质心需要分开处理。猫的尾巴、头和身体可独立摆动，受力用名义质心，跳跃时按落点更新。未引入引擎、第三方代码或美术素材。

每块积木的白点数同时代表重量与得分。1–9 取块，空格显示试取结果或推进关卡，U 撤销，R 重玩本关，L 切换语言。触屏直接点积木和底栏。提示复用同一套计算，仅预测下一步，不能保证最终通关。不使用猫跳时，穷举各步均保持平衡且首次达到目标的不同终局，三关分别有 32、13、3 种。

这是虚构二维玩具，托板视为刚体，只考虑静止状态下的竖向重力及支撑。倾倒围绕失去平衡的一侧转动，无支撑时直接下落，动画不模拟后续碰撞、摩擦或弹性。不可用于现实搭建或拆除判断。

## 对照与迁移

[WRECK IT!](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/wreck-it/ga.json) 同样考察上部质量和支撑范围。新增每场一次的猫跳，方向键或画面按钮使顶部名义重心横移，逐层重算。撤销按真实操作顺序回退。猫爪、耳纹、眼口、项圈、尾巴和腾空姿态响应跳跃、倾覆与结算。参考 [OpenStax · 重心](https://openstax.org/books/college-physics/pages/9-glossary)。仍是二维准静态，跳跃只比较起终状态，无风暴或 3D 碰撞。候选是把角色位置本身变为可撤销的一次性物理操作。

## 美术与表演复核

WRECK IT! 以微缩建筑和倒角材质让支撑范围容易识别。保留正视二维剖面，积木增加侧面、凹刻牌与木纹，舞台改为多层扇形帷幔。参考 [OpenToonz 的骨架与局部变形](https://opentoonz.readthedocs.io/en/latest/create_animations_using_plastic_tool.html)，为猫拆出四段跳跃动作、耳根、尾巴曲线、前爪和视线。拿走积木后猫看向该侧，失衡时耳朵压低、瞳孔扩大。旧版猫跳只变位置，现在脚掌离板与回落有独立时间窗，静力模型仍只判断落点。

## 整姿绘制与实机复核

布偶剧场。坐姿、蓄力、飞扑、落爪、庆祝和失衡分别保留完整轮廓。面向左时整姿翻转。用脚掌接触点固定落地，跳跃时间内只补间猫的世界坐标，服装、毛发与脸随姿势一起切换。静力只比较跳跃前后。

[Forge 的接触时长设计](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md#L53-L66) 和 [Godot Tween 属性补间](https://docs.godotengine.org/en/stable/classes/class_tween.html) 启发了姿势与重心分开采样的做法。跳高与水平位移使用 PlayX 的分段三次补间，姿势保持离散。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/balance-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 811020 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
A single adorable orange tabby circus kitten, front view, huge expressive jade-green eyes, cream cheeks, cream paws, small turquoise bowtie with tiny gold bell, fluffy curled striped tail. Very tactile stop-motion handmade needle felt puppet, wool fibres, embroidered details, luminous warm highlights and auburn shadows. Chubby round and cuddly but clearly a kitten, no hat or suit. Original miniature stage mascot. All six poses with same face proportions and fur stripes. Bottom of paws at same baseline. TOP LEFT sits alert, looking forward. TOP RIGHT crouched low ready to pounce, head down, hindquarters up, tail sprung. MIDDLE LEFT flying leap to viewer's RIGHT with forepaws extended and legs tucked, energetic expression. MIDDLE RIGHT lands with paws spread wide, eyes squeezed shut. BOTTOM LEFT sitting triumphantly with happy open smile, eyes curved in joy, one paw raised in greeting. BOTTOM RIGHT startled slipping posture, front paws wide apart, ears flattened back, tail erect, mouth open. No other props or objects.
```
