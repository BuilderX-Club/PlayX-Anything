# Agent Sprite Forge 五技能全量对标与 PlayX 离线精灵工艺体系完结报告

2026-12-29 · 源码审计与本地复刻完结记录。对照本地克隆的 [Agent Sprite Forge (`76e432e`)](https://github.com/0x0funky/agent-sprite-forge/tree/76e432ef1901038731ef4404508fe63ab9468342) 全部五个技能包（`generate2dsprite`、`video2dsprite`、`generate2dmedia`、`generate2dmap`、`codeart2d`），延续 [人物美术与表演改造方案](sprite-forge-plan.md) 与 [复杂背景分割、全身骨骼与生成式补帧](forge-next-capabilities.md)，本轮以纯洁净室方式（`numpy + cv2 + Python stdlib`，零外部网络请求、零上游代码拷贝）实现 [`skills/playx-anything/scripts/sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py)，补齐 **Hi-Bit 像素网格量化与跨片段锁色、步态/环境无缝循环优选与动作非线性重排、多朝向转身质检与可破坏道具互锁碎裂、零像素冗余多引擎标准导出（Phaser 3 / Godot 4 / Aseprite / Tiled / LDtk）** 四大核心子系统。

[实机离线交互实验室 `Forge-Complete-Lab.html`](../../out/forge-complete/Forge-Complete-Lab.html) · [64px Hi-Bit 信使锁色对照图 `hibit-proof.png`](../../out/forge-complete/hibit-proof.png) · [重庆红灯笼互锁碎裂对照图 `breakable-proof.png`](../../out/forge-complete/breakable-proof.png) · [实测定量汇总 `summary.json`](../../out/forge-complete/summary.json) · [离线单元测试 `sprite_craft_test.py`](../../tests/sprite_craft_test.py)

---

## 一、五技能全量对标矩阵（5-Skill Parity Matrix）

下表逐技能核查 `agent-sprite-forge`（固定提交 [`76e432e`](https://github.com/0x0funky/agent-sprite-forge/commit/76e432ef1901038731ef4404508fe63ab9468342)）全部子能力在 PlayX 中的对应实现、工程改进与蓄意架构取舍：

### 1. `generate2dsprite`（母版、精灵表、Hi-Bit/像素化、多朝向、可破坏部件、多引擎导出）

| 上游模块 / 脚本 | 上游核心机制 | PlayX 对应实现 | 覆盖状态与 PlayX 改进 / 差异 |
|---|---|---|---|
| `master_still.py` · `plan_guide.py` · `make_anchor_layout.py` | 身份与世界画风分离、全身母版规范、分格动作与返修提示词规划 | [`motion.mjs`](../../skills/playx-anything/scripts/motion.mjs) (`prompts` / `motion plan`) | **100% 覆盖**。一次性生成 `01-master.txt` 至 `06-review.txt` 与 `timing.json`（60 Hz 整数 Tick）。 |
| `sheet_qc.py` · `generate2dsprite.py` · `assemble_frames.py` · `scale_frames.py` | 原表跨格溢出检查、连通域归属切分、统一基准点与固定比例缩放、`alpha <= 4` 卫生清理 | [`atlas.mjs`](../../skills/playx-anything/scripts/atlas.mjs) · [`motion.mjs`](../../skills/playx-anything/scripts/motion.mjs) (`fit`) · [`motion.py`](../../skills/playx-anything/scripts/motion.py) (`exposures`) · [`generative_between.py`](../../skills/playx-anything/scripts/generative_between.py) (`extract_cels`) | **100% 覆盖**。保留腾空高度与挥臂外延，拒绝逐帧按自身透明框重拉脚底，自动吸纳邻近脱节小饰物。 |
| `painted_motion.py` · `key_poses.py` | 关键姿之间绘制过渡画、对齐参考板、软抠像去溢色与足底锁定 | [`generative_between.py`](../../skills/playx-anything/scripts/generative_between.py) (`compose_between_guide`, `register_inbetweens`, `splice_timeline`) | **100% 覆盖并增强**。与双流光流/RIFE 重影门禁自动联动，仅对拓扑突变区间生成 `before \| slot \| after` 包络引导板并严格保总 Tick 无损嵌入。 |
| `forge_hibit.py` · `forge_palette.py` · `forge_pixelgrid.py` · `palette_tool.py` · `pixel_reduce.py` | 高清彩绘降采样为 Hi-Bit/像素精灵、色板学习、跨动作锁色、孤立噪点清理（保眼睛高光）、1px 选择性暗描边、二值透明 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`extract_palette`, `lock_palette`, `pixelize_clip`) | **100% 覆盖并增强**。采用解析式精确 D65 CIE 1976 $L^*a^*b^*$（零 8-bit 往返误差），同时支持加权 `kmeans++`（带感知色阶间距去重）与 `median_cut`，4×4 超采样双簇对比度保留（避免细暗线与瞳孔被平均成灰泥），叠加亚像素躯干微抖动零相位稳定与跨帧/循环接缝迟滞锁色。 |
| `eight_ways.py` · `solid_forms.py` | 体素几何构建多朝向小人与可旋转立体器物、正交视图雕刻、水平切片堆叠与八方向对齐校验 | [`art.mjs`](../../skills/playx-anything/scripts/art.mjs) (`ply2d` 体素/四视图雕刻/多向旋转/水平切片条) + [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`audit_turnaround`) | **100% 覆盖**。`art.mjs` 负责零模型的纯本地体素/四视图雕刻与多向渲染；`audit_turnaround` 对任意 4 向（`down,left,right,up`）或 8 向（`S..SE`）转身表做跨格溢出、头顶/足底地平线漂移、质量均衡与左右镜像剪影 IoU 质检。 |
| `breakable_parts.py` · `solid_forms.py` (`break`) | 将角色部件或静态器物拆分为可飞散的破损碎片 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`split_breakable_prop`) | **100% 覆盖并改进**。上游 `breakable_parts.py` 需为每个破损部位额外调用付费图像模型重绘整图再做差分；PlayX `split_breakable_prop` 纯本地确定性将任意 RGBA 道具裂解为 `2..8` 块单连通互锁碎片（多频正弦扰动自然裂纹、100% 像素守恒零重叠复原），直接输出局部质心支点、质量占比、径向+方向冲量与角冲量 JSON。 |
| `export_engine.py` · `build_animation_clips.py` | 导出 Aseprite JSON、Godot 4 `SpriteFrames` (`.tres`) 与多引擎锚点映射表并回读校验 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`export_bundle`, `verify_godot_tres`) | **100% 覆盖并扩展**。直接读取 PlayX `clip.json + atlas.webp`，以**零像素拷贝（`pixelsDuplicatedBytes = 0`）**导出 Phaser 3 JSON Array/Hash、Godot 4 `frames.tres`（60 Hz 精确整数 Tick 相对时长 + 语法回读核验）、Aseprite JSON、Tiled 与 LDtk 切片描述。 |
| `pixel_look.py` · `fx_pixelfx.py` | 依赖外部克隆 `pixelfx` 仓库或驱动大模型在标尺旁反复重绘 1x 像素角色 | `pixelize_clip` + [`performance.js`](../../skills/playx-anything/assets/performance.js) + [`art.mjs`](../../skills/playx-anything/scripts/art.mjs) | **蓄意架构差异**。PlayX 不强依赖用户手动克隆第三方 `pixelfx` 仓库或多轮付费模型标尺重抽，统一由离线 `pixelize_clip` 与内置 60 Hz Canvas 特效/扁平帧完成。 |

