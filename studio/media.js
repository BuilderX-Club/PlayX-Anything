// Authoring adapters. Only normalized matrices, polygons and PCM reach the player.
export function mediaTools({ readSkeletonJson, Pose }, lang = "en") {
  const tr = (en, zh) => (lang === "zh" ? zh : en);
  function clips(doc) {
    if (
      !doc?.skeleton ||
      !Array.isArray(doc.bones) ||
      !doc.bones.length ||
      doc.bones.length > 64
    )
      throw Error(
        tr(
          "Choose a Rigby2D skeleton JSON with up to 64 bones",
          "需要 Rigby2D 骨骼 JSON，限 64 根骨骼",
        ),
      );
    const names = Object.keys(doc.animations || {});
    if (!names.length || names.length > 128)
      throw Error(
        tr("Expected 1–128 animation clips", "需要 1–128 个动画片段"),
      );
    return names;
  }
  function bake(doc, clip = clips(doc)[0]) {
    if (!clips(doc).includes(clip))
      throw Error(tr("Animation clip not found", "找不到指定动作"));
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
      throw Error(
        tr("Invalid bone names or parent order", "骨骼名称或父子顺序无效"),
      );
    if (
      (doc.slots?.length || 0) > 128 ||
      (doc.ik?.length || 0) > 64 ||
      (doc.constraints?.length || 0) > 64
    )
      throw Error(tr("Too many slots or IK constraints", "插槽或 IK 约束过多"));
    const { skeleton: s } = readSkeletonJson({
      skeleton: { spine: doc.skeleton.spine },
      bones: doc.bones,
      slots: doc.slots || [],
      skins: doc.skins || [],
      ik: doc.ik || [],
      constraints: doc.constraints?.filter((c) => c.type === "ik"),
      animations: { [clip]: doc.animations[clip] },
    });
    const anim = s.animations[0],
      pose = new Pose(s);
    if (!anim || !(anim.duration > 0 && anim.duration <= 4))
      throw Error(
        tr(
          "Choose a clip longer than zero and up to 4 seconds",
          "骨骼动作时长需在 0–4 秒内",
        ),
      );
    if (
      doc.playxParts &&
      (!Array.isArray(doc.playxParts) || doc.playxParts.length > 128)
    )
      throw Error(
        tr("Up to 128 vector parts are supported", "最多支持 128 个矢量部件"),
      );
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
      meshFrames = [],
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
      const surfaces = [];
      for (const item of pose.quads(s)) {
        if (item.kind !== "mesh") continue;
        const { triangles, positions, color } = item;
        if (
          triangles.length % 3 ||
          surfaces.length + triangles.length / 3 > 256
        )
          throw Error(
            tr(
              "Limit of 256 mesh triangles per frame",
              "每帧最多支持 256 个网格三角形",
            ),
          );
        const tint =
          "#" +
          color
            .map((x) =>
              Math.round(Math.max(0, Math.min(x, 1)) * 255)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("");
        for (let j = 0; j < triangles.length; j += 3) {
          const xy = [];
          for (const idx of triangles.slice(j, j + 3)) {
            const [x, y] = positions[idx];
            radius = Math.max(radius, Math.hypot(x, y));
            xy.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
          }
          surfaces.push([tint, xy]);
        }
      }
      meshFrames.push(surfaces);
      for (const [i, , xy] of parts) {
        if (!frame[i] || !Array.isArray(xy) || xy.length > 128)
          throw Error(tr("Invalid rig part", "无效骨骼绘制部件"));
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
      ...(meshFrames.some((row) => row.length) ? { meshFrames } : {}),
    };
  }
  function sound(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (p) => String.fromCharCode(...bytes.subarray(p, p + 4));
    const u16 = (p) => dv.getUint16(p, true),
      u32 = (p) => dv.getUint32(p, true);
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || bytes.length > 2400000)
      throw Error(tr("Choose a local PCM WAV file", "需要本地 PCM WAV"));
    let channels, rate, bits, start, size;
    for (let p = 12; p + 8 <= bytes.length;) {
      const n = u32(p + 4);
      if (p + 8 + n > bytes.length)
        throw Error(tr("Incomplete WAV file", "WAV 数据不完整"));
      if (tag(p) === "fmt ") {
        if (n < 16 || u16(p + 8) !== 1)
          throw Error(tr("Only PCM WAV is supported", "仅支持 PCM WAV"));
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
      throw Error(
        tr(
          "Choose up to 4 seconds of 16/24-bit mono or stereo PCM WAV",
          "需要 4 秒内的 16/24 位单声道或立体声 PCM WAV",
        ),
      );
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
