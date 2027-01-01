// What breakdown.ts beside a game exports. Only playx breakdown reads that file: a game
// that imports it does not build.

// A place in the picture of the part, in pixels from its top left corner.
export type Spot = readonly [x: number, y: number];
export type Stage = {
  // Empty and clear, so the page shows through. width × height pixels.
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  // The number the film is moving, as it stands in the code right now.
  number: number;
};
export type Part = {
  // Paints one moment. The part is built again for every new number, so the picture may
  // depend on seconds and on the game's code, never on what was drawn before.
  draw(seconds: number): void;
  // Where things are, for the film to point at. Take them from the game's own results.
  marks?: Record<string, () => readonly Spot[]>;
};
export type Parts = Record<string, (stage: Stage) => Part | Promise<Part>>;
