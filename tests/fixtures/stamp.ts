// Test subject one. Press the seal, lift to print. Rules know nothing about feedback.
import Phaser from "phaser";
import { Feel } from "playx/feel";
import { Soundscape } from "playx/soundscape";

const state = document.querySelector("#state")!;
const sound = new Soundscape({
  thud: [{ wave: "noise", hz: 420, end: 90, ms: 110, gain: 0.3 }],
});
class Desk extends Phaser.Scene {
  private prints = 0;
  private lost = 0;
  create() {
    this.prints = this.lost = 0;
    this.add.rectangle(195, 422, 300, 420, 0xf4ead2);
    const seal = this.add.rectangle(195, 700, 120, 90, 0x8c2f24);
    seal.setInteractive();
    const feel = new Feel(this, sound, {
      thud: {
        zoom: 0.03,
        ms: 240,
        show: (reduced) => {
          const mark = this.add.rectangle(195, 422, 96, 96, 0xc8402f);
          if (!reduced)
            this.tweens.add({ targets: mark, scale: { from: 1.6, to: 1 }, duration: 200 });
        },
      },
    });
    feel.contact(seal, {
      press: () => seal.setY(712),
      release: () => {
        seal.setY(700);
        this.prints += 1;
        feel.hit("thud");
        this.show();
      },
      cancel: () => {
        seal.setY(700);
        this.lost += 1;
        this.show();
      },
    });
    this.input.keyboard?.on("keydown-M", () => sound.mute(!sound.muted));
    this.input.keyboard?.on("keydown-R", () => this.scene.restart());
    this.show();
  }
  private show() {
    state.textContent = `prints ${this.prints} lost ${this.lost}`;
  }
}
new Phaser.Game({
  parent: "view",
  width: 390,
  height: 844,
  backgroundColor: "#3a4a42",
  scene: Desk,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  banner: false,
  fps: { smoothStep: false },
});
