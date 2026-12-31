import Phaser from "phaser";

const title = "Untitled";
const [width, height] = [390, 844];
const state = document.querySelector("#state")!;

// Phaser owns input, time and scenes. Replace this rule with your own.
class Play extends Phaser.Scene {
  private count = 0;
  create() {
    this.count = 0;
    this.add
      .circle(width / 2, height / 2, 64, 0xf2b45a)
      .setInteractive()
      .on("pointerdown", () => this.act());
    this.input.keyboard?.on("keydown-SPACE", () => this.act());
    this.input.keyboard?.on("keydown-R", () => this.scene.restart());
    this.show();
  }
  private act() {
    this.count += 1;
    this.show();
  }
  // Short text for offline.json and screen readers.
  private show() {
    state.textContent = "count " + this.count;
  }
}
document.title = title;
new Phaser.Game({
  parent: "view",
  width,
  height,
  type: Phaser.AUTO,
  backgroundColor: "#16202b",
  scene: Play,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  banner: false,
  fps: { smoothStep: false },
});
