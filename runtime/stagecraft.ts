import type Phaser from "phaser";
import { frameAt, eventsCrossed, type Clip } from "playx/forge";
export type Sheet = {
  url: string;
  frames: readonly (readonly [number, number, number, number])[];
};
// Decode local artwork before Phaser starts. Avoid an extra renderer or network loader.
export async function gallery(assets: Record<string, string | Sheet>) {
  document.documentElement.dataset.playxArt = "loading";
  const loaded = await Promise.all(
    Object.entries(assets).map(async ([key, asset]) => {
      const image = new Image(),
        src = typeof asset === "string" ? asset : asset.url;
      if (!src.startsWith("data:image/"))
        throw Error("Import an embedded image");
      image.src = src;
      await image.decode();
      return { key, image, asset };
    }),
  );
  document.documentElement.dataset.playxArt = "decoded";
  return (scene: Phaser.Scene) => {
    for (const { key, image, asset } of loaded) {
      if (scene.textures.exists(key)) continue;
      const t = scene.textures.addImage(key, image);
      if (!t) throw Error("Texture failed " + key);
      if (typeof asset !== "string")
        asset.frames.forEach(([x, y, w, h], i) => {
          if (
            x < 0 ||
            y < 0 ||
            w <= 0 ||
            h <= 0 ||
            x + w > image.width ||
            y + h > image.height
          )
            throw Error("Invalid frame " + i);
          t.add(i, 0, x, y, w, h);
        });
    }
  };
}
export class PerformanceClip {
  private time = 0;
  constructor(
    readonly frames: number[],
    readonly cue: Clip,
  ) {
    if (
      !frames.length ||
      cue.loop ||
      frames.length !== cue.duration_ms.length ||
      cue.duration_ms.some((n) => !(n > 0))
    )
      throw Error("Invalid one-shot");
  }
  get duration() {
    return this.cue.duration_ms.reduce((s, x) => s + x, 0);
  }
  restart() {
    this.time = 0;
  }
  advance(dt: number, emit: (event: string) => void) {
    const last = this.time;
    this.time = Math.min(this.duration, last + Math.max(0, dt));
    for (const e of eventsCrossed(this.cue, last, this.time)) emit(e.name);
    return this.frames[
      frameAt(this.cue.duration_ms, this.time, "oneshot").frame
    ];
  }
}
export function impulse(
  scene: Phaser.Scene,
  amount: number,
  ms: number,
  reduced: boolean,
) {
  const camera = scene.cameras.main;
  scene.tweens.killTweensOf(camera);
  camera.setZoom(1);
  if (!reduced)
    scene.tweens.add({
      targets: camera,
      zoom: 1 + Math.min(0.04, Math.max(0, amount)),
      duration: ms / 2,
      yoyo: true,
      ease: "Sine.easeInOut",
    });
}

// Only presentation is scheduled. Rules and undo history remain authoritative.
export class ActionTrack<T> {
  private wait = 0;
  private pending: { value: T; duration: number }[] = [];
  constructor(
    public current: T,
    private capacity = 3,
  ) {}
  submit(
    value: T,
    duration: number,
    policy: "queue" | "interrupt" | "snap" = "queue",
  ) {
    if (!Number.isFinite(duration) || duration < 0)
      throw Error("Invalid action duration");
    if (
      policy === "queue" &&
      this.wait > 0 &&
      this.pending.length < this.capacity
    ) {
      this.pending.push({ value, duration });
      return;
    }
    // Under pressure snap to the newest authoritative state, never replay stale inputs.
    this.pending = [];
    this.current = value;
    this.wait = policy === "snap" ? 0 : duration;
  }
  advance(dt: number) {
    this.wait -= Math.max(0, dt);
    while (this.wait <= 0 && this.pending.length) {
      const item = this.pending.shift()!;
      this.wait += item.duration;
      this.current = item.value;
    }
    this.wait = Math.max(0, this.wait);
    return this.current;
  }
}
export type Anchor = readonly [number, number];
export function pose(
  sprite: Phaser.GameObjects.Sprite,
  index: number,
  anchors: readonly Anchor[],
) {
  const a = anchors[index];
  if (!a || !a.every(Number.isFinite))
    throw Error("Missing pose anchor " + index);
  sprite.setFrame(index);
  sprite.setOrigin(sprite.flipX ? 1 - a[0] : a[0], a[1]);
  return sprite;
}
