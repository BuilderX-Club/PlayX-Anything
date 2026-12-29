import { figureKit } from "./figure.js";
import { motionKit } from "./motion.js";
// All art direction, positions and rules specific to this anthology live here.
// Shared motionKit and puppetKit have no dependency on this module.
export function dispatchLife(c, tools, reduced) {
  const { rect, oval, line, glow, envelope, parcel } = tools;
  const { PI, sin, cos, abs } = Math;
  const m = motionKit({ seed: 74, reduced }),
    actor = figureKit(c, m);
  const timeline = m.timeline({
    reach: { contact: 0.23, hold: 0.12, end: 0.88 },
    stumble: { contact: 0.14, hold: 0.09, end: 0.77 },
    cheer: { contact: 0.25, hold: 0.15, end: 1.28 },
  });
  const relay = m.transfer({ ease: true });
  let throwAt = null,
    last = null,
    pointer = null,
    until = 0;
  function signal(t, result, choice) {
    last = choice;
    throwAt = result === "miss" ? null : t;
    timeline.start(
      "action",
      result === "miss" ? "stumble" : result === "sent" ? "cheer" : "reach",
      t,
    );
  }
  const ink = "#211e32",
    ivory = "#ffeccc",
    gold = "#ffc34a",
    red = "#c74034",
    aqua = "#297e81";
  function wheel(x, y, r, a, n, col = gold) {
    m.place(c, [x, y], a, () => {
      oval(0, 0, r, r, ink);
      oval(0, 0, r * 0.88, r * 0.88, col);
      oval(0, 0, r * 0.74, r * 0.74, ink);
      for (let j = 0; j < n; j++) {
        c.rotate((PI * 2) / n);
        line([0, 0, 0, r * 0.8], col, r * 0.1);
      }
      oval(0, 0, r * 0.27, r * 0.27, col);
      oval(0, 0, r * 0.12, r * 0.12, ink);
    });
  }
  function air(time, box, velocity, count, col, rain = false) {
    for (let j = 0; j < count; j++) {
      const [x, y] = m.drift(j, time, {
        bounds: box,
        velocity,
        sway: rain ? 0 : 12,
      });
      if (rain) line([x, y, x - 4, y + 15 + (j % 5)], col, 1.5);
      else {
        c.save();
        c.translate(x, y);
        c.rotate(time * 1.8 + j);
        oval(0, 0, 1 + (j % 5), 1 + (j % 3), col);
        c.restore();
      }
    }
  }
  function ripples(t, x, y, w, h, wind = 1) {
    for (let j = 0; j < 57; j++) {
      let u = x + w * m.cycle(m.random(j) + wind * t * 0.024),
        v = y + h * m.random(j + 100);
      line(
        [u, v, u + 13 + (j % 13), v + sin(t * 3 + j)],
        j % 3 ? "#eaffff89" : "#fff3ad94",
        (j % 4) * 0.5 + 0.6,
      );
    }
  }
  function birds(x, y, t, scale = 1, col = ink) {
    for (let j = 0; j < 5; j++) {
      let u = x - j * 28 * scale,
        v = y + sin(t * 2 + j) * 9 + abs(j - 2) * 12 * scale,
        a = sin(t * 6 + j) * 12 * scale;
      line(
        [
          u - 14 * scale,
          v - a,
          u - 6 * scale,
          v - a * 0.55 - 4,
          u,
          v,
          u + 6 * scale,
          v - a * 0.55 - 4,
          u + 14 * scale,
          v - a,
        ],
        col,
        2.5 * scale,
      );
    }
  }
  function world({
    index: i,
    state: s,
    t: clock,
    oldPos,
    oldValues,
    pos,
    lift,
    n,
    colors,
    f,
  }) {
    let foreground;
    const [dark, paper, accent, cool, bright] = colors;
    const t = reduced ? 0 : i === 15 ? Math.floor(clock * 12) / 12 : clock;
    const ev = timeline.sample("action", clock);
    const reach = ev?.reach || 0,
      impact = ev?.impact || 0;
    const mood =
      (s.result === "miss" ? -1 : s.result === "sent" ? 1 : 0.44) * impact;
    const phase = ev?.phase ?? 1;
    const spin = m.smooth(phase);
    let slot = 0;
    const agent = (x, y, h, dir, look, details = {}) => {
      const actorId = details.actorId ?? slot++;

      const design = { ...tools.cards[i].figure, ...details.design };
      if (
        details.design?.portrait &&
        details.design.portrait !== tools.cards[i].figure.portrait
      ) {
        delete design.lids;
        delete design.face;
        delete design.frontFace;
        delete design.frontAnchor;
        delete design.frontScale;
        Object.assign(design, details.design);
        if (tools.extras[design.portrait])
          Object.assign(design, tools.extras[design.portrait]);
      }
      const { reaction = 0.42, delay = 0.5, breeze = 0 } = design.acting;
      const glance =
        ev &&
        phase > delay &&
        (s.result !== "play" || reaction > 0.56) &&
        !details.step;
      const attention = ev
        ? glance
          ? [x, y - h * 0.75]
          : null
        : clock < until
          ? pointer
          : null;
      const portrait = tools.portraits[design.portrait];
      const paint = () =>
        actor.paint({
          x,
          y,
          height: h,
          dir,
          time: t,
          actorId,
          attention,
          wind: breeze * (0.66 + 0.32 * Math.sin(t * 2.4 + slot)),
          seed: 1.73 * (slot + 1),
          aim: look,
          reach,
          lookAt: attention || look,
          mood,
          tilt: -(ev?.anticipation || 0) * 0.18,
          talk: impact,
          ...details,
          design,
          portrait,
          front: tools.fronts[design.portrait],
        });
      if (details.desk === undefined) return paint();
      c.save();
      try {
        c.beginPath();
        c.rect(0, 0, 960, details.desk);
        c.clip();
        return paint();
      } finally {
        c.restore();
      }
    };
    const wave = (j, r = 1) => sin(t * r + j);
    switch (i) {
      case 0: {
        // Working height and the package's pickup point share an anchor.
        glow(382, 97, 73 + 8 * wave(0), "#ffcd78");
        for (let j = 0; j < 12; j++) {
          let x = 366 + 43 * j - m.cycle(t * 0.47) * 43,
            y = 327 + (x - 366) * 0.06;
          line([x, y - 6, x - 6, y + 10], "#0f4f555f", 2);
        }
        for (let j = 0; j < 6; j++)
          oval(
            133 + sin(t * 3 + j) * 6,
            282 - m.cycle(t * 0.5 + j / 6) * 38,
            4,
            7,
            "#fffff664",
          );
        const target = [397, 307];
        c.save();
        c.beginPath();
        c.rect(265, 74, 620, 246);
        c.clip();
        const clerk = agent(455, 391, 208, -1, target, {
          hat: "mushroom",
          coat: aqua,
          trim: "#fde3b9",
          hair: "#c56237",
        });
        agent(680, 396, 183, -1, [625, 300], {
          design: { portrait: "honey", anchor: [0.5, 0.94], headHeight: 49 },
          hat: "mushroom",
          coat: "#af6a34",
          trim: "#f5dda6",
          reach: 0.35 + 0.3 * wave(0.4, 2),
          seed: 9,
        });
        c.restore();
        for (let j = 0; j < 2; j++) {
          // Keep both feet on the clear aisle between the mailbag and counter.
          const a = t * 0.54 + 0.47 + j * Math.PI;
          const u = (1 - cos(a)) / 2;
          const travel =
            124 * (Math.floor(a / Math.PI) + (sin(a) >= 0 ? u : 1 - u));
          agent(
            140 + 124 * u,
            426 + 18 * j,
            93,
            sin(a) >= 0 ? 1 : -1,
            [330, 300],
            {
              design: {
                portrait: j ? "honey" : "maple",
                headHeight: 39,
                arms: [12.5, 11.5],
                sleeve: 5.6,
                cuff: 4.4,
                shoulder: 12,
                stride: 29,
              },
              hair: j ? "#a35c31" : "#fff0d3",
              hat: "",
              step: true,
              travel,
              gait: { pin: true, swing: j ? 0.36 : 0.43, flex: 0.49 },
              coat: j ? red : aqua,
              reach: 0,
            },
          );
        }
        if (ev && oldValues.length) {
          const travel = ev.afterRelease;
          const [x, y] = !ev.arrived
            ? target
            : ev.holding
              ? clerk.hand
              : m.flight(target, [353, 183], travel, 34);
          m.place(
            c,
            [x, y],
            travel * 0.35,
            () => parcel(0, 0, oldValues[0]),
            1 - travel * 0.76,
          );
        }
        break;
      }
      case 1: {
        const wind = s.values[n] || 1;
        ripples(t, 220, 328, 533, 105, wind);
        for (let j = 0; j < 2; j++) {
          const x = 390 + j * 182,
            y = 122 - j * 34;
          line([x, y, x, y + 47], ink, 2);
          const pts = [x, y];
          for (let k = 0; k <= 15; k++)
            pts.push(x + k * 2.7, y + sin(k * 0.42 - t * 4) * k * 0.32);
          for (let k = 15; k >= 0; k--)
            pts.push(x + k * 2.7, y + 12 + sin(k * 0.42 - t * 4) * k * 0.32);
          line(pts, red, 0, true);
        }
        birds(m.cycle(t / 12) * 1170 - 30, 112, t, 0.7, ivory);
        let X = 270 + pos * 62;
        agent(166, 344, 123, 1, [X, 330], {
          hat: "cap",
          coat: "#224877",
          trim: gold,
          reach: 0.47 + 0.5 * wave(1, 3),
        });
        agent(831, 349, 110, -1, [X, 330], {
          design: { body: 1.12, headHeight: 25, shoulder: 11 },
          coat: red,
        });
        agent(X - 22, 359 + 3 * sin(clock * 3), 67, 1, [X + 9, 300], {
          coat: "#245d71",
          trim: gold,
          reach: 0.6 + 0.32 * sin(t * 4),
        });
        break;
      }
      case 2: {
        air(t, [0, 78, 953, 355], [-30, 45], 31, "#b9372299");
        for (let j = 0; j < 4; j++) {
          const x = 417 + m.cycle(t / 17 + j * 0.24) * 406;
          agent(x, 338 - (x - 417) * 0.26, 54, 1, [863, 188], {
            travel: x,
            step: true,
            coat: "#803323",
            trim: paper,
            hat: "scholar",
            reach: 0,
          });
        }
        const scholar = agent(262, 494, 287, 1, [383, 322], {
          desk: 398,
          hat: "scholar",
          coat: "#a93027",
          trim: "#f4bc63",
          hair: "#2e2420",
        });
        const [x, y] = scholar.hand,
          wrist = m.mix(scholar.acting.torso, 1, reach);
        line([x + 19 * wrist, y - 75, x - 9 * wrist, y + 44], "#553229", 6);
        line([x - 9 * wrist, y + 44, x - 15 * wrist, y + 59], dark, 4);
        if (ev)
          for (let k = 0; k < 12; k++)
            oval(
              x - 15 * wrist + cos(k * 5) * spin * 40,
              y + 55 - sin(PI * phase) * k * 4,
              2,
              3,
              dark,
            );
        // The ink goose balances its long neck independently of the author.
        const nod = wave(1, 2) * 6 + reach * 13;
        for (let dx of [-9, 12]) {
          line([86 + dx, 416, 87 + dx, 441, 100 + dx, 441], "#bd4923", 4);
        }
        oval(80, 411, 34, 19, ink);
        oval(80, 410, 33, 18, "#fff6d9");
        line([45, 408, 27, 394, 59, 398], ink, 0, true);
        for (let pen of [ink, "#fff6d9"]) {
          c.beginPath();
          c.moveTo(102, 408);
          c.bezierCurveTo(132, 389, 89, 370, 118, 347 + nod);
          c.strokeStyle = pen;
          c.lineWidth = pen === ink ? 14 : 11;
          c.stroke();
        }
        oval(120, 346 + nod, 14, 11, ink);
        oval(120, 346 + nod, 13, 10, ivory);
        line(
          [132, 345 + nod, 153, 350 + nod, 131, 352 + nod],
          "#bd4923",
          0,
          true,
        );
        oval(124, 344 + nod, 2.2, 2.2, ink);
        for (let k = 0; k < 4; k++)
          line([51 + k * 4, 404 + k * 3, 79 + k * 4, 417 + k], "#a4875e", 1);
        line([107, 382, 119, 380, 88, 394, 78, 391], red, 3);
        break;
      }
      case 3: {
        // Project moving meridians onto a sphere. The stars stay fixed.
        const X = 459,
          Y = 255,
          R = 134;
        oval(X, Y, R + 6, R + 6, gold);
        oval(X, Y, R, R, "#176172");
        c.save();
        c.beginPath();
        c.arc(X, Y, R, 0, 2 * PI);
        c.clip();
        for (let j = 0; j < 155; j++) {
          let a = j * 2.4 + t * 0.24;
          if (cos(a) < 0) continue;
          let v = sin(j * 36) * 1.21,
            u = X + R * sin(a) * cos(v),
            y = Y + R * sin(v);
          let p = [];
          for (let k = 0; k < 12; k++) {
            let r = (14 + (j % 5) * 4) * (0.61 + 0.44 * m.random(12 * j + k));
            p.push(
              u + cos(a) * r * cos((k * PI) / 6),
              y + r * sin((k * PI) / 6),
            );
          }
          line(p, j % 3 ? "#da9845" : "#bb582b", 0, true);
        }
        for (let j = 0; j < 13; j++) {
          let a = m.cycle(j * 0.31 + t * 0.058) * PI * 2 - PI;
          if (cos(a) > 0) {
            let y = sin(j * 22) * 98,
              x = sin(a) * Math.sqrt(R * R - y * y);
            oval(X + x, Y + y, 28 * cos(a), 4, "#fffac6a1");
          }
        }
        for (let j = 0; j < 9; j++) {
          let a = m.cycle(j / 9 + (t * 0.24) / (2 * PI)) * PI * 2 - PI;
          if (cos(a) < 0) continue;
          let p = [];
          for (let v = -1.56; v < 1.6; v += 0.08)
            p.push(X + R * sin(a) * cos(v), Y + R * sin(v));
          line(p, "#ffdc7ba4", 1.7);
        }
        for (let j = -2; j < 3; j++) {
          const y = (R * j) / 3,
            w = Math.sqrt(R * R - y * y);
          line([X - w, Y + y, X + w, Y + y], "#ffdc7b88", 1);
        }
        const shade = c.createLinearGradient(X - 120, Y - 100, X + 80, Y + 80);
        shade.addColorStop(0, "#fff4b648");
        shade.addColorStop(0.55, "#21132e00");
        shade.addColorStop(1, "#21132e88");
        oval(X, Y, R, R, shade);
        c.restore();
        agent(
          815 + 14 * wave(0),
          437 + 19 * wave(1, 1.7),
          209,
          -1,
          [665, 279],
          {
            kind: "helmet",
            hat: "",
            coat: paper,
            trim: red,
            shadow: false,
            lean: 6,
            reach: 0.5 + 0.35 * wave(3) + 0.2 * reach,
          },
        );
        air(t, [14, 50, 146, 385], [18, -19], 14, "#f9d18d");
        break;
      }
      case 4: {
        air(t, [161, 90, 695, 247], [-12, 32], 31, "#fff4b9e0");
        const a = agent(195, 470, 253, 1, [294, 275], {
          arms: [19, 19],
          hat: "bun",
          hair: "#aba09a",
          coat: "#905373",
          trim: "#b9a16b",
        });
        const toward = m.mix(a.acting.torso, 1, reach);
        const tilt = (-0.26 + reach * 0.74) * toward,
          spout = [65 * toward, -16];
        m.place(c, a.hand, tilt, () => {
          rect(-22, -15, 55, 35, "#638785", 7, dark);
          line([22 * toward, 10, ...spout], dark, 11);
          line([22 * toward, 10, ...spout], "#709e9c", 7);
        });

        if (ev && phase > 0.2)
          for (let j = 0; j < 2; j++)
            for (let k = 0; k < 13; k++) {
              let u = m.cycle(k * 0.061 + phase * 1.5);
              let dest = [
                369 +
                  124 *
                    [
                      [0, 1],
                      [1, 2],
                      [0, 2],
                    ][last][j],
                312,
              ];
              const xy = m.flight(
                m.socket(a.hand, spout, tilt),
                dest,
                u,
                75 + j * 20,
              );
              oval(...xy, 2.6, 4, "#51aecc");
            }
        const bx = 605 + 131 * wave(0),
          by = 197 + 31 * wave(1, 3);
        for (let side of [-1, 1])
          oval(
            bx + side * 10,
            by,
            4 + abs(wave(0.7, 13)) * 9,
            13,
            side > 0 ? red : gold,
          );
        oval(bx, by, 3, 12, dark);
        break;
      }
      case 5: {
        for (let j = 0; j < 2; j++)
          wheel(157 + 72 * j, 164, 30, t * (j ? -1 : 1) * 2, 5, "#d78869");
        const a = agent(774, 510, 347, -1, [612, 346], {
          desk: 434,
          skin: "#ac593d",
          hair: "#241634",
          hat: "phones",
          trim: gold,
          coat: "#97356a",
          talk: (1 + sin(t * 13)) * 0.42 + impact,
          reach: 0.46 + reach * 0.49,
        });
        m.place(c, a.hand, t * 0.04, () => {
          rect(-31, -15, 66, 48, paper, 3, ink);
          for (let j = 0; j < 3; j++)
            line([-22, j * 8 - 4, 26, j * 8 - 4], ink, 1.5);
        });
        line([609, 424, 560, 343, 604, 283], ink, 9);
        oval(606, 285, 21, 34, "#cca878");
        for (let j = -2; j <= 2; j++)
          line([592, 286 + j * 7, 620, 286 + j * 7], ink, 3);
        for (let j = 0; j < 4; j++) {
          let r = 26 + m.cycle(t * 1.5 + j / 4) * 49;
          c.beginPath();
          c.arc(607, 287, r, -0.35, 0.35);
          c.strokeStyle = "#edb259b8";
          c.lineWidth = 2;
          c.stroke();
        }
        break;
      }
      case 6: {
        for (let j = 0; j < 24; j++)
          rect(
            455 + m.random(j) * 49,
            122 + m.cycle(t * 0.91 + j * 0.31) * 78,
            3,
            14,
            "#c1f7ffac",
          );
        for (let j = 0; j < 12; j++) {
          let v = m.cycle(t * 0.36 + j * 0.081);
          oval(116 + v * 45, 159 - 90 * v, 5 + v * 8, 5 + v * 7, "#fff3cd77");
        }
        const x = 241 + pos * 58;
        agent(x, 271, 91, 1, [x + 31, 247], {
          hat: "hardhat",
          coat: "#b06426",
          trim: gold,
          step: ev != null,
          travel: pos * 58,
        });
        agent(805, 342, 108, -1, [x, 250], {
          coat: "#2d6179",
          trim: red,
          hat: "hardhat",
          reach: 0.5 + 0.42 * wave(0, 4),
        });
        break;
      }
      case 7: {
        birds(m.cycle(t / 14) * 1130, 112, t, 0.62);
        for (let k = 0; k < 64; k++) {
          let x = k * 16;
          line(
            [x, 453, x + wave(k, 3) * 8, 441 - (k % 10)],
            k % 2 ? "#68833b" : "#a9af46",
            3,
          );
        }
        for (let k = 0; k < 3; k++) {
          const location = m.mix(oldValues[k], s.values[k], f);
          const x = 316 + k * 127 + location * 136,
            y = 347 - k * 26 - location * 118 - 31;
          if (k === 2) {
            for (let j = -4; j <= 4; j++)
              line(
                [x, y, x + j * 5 + 7 * wave(j, 2), y - 41 + abs(j) * 5],
                "#357247",
                4,
              );
            rect(x - 16, y - 15, 32, 5, gold);
          } else {
            const wool = k ? "#fff3cf" : "#546171";
            m.place(
              c,
              [x, y],
              0,
              () => {
                for (let sign of [-1, 1])
                  for (let leg of [1, -1]) {
                    let foot =
                      ev && last === k
                        ? m.plant(location * 136, {
                            stride: 46,
                            lift: 9,
                            offset: leg * sign > 0 ? 0 : 0.5,
                          })
                        : { x: 0, y: 0 };
                    line(
                      [
                        sign * 13,
                        -20,
                        sign * 13 + foot.x + leg * 3,
                        -3 + foot.y,
                      ],
                      ink,
                      4,
                    );
                  }
                oval(0, -25, 25, 14, wool);
                if (k)
                  for (let j = 0; j < 9; j++)
                    oval(
                      19 * cos(j * 0.7),
                      -26 + 10 * sin(j * 0.7),
                      8,
                      8,
                      wool,
                    );
                else
                  line(
                    [
                      -20,
                      -25,
                      -33,
                      -27 + 4 * wave(0, 4),
                      -44,
                      -38 + 9 * wave(0, 4),
                    ],
                    wool,
                    7,
                  );
                let X = 25,
                  Y = -34 + 2 * wave(k, 3);
                for (let sign of [-1, 1])
                  line(
                    [X + sign * 7, Y, X + sign * 12, Y - 20, X + sign, Y - 8],
                    wool,
                    0,
                    true,
                  );
                oval(X, Y, 14, 12, wool);
                oval(X + 3, Y, 3, 3, ink);
                oval(X + 13, Y + 6, 5, 3, ink);
              },
              1,
            );
          }
        }
        agent(
          190 + 574 * pos,
          432 - 50 * pos,
          128,
          s.pos ? 1 : -1,
          [482, 312],
          {
            step: !!ev,
            travel: (pos - oldPos) * (s.pos ? 1 : -1) * 574,
            coat: "#a23431",
            trim: "#ffc462",
          },
        );
        break;
      }
      case 8: {
        ripples(t, 250, 257, 283, 100);
        const x = 303 + wave(0, 0.58) * 90;
        line(
          [x - 55, 312, x + 53, 312, x + 26, 331, x - 27, 331],
          dark,
          0,
          true,
        );
        rect(x - 32, 290, 53, 20, ivory);
        rect(x + 6, 270, 9, 24, red);
        for (let j = 0; j < 7; j++) {
          const v = m.cycle(t * 0.55 + j / 7);
          oval(
            x + 12 + v * 43,
            262 - v * 60,
            6 + v * 6,
            5 + v * 5,
            "#f9f0ca92",
          );
        }
        agent(213, 513, 350, 1, [369, 321], {
          arms: [22, 21],
          desk: 417,
          hat: "bun",
          coat: "#c53625",
          trim: "#ffe197",
          hair: "#352031",
          talk: (1 + sin(t * 12)) * 0.36,
        });
        const officer = agent(709, 508, 337, -1, [552, 261], {
          desk: 417,
          design: {
            portrait: "inspector",
            headHeight: 39,
            anchor: [0.26, 0.952],
            shoulder: 16,
            waist: 12,
            hem: 15,
            details: ["buttons"],
            rest: [
              [8, 33],
              [25, 20],
            ],
            skin: "#fff3de",
          },
          arms: [21, 21],
          kind: "bird",
          hat: "cap",
          skin: "#fff8e7",
          coat: "#25495a",
          trim: "#de6634",
        });
        foreground = () =>
          m.place(c, officer.hand, -0.18 + reach * 0.23, () => {
            rect(-11, -6, 22, 34, "#763b26", 6, ink);
            rect(-26, 19, 52, 15, red, 4, ink);
          });
        break;
      }
      case 9: {
        air(t, [0, 0, 960, 466], [-70, 341], 148, "#84d4ff7a", true);
        air(t, [0, 0, 460, 420], [42, 69], 23, "#ff9ecf");
        for (let k = 0; k < 3; k++) {
          let x = m.cycle(0.078 * t + k * 0.323) * 1240 - 125,
            y = 399 + k * 18;
          const walker = agent(
            x,
            y,
            98,
            1,
            [x + 20, y - 49 + 1.4 * wave(k, 4)],
            {
              coat: [red, "#4473b1", aqua][k],
              trim: paper,
              step: true,
              travel: x,
              gait: { pin: true, locked: [false, true] },
              reach: 1,
            },
          );
          const umbrella = m.attach(
            walker.hand,
            [0, 65],
            -0.095 + 0.034 * wave(k, 4),
            1,
          );
          umbrella.draw(c, () => {
            line([0, -36, 0, 72, 4, 76, 8, 72], ink, 3);
            line([0, 2, 0, 62], "#e1cbe3", 1);
            c.beginPath();
            c.moveTo(-46, 0);
            c.bezierCurveTo(-42, -46, 42, -46, 46, 0);
            for (let rib = 46; rib > -46; rib -= 23)
              c.quadraticCurveTo(rib - 11, -6, rib - 23, 0);
            c.fillStyle = ["#db577f", "#8f62c2", "#47b7ca"][k];
            c.fill();
            c.strokeStyle = ink;
            c.lineWidth = 1.8;
            c.stroke();
            for (let side of [-1, 1]) {
              c.beginPath();
              c.moveTo(0, -34);
              c.quadraticCurveTo(side * 20, -28, side * 23, 0);
              c.strokeStyle = "#ffffff80";
              c.lineWidth = 1.2;
              c.stroke();
            }
            oval(0, 65, 4.3, 4.3, "#efa381");
          });
        }

        break;
      }
      case 10: {
        const lane = [0, 0.5].map((offset) =>
          m.ovalTrack([480, 264], [306, 55], t / 6 + 0.065 + offset),
        );
        for (let j = 0; j < 14; j++) {
          let x = 960 * (1 - m.cycle(t * 0.85 + j * 0.17)),
            y = 120 + 19 * j;
          line([x, y, x + 56, y - 22], j % 2 ? "#ffeb72c4" : "#fff7cbba", 3);
        }
        // Paint the rail from the same path as the wheel contacts.
        c.save();
        for (const [width, color] of [
          [40, ink],
          [33, paper],
          [27, cool],
          [3, bright],
        ]) {
          c.beginPath();
          c.ellipse(480, 267, 306, 55, 0, 0, 2 * PI);
          c.lineWidth = width;
          c.strokeStyle = color;
          if (width === 3) c.setLineDash([16, 12]);
          c.stroke();
        }
        c.restore();
        // Keep the same actor IDs as the depth order changes. Place the
        // envelope above both performers so a crossing never hides the target.
        const hands = [];
        m.layers(
          lane.map(({ x, y, depth, dir }, k) => ({
            depth: y,
            draw() {
              const h = 124 + depth * 65;
              const other = lane[1 - k];
              const look = [x + dir * h * 0.36, y - h * 0.53];
              const suit =
                k === 0
                  ? {
                      hat: "goggles",
                      coat: "#eed02c",
                      hair: "#36316b",
                      trim: "#f34683",
                    }
                  : {
                      design: {
                        portrait: "runner",
                        anchor: [0.56, 0.9],
                        headHeight: 32,
                      },
                      coat: "#3d6cbf",
                      trim: "#eb537c",
                    };
              const skater = agent(x, y, h, dir, look, {
                ...suit,
                actorId: k,
                seed: 1.73 * (k + 1),
                roller: true,
                lean: 8 + depth * 4,
                step: true,
                travel: t * 82 + k * 12,
                lookAt: [other.x, other.y - h * 0.58],
                reach: 0.45 + 0.15 * wave(k * PI, 4) + reach * 0.39,
              });
              hands[k] = skater.hand;
            },
          })),
        );
        const [a, b] = hands;
        const count = s.step - Number(s.result === "miss");
        const [from, to] = count % 2 ? [a, b] : [b, a];
        if (throwAt !== null) {
          relay.release(relay.sample(from, clock), throwAt, 0.32, 48);
          throwAt = null;
        }
        envelope(...relay.sample(to, clock), 0.76);
        break;
      }
      case 11: {
        const x = 396,
          y = 91;
        for (const [angle, l] of [
          [t * 1.25, 72],
          [t * 0.11, 52],
        ])
          line([x, y, x + cos(angle) * l, y + sin(angle) * l], ink, 5);
        oval(x, y, 9, gold);
        const a = agent(712, 496, 323, -1, [576, 306], {
          arms: [18, 18],
          desk: 409,
          coat: "#497379",
          hair: "#ad4525",
          trim: "#aa592e",
          hat: "goggles",
        });
        foreground = () =>
          line(
            [
              ...a.hand,
              a.hand[0] + 57 * m.mix(a.acting.torso, -1, reach),
              a.hand[1] +
                17 +
                (1 - reach) *
                  (wave(0, 5) * 11 + 31 * (1 - Math.abs(a.acting.torso))),
            ],
            gold,
            7,
          );
        const y2 = 350 + wave(0, 2) * 7;
        // Hinged brass wings, spring legs and a turning pinion.
        for (let k of [-1, 1])
          line(
            [143 + k * 11, y2 - 42, 133 + k * 12, y2 - 19, 145 + k * 13, 350],
            gold,
            4,
          );
        oval(143, y2 - 58, 38, 27, "#5e321f");
        oval(149, y2 - 55, 32, 21, "#ecae52");
        m.place(
          c,
          [166, y2 - 68],
          -0.36 - 0.48 * sin(t * 3) - reach * 0.57,
          () => {
            for (let j = 0; j < 5; j++) {
              c.rotate(0.12);
              oval(-37, 0, 37, 8, j % 2 ? "#7b421e" : "#b56c26");
              line([-60, 0, -17, 0], "#ffe18c", 2);
            }
          },
        );
        line([148, y2 - 66, 173, y2 - 89], gold, 14);
        m.place(c, [174, y2 - 89], 0.27 * wave(0, 2) + reach * 0.51, () => {
          oval(0, 0, 19, 17, "#ac6d29");
          oval(2, -3, 16, 12, gold);
          line([16, 0, 43, 7, 14, 8], "#ffdc7a", 0, true);
          oval(6, -3, 7, 7, ink);
          oval(7, -4, 3, 3, "#bcfdf9");
        });
        wheel(134, y2 - 55, 20, t * 2, 6);
        air(t, [212, 95, 386, 304], [8, -33], 18, "#ffec9280");
        break;
      }
      case 12: {
        birds(m.cycle(t / 13) * 1240, 124, t, 0.74);
        for (let j = 0; j < 8; j++) {
          let x = m.cycle(j * 0.37 - t * 0.049) * 1450 - 225,
            y = 120 + j * 35;
          for (let k = 0; k < 5; k++)
            oval(x + k * 25, y + sin(k) * 9, 51, 13 + (k % 3) * 8, "#fffaff2c");
        }
        for (let j = 0; j < 39; j++) {
          let [x, y] = m.drift(j, t, {
            bounds: [0, 150, 931, 290],
            velocity: [-39, -93],
          });
          line([x, y, x - 6, y - 12], "#ffffffb8", 2);
        }
        const x = 115 + 224 * (s.step - 1 + f),
          y = 391 - pos * 57 + 2 * sin(clock * 3);
        agent(x - 8, y - 4, 52, 1, [x + 50, y], {
          kind: "helmet",
          coat: "#b54430",
          trim: ivory,
          hat: "",
          shadow: false,
          lean: 7,
        });
        break;
      }
      case 13: {
        const x = 818,
          y = 103;
        m.place(c, [x, y], t * 1.25, () => {
          for (let j = 0; j < 4; j++) {
            c.rotate(PI / 2);
            line([0, 0, 90, 0], ink, 3);
            line([20, 0, 91, 0, 86, -19, 23, -7], paper, 0, true);
          }
          oval(0, 0, 9, ink);
        });
        const wind = s.values[n];
        line([135, 376, 135, 128], dark, 5);
        for (let k = 0; k < 8; k++) {
          const a = wind * k * 16,
            b = wind * (k + 1) * 16;
          const y =
            142 + sin(k * 0.76 - t * 4) * k * 1.5 + (wind === 0 ? k * 15 : 0);
          line([135 + a, y, 135 + b, y + 4], k % 2 ? ivory : red, 25 - k * 1.5);
        }
        birds(m.cycle(0.095 * t) * 1130, 180, t, 0.8, ivory);
        ripples(t, 160, 289, 168, 40);
        agent(782, 411, 147, -1, [582, 280], {
          hat: "cap",
          coat: "#244a6d",
          trim: red,
          reach: 0.45 + 0.32 * wave(0, 2.6),
        });
        break;
      }
      case 14: {
        for (let j = 0; j < 3; j++)
          wheel(
            317 + j * 157,
            98,
            39,
            t * (j % 2 === 0 ? 1 : -1) * 1.7,
            8,
            "#c7bfa6",
          );
        for (let j = 0; j < 26; j++) {
          let x = 145 + 26 * j + m.cycle(t * 2) * 26;
          line([x, 398, x + 10, 411], red, 5);
        }
        const a = agent(143, 434, 162, 1, [211, 334], {
          hat: "hardhat",
          coat: ink,
          trim: "#e64822",
        });
        line([193, 394, ...a.hand], red, 6);
        if (ev) {
          const v = [1, 2, 2, 3, 1][s.step - 1];
          const [x, y] = m.flight(
            [last ? 632 : 333, 359],
            [482 + (v - 2) * 173, 233],
            spin,
            60,
          );
          rect(x - 26, y - 20, 52, 40, red, 0, ink);
        }
        break;
      }
      case 15: {
        for (let j = 0; j < 3; j++) {
          let x = 142 + j * 248;
          c.save();
          c.beginPath();
          c.rect(x, 155, 170, 140);
          c.clip();
          if (j === 1) oval(x + 80 - 23 * wave(0, 0.4), 189, 17, 17, "#fff0ce");
          for (let k = 0; k < 14; k++) {
            const u = x + m.cycle(k * 0.177 - t * 0.26 + j * 0.4) * 220 - 26,
              y = 230 + m.random(k) * 41;
            rect(u, y, 30, 70, "#141a34");
            rect(u + 6, y + 8, 7, 9, gold);
          }
          c.restore();
        }
        const x = 129 + 21 * wave(0, 1.5);
        agent(x, 448, 190, 1, [222, 363], {
          kind: "bear",
          hair: "#bc784c",
          coat: "#265449",
          trim: "#f5c367",
          step: true,
          travel: x,
          reach: 0.4 + reach * 0.5,
        });
        const reader = agent(775, 444, 157, -1, [705, 359], {
          design: {
            portrait: "reader",
            anchor: [0.46, 0.947],
            headHeight: 60,
            hem: 17,
            skirt: 11,
            skin: "#efd9bb",
            pants: "#ebdabc",
            shoes: "#f4dfb9",
            details: ["buttons"],
          },
          kind: "rabbit",
          hair: "#ffe8cf",
          coat: "#c15d64",
          trim: ivory,
          hat: "",
          reach: 0.6 + 0.32 * wave(0, 3),
        });
        const letter = m.attach(
          reader.hand,
          [26, 7],
          -0.12 + reader.acting.nod,
          0.56,
        );
        letter.draw(c, () => envelope(0, 0, 1));
        oval(...reader.hand, 4, 4, "#efe0c8");
        break;
      }
    }
    return foreground;
  }
  return {
    draw: world,
    signal,
    look: (position, expiry = Infinity) => {
      pointer = position;
      until = expiry;
    },
    reset() {
      last = null;
      pointer = null;
      throwAt = null;
      relay.reset();
      timeline.clear();
      actor.reset();
    },
  };
}
