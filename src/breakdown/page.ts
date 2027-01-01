// The page a breakdown film is taken from: the part on its stand, the lines of code beside
// it, and the number drawn on the picture. src/breakdown.ts drives it, one frame at a time.
import type { Part, Parts, Spot } from "./parts.js";

export type Kind = "arrow" | "plane" | "curve" | "slider" | "count";
export type Scene = {
  file: string;
  rows: { line: number; text: string }[];
  // The number, as a place in one of the rows, and the most characters it ever takes.
  lit: { row: number; from: number; to: number; wide: number };
  mark: { kind: Kind; at: string };
  // The ends of the movement and the number the game ships with, as written.
  ends: [string, string];
  own: string;
};
type Frame = { number: string; caption: string; shown: number; veil: number };

const el = (id: string) => document.getElementById(id)!;
const { ink, accent } = document.documentElement.dataset as Record<
  string,
  string
>;
const over = el("over") as HTMLCanvasElement,
  pen = over.getContext("2d")!;
let parts: Parts = {},
  part: Part | undefined,
  scene: Scene | undefined,
  frame: Frame | undefined,
  seconds = 0,
  asked = false;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
// Everything drawn on the picture has a dark edge, so it reads on leaves and on sky.
function line(path: () => void, width: number, color = accent, close = false) {
  pen.beginPath();
  path();
  if (close) pen.closePath();
  pen.lineJoin = pen.lineCap = "round";
  for (const [w, c] of [
    [width + 7, ink],
    [width, color],
  ] as const) {
    pen.lineWidth = w;
    pen.strokeStyle = c;
    pen.stroke();
  }
}
const dot = (x: number, y: number, r: number, color = accent) => {
  pen.beginPath();
  pen.arc(x, y, r, 0, 7);
  pen.fillStyle = color;
  pen.fill();
};
function say(
  text: string,
  x: number,
  y: number,
  size: number,
  color = accent,
  align: CanvasTextAlign = "center",
) {
  pen.font = `800 ${size}px system-ui,sans-serif`;
  pen.textAlign = align;
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  const half = align === "center" ? pen.measureText(text).width / 2 + 16 : 0;
  x = clamp(x, half, over.width - half);
  y = clamp(y, size, over.height - size);
  pen.lineWidth = size * 0.28;
  pen.strokeStyle = ink;
  pen.strokeText(text, x, y);
  pen.fillStyle = color;
  pen.fillText(text, x, y);
}

// shown grows from 0 to 1 while the mark is drawn.
const draw: Record<
  Kind,
  (at: readonly Spot[], text: string, shown: number) => void
> = {
  arrow([tail, head], text, shown) {
    const a = Math.atan2(head[1] - tail[1], head[0] - tail[0]),
      tip = [
        tail[0] + (head[0] - tail[0]) * shown,
        tail[1] + (head[1] - tail[1]) * shown,
      ] as const;
    line(() => {
      pen.moveTo(...tail);
      pen.lineTo(...tip);
      for (const side of [-1, 1]) {
        pen.moveTo(...tip);
        pen.lineTo(
          tip[0] - Math.cos(a + side * 0.5) * 44,
          tip[1] - Math.sin(a + side * 0.5) * 44,
        );
      }
    }, 9);
    // Beside the tail on its upper side. In line with the shaft it would look like a minus.
    const up = Math.cos(a) < 0 ? -1 : 1;
    say(
      text,
      tail[0] + Math.sin(a) * up * 92,
      tail[1] - Math.cos(a) * up * 62,
      64,
    );
  },
  plane(at, text, shown) {
    pen.globalAlpha = shown;
    const path = () =>
      at.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.beginPath();
    path();
    pen.closePath();
    pen.fillStyle = accent;
    pen.globalAlpha = shown * 0.28;
    pen.fill();
    pen.globalAlpha = shown;
    line(path, 5, accent, true);
    const right = at.reduce((a, b) => (b[0] > a[0] ? b : a));
    say(text, right[0] - 10, right[1] - 62, 64);
    pen.globalAlpha = 1;
  },
  curve(at, text, shown) {
    const many = Math.max(2, Math.round(at.length * shown));
    line(
      () =>
        at
          .slice(0, many)
          .forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))),
      8,
    );
    const end = at[many - 1],
      top = at.reduce((a, b) => (b[1] < a[1] ? b : a));
    dot(...end, 20, ink);
    dot(...end, 15);
    say(text, top[0] + 110, top[1] - 24, 64);
  },
  slider(at, text, shown) {
    const { ends, own } = scene!,
      all = [...ends, own].map(Number),
      low = Math.min(...all),
      high = Math.max(...all),
      left = 120,
      right = over.width - 120,
      y = over.height - 62;
    const x = (v: number) => left + ((v - low) / (high - low)) * (right - left);
    const now = x(Number(text));
    pen.globalAlpha = shown;
    const [thing] = at;
    line(() => {
      pen.moveTo(...thing);
      pen.lineTo(now, y - 112);
    }, 4);
    dot(...thing, 18, ink);
    dot(...thing, 13);
    line(
      () => {
        pen.moveTo(left, y);
        pen.lineTo(right, y);
      },
      10,
      "#ffffff55",
    );
    line(() => {
      pen.moveTo(left, y);
      pen.lineTo(now, y);
    }, 10);
    // Where the game itself has it.
    dot(x(Number(own)), y, 9, "#ffffff");
    dot(now, y, 30, ink);
    dot(now, y, 24);
    say(text, now, y - 74, 64);
    pen.globalAlpha = 1;
  },
  count(at, _text, shown) {
    const many = Math.ceil(at.length * shown);
    at.slice(0, many).forEach(([x, y], i) => {
      dot(x, y, 35, ink);
      dot(x, y, 29);
      pen.fillStyle = ink;
      pen.font = "800 36px system-ui,sans-serif";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(String(i + 1), x, y + 2);
    });
    say("× " + at.length, over.width / 2, over.height - 62, 88);
  },
};

