import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { zipSync, unzipSync } from "fflate";

// Keep the promo files out of playable archives and associate each set with its tested game.
export function bundlePromo(dir, basename) {
  const files = {},
    pack = unzipSync(fs.readFileSync(basename + ".zip"));
  assert.deepEqual(
    Buffer.from(pack["PlayX.html"]),
    fs.readFileSync(basename + ".html"),
  );
  assert.deepEqual(
    Buffer.from(pack["report.json"]),
    fs.readFileSync(dir + "/report.json"),
  );
  const index = [
    "# PlayX · 宣发物料 / Press kit",
    "",
    "横版 share.png · 竖版 story.png · 实机截图 screen-*.png · 文案 post.txt",
    "发布前请将 {{URL}} 换成正式链接。slideshow.mp4 是截图轮播。",
    "",
    "Replace {{URL}} before posting. Slideshow videos use still captures.",
    "",
  ];
  for (const { id, title, sha256 } of JSON.parse(
    fs.readFileSync(dir + "/report.json"),
  )) {
    const archive = fs.readFileSync(dir + "/" + id + "/game.zip");
    assert.equal(createHash("sha256").update(archive).digest("hex"), sha256);
    assert.deepEqual(unzipSync(archive)["index.html"], pack[id + ".html"]);
    const folder = dir + "/" + id + "/promo/";
    const manifest = JSON.parse(fs.readFileSync(folder + "manifest.json"));
    assert.equal(manifest.sha256, sha256);
    assert.equal(manifest.title, title);
    index.push(
      "- [" +
        title +
        "](" +
        id +
        "/share.png) · [" +
        id +
        "](" +
        id +
        "/post.txt)",
    );
    for (const name of [...manifest.files, "manifest.json"]) {
      const content = fs.readFileSync(folder + name);
      assert.ok(content.length);
      files[id + "/" + name] = content;
    }
  }
  files["README.md"] = Buffer.from(index.join("\n") + "\n");
  fs.writeFileSync(basename + "-Promo.zip", zipSync(files, { level: 1 }));
}