---

### 2. `video2dsprite`（视频转精灵、抠像、防漂色、步态循环、非线性重排、动作集打包）

| 上游模块 / 脚本 | 上游核心机制 | PlayX 对应实现 | 覆盖状态与 PlayX 改进 / 差异 |
|---|---|---|---|
| `video2dsprite.py` · `forge_matte.py` · `register_clip.py` | 视频解码、纯色背景（洋红/绿/蓝）软抠像、边缘去溢色、公共画布配准 | [`motion.py`](../../skills/playx-anything/scripts/motion.py) (`decode`, `matte`) · [`segment_subject.py`](../../skills/playx-anything/scripts/segment_subject.py) | **超越上游**。除纯色键控与局部去色溢外，PlayX `segment_subject.py` 支持**任意复杂实景/手绘背景自动主体分割**（提示框 / YOLOX 检测追踪 / 运动显著性三层定位 + 多画风 IS-Net ONNX 自动校准 + 时序掩码迟滞 + 持握道具连通保留）。 |
| *（上游无骨骼提取）* | *上游明确不做视频骨骼提取，仅保留整帧像素* | [`pose_capture.py`](../../skills/playx-anything/scripts/pose_capture.py) + [`skeleton.js`](../../skills/playx-anything/assets/skeleton.js) | **PlayX 独有增强**。融合 `YOLOX-HumanArt` + `RTMPose-M Halpe-26` 与 MediaPipe 3D 世界坐标，提取 23 命名关节并在运行时 `skeletonKit` 实现跨任意身材比例的双骨解析 IK 零拉伸实时重定向。 |
| *（上游无光流/神经插帧）* | *上游仅抽选或丢弃视频原始帧* | [`motion.py`](../../skills/playx-anything/scripts/motion.py) (`intermediates`) + [`neural_between.py`](../../skills/playx-anything/scripts/neural_between.py) | **PlayX 独有增强**。双向 Farnebäck 光流 + 黑白双底三角法 Practical-RIFE v4.25 ONNX 神经插帧 + 客观解剖重影门禁。 |
| `colour_lock.py` · `finish_frames.py` | 抑制图生视频跨帧色偏与静止区域闪烁、HD/Pixel/Hibit 定稿 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`lock_palette`, `pixelize_clip`) | **100% 覆盖**。`lock_palette` 同时提供 `mode="indexed"`（像素风跨帧/跨片段精确锁色与时序迟滞，消除分界色闪烁）与 `mode="chroma"`（高清彩绘保持 $L^*$ 明暗层次仅锁定 $(a^*, b^*)$ 色度并稳定静止区）。 |
| `gait_loop.py` | 预乘特征 + 下肢梯度滞后周期拟合、半周期剪影镜像步检验、接缝与速度闭合优选、静止重复帧去重 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`select_loop`) | **100% 覆盖**。完整实现漂移消除并集特征、谐波最小二乘周期估计、半步剪影凹陷与 `mirror / same` 双步防单腿跳门禁、姿态+速度接缝闭合打分以及重复停顿帧剔除与整数 Tick 守恒顺延。 |
| `retime.py` | 将匀速或慢动作片段按游戏蓄力、命中停顿（Hit-Stop）、收招恢复重排为精确时长与事件 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`retime_clip`) | **100% 覆盖**。自动检测最大攻击延伸/跳跃顶点/步幅触地帧，支持 `anticipation`、`contact`、`hit_stop`、`recovery` 非线性权重曲线，严格保证总 Tick 预算守恒与指定命中时刻（`contact_tick` / `contact_at`）零偏移，并导出 `in / hit / active_end / end` 时间轴事件。 |
| `engine_export.py` · `packed-alpha-webgl.mjs` | 导出透明 VP9 `.webm` + 左右拼合 RGB/Alpha H.264 `.mp4`（配 WebGL 解包着色器兼容 iPhone）+ PNG 序列回退 | [`motion.py`](../../skills/playx-anything/scripts/motion.py) (`write_atlas`) + [`clip.js`](../../skills/playx-anything/assets/clip.js) + [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`export_bundle`) | **蓄意架构差异（更轻量可靠）**。PlayX 运行时统一采用无损/高压缩单文件 `atlas.webp` + 60 Hz 变帧长 `clipKit`（如 64px Hi-Bit 八帧奔跑图集仅 **5.19 KB**），在所有桌面与 iOS/Android 浏览器中 100% 原生透明解码、单 HTML 离线封包零自动播放限制、无需双倍宽视频纹理与自定义 WebGL 解包管线；对接外部引擎时由 `export_bundle` 零拷贝生成标准引擎资源。 |

