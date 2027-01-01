// The pond without its water, for the breakdown film. The game never imports this file.
import type { Parts } from "playx/breakdown";
import { frog, pads, xy } from "./paint";
import { Pond, type Position } from "./rules";

// The game asks the rule about the four pads around you. The film asks it about all of them.
class Asked extends Pond {
  choices(p: Position) {
    return [...this.board].map((_, i) => i).filter((i) => this.move(p, i));
  }
}
// The board is 600 wide in the game. The film shows a square of it, or all of it.
const board: (
  at: Position,
  look?: { left: number; top: number; side: number },
) => Parts[string] =
  (at, { left, top, side } = { left: 0, top: 0, side: 600 }) =>
  ({ canvas, width, height }) => {
    const pen = canvas.getContext("2d")!,
      pond = new Asked(0),
      scale = Math.min(width, height) / side,
      x = (width - side * scale) / 2,
      y = (height - side * scale) / 2;
    const spot = (i: number) => {
      const [a, b] = xy(i);
      return [x + (a - left) * scale, y + (b - top) * scale] as const;
    };
    return {
      draw(seconds) {
        pen.clearRect(0, 0, width, height);
        pen.save();
        pen.translate(x, y);
        pen.scale(scale, scale);
        pen.beginPath();
        pen.rect(0, 0, side, side);
        pen.clip();
        pen.translate(-left, -top);
        pads(pen, pond, at, seconds, -1);
        const [a, b] = xy(at.at);
        frog(pen, a, b, 0, 0, seconds, 1, false);
        pen.restore();
      },
      marks: {
        reach: () => pond.choices(at).map(spot),
        lotus: () => [spot(pond.board.indexOf("X"))],
      },
    };
  };

export const parts: Parts = {
  // Standing on the third pad of the third row, with nothing sunk yet.
  reach: board({ at: 10, sunk: 0, lights: 0, bridge: false }),
  lotus: board(new Pond(0).start, { left: 421, top: 421, side: 160 }),
};
