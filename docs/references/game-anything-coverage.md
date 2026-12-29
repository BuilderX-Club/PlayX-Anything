# Game-Anything 与 PlayX · 玩法覆盖核对

核对日期 2026-12-29。[README 的浏览器清单](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/README.md#L644-L670)列出 22 款。[源码目录](https://github.com/HKUDS/Game-Anything/tree/e6ae89180eda4937193448948601775b6346e087/games)里有 24 个一级子目录包含 ga.json，另两项是 Clinic Scheduler 和 Sunset Run。清单仅覆盖这次固定提交，不等于平台上所有社区投稿。

《万物邮局》原有 16 站短挑战保留。下表为本次独立游戏，顺序沿用参考截图和原目录。逐项查阅公开的 ga.json、项目资料和已有样例。新增操作一栏可打开对应研究笔记。两版实机画面均来自 PlayX，未对每款参考游戏做同输入实机比测。

在项目根运行 `npm run build` 和 `npm run studies`，可生成[离线合集](../../out/PlayX-24.html)、独立包及[逐项记录](../../out/studies/report.json)。浏览器命令遵循宿主启动规则。批处理读取每个 ZIP 的 index.html，在离线 Chrome 中执行操作和断言。本轮共 1,754 步，已测路径的网络尝试为零。测试覆盖浏览器触屏模拟，未衡量真人偏好和实际手机性能。

第三轮见[逐款画面检查与来源](art-pass.md)、[前后两版动作回放](../../out/PlayX-24-Review.html)和[四格实机短片](../../out/PlayX-24-Motion.mp4)。短片按受控时钟每 3 个模拟帧捕获 1 帧，每秒 20 帧，四款一组，每组 4 秒。含练习和失败画面，无音轨。这两份是本轮审阅文件，不在常规构建里。

## 截图中的 16 款

|参考项目|PlayX 原创作品|玩家决策|范围|新增操作与研究笔记|
|---|---|---|---|---|
|[Objection!](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/objection/ga.json)|[钟楼听证会](../../examples/hearing.js) · [验证](../../examples/hearing-offline.json)|核对底账，在钟响前指出转述或矛盾。|虚构议事规则|[S · 密封章程只许启封一次](hearing.md)|
|[Green Wave](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/traffic/ga.json)|[海橙大道](../../examples/offset.js) · [验证](../../examples/offset-offline.json)|协调三处信号灯，比较主街和小巷的等待。|简化路网|[B · 选发车时刻，让公交少等红灯](offset.md)|
|[Piece by Piece](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/hanzi/ga.json)|[纸鹤字坊](../../examples/radicals.js) · [验证](../../examples/radicals-offline.json)|交换形旁声旁，用字义和读音核对订单。|限定字库|[B · 联印同时交换两行活字](radicals.md)|
|[Space Courier](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/orbit/ga.json)|[巡星灯塔](../../examples/periapsis.js) · [验证](../../examples/periapsis-offline.json)|选发射窗口和转移轨道，留足燃料制动。|平面二体模型|[F · 接货运单，点载货栏调整重量](new-studies.md)|
|[What Will Bloom](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/genetics/ga.json)|[月翅标本室](../../examples/moonhouse.js) · [验证](../../examples/moonhouse-offline.json)|枚举翅色与斑点组合，跨代留选。|虚构双性状|[双委托 · 同一对满足两项概率](new-studies.md)|
|[Who's Next](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/triage/ga.json)|[星港修理铺](../../examples/queuecare.js) · [验证](../../examples/queuecare-offline.json)|预判到站时间与耗电，安排维修与中断。|机器人调度，无医疗判断|[X · 拆修一拍，把工位让给急单](queuecare.md)|
|[Truss Me!](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/bridge/ga.json)|[雾岭试车局](../../examples/span.js) · [验证](../../examples/span-offline.json)|限量加固桁架，观察列车过桥时的受力。|静力近似|[T · 切换桁高，观察哪根杆先失稳](span.md)|
|[Ten Winters](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/ecology/ga.json)|[潮间八季](../../examples/lagoon.js) · [验证](../../examples/lagoon-offline.json)|分配湿地经费，观察种群跨季变化。|简化种群模型|[5 · 围滩育苗，等第三季再收效](new-studies.md)|
|[Twelve Months at the Bank](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/monetary/ga.json)|[海港议息会](../../examples/ledger.js) · [验证](../../examples/ledger-offline.json)|调整模拟利率，观察滞后反馈。|虚构经济|[G · 先表态，再决定是否兑现承诺](ledger.md)|
|[Light the Town](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/circuits/ga.json)|[潮汐灯塔](../../examples/gridlight.js) · [验证](../../examples/gridlight-offline.json)|选择串并联，检查灯光与保险丝。|限定电路|[B · 让救援船接入不同支路](gridlight.md)|
|[Street Band](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/harmony/ga.json)|[和弦渡船](../../examples/resonance.js) · [验证](../../examples/resonance-offline.json)|辨别和弦功能，在目标拍上落键。|基础和声练习|[V · 声部挑战，按 I 转位避开平行五度](new-studies.md)|
|[Not One Atom](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/reaction/ga.json)|[星砂铸造局](../../examples/stoich.js) · [验证](../../examples/stoich-offline.json)|配平星砂配方，判断原料余量与产量。|虚构符号|[M · 接副单，两份订单共用原料](stoich.md)|
|[Glide Home](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/glider/ga.json)|[风鲸航线](../../examples/lift.js) · [验证](../../examples/lift-offline.json)|控制滑翔速度、盘旋爬升和逆风续航。|二维简化飞行|[B · 起飞前加水，中途可卸一次](lift.md)|
|[Tomorrow's Sky](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/weather/ga.json)|[晒盐湾值班簿](../../examples/fronts.js) · [验证](../../examples/fronts-offline.json)|用云量和气压判断晴雨，决定何时收盐。|虚构天气|[B · 预留卤水，押下一次晴天](fronts.md)|
|[Big-O Warehouse](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sorter/ga.json)|[潮汐编队](../../examples/sequence.js) · [验证](../../examples/sequence-offline.json)|对比三种排序的比较和搬移代价。|有限规模|[B · 二分查位，对比查找和搬移成本](sequence.md)|
|[Auntie Chen's Pills](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/pharma/ga.json)|[浮光守夜](../../examples/reserve.js) · [验证](../../examples/reserve-offline.json)|在光照衰减时按节拍补光，控制上下限。|只迁移衰减机制，无用药模拟|[D · 双灯模式，每拍只能补一盏](reserve.md)|

## README 的另外 6 款

|参考项目|PlayX 原创作品|玩家决策|范围|新增操作与研究笔记|
|---|---|---|---|---|
|[A Flight Through Van Gogh](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/brushwalk/ga.json)|[风的留白](../../examples/pigment.js) · [验证](../../examples/pigment-offline.json)|用有限墨量一笔连缀风景中的节点。|原创笔触探索|[调色 · 每段先沾指定颜料再飞向星点](new-studies.md)|
|[Pip Sings](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/reef/ga.json)|[星钟回廊](../../examples/echobells.js) · [验证](../../examples/echobells-offline.json)|比较两组钟声，判断变音位置。|可开灯光提示|[E · 复敲挑战，辨出位置后再敲钟](new-studies.md)|
|[Air Mail](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sky/ga.json)|[风中纸翼](../../examples/gust.js) · [验证](../../examples/gust-offline.json)|选择投放参数，在变向横风中落入目标。|二维航迹|[投出后再按一次发射，打开阻力伞](gust.md)|
|[Three Glass Jars](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/garden/ga.json)|[云雾茶坊](../../examples/pour.js) · [验证](../../examples/pour-offline.json)|互倒茶水，在步数内分出目标容量。|整数容积|[T · 热茶单，试试怎样少损失热量](pour.md)|
|[Relay 09](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/relay/ga.json)|[雾岬灯语](../../examples/beacon.js) · [验证](../../examples/beacon-offline.json)|辨认长短信号，引导船只。|限定信号集|[D · 记住上一段灯号，延迟回信](beacon.md)|
|[WRECK IT!](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/wreck-it/ga.json)|[猫咪抽抽乐](../../examples/balance.js) · [验证](../../examples/balance-offline.json)|抽走支撑块，观察逐层重心和倾倒。|分层支撑近似|[方向键 · 猫跳一次，改变上层重心](balance.md)|

## 源码目录另含的 2 项

|参考项目|PlayX 原创作品|玩家决策|范围|新增操作与研究笔记|
|---|---|---|---|---|
|[Clinic Scheduler](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/os-clinic/ga.json)|[单核星港](../../examples/scheduler.js) · [验证](../../examples/scheduler-offline.json)|安排进程执行，比较抢占与阻塞。|离散时钟|[M · 锁定驻留进程，减少换出](scheduler.md)|
|[Sunset Run](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sunset-run/ga.json)|[铜色山口](../../examples/slalom.js) · [验证](../../examples/slalom-offline.json)|过弯时控制车速和方向，避免撞栏罚时。|透视投影街机竞速|[G · 发车前开启穿门赛](slalom.md)|

## 本地复查

[设计方法与来源](new-studies.md)记录了其中六款的资料。其余各款可按源码文件名查找同名笔记。单款使用 `npm run release:example -- <id> out/<新目录>`，例如 `npm run release:example -- span out/span-review`。测试浏览器遵循所在环境的启动规则。

批量生成的 `out/studies/<id>/` 含单款 HTML、ZIP、校验报告、两种语言的封面以及 promo 物料。批处理使用流程中的实机截图制作图文和幻灯片。视频需要本地 ffmpeg。完整剪辑另走单款 release 流程。合集 ZIP 可拆开单独使用，合集页只供本地试玩。另有[批量宣发包](../../out/PlayX-24-Promo.zip)，与对应游戏 ZIP 的 SHA-256 核对后单独打包。