---

### 3. `generate2dmedia`（多云端 API 路由、本地 CLI 守护进程调用与账本）

| 上游模块 / 脚本 | 上游核心机制 | PlayX 对应架构 | 覆盖状态与蓄意架构边界 |
|---|---|---|---|
| `route_media.py` · `generate_media.py` · `media_providers.py` · `media_config.py` | 内置 OpenAI / Gemini / xAI / BytePlus / fal.ai HTTP 客户端，读取 `~/.config/agent-sprite-forge/config.json` 密钥直接发起付费云端生图/生视频 | 宿主原生授权工具 + [`motion.mjs`](../../skills/playx-anything/scripts/motion.mjs) (`plan`) + [`generative_between.py`](../../skills/playx-anything/scripts/generative_between.py) (`compose_between_guide`) | **蓄意不引入（安全与离线红线）**。PlayX 严守单一离线创作边界：技能脚本内绝不读取云端 API 密钥、绝不发起任何外部网络请求。生图/生视频由外层宿主 Agent 在用户明确授权下使用宿主自身工具完成，PlayX 负责生成精准提示词包与像素级配准引导板，并对产出的本地文件做纯离线视觉处理与质检。 |
| `cli_media.py` · `media_ledger.py` · `forge_doctor.py` | 在子进程嵌套拉起 `codex` / `agy` / `grok` CLI 并维护 `.forge/ledger.jsonl` 美元账单 | 本地环境自检（`PLAYX_PYTHON` / `.cache/motion-tools`）与确定性 SHA-256 溯源报告 | **蓄意不引入**。避免跨宿主进程套娃、隔离主目录污染与未核实单价估算；PlayX 在每份 `clip.json` / `report.json` 中以输入输出 `sha256` 保证资产确定性可追溯。 |

