// A shared animation clock for Canvas and WebGL. All values are in logical coordinates and seconds.
function directionKit(reduced = false) {
  function track(time, keys, rest = keys[0][1]) {
    if (reduced) return rest;
    if (time <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [end, b] = keys[i],
        [start, a] = keys[i - 1];
      if (time > end) continue;
      const u = (time - start) / (end - start);
      return a + (b - a) * u * u * (3 - 2 * u);
    }
    return keys.at(-1)[1];
  }
  // Two-linked limbs. Keep both contact points fixed as the weight moves.
  function bend(root, end, lengthA, lengthB, side = 1) {
    const dx = end[0] - root[0],
      dy = end[1] - root[1];
    const d = Math.max(1e-6, Math.hypot(dx, dy));
    const reach = Math.min(d, lengthA + lengthB);
    const proj = Math.max(
      0,
      Math.min(
        reach,
        (reach * reach + lengthA * lengthA - lengthB * lengthB) / (2 * reach),
      ),
    );
    const h =
      d > reach
        ? 0
        : side * Math.sqrt(Math.max(0, lengthA * lengthA - proj * proj));
    return [
      root[0] + (dx * proj - dy * h) / d,
      root[1] + (dy * proj + dx * h) / d,
    ];
  }
  function variant(seed, generate, accept, attempts = 48) {
    let state = seed >>> 0;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let i = 0; i < attempts; i++) {
      const value = generate(random, i);
      if (accept(value)) return value;
    }
    return null;
  }
  return { track, bend, variant };
}
