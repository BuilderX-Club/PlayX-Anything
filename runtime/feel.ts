import type Phaser from "phaser";

type Pulse = { zoom: number; shown: number; tween?: Phaser.Tweens.Tween };
const pulses = new WeakMap<object, Pulse>();
// The camera answers an action once. Reduced motion suppresses it. A game may keep its
// camera at any zoom, or change it on rotation. A pulse scales that and returns to it.
export function impulse(
  scene: Phaser.Scene,
  amount: number,
  ms: number,
  reduced: boolean,
) {
  const camera = scene.cameras.main;
  const { zoom } = camera;
  const pulse = pulses.get(camera) ?? { zoom, shown: zoom };
  const show = (scale: number) => {
    if (camera.zoom !== pulse.shown) pulse.zoom = camera.zoom;
    camera.setZoom(pulse.zoom * scale);
    pulse.shown = camera.zoom;
  };
  pulses.set(camera, pulse);
  pulse.tween?.stop();
  show(1);
  if (reduced) return;
  const lens = { scale: 1 };
  pulse.tween = scene.tweens.add({
    targets: lens,
    scale: 1 + Math.min(0.04, Math.max(0, amount)),
    duration: ms / 2,
    yoyo: true,
    ease: "Sine.easeInOut",
    onUpdate: () => show(lens.scale),
    onComplete: () => show(1),
  });
}

// Soundscape and Effects both fit. Feel never creates a second bus.
export type Sound<K extends string> = {
  unlock(): void;
  suspend(value: boolean): void;
  play(key: K, pan?: number): void;
};
export type Cue = {
  zoom?: number;
  ms?: number;
  show?(reduced: boolean): void;
};
type Handlers = {
  press?(pointer: Phaser.Input.Pointer): void;
  release?(pointer: Phaser.Input.Pointer): void;
  cancel?(): void;
};

// One event drives sound, camera and picture, so they cannot drift apart or repeat.
// Rules stay in the game. Create one Feel per scene inside create().
export class Feel<K extends string> {
  private owner?: number;
  private giveUp?: () => void;
  constructor(
    private scene: Phaser.Scene,
    private sound: Sound<K>,
    private cues: Record<K, Cue>,
    readonly reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
  ) {
    const game = scene.game.events;
    const hide = () => {
      this.cancel();
      sound.suspend(true);
    };
    const show = () => sound.suspend(false);
    const blur = () => this.cancel();
    game.on("hidden", hide).on("visible", show).on("blur", blur);
    scene.events.once("shutdown", () => {
      game.off("hidden", hide).off("visible", show).off("blur", blur);
      this.owner = this.giveUp = undefined;
    });
  }
  hit(key: K, pan = 0) {
    const { zoom, ms = 220, show } = this.cues[key];
    this.sound.play(key, pan);
    if (zoom) impulse(this.scene, zoom, ms, this.reduced);
    show?.(this.reduced);
  }
  // One finger owns a contact until it lifts on the same target. A second finger,
  // a cancelled touch, lost focus or lifting elsewhere never counts as a release.
  contact(target: Phaser.GameObjects.GameObject, on: Handlers) {
    const mine = (p: Phaser.Input.Pointer) =>
      p.id === this.owner && this.giveUp === give;
    const give = () => on.cancel?.();
    const lost = (p: Phaser.Input.Pointer) => {
      if (mine(p)) this.cancel();
    };
    target
      .on("pointerdown", (p: Phaser.Input.Pointer) => {
        if (this.owner !== undefined) return;
        this.owner = p.id;
        this.giveUp = give;
        this.sound.unlock();
        on.press?.(p);
      })
      .on("pointerup", (p: Phaser.Input.Pointer) => {
        if (!mine(p)) return;
        if (p.wasCanceled) return this.cancel();
        this.owner = this.giveUp = undefined;
        // Touch browsers grant sound when the finger lifts, not when it lands.
        this.sound.unlock();
        on.release?.(p);
      });
    // The target hears its own pointerup first. Whatever still owns here was lost.
    const input = this.scene.input;
    input.on("pointerup", lost).on("pointerupoutside", lost);
    target.once("destroy", () => {
      input.off("pointerup", lost).off("pointerupoutside", lost);
      if (this.giveUp === give) this.owner = this.giveUp = undefined;
    });
    return this;
  }
  cancel() {
    const give = this.giveUp;
    this.owner = this.giveUp = undefined;
    give?.();
  }
}
