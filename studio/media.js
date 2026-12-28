// Authoring adapters. Only normalized matrices, polygons and PCM reach the player.
export function mediaTools({ readSkeletonJson, Pose }) {
  function clips(doc) {
    if (
      !doc?.skeleton ||
      !Array.isArray(doc.bones) ||
      !doc.bones.length ||
      doc.bones.length > 64
    )
      throw Error("需要 Rigby2D 骨骼 JSON，限 64 根骨骼");
    const names = Object.keys(doc.animations || {});
    if (!names.length || names.length > 128)
      throw Error("需要 1–128 个动画片段");
    return names;
  }
  function bake(doc, clip = clips(doc)[0]) {
    if (!clips(doc).includes(clip)) throw Error("找不到指定动作");
    // A bounded transform subset. Never follow external texture or attachment paths.
    const names = new Map(doc.bones.map((b, i) => [b.name, i]));
    if (
      names.size !== doc.bones.length ||
      doc.bones.some(
        (b, i) =>
          typeof b.name !== "string" ||
          (b.parent !== undefined && !(names.get(b.parent) < i)),
      )
    )
      throw Error("骨骼名称或父子顺序无效");
    const { skeleton: s } = readSkeletonJson({
      skeleton: { spine: doc.skeleton.spine },
      bones: doc.bones,
      slots: [],
      skins: [],
      animations: { [clip]: { bones: doc.animations[clip].bones } },
    });
    const anim = s.animations[0],
      pose = new Pose(s);
    if (!anim || !(anim.duration > 0 && anim.duration <= 4))
      throw Error("骨骼动作时长需在 0–4 秒内");
    if (
      doc.playxParts &&
      (!Array.isArray(doc.playxParts) || doc.playxParts.length > 128)
    )
      throw Error("最多支持 128 个矢量部件");
    const parts =
      doc.playxParts?.map(([name, color, xy]) => [
        names.get(name),
        color,
        xy,
      ]) ??
      doc.bones.map((b, i) => [
        i,
        ["#74ebc6", "#ff7444", "#ffdd68"][i % 3],
        [0, 4, b.length || 8, 0, 0, -4, -3, 0],
      ]);
    const frames = [],
      count = Math.ceil(anim.duration * 30);
    let radius = 0;
    for (let n = 0; n <= count; n++) {
      pose.reset(s);
      pose.apply(s, anim, (anim.duration * n) / count, 1);
      pose.updateWorld(s);
      const frame = pose.world.map(({ a, b, c, d, tx, ty }) =>
        [a, b, c, d, tx, ty].map((v) => Math.round(v * 10000) / 10000),
      );
      frames.push(frame);
      for (const [i, , xy] of parts) {
        if (!frame[i] || !Array.isArray(xy) || xy.length > 128)
          throw Error("无效骨骼绘制部件");
        const [a, b, c, d, x, y] = frame[i];
        for (let j = 0; j < xy.length; j += 2)
          radius = Math.max(
            radius,
            Math.hypot(
              x + a * xy[j] + c * xy[j + 1],
              y + b * xy[j] + d * xy[j + 1],
            ),
          );
      }
    }
    return {
      clip,
      duration: anim.duration,
      radius: Math.ceil(radius),
      frames,
      parts,
    };
  }
  function sound(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (p) => String.fromCharCode(...bytes.subarray(p, p + 4));
    const u16 = (p) => dv.getUint16(p, true),
      u32 = (p) => dv.getUint32(p, true);
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || bytes.length > 2400000)
      throw Error("需要本地 PCM WAV");
    let channels, rate, bits, start, size;
    for (let p = 12; p + 8 <= bytes.length;) {
      const n = u32(p + 4);
      if (p + 8 + n > bytes.length) throw Error("WAV 数据不完整");
      if (tag(p) === "fmt ") {
        if (n < 16 || u16(p + 8) !== 1) throw Error("仅支持 PCM WAV");
        channels = u16(p + 10);
        rate = u32(p + 12);
        bits = u16(p + 22);
      } else if (tag(p) === "data") {
        start = p + 8;
        size = n;
      }
      p += 8 + n + (n % 2);
    }
    const stride = (bits / 8) * channels,
      length = size / stride;
    if (
      ![1, 2].includes(channels) ||
      ![16, 24].includes(bits) ||
      rate < 8000 ||
      rate > 96000 ||
      !Number.isInteger(length) ||
      length < 1 ||
      length > rate * 4
    )
      throw Error("需要 4 秒内的 16/24 位单声道或立体声 PCM WAV");
    // Mix down and area-average for a compact self-contained 22.05 kHz clip.
    const frames = Math.ceil((length * 22050) / rate);
    let pcm = "";
    for (let i = 0; i < frames; i++) {
      const a = Math.floor((i * rate) / 22050),
        b = Math.min(
          length,
          Math.max(a + 1, Math.floor(((i + 1) * rate) / 22050)),
        );
      let sum = 0;
      for (let j = a; j < b; j++)
        for (let c = 0; c < channels; c++)
          sum += dv.getInt16(
            start + j * stride + ((c + 1) * bits) / 8 - 2,
            true,
          );
      const val = Math.round(sum / ((b - a) * channels));
      pcm += String.fromCharCode(val & 255, (val >> 8) & 255);
    }
    return btoa(pcm);
  }
  return { clips, bake, sound };
}
