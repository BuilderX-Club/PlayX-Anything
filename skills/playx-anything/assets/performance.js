// Reused by the editor and the exported Canvas stage. No network or engine needed.
function playEffect(audio, pcm, volume) {
  if (!volume || !pcm) return;
  const raw = atob(pcm),
    buffer = audio.createBuffer(1, raw.length / 2, 22050);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const v = raw.charCodeAt(i * 2) + 256 * raw.charCodeAt(i * 2 + 1);
    samples[i] = (v > 32767 ? v - 65536 : v) / 32768;
  }
  const source = audio.createBufferSource(),
    gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = volume / 100;
  source.connect(gain);
  gain.connect(audio.destination);
  source.start();
  return source;
}
function drawEffect(ctx, rig, t, x, y, radius) {
  const index = Math.round(
    Math.min(1, t / rig.duration) * (rig.frames.length - 1),
  );
  const frame = rig.frames[index];
  const size = radius / rig.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, -size);
  for (const [fill, xy] of rig.meshFrames?.[index] || []) {
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    ctx.lineTo(xy[2], xy[3]);
    ctx.lineTo(xy[4], xy[5]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = "#152238";
  ctx.lineJoin = "round";
  ctx.lineWidth = rig.radius * 0.046;
  for (const [bone, fill, xy] of rig.parts) {
    ctx.save();
    ctx.transform(...frame[bone]);
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    for (let j = 2; j < xy.length; j += 2) ctx.lineTo(xy[j], xy[j + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
