# 星砂铸造局 · 2026-12-29

每一份原料或成品由两类虚构符号组成。把三个系数分别设为 1 至 6 内的整数，令两类符号各自守恒且系数互质。选中一个料斗只能补一份原料，比较每种原料能支撑的整批数。数字键 1、2、3 循环系数，A 或 B 补料，C 重置配比，空格开炉，R 重来，L 切换语言。移动端轻触对应按钮。

|来源|方法|应用与边界|
|---|---|---|
|[OpenStax · Writing and Balancing Chemical Equations](https://openstax.org/books/chemistry-2e/pages/4-1-writing-and-balancing-chemical-equations)|调整整体份数，分别比较每种组成数量，不改变单份组成。|本作仅复用整数守恒关系，不包含实际物质和实验过程。|
|[OpenStax · Reaction Yields](https://openstax.org/books/chemistry-2e/pages/4-4-reaction-yields)|用各项现有量除以所需量，最先耗尽的一项限制产量。|游戏中所有原料不可拆分，必须向下取整，余料继续显示。|
|[PhET · Reactants, Products and Leftovers](https://github.com/phetsims/reactants-products-and-leftovers)|让输入、产出与剩余量同时可见。|查看项目说明，使用原创插画、操作和求解，没有引入运行时或代码。|

[回归](../../tests/stoich.test.js) 对四关逐一枚举每关 648 组系数与补料选择，核对守恒、最简比与唯一可交付解。例如第一关 3 份 A 和 3 份 B 按 1、2、2 的比例只能铸 2 件，向 B 补 1 份后可铸 4 件。

[源码](../../examples/stoich.js) · [离线计划](../../examples/stoich-offline.json)

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/reaction/ga.json) 参考限量接单与产量管理，改成原创建模的虚构工坊。M 循环开启副单、分配三枚铜银牌、关闭。两个订单先后使用同一库存，铜占两份 A 和一份 B，银相反，补料只能使用一次。参考 [OR-Tools 多背包](https://developers.google.com/optimization/pack/multiple_knapsack) 的资源上限表达，本作直接核算整数消耗，无外部求解器。活塞、夹爪和料柱联动；迁移候选是同一库存同时约束不同配方。未模拟租金或随机成品率。

## 前版记录 · 第三轮画面与动作

前版猫头鹰开场常处于闭眼，翼片与表情也无关联。参考 [Spine Owl 示范](https://en.esotericsoftware.com/spine-examples-owl) 的多层注视和动作混合，以铸造局自有的齿轮胸牌、铆钉和镜片重新设计。选择料仓时瞳孔先偏、头部随后转向，配比失败眉片内压，开炉期间振翼。夹具与光学刻度独立压在原创黄铜场景之前。没有接入 Spine 运行时、骨架、纹理或示例代码。

## 整姿图集与状态动作

借鉴 Spine 示范中视线和主体动作的分工。选料时转头，失衡时低眉，开炉有预蹲、起飞、落架，完成后展翼。tweenKit 补间爪部支点轨迹，poseKit 以整幅翅膀动作配合升降，避免齿轮和手工接缝割裂。图集中的翼尖跨过均分线，按实际轮廓单独设置六个源框。动作有限，未作独立眼球或飞行力学模拟。

提示词摘要为细腻黄铜机械猫头鹰、翡翠镜片、珐琅、铆接翅膀与腹部齿轮，横向三列两行透明图集，依次正面、左顾、右望、委屈、举翼起飞、笑眼展翅。

参考 [Spine · Owl example](https://esotericsoftware.com/spine-examples-owl) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/stoich-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Landscape sheet, three columns by two rows. Exactly SIX complete full-body poses of one identical tiny living mechanical owl with very large glowing turquoise inset lens eyes, intricate brass plates, gold filigree, a small copper beak, amber belly gear, two articulated wings of layered copper feather blades and two feet. Luxurious hand-painted clockwork steampunk fantasy illustration, richly burnished reflective gold metal, pools of deep teal enamel, dark brown contours, warm workshop illumination, bold highly readable shapes, distinct from any existing mascot. Top row left alert facing camera, wings tucked; top center looking toward viewer's left, head tilted; top right looking right and leaning forward. Second row left sad puzzled with eyelids half shut and wings hanging down. Bottom center taking off with wings raised above its head and eyes wide. Bottom right floating, wing feathers fanned out sideways and tips angled down, smiling eyes. Same owl design and size, leave enough space around wing tips. No floor, perch, text or loose gears.

实际文件 1536 × 1024，6 个主要轮廓，完全透明像素 924118 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 476794 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 480 × 860 模拟触屏。重点检查铸造时抬翼，检查翼尖和成品计数。[原操作计划](../../examples/stoich-offline.json) 在减动模式下执行 63 步，仅覆盖本地 HTML 中的测试路径。

</details>