---

### 4. `generate2dmap`（道具包切分、瓦片地图、HD-2D 舞台、导航校验与 Tiled/LDtk 导出）

| 上游模块 / 脚本 | 上游核心机制 | PlayX 对应实现 | 覆盖状态与 PlayX 改进 / 差异 |
|---|---|---|---|
| `extract_prop_pack.py` · `snap_prop_sheet.py` | 按网格/显式框/自动连通域从道具表提取物件，按底部 25% 支撑带计算接地点 `anchor_px`、遮挡分类与建议碰撞底面 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`slice_prop_sheet`) + [`atlas.mjs`](../../skills/playx-anything/scripts/atlas.mjs) + [`backdrop.js`](../../skills/playx-anything/assets/backdrop.js) (`backdropKit.part`) | **100% 覆盖核心机制并零冗余**。`slice_prop_sheet` 支持显式命名框、行列网格与自动连通岛检测（合并邻近细碎挂件），按底部 25% 支撑带测定 `anchorPx`、`pivot`、椭圆碰撞 `footprint` 与 `tall / low` 遮挡层级，**无需拆碎复制单张 PNG**，直接引用原图集。 |
| `export_tiled.py` · `export_ldtk.py` · `export_godot.py` | 导出 Tiled 1.10 (`.tmj/.tsx`)、LDtk 1.5.3 (`.ldtk`) 与 Godot 瓦片/实体定义 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`slice_prop_sheet`, `export_bundle`) | **覆盖核心图集与道具切片导出**。直接生成零像素复制的 Tiled 1.10 JSON Tileset（含碰撞 `objectgroup` 与 Wang 角地形集）及 LDtk 1.5.3 `TilesetDef + EntityDef` 切片描述（`ldtk-slices.json`）。 |
| `hd2d_stage.py` · `hd2d_page.py` · `side_view_bake.py` | 调用 Blender 渲染带景深与实时光照的 HD-2D 战场与横版关卡 | [`blender.mjs`](../../skills/playx-anything/scripts/blender.mjs) · [`blender.py`](../../skills/playx-anything/scripts/blender.py) · [`playx.mjs`](../../skills/playx-anything/scripts/playx.mjs) (`world.js`, `display.js`, `light.js`, `water.js`) | **PlayX 原生三维/空间管线覆盖**。PlayX 已内置完整 Blender Cycles/EEVEE 多视角网格与预算审查管线（`playx blender`）及纯离线 Web 3D/2.5D 实时光照水面引擎。 |
| `map_bundle.v2` · `map_nav.py` · `scene_motion.py` | 独立 `map_bundle.v2` 中间格式校验与静态背景局部遮罩视频循环 | [`stage.mjs`](../../skills/playx-anything/scripts/stage.mjs) · [`src/offline.js`](../../src/offline.js) · 60 Hz Canvas 动态环境层 | **蓄意架构差异**。PlayX 直接在紧凑游戏源码中表达真实物理/导航规则，并通过无头浏览器全路径实机自动试玩与断网核验（`offline.js`）证明可达性与可玩性，无需维护静态地图中间 Schema。 |

