import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { auditFile } from "../src/offline.js";
import { unzipSync } from "fflate";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
const folder = path.resolve("out/cloud-post");
const b = await chromium.launch({
  headless: true,
  channel: "chrome",
  timeout: 15000,
  chromiumSandbox: true,
});
const timer = setTimeout(() => b.close().catch(() => {}), 90000);
const stats = JSON.parse(fs.readFileSync(path.join(folder, "static.json")));
const records = [];
try {
  for (const mode of ["control", "game"]) {
    const html = path.join(folder, mode + "-sealed.html");
    const contents = unzipSync(
      fs.readFileSync(path.join(folder, mode + ".zip")),
    );
    assert.deepEqual(Object.keys(contents), ["index.html"]);
    fs.writeFileSync(html, contents["index.html"]);
    assert.equal(stats[mode].status, "checked");

    for (const mobile of [false, true]) {
      const down = mobile ? { touchDown: "canvas" } : { down: "Space" };
      const up = mobile ? { touchUp: true } : { up: "Space" };
      const tap = mobile ? { tap: "canvas" } : { key: "Space" };
      const expect = (text) => ({ expect: { selector: "#state", text } });
      const run = (n, result, shot) => [
        down,
        { tick: n },
        up,
        { tick: 60 },
        ...(shot ? [{ capture: shot }] : []),
        { tick: 70 },
        expect(result),
      ];
      const steps = [
        expect("1 ready"),
        ...(mobile
          ? [
              { touchDown: "#hold" },
              { tick: 13 },
              expect("1 charge"),
              { touchCancel: true },
              { tick: 4 },
              expect("1 ready"),
            ]
          : []),
        ...run(8, "1 miss"),
        tap,
        { tick: 6 },
        expect("1 ready"),
        ...run(43, "1 next stamps=1", "jump"),
        tap,
        { tick: 6 },
        expect("2 ready"),
        ...run(43, "2 miss"),
        tap,
        { tick: 6 },
        expect("2 ready"),
        ...(mobile
          ? [
              { touchDown: "#hold" },
              { tick: 25 },
              { touchUp: true },
              { tick: 60 },
              { capture: "cable" },
              { tick: 70 },
              expect("2 done stamps=1"),
            ]
          : run(25, "2 done stamps=1", "cable")),

        { capture: "delivered" },
        mobile ? { tap: "#retry" } : { key: "r" },
        { tick: 6 },
        expect("1 ready stamps=0"),
      ];
      const result = await auditFile(b, html, [html], {
        size: mobile ? [390, 844] : [960, 540],
        mobile,
        fixedClock: true,
        steps,
      });
      for (const [name, buf] of Object.entries(result.screenshots))
        fs.writeFileSync(
          path.join(
            folder,
            mode + "-" + (mobile ? "touch" : "keys") + "-" + name,
          ),
          buf,
        );
      const first = PNG.sync.read(result.screenshots["jump.png"]);
      const last = PNG.sync.read(result.screenshots["delivered.png"]);
      const changedPixels = pixelmatch(
        first.data,
        last.data,
        null,
        first.width,
        first.height,
        { threshold: 0.1 },
      );
      assert(changedPixels > 0, "level change should be visible");
      records.push({
        mode,
        mobile,
        steps: result.steps,
        static: stats[mode].status,
        changedPixels,
      });
      console.log(records.at(-1));
    }
  }
  assert.equal(stats.control.status, "checked");
  fs.writeFileSync(
    path.join(folder, "trial.json"),
    JSON.stringify(records, null, 2),
  );
} finally {
  clearTimeout(timer);
  await b.close();
  assert(!b.isConnected());
}
