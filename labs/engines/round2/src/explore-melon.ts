import {
  Application,
  Sprite,
  Renderable,
  Rect,
  event,
  device,
  video,
  collision,
  TileLayer,
  Tileset,
  TilesetGroup,
  mergeGridRects,
} from "melonjs";
import { rows, W, H, T, setup, tileAt } from "./explore";
async function main() {
  const view = await setup();
  const app = new Application(W, H, {
    parent: "view",
    renderer: device.isWebGLSupported({ failIfMajorPerformanceCaveat: false })
      ? video.WEBGL
      : video.CANVAS,
    scale: 1,
    consoleHeader: false,
  });
  await app.init();
  const cols = rows[0].length,
    height = rows.length;
  const tileset = new Tileset({
    name: "dungeon",
    image: view.tiles,
    tilewidth: T,
    tileheight: T,
  });
  const layer = new TileLayer({
    name: "maze",
    cols,
    rows: height,
    tilewidth: T,
    tileheight: T,
    tilesets: new TilesetGroup([tileset]),
  });
  const gems = new Map<number, Sprite>();
  const center = (i: number) => T * (i + 0.5);
  rows.forEach((line, j) =>
    [...line].forEach((v, i) => {
      layer.setCell(i, j, tileset.firstgid + tileAt(i, j));
      if (v === "*" || v === "G") {
        const b = new Sprite(center(i), center(j), {
          image: v === "*" ? view.gem : view.exit,
        });
        if (v === "*") gems.set(j * cols + i, b);
        app.world.addChild(b, 2);
      }
    }),
  );
  app.world.addChild(layer, 1);
  const walls = new Set<Renderable>();
  for (const rect of mergeGridRects(
    cols,
    height,
    (i, j) => rows[j][i] === "#",
  )) {
    const b = new Renderable(
      rect.x * T,
      rect.y * T,
      rect.width * T,
      rect.height * T,
    );
    b.anchorPoint.set(0, 0);
    b.bodyDef = {
      type: "static",
      shapes: [new Rect(0, 0, b.width, b.height)],
      collisionType: collision.types.WORLD_SHAPE,
    };
    walls.add(b);
    app.world.addChild(b, 0);
  }
  const hero = new Sprite(center(1), center(1), { image: view.hero });
  app.world.addChild(hero, 3);
  app.world.sortNow();
  app.viewport.setBounds(0, 0, cols * T, height * T);
  let i = 1,
    j = 1,
    dx = 0,
    dy = 0,
    time = 0,
    last = 0;
  function move(x: number, y: number) {
    hero.pos.set(x, y, 3);
    app.viewport.moveTo(x - W / 2, y - H / 2);
    app.repaint();
  }
  function step(x: number, y: number) {
    if (dx || dy || i + x < 0 || j + y < 0 || i + x >= cols || j + y >= height)
      return false;
    const target = new Rect((i + x) * T + 8, (j + y) * T + 8, T - 16, T - 16);
    if (app.world.adapter.queryAABB(target).some((b) => walls.has(b)))
      return false;
    dx = x;
    dy = y;
    time = 0;
    return true;
  }
  function reset() {
    dx = dy = time = 0;
    i = j = 1;
    move(center(i), center(j));
    gems.forEach((g) => g.setOpacity(1));
  }
  event.on(event.GAME_BEFORE_UPDATE, (now: number) => {
    const dt = last ? Math.min(75, now - last) : 1000 / 60;
    last = now;
    view.feedback(dt);
    if (!dx && !dy) return;
    time += dt;
    const k = Math.min(1, time / 120);
    move(center(i + dx * k), center(j + dy * k));
    if (k === 1) {
      i += dx;
      j += dy;
      dx = dy = time = 0;
      gems.get(j * cols + i)?.setOpacity(0);
      view.moved(i, j);
    }
  });
  view.bind(step, reset);
}
void main();