---

### 5. `codeart2d`（纯代码像素画、SVG 骨骼、程序化特效、无缝自动瓦片与视差）

| 上游模块 / 脚本 | 上游核心机制 | PlayX 对应实现 | 覆盖状态与 PlayX 改进 / 差异 |
|---|---|---|---|
| `render_pixelspec.py` · `pixel_qa.py` | 纯文本字符网格 + 调色板渲染像素帧与色板合规检查 | [`art.mjs`](../../skills/playx-anything/scripts/art.mjs) (`flat` 字符像素帧 + `ply2d` 体素渲染) + [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`lock_palette` 零越界色与静止闪烁统计) | **100% 覆盖**。 |
| `rig_animate.py` · `svg_render.py` | 受限 SVG 分层关节旋转烘焙固定帧序列（依赖 `resvg-py` 或外部浏览器光栅化） | [`motion.js`](../../skills/playx-anything/assets/motion.js) · [`figure.js`](../../skills/playx-anything/assets/figure.js) · [`puppet.js`](../../skills/playx-anything/assets/puppet.js) · [`acting.js`](../../skills/playx-anything/assets/acting.js) · [`mascot.js`](../../skills/playx-anything/assets/mascot.js) · [`skeleton.js`](../../skills/playx-anything/assets/skeleton.js) | **超越上游**。无需 `resvg-py` 离线预烘焙死帧：PlayX 在运行时提供 60 Hz 实时双骨解析 IK（`chain`）、距离驱动锁足步态（`plant`）、视线/眨眼/口型/衣摆物理二阶响应（`actingKit` / `figureKit`）与视频捕获骨骼重定向（`skeletonKit`），实时响应玩家每次按键与打断。 |
| `fx_build.py` · `parallax_build.py` · `ambient_bake.py` | 代码生成刀光/火花/涟漪/视差背景 | [`performance.js`](../../skills/playx-anything/assets/performance.js) · [`water.js`](../../skills/playx-anything/assets/water.js) · [`ribbon.js`](../../skills/playx-anything/assets/ribbon.js) · [`light.js`](../../skills/playx-anything/assets/light.js) · [`tween.js`](../../skills/playx-anything/assets/tween.js) | **100% 运行时实时覆盖**。体积仅数 KB，直接耦合游戏模拟时钟与减弱动态（Reduced Motion）无障碍开关。 |
| `autotile_build.py` | Wang-16 角过渡与 Blob-47 邻接掩码拓扑定义与无缝瓦片表 | [`sprite_craft.py`](../../skills/playx-anything/scripts/sprite_craft.py) (`WANG16_MASKS`, `BLOB47_MASKS`, `slice_prop_sheet(..., autotile="wang16"\|"blob47")`) | **覆盖核心拓扑切片与 Tiled/LDtk Wang 映射**。直接将 16 格 Wang 角集或 47 格标准八邻域 Blob 瓦片图集导出为带 `wangsets` 地形角标记的 Tiled / LDtk 切片描述。 |

