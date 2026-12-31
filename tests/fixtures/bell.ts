// Test subject two. Pull the rope of a temple bell. It swings and hums.
import Phaser from "phaser";
import { Feel } from "playx/feel";
import { Soundscape } from "playx/soundscape";

const state = document.querySelector("#state")!;
const sound = new Soundscape({
  toll: [
    { hz: 196, end: 190, ms: 900, gain: 0.2 },
    { hz: 523, end: 500, ms: 400, gain: 0.06, delay: 12 },
  ],
});
class Tower extends Phaser.Scene {
  create() {
    let tolls = 0;
    const bell = this.add.triangle(195, 300, 0, 160, 80, 0, 160, 160, 0xb98a3c);
    const rope = this.add.rectangle(195, 620, 90, 300, 0xd9c9a0);
    rope.setInteractive();
    const show = () => (state.textContent = `tolls ${tolls}`);
    const feel = new Feel(this, sound, {
      toll: {
        show: (reduced) => {
          this.tweens.killTweensOf(bell);
          bell.setAngle(0).setFillStyle(tolls % 2 ? 0xe0b45c : 0xb98a3c);
          if (!reduced)
            this.tweens.add({ targets: bell, angle: 14, duration: 180, yoyo: true, repeat: 1 });
        },
      },
    });
    feel.contact(rope, {
      release: () => {
        tolls += 1;
        feel.hit("toll", -0.2);
        show();
      },
    });
    this.input.keyboard?.on("keydown-R", () => this.scene.restart());
    show();
  }
}
new Phaser.Game({
  parent: "view",
  width: 390,
  height: 844,
  backgroundColor: "#24303c",
  scene: Tower,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  banner: false,
  fps: { smoothStep: false },
});
