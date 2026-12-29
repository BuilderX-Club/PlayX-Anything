# 独立三维生物角色制作实验 · 变色龙（第一次审核记录）

2026-12-30 · PlayX 自主三维生物建模、骨骼绑定、步态运动学与离线游戏资产预研。全部几何拓扑、程序化细胞鳞片贴图、25 骨骼绑定、双骨解析逆运动学（IK）与 48 帧对角步态均在本地 Blender 5.1.2 中独立编写脚本生成，零外部模型下载、零第三方网格导入、零网络请求。

[360° 离线三维预览与逐帧审查台](../../out/creature-chameleon/Chameleon-3D-Review.html) · [四视图与灰模/接缝对照板](../../out/creature-chameleon/chameleon-views.png) · [v1→v4 四轮迭代修正记录](../../out/creature-chameleon/chameleon-iteration-log.png) · [6 秒双视角连续步态短片](../../out/creature-chameleon/chameleon-gait.mp4) · [96 px 实机游戏尺寸截图](../../out/creature-chameleon/chameleon-game-scale.png)

## 公开文献与技术规范来源（合法公开参考及使用范围）

|公开来源|提取的生物学或工程事实及使用范围|
|---|---|
|[Diaz & Trainor 2015 · *Anatomical Record*（变色龙对生趾发育解剖）](https://pmc.ncbi.nlm.nih.gov/articles/PMC4580268/)|确认变色龙前后足对生钳状趾束呈**前后反转对称**：前足为**内 3 趾、外 2 趾**，后足为**内 2 趾、外 3 趾**。仅用于独立参数化足部钳瓣与爪尖拓扑生成。|
|[Fischer et al. 2010 · *Zoology* / XROMM 变色龙树栖运动生物力学](https://pubmed.ncbi.nlm.nih.gov/20171861/)、[Higham & Jayne 2004 · *J. Exp. Biol.*](https://journals.biologists.com/jeb/article/207/2/233/14965/Locomotion-of-chameleons-Chamaeleo-calyptratus)|确认变色龙采用高占空比（`0.62–0.70`）对角偶步态（`LH+RF` 与 `RH+LF` 交替支撑）、肘向后/膝向前的矢状面夹持姿态、骨盆侧倾与躯干 S 形侧屈以及头部陀螺稳定机制。用于步态相位与解析 IK 求解。|
|[Luger et al. 2020 · *Proc. R. Soc. B*（变色龙缠绕尾椎功能形态）](https://royalsocietypublishing.org/doi/10.1098/rspb.2020.1456)|确认腹侧盘卷缠绕尾符合平面等角（对数）螺线渐缩规律，作为树栖行走时的第五平衡支点。用于骶尾 $C^1$ 切线连续对数螺线参数方程。|
|[Ott 2001 · *J. Exp. Biol.*（变色龙炮塔眼独立扫视与双目测距）](https://journals.biologists.com/jeb/article/204/11/1927/8741/Accommodation-and-distance-estimation-in)|确认融合锥状眼睑具备水平约 `180°`、垂直约 `90°` 的异步扫视范围，锁定猎物时双目视线向正前汇聚测距。用于左右炮塔眼骨骼异步扫视曲线与弹道锁敌玩法设计。|
|[Teyssier et al. 2015 · *Nature Communications*（光子晶体虹彩细胞主动调色）](https://www.nature.com/articles/ncomms7368)|确认变色龙通过调节表皮鸟嘌呤纳米晶格间距在静息翠绿、警戒柠檬黄绿与激昂绯橙之间切换，而非简单粘贴棋盘背景。用于顶点色通道与实时预览台多态情绪调色验证。|
|[Blender 5.1 Python API · Slotted Actions](https://docs.blender.org/api/5.1/bpy.types.Action.html)、[Blender glTF 2.0 Exporter](https://docs.blender.org/manual/en/5.1/addons/import_export/scene_gltf2.html)|适配 Blender 5.0+ 移除旧版 `Action.fcurves` 后的 `Action.slots` 绑定接口，启用 `export_vertex_color="ACTIVE"` 与骨骼变形烘焙导出标准 `.glb`。|
|[Khronos glTF 2.0 Skinning Specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#skins)、[Three.js `AnimationMixer` & `GLTFLoader`](https://threejs.org/docs/#api/en/animation/AnimationMixer)|校验每顶点最多 4 骨骼归一化权重与纯离线 `ArrayBuffer -> FileReader DataURL` 内嵌贴图解码，满足 `connect-src 'none'` 严格离线策略。|

## 四轮持续创作、多角度渲染与独立审查迭代记录（`v1 → v4`）

|轮次|多模态渲染与独立子 Agent 审查发现的实际缺陷|自主根因定位与工程修正|重验量化与视觉结果|
|---|---|---|---|
|**v1** 初版放样与正向旋转步态|1. 第 13/37 帧头冠尖端向后撕裂变形；2. 骨盆至尾根存在 `4 cm` 断崖；3. 开环关节旋转导致脚掌穿透地面 `-25.52 mm` 且滑步；4. 轴向 UV 在细尾处拉丝。|空间距离自动刷权重导致远离头骨的冠顶落入 `pelvis` 兜底；无世界空间锁足 IK；UV 未按真实物理弧长归一化。|暴露全部核心问题，转入参数化部件标签蒙皮与解析双骨 IK。|
|**v2** 部件标签蒙皮与解析双骨 IK|1. 撕裂与断崖消失，但前臂在摆动中出现约 `110°`“拧糖纸”轴向扭转；2. 颈部过细、肩臼有缝隙；3. 吻部微翘；4. 腹侧浅纹缠绕到四肢。|叉积构造骨骼矩阵引入了相对静止姿态的轴向翻滚角（Roll）；肩带起点未嵌入胸腔；四肢共用躯干腹侧 UV V 区间。|地面穿透收敛 24 倍至 `-1.07 mm`，接缝误差 `2e-7 m`，定位出骨骼零扭转数学需求。|
|**v3** 零扭转最短弧四元数与内嵌肩带|1. 拧糖纸扭转彻底消除、全 48 帧触地误差归零，但独立子 Agent 灰模审查指出：鼻梁呈微凹“跳台鼻”且头冠过于对称圆钝；2. 眼球凸出于眼睑锥口外，底座无眼窝环；3. 急弯肘膝呈“折吸管”尖折；4. 摆动抬腿偏低、手掌平摊无抓握拱起，四肢深色环带刚好切在肘关节上。|单环肘膝拓扑缺少扇形过渡环；眼睑锥口缺少内折唇边；步幅与抬腿高度保守；四肢与躯干共用鞍斑纹理区间。|全 48 帧 `worstFloorPenetration = 0.00 mm`、`maxFloorHover = 0.00 mm`，触发 `v4` 生物形态与步态精修。|
|**v4** 生物解剖与高抬抓握步态精修|复核四视角灰模、色素皮肤与 96 px 实机画面：吻部凸弧、后倾头冠、内嵌眼球、圆润肘膝、高抬卷腕与背腹明暗层次均清晰成立。|1. 吻部改为凸弧罗马鼻梁 + 非对称后倾三角头冠与顶骨侧棱；2. 增加眼窝环状基座与内折眼睑唇，将高光金虹膜眼球内嵌于锥口内；3. 增加五环肘膝扇形拓扑与双四元数保体积变形，塑造拱起指节钳足；4. 升级 `6.8 cm` 步幅、`3.4 cm` 高抬摆动 + `30°` 腕部放松下卷与 `±8.3°` 脊柱 S 波；5. 独立四肢斑驳 UV 区（避开肘膝关节）与背腹反阴影明度梯度。|`6,048` 顶点 / `11,508` 三角面 / `25` 骨骼；全 48 帧接地与悬空误差均为 **`0.00 mm`**，首尾接缝顶点最大偏差 **`2e-7 m`**，离线三维预览台通过 `playx check` 零问题校验。|