---

## 二、`sprite_craft.py` 公开 API 与 CLI 速查

### 1. Python 模块接口（`skills/playx-anything/scripts/sprite_craft.py`）

- **`extract_palette(frames, *, max_colors=16, method="kmeans"|"median_cut", alpha_threshold=128, min_delta_e=2.5, reserved_colors=None, seed=0)`**
  在精确 D65 CIE 1976 $L^*a^*b^*$ 空间提取感知调色板（`playx/palette/1`），自动生成同色板内一级暗面 `darkMap` 与高光 `lightMap` 索引表。
- **`lock_palette(frames, palette, *, mode="indexed"|"chroma", alpha_threshold=128, binary_alpha=True, hysteresis_delta_e=2.2, loop=False)`**
  跨帧、跨动作片段锁定调色板，采用时序色彩与边缘透明度双迟滞消除分界色闪烁（`offPalettePixels == 0`）。
- **`pixelize_clip(frames, *, grid_height=64, pixel_size=None, height_basis="subject"|"canvas", pivot=(0.5, 0.94), palette=None, max_colors=16, palette_method="kmeans", outline="selective"|"dark"|"auto"|"none"|"#rrggbb", alpha_threshold=116, stabilize_grid=True, loop=False)`**
  将高清彩绘或 AI 生成序列转换为统一逻辑网格上的锐利 Hi-Bit 像素精灵，内置亚像素质心微抖动零相位稳定、4×4 双簇暗线/瞳孔保留、孤立噪点清理与 1px 选择性暗轮廓保护。
- **`select_loop(frames, *, fps=12.0, kind="auto"|"gait"|"walk"|"run"|"idle"|"hover", dedupe_threshold=1.2, hz=60)`**
  基于漂移校正并集预乘特征、下肢梯度滞后周期、半步剪影镜像步检验（防止截成单腿跳半周期）与姿态+速度接缝闭合误差优选最佳 `[start, end)` 无缝循环窗口，自动剔除静止重复帧并无损顺延整数 Tick。
- **`retime_clip(frames_or_ticks, *, total_ticks=None, hz=60, contact_frame="auto"|k, contact_at=None, contact_tick=None, anticipation=1.0, contact=1.0, hit_stop=0, recovery=1.0, preserve_budget=True, kind="attack")`**
  施加游戏手感驱动的蓄力、命中停顿（Hit-Stop）与收招恢复非线性 Tick 曲线，严格守恒总 Tick 预算或精确钉死命中帧起始 Tick，输出 `in / hit / active_end / end` 事件表。
- **`audit_turnaround(sheet_or_frames, *, directions=8|4|[...], rows=None, cols=None, frames_per_direction=1, horizon_tolerance_px=2.5, mass_tolerance_ratio=0.28, symmetry_min_iou=0.82)`**
  校验 4 向或 8 向多朝向精灵表的跨格溢出、头顶/足底地平线对齐、跨朝向质量均衡与左右镜像对（`W↔E`、`SW↔SE`、`NW↔NE`）剪影对称 IoU。
- **`split_breakable_prop(prop_rgba, *, pieces=4, seed=7, impact_point=None, direction_bias=(0.0, -0.35), jaggedness=0.35, crack_darken=0.0)`**
  将静态透明道具确定性裂解为 `2..8` 块单连通互锁碎片，保证 **100% 像素守恒零重叠复原**，输出各碎片裁剪 RGBA、局部质心 `pivot`、质量占比、径向+方向单位冲量与旋转角冲量。
- **`export_bundle(clip_dir, out_dir=None, *, name=None, targets=("phaser","godot","aseprite","tiled","ldtk"), phaser_format="array"|"hash", pixel_art=False)`** & **`slice_prop_sheet(...)`**
  从 PlayX `clip.json + atlas.webp` 或 2D 场景道具/自动瓦片图集直接生成多引擎标准描述文件，**零像素重复落盘**，内置 `verify_godot_tres` 回读语法校验。

