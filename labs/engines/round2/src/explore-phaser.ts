import Phaser from "phaser";
import { setup, W, H, T, rows, tileAt } from "./explore";

const center = (tile: number) => (tile + 0.5) * T;
const duration = 120;

async function run() {
  const view = await setup();

  class Expedition extends Phaser.Scene {
    private hero!: Phaser.GameObjects.Image;
    private i = 0;
    private j = 0;
    private gems = new Map<number, Phaser.GameObjects.Image>();
    private stride?: { dx: number; dy: number; elapsed: number };

    create() {
      for (const key of ["tiles", "hero", "gem", "exit"] as const) {
        this.textures.addCanvas(key, view[key]);
      }
      const map = this.make.tilemap({
        data: rows.map((row, j) => Array.from(row, (_, i) => tileAt(i, j))),
        tileWidth: T,
        tileHeight: T,
      });
      const tileset = map.addTilesetImage("tiles", "tiles", T, T, 0, 0, 0);
      if (!tileset) throw Error("Missing terrain texture");
      const layer = map.createLayer(0, tileset);
      if (!layer) throw Error("Missing terrain layer");
      layer.setCollision(1);
      this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

      let startI = -1,
        startJ = -1;
      rows.forEach((row, j) =>
        Array.from(row).forEach((c, i) => {
          if (c === "S") {
            startI = i;
            startJ = j;
          }
          if (c === "*")
            this.gems.set(
              j * map.width + i,
              this.add.image(center(i), center(j), "gem"),
            );
          if (c === "G") this.add.image(center(i), center(j), "exit");
        }),
      );
      if (startI < 0) throw Error("Missing spawn");
      this.hero = this.add.image(center(startI), center(startJ), "hero");
      this.cameras.main
        .setBounds(0, 0, map.widthInPixels, map.heightInPixels)
        .startFollow(this.hero, true);
      // Discrete moves check a proposed cell through Arcade; no simulation
      // body competes with interpolation for control of the visible hero.
      const probe = this.physics.add.image(0, 0, "hero").setVisible(false);
      probe.body.moves = false;
      const reset = () => {
        this.stride = undefined;
        this.i = startI;
        this.j = startJ;
        this.hero.setPosition(center(this.i), center(this.j));
        this.gems.forEach((gem) => gem.setVisible(true));
      };
      const step = (dx: number, dy: number) => {
        const i = this.i + dx,
          j = this.j + dy;
        if (
          this.stride ||
          Math.abs(dx) + Math.abs(dy) !== 1 ||
          i < 0 ||
          i >= map.width ||
          j < 0 ||
          j >= map.height
        )
          return false;
        probe.body.reset(center(i), center(j));
        // Arcade overlap includes non-colliding tiles unless filtered.
        if (
          this.physics.overlap(
            probe,
            layer,
            undefined,
            (_probe, tile) =>
              tile instanceof Phaser.Tilemaps.Tile && tile.collides,
          )
        )
          return false;
        this.stride = { dx, dy, elapsed: 0 };
        return true;
      };
      reset();
      view.bind(step, reset);
    }

    update(_time: number, dt: number) {
      view.feedback(dt);
      const stride = this.stride;
      if (!stride) return;
      stride.elapsed += dt;
      const fraction = Math.min(1, stride.elapsed / duration);
      this.hero.setPosition(
        center(this.i + stride.dx * fraction),
        center(this.j + stride.dy * fraction),
      );
      if (fraction < 1) return;
      this.stride = undefined;
      this.i += stride.dx;
      this.j += stride.dy;
      this.gems.get(this.j * rows[0].length + this.i)?.setVisible(false);
      view.moved(this.i, this.j);
    }
  }

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: "view",
    width: W,
    height: H,
    banner: false,
    scene: Expedition,
    physics: { default: "arcade" },
    input: { keyboard: false, mouse: false, touch: false },
    audio: { noAudio: true },
    fps: { smoothStep: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
}
void run();
