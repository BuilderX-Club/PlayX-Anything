export interface StageAPI {
  readonly ctx: CanvasRenderingContext2D;
  readonly input: Readonly<{
    x: number;
    y: number;
    dx: number;
    dy: number;
    down: boolean;
    keys: ReadonlySet<string>;
  }>;
  readonly motion: boolean;
  readonly still: boolean;
  readonly look: string;
  readonly settings: Readonly<Record<string, unknown>>;
  cue(
    hz?: number,
    to?: number,
    ms?: number,
    event?: string,
    x?: number,
    y?: number,
  ): void;
  actor(
    event: string,
    seconds: number,
    x: number,
    y: number,
    radius: number,
    loop?: boolean,
  ): boolean;
  sound(event: string): void;
  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    r?: number,
  ): void;
  dot(x: number, y: number, r: number, fill: string): void;
  text(
    value: string,
    x: number,
    y: number,
    font: string,
    fill: string,
    align?: CanvasTextAlign,
  ): void;
  path(d: string, fill?: string, stroke?: string, width?: number): void;
}
export interface Game {
  width: number;
  height: number;
  title: string;
  hint: string;
  background?: string;
  lang?: string;
  dragStep?: number;
  ready?: Promise<unknown>;
  layout?(width: number, height: number): { width: number; height: number };
  reset(): void;
  status(): string;
  draw(): void;
  tick?(seconds: number): void;
  action?(
    type: "down" | "drag" | "up" | "cancel" | "key" | "release",
    key?: string,
  ): void;
}
export type Factory = (api: StageAPI) => Game;
export interface Direction {
  id: string;
  title: string;
  note: string;
}
