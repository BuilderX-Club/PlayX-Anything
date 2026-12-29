import { actingKit } from "./acting.js";
import { puppetKit } from "./puppet.js";
// A skin paints a pose, never chooses a game action. Supply a drawing callback
// or a rigid, separately authored head sprite. All dimensions are design units.
export function figureKit(ctx, motion) {
  const rig = puppetKit(null, motion);
  const { PI, sin, cos } = Math;
  const scratch = new Map();
  const dynamics = actingKit(motion);
  const supports = new Map();
  function paint(options) {
    const { design: d, portrait, drawHead, drawSuit, drawLimb } = options;
    if (!drawHead && !portrait)
      throw Error("Supply a head renderer or a loaded portrait");
    const {
      ink,
      edge = 1,
      paint = "flat",
      cadence = 0,
      headHeight,
      anchor = [0.5, 0.93],
      shoulder,
      waist,
      hem,
      skirt = 0,
      sleeve,
      trouser,
      collar = "fold",
      details = [],
      stride = 32,
    } = d;
    const {
      x,
      y,
      height = 100,
      coat = d.coat,
      trim = d.trim,
      skin = d.skin,
      shadow = true,
      seed = 0,
      mood = 0,
      roller = false,
    } = options;
    const time = cadence
      ? Math.floor((options.time || 0) * cadence) / cadence
      : options.time || 0;
    const id = options.actorId ?? "solo";
    const play = dynamics.sample(id, { ...options, time });
    const dir = play.bodyDir;
    const faceFront = play.front && options.front?.naturalWidth;
    const face = faceFront ? options.front : portrait;
    const fabricShift = play.hem * dir;
    const sweep = motion.clip(
      fabricShift * (skirt * 0.41 + 3),
      -hem * 0.8,
      hem * 0.8,
    );
    const nearSide = play.torso * dir;
    const aimOptions = {
      ...options,
      gait: options.gait ?? d.gait,
      rest: d.rest,
      profileView: true,
      dir,
      turn: play,
      time,
      legs: d.legs,
      arms: options.arms || d.arms,
      body: d.body,
      stride,
      shoulderSpan: shoulder * 0.72,
      hipSpan: Math.min(waist * 0.55, 6),
      lift: d.lift || 8,
      breath: d.breath ?? 1,
    };
    if (options.step && !roller && aimOptions.gait?.pin) {
      let holder = supports.get(id);
      const now = options.time ?? 0;
      if (!holder || holder.time > now || now - holder.time > 0.4) {
        holder = { tracker: motion.support() };
        supports.set(id, holder);
      }
      holder.time = now;
      aimOptions.support = holder.tracker;
    } else supports.delete(id);
    const pose = rig.pose(aimOptions);
    const {
      hip: [hx, hy],
      neck: [nx, ny],
      bones,
      scale,
      breathing,
      nod,
      clock,
    } = pose;
    const scope = {
      pose,
      acting: play,
      options,
      design: d,
      time: clock,
      coat,
      trim,
      skin,
      ink,
    };
    // Draw the pixel character at an independent low resolution, so scenery,
    // collision anchors and the interface do not inherit the character grid.
    let c = ctx,
      grid = d.pixel;
    if (grid) {
      if (!scratch.has(grid)) {
        const el = document.createElement("canvas");
        el.width = el.height = Math.ceil(180 / grid);
        scratch.set(grid, el);
      }
      c = scratch.get(grid).getContext("2d");
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    }
    const [base, shade, highlight] = d.light || [
      "#fff1cd",
      "#15162b",
      "#fff4ce",
    ];
    const stroke = (points, color, width) => {
      c.beginPath();
      for (let j = 0; j < points.length; j += 2)
        c.lineTo(points[j], points[j + 1]);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    };
    const shape = (path, fill, outline = edge) => {
      if (fill) {
        c.fillStyle = fill;
        c.fill(path);
      }
      if (outline) {
        c.strokeStyle = ink;
        c.lineWidth = outline;
        c.stroke(path);
      }
    };
    const oval = (x, y, a, b, fill, outline = 0, rotation = 0) => {
      const p = new Path2D();
      p.ellipse(x, y, a, b, rotation, 0, 2 * PI);
      shape(p, fill, outline);
    };
    function fabric(path, color, left, top, w, h) {
      c.save();
      shape(path, color, 0);
      c.clip(path);
      if (["wool", "wood", "oil", "brass"].includes(paint)) {
        const g = c.createLinearGradient(left, 0, left + w, 0);
        g.addColorStop(0, shade + "c9");
        g.addColorStop(0.2, shade + "3d");
        g.addColorStop(0.46, base + "19");
        g.addColorStop(0.74, highlight + "58");
        g.addColorStop(0.92, shade + "29");
        g.addColorStop(1, shade + "87");
        c.fillStyle = g;
        c.fillRect(left - 2, top - 2, w + 4, h + 4);
      } else if (["facet", "cel", "cut", "pop", "press"].includes(paint)) {
        const facet = new Path2D();
        facet.moveTo(left, top);
        facet.lineTo(left + w * 0.53, top);
        facet.lineTo(left + w * 0.29, top + h * 0.61);
        facet.lineTo(left + w * 0.51, top + h);
        facet.lineTo(left, top + h);
        facet.closePath();
        shape(facet, shade + "65", 0);
        if (paint === "facet")
          shape(
            new Path2D(
              "M" +
                (left + w * 0.26) +
                " " +
                top +
                "l" +
                w * 0.74 +
                " 0 0 " +
                h * 0.72 +
                "Z",
            ),
            highlight + "4f",
            0,
          );
      }
      if (paint === "wool") {
        c.lineCap = "round";
        for (let xx = left; xx < left + w + 2; xx += 2.15)
          for (let yy = top; yy < top + h + 1; yy += 2.8) {
            stroke(
              [xx, yy, xx + 0.85, yy + 1.5, xx + 1.64, yy],
              shade + "8c",
              0.7,
            );
            stroke(
              [xx + 0.8, yy + 1.8, xx + 1.52, yy + 0.4],
              highlight + "92",
              0.49,
            );
          }
      }
      if (["dots", "pop", "press", "brass"].includes(paint)) {
        const dist = paint === "brass" ? 1.1 : 1.65;
        for (let yy = 0; yy < h; yy += dist) {
          for (
            let xx = ((Math.round(yy / dist) % 2) * dist) / 2;
            xx < w;
            xx += dist
          ) {
            if (paint === "brass" && xx > w * 0.54) continue;
            oval(
              left + xx,
              top + yy,
              dist * (0.37 - (0.25 * xx) / w),
              dist * 0.27,
              shade + "a4",
            );
          }
        }
      }
      if (["wash", "wood", "chalk", "oil", "ink", "cut"].includes(paint)) {
        for (let j = 0; j < Math.ceil(w * h * 0.11); j++) {
          let u = left + w * motion.random(79 + j),
            v = top + h * motion.random(241 + j);
          let l =
            paint === "wood"
              ? h
              : paint === "chalk"
                ? 6
                : 1 + motion.random(j) * 6;
          stroke(
            [u, v, u + Math.sin(j) * 0.6, v + l],
            (j % 3 ? shade : highlight) + (paint === "ink" ? "68" : "33"),
            paint === "wash" ? 1.5 : 0.44,
          );
        }
      }
      if (paint === "ink" || paint === "dots")
        for (let j = 0; j < h; j += 1.3)
          stroke(
            [left, top + j, left + w * 0.26, top + j - 3],
            shade + "a9",
            0.38,
          );
      c.restore();
      shape(path, null);
    }
    function segment(a, b, r, R, fill, band, mechanical = false) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        h = Math.hypot(dx, dy);
      c.save();
      c.translate(...a);
      c.rotate(Math.atan2(-dx, dy));
      const p = new Path2D();
      p.moveTo(-r, 0);
      p.bezierCurveTo(-r, -r * 1.38, r, -r * 1.38, r, 0);
      if (mechanical || paint === "facet") {
        p.lineTo(R, h);
        p.lineTo(-R, h);
        p.closePath();
      } else {
        p.bezierCurveTo(r * 1.14, h * 0.27, R * 1.07, h * 0.7, R, h);
        p.quadraticCurveTo(0, h + R * 0.81, -R, h);
        p.bezierCurveTo(-R * 1.08, h * 0.66, -r * 1.2, h * 0.32, -r, 0);
      }
      const width = Math.max(r, R);
      fabric(p, fill, -width, -r, 2 * width, h + r + R);
      if (!mechanical && paint !== "pixel") {
        for (let j = 0; j < 3; j++) {
          const depth = h * (0.48 + 0.12 * j);
          stroke(
            [
              r * 0.76,
              depth - 1.3,
              r * 0.25,
              depth + 0.16,
              -r * 0.32,
              depth - 0.52,
            ],
            shade + "60",
            0.55,
          );
          stroke(
            [r * 0.53, depth - 0.27, r * 0.15, depth + 0.86],
            highlight + "82",
            0.37,
          );
        }
      }
      if (band) {
        stroke([-R, h - 2, R, h - 2], band, mechanical ? 3.3 : 2.2);
        stroke([-R, h - 4, R, h - 4], ink, 0.44);
      }
      if (mechanical) {
        oval(0, 0, r * 0.96, r * 0.96, ink);
        oval(0, 0, r * 0.56, r * 0.56, trim);
        stroke([0, 0, 2, 1], base, 0.67);
      }
      c.restore();
    }
    function limb(chain, arm, near) {
      if (drawLimb) return drawLimb(c, { ...scope, chain, arm, near });
      const { base: a, tip: end } = chain;
      const b = chain.projected || chain.joint;
      const col = arm ? coat : d.pants;
      const width = (arm ? sleeve : trouser) * (near ? 1 : 0.91);
      const swing = arm ? motion.clip(play.sleeve, -1, 1) : 0;
      const metal = paint === "brass";
      segment(a, b, width, width * 0.82, col, null, metal);
      segment(
        b,
        end,
        width * 0.88,
        arm ? d.cuff * (1 + 0.13 * swing) : width * 0.64,
        col,
        arm ? trim : null,
        metal,
      );
      if (arm && Math.abs(swing) > 0.01 && d.cuff > 4 && !metal) {
        const p = new Path2D();
        const [ex, ey] = end,
          [bx, by] = b;
        p.moveTo(bx, by + width * 0.58);
        p.quadraticCurveTo(
          (ex + bx) / 2,
          (by + ey) / 2 + width * (1.4 + 0.6 * swing),
          ex,
          ey + d.cuff * 0.6,
        );
        p.lineTo(ex, ey);
        p.lineTo(bx, by);
        p.closePath();
        shape(p, col, 0);
      }
      if (arm) {
        const hand = Math.max(2.5, Math.min(d.cuff * 1.04, 5.2));
        oval(...end, hand, hand * 0.9, skin, edge * 0.75);
        if (!metal) {
          oval(
            end[0] + hand * 0.45,
            end[1] - hand * 0.62,
            hand * 0.57,
            hand * 0.46,
            skin,
            edge * 0.54,
            -0.45,
          );
          stroke(
            [
              end[0] + hand * 0.12,
              end[1] + hand * 0.48,
              end[0] + hand * 0.84,
              end[1] + hand * 0.34,
            ],
            ink + "80",
            0.33,
          );
        } else
          stroke([end[0] + 2, end[1] - 2, end[0] + 6, end[1] - 3], ink, 2.3);
      } else {
        oval(
          end[0] + width * 0.42,
          end[1] + 0.3,
          width * 1.38,
          3.5,
          roller ? trim : d.shoes || ink,
          edge * 0.7,
        );
        if (roller)
          for (const offset of [-2, 5])
            oval(end[0] + offset, end[1] + 4, 2.2, 2.2, base, edge);
      }
    }
    function costume() {
      const drift = sweep;
      const hemX = hx + drift,
        hemY = hy + skirt - Math.abs(drift) * 0.21;
      const flare = 1 + Math.abs(play.hem) * 0.1 + (1 - nearSide) * 0.08;
      const widen = hem * flare;
      const lift = play.sleeve * 1.6 + fabricShift * 3;

      if (drawSuit) return drawSuit(c, scope);
      const p = new Path2D();
      p.moveTo(nx - shoulder, ny + 3);
      p.bezierCurveTo(nx - 5, ny - 4, nx + 6, ny - 3, nx + shoulder, ny + 3);
      p.bezierCurveTo(
        nx + shoulder + 2,
        ny + 13,
        hx + waist,
        hy - 11,
        hx + waist,
        hy - 5,
      );
      p.quadraticCurveTo(
        hx + waist + 1,
        hy + skirt * 0.36,
        hemX + widen,
        hemY + lift,
      );
      p.bezierCurveTo(
        hemX + hem * 0.4,
        hemY + 5 + lift,
        hemX - hem * 0.35,
        hemY + 2 - lift,
        hemX - widen,
        hemY - lift,
      );
      p.quadraticCurveTo(hx - waist - 1, hy + skirt * 0.28, hx - waist, hy - 6);
      p.quadraticCurveTo(nx - shoulder - 3, ny + 9, nx - shoulder, ny + 3);
      fabric(
        p,
        coat,
        hx - Math.max(hem, shoulder) - 2,
        ny - 4,
        Math.max(hem, shoulder) * 2 + 8,
        hy - ny + skirt + 6,
      );
      if (collar === "lapel") {
        shape(
          new Path2D("M" + (nx - 9) + " " + ny + "l11 17 5 -16 -7 3Z"),
          base,
          edge * 0.6,
        );
        stroke([nx - 8, ny, nx - 11, ny + 7, nx + 3, ny + 17], trim, 2);
      } else if (collar === "wrap") {
        stroke([nx + 8, ny, hx - waist, hy - 5], ink, 4);
        stroke([nx + 8, ny, hx - waist, hy - 5], trim, 2.7);
        stroke([hx - waist, hy - 5, hx + waist, hy - 5], d.pants, 5);
      } else if (collar === "ring") {
        oval(nx, ny, shoulder, 4, trim, edge);
        oval(nx, ny - 2, shoulder * 0.8, 2, base);
      } else
        stroke(
          [nx - shoulder * 0.78, ny + 1, nx + shoulder * 0.76, ny + 2],
          trim,
          4,
        );
      if (details.includes("apron")) {
        const bib = new Path2D();
        bib.moveTo(nx - 6, ny + 6);
        bib.lineTo(nx + 8, ny + 6);
        bib.lineTo(hemX + widen - 1, hemY + lift);
        bib.quadraticCurveTo(hemX, hemY + 3, hemX - widen + 1, hemY - lift);
        bib.closePath();
        fabric(bib, trim, hx - hem, ny, hem * 2, hy - ny + skirt);
        stroke([nx - 6, ny + 6, nx - 7, ny], trim, 2.3);
        stroke([nx + 7, ny + 6, nx + 7, ny], trim, 2.3);
        stroke([hx - 6, hy - 3, hx + 6, hy - 3], ink, 0.55);
      }
      if (skirt >= 5) {
        for (let k of [-0.71, -0.41, 0.24, 0.59]) {
          const a = hx + k * waist,
            b = hemX + k * widen;
          const path = new Path2D();
          path.moveTo(a, hy - 4);
          path.quadraticCurveTo(a, hy + 3, b, hemY + k * lift);
          path.lineTo(b + 1.6, hemY + k * lift);
          path.closePath();
          shape(path, shade + "35", 0);
        }
      }
      if (details.includes("bag")) {
        c.save();
        const pin = nx + 8 * nearSide,
          side = hx - (waist + 2) * nearSide;
        c.translate(pin, ny + 4);
        c.rotate(play.bag * dir * 0.23);
        c.translate(-pin, -ny - 4);
        stroke([pin, ny + 4, side, hy - 4], ink, 4);
        stroke([pin, ny + 4, side, hy - 4], trim, 2.6);
        const flap = new Path2D();
        flap.roundRect(side - 7, hy - 10, 14, 12, 2);
        shape(flap, d.pants);
        stroke([side - 5, hy - 6, side + 5, hy - 6], trim, 1.5);
        c.restore();
      }
      if (details.includes("buttons") || collar === "lapel") {
        const u = hx + waist * 0.5;
        stroke([nx + 5, ny + 9, u, hy - 1], shade + "84", 0.51);
        stroke(
          [
            hx + waist,
            hy - 2,
            hemX + widen,
            hemY + lift - 1,
            hemX + 3,
            hemY + 1,
          ],
          highlight + "7f",
          0.65,
        );
      }
      if (details.includes("scarf")) {
        const root = nx - 4 * nearSide;
        const a = motion.clip(play.tail * dir, -1, 1),
          b = motion.clip(play.tip * dir, -1, 1);
        // Project a loose two-segment strip, keeping it pinned to the neck.
        const mid = root - 13 * nearSide + 9 * a,
          end = mid - 10 * nearSide + 14 * b;
        const drop = ny + 7 + 7 * (1 - nearSide) - play.tail * 5;
        const bottom =
          drop +
          7 +
          5 * (1 - nearSide) +
          play.tip * 12 +
          sin(clock * 3 + seed) * 1.5;
        const strip = new Path2D();
        strip.moveTo(root, ny);
        strip.quadraticCurveTo(mid, drop - 4, end, bottom);
        strip.lineTo(end + 4, bottom + 4);
        strip.lineTo(end - 1, bottom + 8);
        strip.quadraticCurveTo(mid, drop + 4, root + 1, ny + 6);
        strip.closePath();
        shape(strip, trim);
      }
      if (details.includes("buttons"))
        for (let k = 0; k < 3; k++)
          oval(hx + 4, hy - 6 - 4 * k, 1, 1, trim, 0.3);
      if (details.includes("harness"))
        for (let k of [-1, 1])
          stroke([nx + k * 9, ny + 3, hx - k * 9, hy], trim, 2.8);
      if (details.includes("floral"))
        for (let k = 0; k < 13; k++) {
          const u =
              hemX - hem + 4 + motion.random(k) * Math.max(1, hem * 2 - 8),
            v =
              hemY + ((u - hemX) / hem) * lift - 2 - motion.random(k + 28) * 11;
          for (let j = 0; j < 4; j++)
            oval(u + sin((j * PI) / 2), v + cos((j * PI) / 2), 0.6, 0.6, base);
        }
    }
    c.save();
    try {
      if (grid) {
        c.translate(c.canvas.width * 0.5, c.canvas.height * 0.8);
        c.scale(1 / grid, 1 / grid);
        c.imageSmoothingEnabled = false;
      } else {
        c.translate(x, y);
        c.scale(scale * dir, scale);
      }
      c.lineJoin = "round";
      if (options.shadow !== false) oval(0, -1, 20, 4, "#1c172844");
      for (const part of bones) limb(part.leg, false, false);
      limb(bones[0].arm, true, false);
      stroke([nx, ny - 9, nx, ny + 6], skin, Math.min(shoulder, 9));
      costume();
      c.save();
      c.translate(nx + play.eyes * dir * 1.2, ny - 0.8 + play.dip * 0.13);
      if (!drawHead && (faceFront ? dir < 0 : play.headDir !== dir))
        c.scale(-1, 1);
      c.rotate(
        0.044 * breathing +
          play.nod +
          (options.tilt || 0) +
          nod * (faceFront ? 0.2 : 0.67),
      );
      if (drawHead) drawHead(c, scope);
      else if (face?.naturalWidth) {
        const h = headHeight * (faceFront ? d.frontScale || 1 : 1);
        const width = (face.naturalWidth / face.naturalHeight) * h;
        const anchorAt = faceFront ? d.frontAnchor || [0.5, 0.925] : anchor;
        const xx = -anchorAt[0] * width,
          yy = -anchorAt[1] * h;
        c.drawImage(face, xx, yy, width, h);
        const marks = faceFront ? d.frontFace : d.face;
        const eyes = faceFront ? marks?.eyes : marks?.eyes || d.lids;
        if (eyes)
          for (const [u, v, r, tone, angle = 0] of eyes) {
            c.save();
            c.translate(xx + u * width, yy + v * h);
            c.rotate(angle);
            const R = width * r;
            const close = play.blink;
            if (close > 0.06) {
              c.globalAlpha = motion.clip(close * 1.6);
              oval(
                0,
                -R * 0.46 * (1 - close),
                R * 1.05,
                R * (0.26 + 0.34 * close),
                tone,
              );
              const lid = new Path2D();
              lid.moveTo(-R, 0);
              lid.quadraticCurveTo(
                0,
                R * (play.excitement > 0.2 ? -0.52 : 0.5),
                R,
                0,
              );
              shape(lid, null, Math.max(0.42, R * 0.2));
            }
            if (marks?.brow) {
              const k = play.excitement;
              c.globalAlpha = 0.8;
              const y = -R * (1.24 + 0.5 * k);
              stroke(
                [-R, y, R * 0.45, y + R * (0.14 - 0.65 * k)],
                marks.brow,
                R * 0.21,
              );
            }
            c.restore();
          }
        if (marks?.mouth) {
          const [u, v, r, color, angle = 0] = marks.mouth;
          const R = width * r;
          c.save();
          c.translate(xx + width * u, yy + h * v);
          c.rotate(angle);
          const mouth = new Path2D(),
            smile = play.excitement * 0.76 * R,
            open = R * play.jaw;
          mouth.moveTo(-R, -smile * 0.5);
          mouth.quadraticCurveTo(0, smile - open * 0.6, R, -smile * 0.5);
          mouth.quadraticCurveTo(0, smile + open * 1.45, -R, -smile * 0.5);
          mouth.closePath();
          shape(mouth, color, 0);
          stroke(
            [-R, -smile * 0.5, 0, smile * 0.3 + open * 0.42, R, -smile * 0.5],
            color,
            R * 0.13,
          );
          if (open > R * 0.56)
            oval(
              0,
              smile * 0.24 + open * 0.43,
              R * 0.38,
              open * 0.12,
              "#f39881",
            );
          c.restore();
        }
        if (marks?.glint) {
          const [u, v, r, color] = marks.glint;
          const R = width * r;
          oval(
            xx + width * u + play.eyes * dir * R * 0.21,
            yy + h * v,
            R * (1 + play.jaw * 0.55),
            R * (1 - 0.76 * play.blink),
            color,
          );
        }
        if (options.faceDetail)
          options.faceDetail(c, {
            ...scope,
            xx,
            yy,
            width,
            headHeight: h,
            front: !!faceFront,
          });
      }
      c.restore();
      limb(bones[1].arm, true, true);
    } finally {
      c.restore();
    }
    if (grid) {
      const el = c.canvas;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      ctx.drawImage(
        el,
        -el.width * 0.5 * grid * scale,
        -el.height * 0.8 * grid * scale,
        el.width * grid * scale,
        el.height * grid * scale,
      );
      ctx.restore();
    }
    if (options.carry)
      motion.place(ctx, pose.hand, options.angle || 0, options.carry, scale);
    return { ...pose, acting: play };
  }
  return {
    paint,
    reset(id) {
      if (id === undefined) supports.clear();
      else supports.delete(id);
      dynamics.reset(id);
    },
  };
}
