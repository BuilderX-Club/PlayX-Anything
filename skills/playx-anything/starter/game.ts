import type { Factory } from "playx";
import boat from "./assets/boat.svg";
import { harbor } from "./rules";
export const directions = [
  { id: "dusk", title: "暮色", note: "灯塔亮起" },
  { id: "dawn", title: "清晨", note: "海面泛白" },
];
export const createGame: Factory = ({
  ctx: c,
  rect,
  dot,
  text,
  look,
  still,
}) => {
  const ship = new Image();
  ship.src = boat;
  let x = still ? 193 : 40,
    phase = "ready";
  function reset() {
    x = 40;
    phase = "ready";
  }
  const gold = "#ffdf87";
  return {
    title: "潮灯归港",
    hint: "按住乘风，松开停在灯光里",
    width: 360,
    height: 600,
    reset,
    ready: ship.decode(),
    status: () => phase + " " + Math.round(x),
    action(kind, key) {
      if (kind === "cancel") {
        if (phase === "sailing") reset();
        return;
      }
      if (key && key !== "Space") return;
      if (kind === "down" || kind === "key") {
        reset();
        phase = "sailing";
      }
      if ((kind === "up" || kind === "release") && phase === "sailing")
        phase = harbor(x);
    },
    tick(dt) {
      if (phase === "sailing") x = Math.min(324, x + 144 * dt);
    },
    draw() {
      const sky = c.createLinearGradient(0, 0, 0, 340);
      sky.addColorStop(0, look === "dawn" ? "#883c54" : "#121d4a");
      sky.addColorStop(1, look === "dawn" ? "#ffc280" : "#5266ad");
      c.fillStyle = sky;
      c.fillRect(0, 0, 360, 340);
      for (let i = 0; i < 38; i++)
        dot((i * 71) % 360, 20 + ((i * 31) % 275), 1, "#ffffff66");
      text("潮灯归港", 180, 79, "bold 35px system-ui", "#fff9df", "center");
      text(
        "按住乘风，松开停在灯光里",
        180,
        119,
        "15px system-ui",
        "#fff9df",
        "center",
      );
      dot(75, 249, 40, gold);
      for (let i = 0; i < 4; i++)
        dot(i * 98, 383, 70 + (i % 2) * 15, "#203762");
      rect(0, 322, 360, 278, "#0b3454");
      rect(249, 226, 22, 96, "#fff1c3");
      rect(249, 263, 22, 20, "#f46a52");
      rect(242, 229, 36, 8, "#c44941");
      dot(260, 218, 11, gold);
      dot(260, 218, 24, "#ffdf8733");
      rect(234, 322, 52, 148, "#fed77742");
      for (let i = 0; i < 52; i++)
        rect(
          (i * 73 - x * 0.3 + 360) % 360,
          328 + i * 3,
          5 + (i % 5) * 4,
          2,
          "#abdfff44",
        );
      rect(234, 465, 52, 4, gold);
      for (let i = 0; i < 3; i++)
        rect(x - 40 - 9 * i, 433 + i * 6, 28, 2, "#aceae0");
      if (ship.naturalWidth) c.drawImage(ship, x - 35, 378, 70, 60);
      const messages: Record<string, string> = {
        ready: "按住出航",
        sailing: "松开抛锚",
        short: "还差一点 · 再试一次",
        home: "顺利归港 · 再来一次",
        drift: "风太大了 · 再试一次",
      };
      rect(36, 503, 288, 60, gold, 30);
      text(
        messages[phase],
        180,
        534,
        "bold 18px system-ui",
        "#132648",
        "center",
      );
    },
  };
};
