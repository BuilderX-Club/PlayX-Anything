import Phaser from "phaser";

const title = "Untitled";
const state = document.querySelector("#state")!;
const view = document.querySelector<HTMLElement>("#view")!;
// Extra canvas pixels on dense screens. Give every text the same resolution.
const density = Math.min(devicePixelRatio || 1, 2);

// Phaser owns input, time and scenes. Replace this rule with your own.
class Play extends Phaser.Scene {
  private count = 0;
  private lamp!: Phaser.GameObjects.Arc;
  private label!: Phaser.GameObjects.Text;
  create() {
    this.count = 0;
    this.lamp = this.add
      .circle(0, 0, 64, 0xf2b45a)
      .setInteractive()
      .on("pointerdown", () => this.act());
    this.label = this.add
      .text(0, 0, "", { font: "600 40px system-ui", resolution: density })
      .setColor("#16202b")
      .setOrigin(0.5);
    this.input.keyboard?.on("keydown-SPACE", () => this.act());
    this.input.keyboard?.on("keydown-R", () => this.scene.restart());
    this.scale.on("resize", this.layout, this);
    this.events.once("shutdown", () =>
      this.scale.off("resize", this.layout, this),
    );
    this.layout();
    this.show();
  }
  // Place things here. It runs again when the phone turns. Units are page pixels
  // from the top left, so read pointer.worldX and worldY, not pointer.x and y.
  private layout() {
    const { clientWidth: width, clientHeight: height } = view;
    this.cameras.main.setZoom(density).centerOn(width / 2, height / 2);
    this.lamp.setPosition(width / 2, height / 2);
    this.label.setPosition(width / 2, height / 2);
  }
  private act() {
    this.count += 1;
    this.show();
  }
  // Short text for offline.json and screen readers.
  private show() {
    this.label.setText(String(this.count));
    state.textContent = "count " + this.count;
  }
}
document.title = title;
const size = () => [view.clientWidth * density, view.clientHeight * density];
const [width, height] = size();
const game = new Phaser.Game({
  parent: view,
  width,
  height,
  zoom: 1 / density,
  type: Phaser.AUTO,
  backgroundColor: "#16202b",
  scene: Play,
  banner: false,
  fps: { smoothStep: false },
});
game.events.once("ready", () => new ResizeObserver(fill).observe(view));
// Keep this order. At zoom 1, resize alone leaves the canvas at its old page size.
function fill() {
  const [width, height] = size();
  game.scale.resize(width, height).setZoom(1 / density);
}
