# License scope and third-party components

PlayX-Anything is a BuilderX community project. Original repository code, Skill instructions, documentation and first-party examples are distributed under [Apache License 2.0](LICENSE) unless marked otherwise. See [NOTICE](NOTICE) for attribution. The license does not grant rights to use BuilderX or PlayX-Anything as a mark of sponsorship or endorsement. See section 6 for the permitted uses of names and marks.

## Games and generated work

Using the Skill does not by itself put your game under Apache-2.0. BuilderX makes no ownership claim over your original content merely because you used PlayX. You can choose terms for your own work, including commercial terms, subject to applicable law, model terms and rights in included code and assets.

The built-in HTML builders embed PlayX runtime code. They include the license and attribution in the HTML source. Keep these with distributed copies, preserve relevant notices and prominently identify modifications to licensed files. If a minifier strips comments, supply the license and notices separately. A model, sprite or narrative still needs its own provenance review. Checking or packing an unrelated game does not license it or grant permission to publish it.

## Third-party materials

The sprite pipeline uses [ply2d](https://github.com/danielwh2/ply2d) by Daniel White (MIT). Dependencies have their own terms. See [package-lock.json](package-lock.json) for versions and each installed package for its license and notices. The reference projects discussed in the research documents are not relicensed by PlayX. No third-party Skill source is bundled. For imported assets or code, include the author, source, license, required attribution and any redistribution limits with the submission.

[Rigby2D](https://github.com/jaisurya-dev-art/rigby2d/tree/60bbd6a070858fc81e3883ea8d541e40a32a5591) v0.6.2 JS core, copyright 2026 jaisurya-dev-art. We use the MIT option. The bundled, tree-shaken and minified code in studio/rigby.js and studio/index.html retains the full MIT notice. No upstream mascots, art, samples or branding are included. To reproduce with a pinned local upstream checkout and esbuild 0.25.12, run `node studio/vendor.mjs /path/to/rigby2d /path/to/esbuild` then `npm run studio`.

[Earshot](https://github.com/Leonxlnx/earshot/tree/613c86743cc912c1dbbbf7a8c54ac472184b5b05) v1.0.0, Leon Lin, MIT. External optional CLI. No Earshot application code is bundled. The included effects were synthesized locally with its make command. See [production notes](studio/README.md#media) for descriptions and seeds. The kite rig and game are original examples.

[Jialing Rush](examples/jialing/) includes [Three.js r172](https://github.com/mrdoob/three.js/tree/r172) under its [MIT license](examples/jialing/THREE-LICENSE.txt). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived extract](examples/jialing/geo.json) and derived geographical route data are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The game program and original artwork are separate from these data. The gameplay images depict this fictional interpretation of the map. The two linked posts in the [visual study](docs/visual-polish.md) are references only. No footage, audio or artwork from those posts is bundled.

## 中文说明

除另有标注外，本仓库原创代码、Skill 指令、文档和自制示例采用 Apache-2.0。此许可没有授予以 BuilderX 或 PlayX-Anything 名义进行官方背书的权利。

使用 Skill 本身不会要求创作者公开自己的游戏源码。内置 HTML 生成器会在源码注释中附上 PlayX 运行代码的许可与署名。分发时请保留许可和相关声明，显著标记对许可文件的修改。若压缩工具删除了注释，请另附许可与声明。外部素材、模型服务和第三方依赖仍按各自条款处理。平台上架与官方宣传需另行获得相应授权。

## Elsewhere Post

The four `skills/playx-anything/assets/dispatch-*.webp` environment sheets were created for PlayX with OpenAI image generation. The current sheets are fixed-camera clean environments. The anthology draws original jointed performers, moving scenery, props, interaction rules and interface elements separately in Canvas. The study thumbnails under `docs/images/dispatch/` are captures of those scenes running locally. The reference grid supplied for visual analysis is not bundled.


The portrait parts in `skills/playx-anything/assets/cast/` were generated for this project with OpenAI image generation, including separately drawn front views in the front subfolder. They are packed as transparent sprites and placed on articulated Canvas bodies. Body shapes, surface treatments, clothing, gesture and contact logic are drawn in code. The separate Night Watch example draws its own characters programmatically.

## Worlds at Play

The two original environment plates `skills/playx-anything/assets/landscapes/marsh.webp` and `moonhouse.webp` were created for PlayX with OpenAI image generation. The birds, fish and butterflies are drawn separately in the games. Reference projects and methods are documented under `docs/references/`.

## Worlds at Play · painted environments and performance

The additional sixteen scene plates and two transparent sheets in `skills/playx-anything/assets/landscapes/` were created for this collection using OpenAI image generation. The original environment sheets were separated into local WebP assets for the individual games. The two character sheets are `brass-faces.webp` and `owl-turn.webp`. Attachments and motion are authored at runtime. See `docs/references/art-pass.md` for provenance, implementation notes and limits.

## Full-pose studies and Emberline

The local WebP sheets `resonance-cast`, `fronts-cast`, `ledger-cast`, `hearing-cast`, `ember-city`, `ember-run` and `ember-roofs` under `skills/playx-anything/assets/landscapes/` were created with the built-in OpenAI image generator for PlayX. The musicians use earlier original PlayX portraits as an identity reference. The Chongqing skyline and rooftop route are fictional illustrations. No Agent Sprite Forge source, sprites, game assets or runtime are bundled. See `docs/references/painted-poses.md` for production notes and references.

## Motion production pass

Each of the 24 studies now uses a corresponding original `*-cast.webp` sheet under `skills/playx-anything/assets/landscapes/`. The twenty additional sheets in this pass were created with the built-in OpenAI image generator. Earlier portraits and environments remain available for the projects that use them. Production methods and source notes are listed in `docs/references/video-motion.md`.

Python, NumPy, OpenCV, ONNX Runtime, MediaPipe, ffmpeg and ffprobe are optional local build tools. Two additional painted in-between sheets for `resonance-cast.webp` and `ember-run.webp` were created with the built-in OpenAI image generator and registered locally. Optional local computer-vision weights cached during offline evaluation (YOLOX, DIS/IS-Net, anime-segmentation, U-2-Net, OpenMMLab RTMPose/Human-Art, MediaPipe Pose Landmarker, and Practical-RIFE) remain outside the repository and Skill package under their respective Apache-2.0 and MIT licenses; see `docs/references/forge-next-capabilities.md`. The game packages do not include those runtimes, any upstream game assets, or trained model weights.

## 3D biological creatures and Canopy Lock

The generalized rigging toolkit `skills/playx-anything/scripts/creature_rig.py`, Blender inspection helpers, Skill documentation, and builder/game scripts under `examples/chameleon/`, `examples/tree-frog/`, and `examples/canopy-lock/` are original repository code and documentation distributed under [Apache License 2.0](LICENSE). The standalone offline 3D viewers and [Canopy Lock](examples/canopy-lock/) bundle [Three.js r172](https://github.com/mrdoob/three.js/tree/r172) under its MIT license (retained inline in the built HTML).

The independently generated 3D creature models (Chameleon `v6` and Jade Tree Frog), procedural skin/bark/foliage appearances, skeletal animations, and `Canopy Lock` showcase level art assets are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). Zero external 3D meshes, textures, audio samples, or private study materials are included. See `docs/references/chameleon-creature-study.md` for biological literature citations and reproducible build steps.

三维生物角色绑定工具（`creature_rig.py`）、Blender 审查脚本、Skill 文档以及 `examples/chameleon/`、`examples/tree-frog/`、`examples/canopy-lock/` 下的代码遵循 Apache-2.0 许可（内嵌 Three.js 运行时保留 MIT 许可）；独立程序化生成的三维角色模型（变色龙与翡翠树蛙）、材质贴图、骨骼动画与《翠冠捕风》示范关卡美术资产采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。
