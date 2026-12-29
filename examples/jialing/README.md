# 嘉陵夜驰 · Jialing Rush

[下载单文件游戏 / Download the offline game](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html) · [赛道 / Course](track.js) · [美术决策 / Visual decisions](../../docs/visual-polish.md)

![实机节选 · Recorded gameplay](../../docs/images/jialing.gif)

![洪崖洞前的漂移 · The turn at Hongya Cave](../../docs/images/jialing-turn.jpg)

在支持 WebGL 2 的浏览器打开下载的 HTML。穿过千厮门大桥，进入洪崖洞前的急右弯，沿嘉陵江滨江路追赶四个对手。漂移补充氮气，出弯再用。手机建议横屏，自动加速，支持同时按住转向和漂移。

Open the downloaded HTML in a WebGL 2 browser. Race four rivals across the bridge and around a tight right by Hongya Cave. Brake before turning, drift to build boost and accelerate on exit. Touch devices use automatic throttle. Landscape works best.

| 按键 / Input | 操作 / Action |
|---|---|
| W S / ↑ ↓ | 加速、制动 / Gas, brake |
| A D / ← → | 转向 / Steer |
| Space + 转向 | 约 50 km/h 以上漂移 / Drift above about 50 km/h |
| Shift | 氮气 / Boost |
| V / M | 切换视角、静音 / Camera, mute |
| Enter / P / R | 开始或继续、暂停、重开 / Start or resume, pause, restart |

主菜单和暂停界面可切换语言。最佳成绩保存在当前浏览器，本地文件路径改变或使用隐私模式时可能无法保留。游戏采用辅助循迹和横向控制。路线、速度和车辆行为都是游戏设计。

## What the map contributes / 地理数据

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived local [geo.json](geo.json) database and geographical route data are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The original artwork and program are separate from the map data. The standalone HTML includes attribution and the Three.js [MIT license](THREE-LICENSE.txt).

- The source XML extract covers 106.566°E–106.584°E and 29.554°N–29.578°N, including the full ways that cross its boundary. [footprint.py](footprint.py) projects the source onto a local east/south grid in metres. The origin is 106.5731443°E, 29.5726034°N. Run `python3 footprint.py local-extract.osm` in a fresh folder to generate a comparison data set. OSM edits can change results. The build uses the checked-in snapshot.
- The course borrows segments of [way 345984427](https://www.openstreetmap.org/way/345984427) and ways 831047009, 672167671, 672167683 and 1564776522. [Hongya Cave](https://www.openstreetmap.org/way/939578294) informs facade orientation. The 600 sampled buildings supply approximate centers and sizes. 114 had a height or floor count, with 3.25 m assumed per floor. Buildings near the course may be removed. Extra buildings, vegetation, lighting, heights and materials are procedural.
- The **2,884 m fictional closed course** widens the road and invents ramps, elevation, tunnel and chicanes. Cable anchors move away from the driving line. This is an artistic interpretation for gameplay. It cannot be used for navigation.

模型参考[重庆市住建委桥梁资料](https://zfcxjw.cq.gov.cn/zjzj/tszj/csdl/202211/t20221128_11340072.html)、[设计单位的两江桥介绍](https://www.cmct.cn/index.php?c=show&id=557)和[重庆市城市建设档案馆的洪崖洞介绍](https://zfcxjw.cq.gov.cn/cqcjdag/csjy/202504/t20250416_14526589.html)。未使用街景照片、实测高程或其他游戏模型。

## Build and replay / 从源码复现

Run from the repository root with Node 22+.

```sh
npm ci
npm run build
node cli.js check examples/jialing/index.html
npm run verify:jialing
node cli.js release examples/jialing/index.html out/race-release examples/jialing/offline.json
```

Chrome is required for the last two commands. Use a new folder for release. The [full-drive test](../../tests/jialing.js) sends keyboard input through a complete race and verifies drifting, boost, finish distance, restart and local record persistence. It also cycles quality without stepping physics, checks visible state and writes a matched comparison in `out/jialing-run/comparison.html`. Run `npm run verify:jialing -- --capture` with FFmpeg to regenerate the README highlights. The replay uses controlled time and sampled frames. Do not infer performance from the GIF.

[drive.js](drive.js) holds rules, inputs, engine sound and rendering. [garage.js](garage.js) builds the original car and reflection environment. [world.js](world.js) builds the bridge, terraces, roads and skyline. [build.mjs](build.mjs) bundles Three.js and the local data for offline play. The [shell](shell.html) is a source template. Open [index.html](index.html) after building.

低画质跳过反射场景和整屏后处理，均衡档隔帧更新倒影，高画质每帧更新。车辆碰撞、计时、排名和弯道提示共用同一套逻辑。反射使用近似平面，坡道与急弯可能出现偏差。在目标设备上测试帧时间和操控感。