const need = { arrow: 2, plane: 3, curve: 2, slider: 1, count: 0 };
function spots() {
  const { kind, at } = scene!.mark,
    list = part!.marks?.[at]?.();
  if (!list)
    throw Error(
      `marks has no "${at}". It has ${Object.keys(part!.marks ?? {}).join(", ") || "nothing"}`,
    );
  if (list.length < need[kind])
    throw Error(
      `A ${kind} needs ${need[kind]} places or more. marks.${at} gave ${list.length}`,
    );
  const { width, height } = el("part").firstElementChild as HTMLCanvasElement;
  const off = list.filter(
    ([x, y]) =>
      !(
        x > -width * 0.25 &&
        y > -height * 0.25 &&
        x < width * 1.25 &&
        y < height * 1.25
      ),
  );
  if (off.length)
    throw Error(
      `marks.${at} lies outside the picture: ${off[0].map(Math.round).join(", ")}`,
    );
  return list;
}
function paint() {
  asked = false;
  pen.clearRect(0, 0, over.width, over.height);
  if (!part || !scene || !frame) return;
  part.draw(seconds);
  if (frame.shown > 0)
    draw[scene.mark.kind](spots(), frame.number, frame.shown);
}
// A film frame is two ticks of the replay clock. Only the last of them is painted.
requestAnimationFrame(function tick() {
  seconds += 1 / 60;
  if (!asked) {
    asked = true;
    queueMicrotask(paint);
  }
  requestAnimationFrame(tick);
});

// Comments step back. The number is the only thing that is lit.
function spans(text: string, from: number, to: number) {
  const note = text.search(/(^|\s)\/\//),
    cut = note < 0 ? to : clamp(note, from, to);
  return (
    [
      [from, cut, ""],
      [cut, to, "note"],
    ] as const
  ).flatMap(([a, b, kind]) => {
    if (a >= b) return [];
    const s = document.createElement("span");
    s.className = kind;
    // A long line turns over between words and signs, not inside a name.
    for (const word of text.slice(a, b).split(/(?<=[,({*+=\/?:])(?=\S)/))
      s.append(word, document.createElement("wbr"));
    s.lastChild!.remove();
    return [s];
  });
}

// Outlined while it moves, filled when it is the one in the file. It always takes the
// same room, so the line stands still.
function write(text: string) {
  const number = el("lit"),
    { lit, own } = scene!;
  number.textContent = text;
  number.className = Number(text) === Number(own) ? "own" : "";
  number.style.paddingInline = (lit.wide - text.length) / 2 + 0.25 + "ch";
}
const film = {
  load: (own: Parts) => (parts = own),
  // Builds the part again. The old canvas gives its memory back.
  async mount(name: string, number: number, width: number, height: number) {
    const make = parts[name];
    if (!make)
      throw Error(
        `breakdown.ts has no part "${name}". It has ${Object.keys(parts).join(", ")}`,
      );
    const old = el("part").firstElementChild as HTMLCanvasElement | null;
    const canvas = Object.assign(document.createElement("canvas"), {
      width,
      height,
    });
    part = undefined;
    const made = await make({ canvas, width, height, number });
    el("part").replaceChildren(canvas);
    part = made;
    old
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  },
  // Sets the lines of a shot and the largest type they fit in. Returns what does not fit.
  scene(next: Scene, from: number, to: number) {
    scene = next;
    document.body.dataset.kind = "code";
    el("file").textContent = next.file;
    el("rows").replaceChildren(
      ...next.rows.map(({ line, text }, i) => {
        const row = document.createElement("p"),
          code = document.createElement("code");
        row.dataset.line = String(line);
        const { lit } = next;
        if (i === lit.row) {
          const number = document.createElement("b");
          number.id = "lit";
          code.append(
            ...spans(text, 0, lit.from),
            number,
            ...spans(text, lit.to, text.length),
          );
        } else code.append(...spans(text, 0, text.length));
        row.append(code);
        return row;
      }),
    );
    write(next.ends[0]);
    const panel = el("rows");
    for (let size = to; size >= from; size--) {
      panel.style.fontSize = size + "px";
      if (panel.scrollHeight <= panel.clientHeight + 1) return "";
    }
    return "Quote fewer lines: they do not fit at a size a phone can show";
  },
  restart: () => (seconds = 0),
  show(next: Frame) {
    frame = next;
    if (scene) write(next.number);
    const words = el("caption");
    if (words.textContent !== next.caption) {
      words.textContent = next.caption;
      for (let size = Number(words.dataset.size); size > 36; size -= 2) {
        words.style.fontSize = size + "px";
        if (words.scrollHeight <= words.clientHeight + 2) break;
      }
    }
    el("veil").style.opacity = String(next.veil);
  },
  async picture(src: string) {
    document.body.dataset.kind = "play";
    part = scene = undefined;
    const img = el("play") as HTMLImageElement;
    img.src = src;
    await img.decode();
  },
  // The part alone, to measure what the number does to it.
  bare(on: boolean) {
    document.body.classList.toggle("bare", on);
  },
};
export type Film = typeof film;
Object.assign(window, { playxFilm: film });