### 2. CLI 子命令

```sh
PYTHONDONTWRITEBYTECODE=1 .cache/motion-tools/bin/python -B skills/playx-anything/scripts/sprite_craft.py \
  pixelize | lock-palette | select-loop | retime | audit-turnaround | breakable | export | slice-props ...
```

---

## 三、PlayX 原生资产实机验证与定量结果（`out/forge-complete/`）

在零网络、零外部模型依赖条件下，直接对 PlayX 原创《雾都灯行》（`ember-run.webp`、`ember-roofs.webp`）与《海港》（`examples/harbor/boat.json`）资产运行全链路实测（完整产物见 `out/forge-complete/`）：

1. **《雾都灯行》信使 64px Hi-Bit 像素化与跨动作严格锁色**：
   - 8 帧高清彩绘奔跑序列（约 340px 高）降采样为 `71×70` 逻辑网格（角色净高 64px + 1px 选择性暗描边与安全边距），提取 16 色 CIE Lab 调色板：越界色 `offPaletteColors = 0`，全二值透明 `alphaBinary = true`，静止表面跨帧闪烁仅 `0.38 px/pair`，整套 8 帧无损 WebP 图集仅 **5,314 Bytes（5.19 KB）**。
   - 6 帧腾空跳跃与落地序列复用奔跑调色板跨片段锁色（`offPaletteColors = 0`），经 `retime_clip` 在严格保持总预算 `36 Ticks` 不变的前提下将高空顶点精确钉死在 `Tick 13`（各帧时长 `[7, 6, 8, 5, 4, 6]`），无损 WebP 图集仅 **3,870 Bytes（3.78 KB）**。
2. **多步态序列自动无缝循环优选与停顿去重**：
   - 在含 20 帧（混入第 3、12 两处重复停顿帧）的奔跑序列上，`select_loop` 自动拟合完整步态周期 `8.989 帧`，半步剪影凹陷显著度 `0.2836 steps`，左右异色腿 `mirror / same = 9.25x`（判定 `full-stride-distinct-steps`），精准选出 `[0, 9)` 窗口并剔除重复帧 `#3`，还原全部 8 个独立奔跑相位且总 Tick 零漂移。
3. **重庆红灯笼可破坏道具互锁裂解**：
   - 从 `ember-roofs.webp` 提取 `225×511`（`39,267` 可见像素）彩绘灯笼裂解为 5 块互锁碎片（顶环盖、左右花纹灯肚、下金箍中国结、流苏穗），同时将其 64px Hi-Bit 像素版裂解为 4 块像素碎片；经逐像素回拼校验，**重叠像素 `0`，丢失像素 `0`，与原图 100% 字节级一致**。
4. **八方向转身质检与零像素冗余多引擎导出**：
   - 对 `examples/harbor/boat.json` 八向渲染图执行 `audit_turnaround`，测得三组左右镜像剪影 IoU 达 `0.9958`（`W↔E`）、`0.9746`（`SW↔SE`）、`0.9341`（`NW↔NE`），并如实提示细长船体在俯视 3/4 透视下南北向与东西向投影底边存在 `8.0 px` 纵深差。
   - 对 Hi-Bit 信使导出 Phaser 3、Godot 4 `frames.tres`（`verify_godot_tres` 回读通过）、Aseprite、Tiled 与 LDtk 五套引擎描述文件，并对 `ember-roofs.webp` 四件场景道具生成 `prop-pack.json` + Tiled/LDtk 切片描述，**复制像素字节数均为 `0 Bytes`**。
5. **离线单元测试**：
   - `PYTHONDONTWRITEBYTECODE=1 .cache/motion-tools/bin/python -B -m unittest tests/sprite_craft_test.py -v`：**13 项测试全部通过（0.38s）**。
