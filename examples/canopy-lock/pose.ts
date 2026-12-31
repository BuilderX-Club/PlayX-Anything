import { AnimationMixer, type AnimationClip, type Object3D } from "three";

// Own every bone transform here. The mixer can skip unchanged tracks;
// writing procedural Euler deltas after sampling would accumulate on idle frames.
export function createPose(root: Object3D, clips: AnimationClip[]) {
  const mixer = new AnimationMixer(root);
  function action(name: string) {
    const clip = clips.find((c) => c.name === name);
    if (!clip || !clip.tracks.some((t) => t.name === "head.quaternion"))
      throw Error("Missing Ruby head track: " + name);
    const act = mixer.clipAction(clip).play();
    act.paused = true;
    return act;
  }
  const idle = action("Idle"),
    walk = action("ChameleonWalk"),
    reach = action("Reach");
  let last = -1,
    walking = 0,
    raised = 0;
  return (seconds: number, cycles: number, moving: boolean, close: number) => {
    const dt = last < 0 ? Infinity : Math.max(0, seconds - last);
    last = seconds;
    const alpha = seconds === 0 ? 1 : 1 - Math.exp(-dt * 19);
    walking += (Number(moving) - walking) * alpha;
    raised += ((moving ? 0 : close) - raised) * alpha;
    const w = walking * (1 - raised);
    idle.time = seconds % idle.getClip().duration;
    walk.time = (cycles % 1) * walk.getClip().duration;
    reach.time = 0;
    idle.setEffectiveWeight(1 - raised - w);
    walk.setEffectiveWeight(w);
    reach.setEffectiveWeight(raised);
    mixer.update(0);
  };
}
