// Second subject for the starter's canvas code. A long river seen from the side: the
// camera follows, the world is 400 units tall at any size, and the dial has its own scene.
import Phaser from "phaser";
import { Feel } from "playx/feel";
import { Soundscape } from "playx/soundscape";

const state = document.querySelector("#state")!;
const view = document.querySelector<HTMLElement>("#view")!;
const density = Math.min(devicePixelRatio || 1, 2);
const sound = new Soundscape({
  knock: [{ hz: 180, end: 90, ms: 90, gain: 0.2 }],
});

class River extends Phaser.Scene {
  private boat!: Phaser.GameObjects.Rectangle;
  private stops = 0;
  constructor() {
    super("river");
  }
  create() {
    this.stops = 0;
    for (let x = 0; x < 3000; x += 100)
      this.add.rectangle(x, 330, 50, 140, x % 200 ? 0x2c5561 : 0x3b7280);
    this.boat = this.add.rectangle(200, 250, 90, 40, 0xe8c07a);
    this.physics.add.existing(this.boat);
    const feel = new Feel(this, sound, { knock: { zoom: 0.03, ms: 200 } });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      // Steer to the touched place in the world, wherever the camera is.
      this.boat.x = p.worldX;
      this.stops += 1;
      feel.hit("knock");
      this.show();
    });
    this.cameras.main.setBounds(0, 0, 3000, 400).startFollow(this.boat, true);
    this.scale.on("resize", this.layout, this);
    this.events.once("shutdown", () =>
      this.scale.off("resize", this.layout, this),
    );
    this.layout();
    this.show();
    this.scene.launch("dial");
  }
  private layout() {
    this.cameras.main.setZoom(this.scale.height / 400);
  }
  private show() {
    state.textContent = `stops ${this.stops} at ${Math.round(this.boat.x)}`;
  }
}
class Dial extends Phaser.Scene {
  private face!: Phaser.GameObjects.Text;
  constructor() {
    super("dial");
  }
  create() {
    this.face = this.add.text(0, 0, "N", {
      font: "600 24px system-ui",
      resolution: density,
    });
    this.face.setOrigin(1, 0);
    this.scale.on("resize", this.layout, this);
    this.layout();
  }
  private layout() {
    const { clientWidth: width, clientHeight: height } = view;
    this.cameras.main.setZoom(density).centerOn(width / 2, height / 2);
    this.face.setPosition(width - 16, 16);
  }
}
const size = () => [view.clientWidth * density, view.clientHeight * density];
const [width, height] = size();
const game = new Phaser.Game({
  parent: view,
  width,
  height,
  zoom: 1 / density,
  backgroundColor: "#16202b",
  scene: [River, Dial],
  physics: { default: "arcade" },
  banner: false,
  fps: { smoothStep: false },
});
game.events.once("ready", () => new ResizeObserver(fill).observe(view));
function fill() {
  const [width, height] = size();
  game.scale.resize(width, height).setZoom(1 / density);
}
