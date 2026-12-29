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
