function trackKit() {
  const paths = new Map();
  for (const [id, keys] of Object.entries(playxTracks)) {
    paths.set(id, {
      end: keys.at(-1)[0],
      curve: keys.length > 1 ? tweenKit(keys) : null,
      initial: keys[0].slice(1),
    });
  }
  return {
    names: [...paths.keys()],
    sample(id, time) {
      const track = paths.get(id);
      if (!track || !Number.isFinite(time) || time < 0 || time > track.end)
        return null;
      return track.curve ? track.curve.sample(time) : track.initial.slice();
    },
  };
}
