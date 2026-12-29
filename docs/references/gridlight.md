# 潮汐灯塔 · 2026-12-29

选择每盏灯的接入支路，再选择电源和共用保险丝。每关首次通过和使用最小可通过档位各得一颗额外星。第三、四关同时验收低潮和涨潮。浏览器内用数字键分配，V、F、P 切换电源、保险丝、潮位，空格测试，C 重置接线，R 重新开始，L 切换语言。手机可直接点画面按钮。

|来源与查阅位置|方法|采用与边界|
|---|---|---|
|[OpenStax · University Physics Vol. 2 §10.2](https://openstax.org/books/university-physics-volume-2/pages/10-2-resistors-in-series-and-parallel)|串联电阻相加且电流相同，并联分支共享压差，电源电流为支路电流之和。|每一支路独立求和，按欧姆定律计算各负载压降和功率，每关枚举组合核对功率守恒。|
|[CircuitJS1 · FuseElm.java](https://github.com/sharpie7/circuitjs1/blob/master/src/com/lushprojects/circuitjs1/client/FuseElm.java)|电路模拟器可以区分发热积累、熔断和恢复。|仅借鉴状态区分，未复制代码或引入其运行时。游戏按需求电流超过档位立即全断，忽略热惯性和散热过程。|
|[PhET · Circuit Construction Kit](https://github.com/phetsims/circuit-construction-kit-common)|教学模拟可展示电路与量测反馈。|仅核对公开项目入口。当前仓库说明提及迁移限制，没有据此宣称读过其求解器或接入库。|

第三关的两只 4 Ω 串联与一只 8 Ω 并联，12 V 时总计 3 A，涨潮到 15 V 时需要 3.75 A。选 3 A 只能通过第一阶段。空支路按断开处理，移除一盏灯会旁路该插槽。额定值按游戏规则选取，仅供理想直流游戏演示，不提供实际接线或设备选型建议。

[游戏源码](../../examples/gridlight.js) · [离线操作](../../examples/gridlight-offline.json) · [模型与规则测试](../../tests/gridlight.test.js)

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/circuits/ga.json) 以夜镇扩容为目标，涉及接线、保险和未知峰值。这里保留可预览潮汐，换用灯塔、星台和帆船景观。B 或顶部按钮可切换救援船并接 A、B 或离开。船的电阻跨接在所选馈线上，参与总电流与支路限额，超额不予验收。参考 [PhET 直流搭建](https://clixplatform.tiss.ac.in/phet/en/simulation/circuit-construction-kit-dc.html) 的实物与电路对应，未引入代码。迁移候选是把总预算与分路预算分开演示。没有自由接线或真实保护模拟。

## 第三轮画面与动作

前版初始过载时塔顶辨识度低，现将第一盏灯的电气状态直接定位到原创像素夜海画里的灯室。天文台、风车和船是独立动态层。参考 [Sail Simulator](https://github.com/markldn/sail-simulator) 的分离船身与帆布运动，用独立的横摇、旗尾和帆弧表示风力。船员在验收通过后提灯，船舱由各支路达标状态驱动。没有引入物理引擎、真实海图或第三方资产。

## 整姿绘制与实机复核

像素海湾。桅杆、布帆、水手与灯在同一格内，船体贴住水线再叠加轻微摇晃。航行、风浪、熄灯和通航的姿态取自在场灯路和关卡结果。不是经过逻辑像素网格量化的原生像素帧。

参考 [Forge 的像素成品与实测尺寸区别](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md#L7-L11) 和 [Godot 纹理过滤说明](https://docs.godotengine.org/en/stable/classes/class_renderingserver.html)。只对船体关闭平滑过滤。选择金圈船锚作为船帆图案。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/gridlight-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 928667 个。用 cwebp 以颜色质量 86、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
A single tiny cozy sailing rescue boat in SIDE VIEW facing RIGHT. Meticulous 16-bit pixel art, chunky clear square pixel clusters, unfiltered stepped edges, navy pixel outline, indigo and violet shadows, amber running lantern and cream sail with vermilion inset and red pennant, deep mahogany hull, single central mast. Distinctive small yellow raincoat sailor aboard. Readable at tiny size. Same single boat across all six drawings. TOP LEFT calm idle boat, sails relaxed, lantern dark. TOP RIGHT sails filling in wind with a pennant whipping left, lantern dim, sailor leans forward. MIDDLE LEFT fully threadlit boat with bright amber running lantern and sail catching light, sailor lifts tiny yellow hand. MIDDLE RIGHT strong wind, hull rocking and sailor braces, pennant blowing. BOTTOM LEFT sails half lowered and sailor hunkered down as lights go out. BOTTOM RIGHT celebration lantern gleams and sailor waves from bow. No water, no visible waves, no sea, no light beams, no light effect beyond edges of boat, transparent separate silhouettes. Each sail bears ONLY a navy anchor inside a golden circle. ABSOLUTELY NO CROSSES anywhere: no plus sign, no red cross, no medical symbol. Red small forked flag.
```
