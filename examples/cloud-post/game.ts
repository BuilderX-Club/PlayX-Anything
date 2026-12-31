import Phaser from "phaser";
import { Route } from "./route";
import { courier, district } from "./paint";
import { show, bindLanguage } from "./ui";
import { cloudLanguage } from "./messages";
import { Effects, TrackingShot, singleHand } from "./feel";
const ui = cloudLanguage();
const sound = new Effects();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

class PostOffice extends Phaser.Scene {
  private shot!: TrackingShot;
  private route!: Route;
  private person!: Phaser.GameObjects.Image;
  private sprite!: Phaser.Textures.CanvasTexture;
  create({ level = 1 }: { level?: 1 | 2 } = {}) {
    const r = (this.route = new Route(level));
    const art = (name: string, w: number, h: number) =>
      this.textures.createCanvas(name, w, h)!;
    const sky = art("sky", 950, 405);
    district(sky.getContext(), r);
    sky.refresh();
    this.add.image(0, 0, "sky").setOrigin(0);
    this.sprite = art("courier", 110, 94);
    this.person = this.add
      .image(r.x, r.y, "courier")
      .setOrigin(58 / 110, 80 / 94);
    this.shot = new TrackingShot(sound);
    this.cameras.main.setBounds(0, 0, 950, 405);
    const restart = (level: 1 | 2) => this.scene.restart({ level });
    const press = () => {
      const go = r.press();
      if (go) restart(go);
    };
    const release = () => r.release();
    const cancel = () => r.cancel();
    const reset = () => restart(1);
    const detach = singleHand(
      this.game.canvas,
      sound,
      press,
      release,
      cancel,
      reset,
    );
    const unbind = bindLanguage(ui, () => r);
    this.events.once("shutdown", () => {
      unbind();
      detach();
      this.textures.remove("sky");
      this.textures.remove("courier");
    });
    show(r, ui);
  }
  update(_time: number, dt: number) {
    const r = this.route;
    r.advance(dt);
    const shot = this.shot.update(r, dt, reduced.matches);
    this.cameras.main.setZoom(shot.zoom).setScroll(shot.left, shot.dy);
    courier(this.sprite.getContext(), r);
    this.sprite.refresh();
    this.person.setPosition(r.x, r.y);
    show(r, ui);
  }
}
new Phaser.Game({
  parent: "view",
  width: 720,
  height: 405,
  type: Phaser.AUTO,
  scene: PostOffice,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false },
  banner: false,
  fps: { smoothStep: false },
});
