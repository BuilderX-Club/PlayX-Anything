// Shared geometry, occlusion, navigation and event model. World length in m, time in s.
// Coordinate system: +Y is up. Horizontal positions are [x,z]. Spawn yaw 0 faces -Z.
import { V } from "./forms.js";
const { bound, sub, add, mul, dot, unit } = V;
export const STEP = 1 / 60;
export function facing(yaw, pitch = 0) {
  return [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  ];
}
export function castBox(origin, dir, { min, max }, limit = Infinity) {
  let start = 0,
    end = limit;
  for (let i = 0; i < 3; i++) {
    const d = dir[i];
    if (Math.abs(d) < 1e-9) {
      if (origin[i] < min[i] || origin[i] > max[i]) return Infinity;
      continue;
    }
    const a = (min[i] - origin[i]) / d,
      b = (max[i] - origin[i]) / d;
    start = Math.max(start, Math.min(a, b));
    end = Math.min(end, Math.max(a, b));
    if (start > end) return Infinity;
  }
  return start;
}
function castSphere(origin, dir, center, r) {
  const v = sub(center, origin),
    t = dot(v, dir),
    q = r * r - dot(v, v) + t * t;
  if (q < 0 || t + Math.sqrt(q) < 0) return Infinity;
  return Math.max(0, t - Math.sqrt(q));
}
const flatDistance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const xyz = ([x, z], y = 0) => [x, y, z];
const body = (point, r, h) => ({
  min: [point[0] - r, point[1], point[2] - r],
  max: [point[0] + r, point[1] + h, point[2] + r],
});
const overlap = (a, b) =>
  a.min.every((v, i) => v < b.max[i] - 1e-6 && a.max[i] > b.min[i] + 1e-6);
const ensure = (ok, msg) => {
  if (!ok) throw Error(msg);
};
function validXZ(a) {
  return Array.isArray(a) && a.length === 2 && a.every(Number.isFinite);
}
export function layout(scene) {
  const {
    size,
    objectives,
    objects = [],
    start,
    actors = {},
    points = [],
  } = scene;
  ensure(
    validXZ(size) && size.every((n) => n >= 6 && n <= 100),
    "Use a 6–100 m play area",
  );
  ensure(
    (scene.speed ?? 4.7) > 0 && (scene.speed ?? 4.7) <= 12,
    "Use speed in (0,12]",
  );
  ensure(
    (scene.cap ?? 6) >= 1 && (scene.cap ?? 6) <= 32,
    "Actor cap must be 1–32",
  );
  ensure((scene.time ?? 1) > 0, "Time limit must be positive");
  ensure(
    !scene.tool || ["pulse", "observe"].includes(scene.tool.mode || "pulse"),
    "Choose pulse or observe",
  );
  const [w, d] = size,
    step = 0.5,
    nx = Math.floor(w / step),
    nz = Math.floor(d / step);
  const boxes = objects.flatMap((o, index) => {
    if (!o.block) return [];
    const [x, y, z] = o.at,
      [sx, sy, sz] = o.block;
    ensure(
      [x, y, z, sx, sy, sz].every(Number.isFinite) && Math.min(sx, sy, sz) > 0,
      "Invalid collision dimensions",
    );
    return [
      {
        index,
        min: [x - sx / 2, y, z - sz / 2],
        max: [x + sx / 2, y + sy, z + sz / 2],
      },
    ];
  });
  const inside = ([x, z]) => Math.abs(x) < w / 2 && Math.abs(z) < d / 2;
  const free = (pos, r = 0.32, h = 1.75) =>
    Math.abs(pos[0]) + r <= w / 2 &&
    Math.abs(pos[2]) + r <= d / 2 &&
    !boxes.some((b) => overlap(body(pos, r, h), b));
  const wall = (o, v, max = Infinity) => {
    let best = Infinity;
    for (const b of boxes)
      best = Math.min(best, castBox(o, v, b, Math.min(best, max)));
    if (v[1] < 0 && o[1] >= 0) {
      const t = -o[1] / v[1];
      if (t <= max) best = Math.min(best, t);
    }
    return best;
  };
  const visible = (a, b) => {
    const v = sub(b, a);
    return wall(a, unit(v), Math.hypot(...v) - 0.001) === Infinity;
  };
  const pos = (i) => [
    ((i % nx) + 0.5) * step - w / 2,
    0,
    (Math.floor(i / nx) + 0.5) * step - d / 2,
  ];
  const index = ([x, , z]) =>
    bound(Math.floor((z + d / 2) / step), 0, nz - 1) * nx +
    bound(Math.floor((x + w / 2) / step), 0, nx - 1);
  const walk = Uint8Array.from({ length: nx * nz }, (_, i) =>
    Number(free(pos(i), 0.34)),
  );
  const closest = (p) => {
    const cell = index(p);
    if (walk[cell]) return cell;
    let best = -1,
      dist = Infinity;
    for (let i = 0; i < walk.length; i++)
      if (walk[i]) {
        const ds = flatDistance(pos(i), p);
        if (ds < dist) {
          dist = ds;
          best = i;
        }
      }
    return best;
  };
  const links = Array.from(walk, (pass, i) => {
    if (!pass) return [];
    return [i - nx, i + nx, i - 1, i + 1].filter(
      (j) =>
        walk[j] &&
        flatDistance(pos(i), pos(j)) < 0.51 &&
        free(mul(add(pos(i), pos(j)), 0.5), 0.34),
    );
  });
  function flow(target) {
    const goal = closest(target),
      queue = [goal],
      next = new Int32Array(walk.length).fill(-1);
    if (goal < 0) return next;
    next[goal] = goal;
    for (let i = 0; i < queue.length; i++)
      for (const j of links[queue[i]])
        if (next[j] === -1) {
          next[j] = queue[i];
          queue.push(j);
        }
    return next;
  }
  ensure(validXZ(start) && free(xyz(start)), "Start is blocked");
  ensure(
    objectives?.length > 0 && objectives.length <= 64,
    "Need 1–64 objectives",
  );
  const reach = flow(xyz(start));
  ensure(reach[index(xyz(start))] !== -1, "Start needs room for navigation");
  const seen = new Set(),
    kinds = ["hold", "reach", "scan", "score", "defend"];
  for (const o of objectives) {
    ensure(
      typeof o.id === "string" && o.id.length && !seen.has(o.id) && o.title,
      "Objective needs a unique id and title",
    );
    ensure(kinds.includes(o.kind), "Unsupported objective " + o.kind);
    ensure(
      (o.requires || []).every((id) => seen.has(id)),
      "Prerequisites must precede " + o.id,
    );
    seen.add(o.id);
    if (o.kind === "score") {
      ensure(
        scene.tool?.mode !== "observe",
        "An observation tool cannot complete a combat score",
      );
      ensure(Number.isInteger(o.count) && o.count > 0, "Score target required");
      continue;
    }
    ensure(validXZ(o.at) && inside(o.at), "Invalid location for " + o.id);
    const target = xyz(o.at, o.height ?? 1.2),
      radius = o.radius ?? (o.kind === "scan" ? 14 : 2);
    ensure(
      reach.some(
        (id, i) =>
          id >= 0 &&
          flatDistance(pos(i), target) <= radius &&
          visible(add(pos(i), [0, 1.5, 0]), target),
      ),
      "Unreachable objective " + o.id,
    );
    ensure((o.seconds ?? 1) > 0, "Invalid objective duration");
  }
  for (const pt of points)
    ensure(
      validXZ(pt) && free(xyz(pt)) && reach[closest(xyz(pt))] !== -1,
      "Blocked or disconnected spawn " + pt,
    );
  const names = [
    ...(scene.initial || []),
    ...objectives.flatMap((o) => o.wave || []),
  ];
  for (const name of names)
    ensure(Object.hasOwn(actors, name), "Missing actor " + name);
  if (names.length) ensure(points.length, "Need spawn points");
  let available = (scene.initial || []).length;
  for (const o of objectives) {
    if (o.kind === "score")
      ensure(o.count <= available, "Provide enough actors before " + o.id);
    available += (o.wave || []).length;
  }
  return {
    w,
    d,
    boxes,
    visible,
    wall,
    free,
    flow,
    pos,
    index,
    closest,
    reachable: reach.filter((x) => x >= 0).length,
  };
}
export function createWorld(scene) {
  const grid = layout(scene);
  const events = [];
  const emit = (type, data = {}) => events.push({ type, ...data });
  const kit = {
    mode: "pulse",
    capacity: 12,
    reserve: 72,
    interval: 0.17,
    power: 1,
    reload: 1.1,
    range: 38,
    recoil: 0.018,
    spread: 0.006,
    ...scene.tool,
  };
  const health = scene.health ?? 100;
  const s = { kit, grid, scene };
  ensure(
    Number.isInteger(kit.capacity) &&
      kit.capacity >= 1 &&
      kit.interval > 0 &&
      health > 0 &&
      kit.reload > 0 &&
      kit.reserve >= 0,
    "Check capacity, interval and health",
  );
  let rng, seq;
  function rand() {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  }
  function queue(names, delay = 0) {
    let at = Math.max(
      s.t + delay,
      (s.queue.at(-1)?.at ?? -1) + (scene.stagger ?? 0.7),
    );
    for (const name of names || []) {
      s.queue.push({ name, at });
      at += scene.stagger ?? 0.7;
    }
  }
  function spawn(first = false) {
    const req = s.queue[0];
    if (!req || req.at > s.t || s.actors.length >= (scene.cap ?? 6)) return;
    const def = scene.actors[req.name];
    const spots = scene.points
      .map((pt) => xyz(pt, def.fly ?? 0))
      .filter(
        (p) =>
          flatDistance(s.p, p) > (first ? 0.8 : 2.2) &&
          s.actors.every((e) => flatDistance(e.p, p) > 1),
      );
    if (!spots.length) return;
    const rating = (p) =>
      flatDistance(s.p, p) + (grid.visible(eye(), add(p, [0, 0.7, 0])) ? 0 : 7);
    const p = first ? spots[0] : spots.sort((a, b) => rating(b) - rating(a))[0];
    s.queue.shift();
    s.actors.push({
      id: ++seq,
      name: req.name,
      def,
      p,
      home: [...p],
      hp: def.health ?? 2,
      state: "patrol",
      wait: 0.8 + rand(),
      last: null,
      memory: 0,
      turn: rand() * 6.28,
      hit: 0,
      wind: 0,
      navTime: 0,
    });
    emit("arrive", { p });
  }
  function reset() {
    events.length = 0;
    rng = scene.seed ?? 1229;
    seq = 0;
    Object.assign(s, {
      p: xyz(scene.start),
      yaw: ((scene.yaw || 0) * Math.PI) / 180,
      pitch: 0,
      v: 0,
      ground: true,
      low: false,
      aim: 0,
      move: 0,
      step: 0,
      t: 0,
      timeLeft: scene.time ?? Infinity,
      actors: [],
      queue: [],
      status: "playing",
      hp: health,
      ammo: kit.capacity,
      reserve: kit.reserve,
      reload: 0,
      cool: 0,
      recovery: 0,
      kick: 0,
      shake: 0,
      flash: 0,
      focus: null,
      shots: 0,
      hits: 0,
      score: 0,
      objectives: scene.objectives.map((o) => ({
        ...o,
        done: false,
        progress: 0,
      })),
      orbs: [],
      decals: [],
      alert: 0,
    });
    queue(scene.initial, 0);
    for (let i = 0; i < (scene.initial?.length ?? 0); i++) {
      if (!s.queue[0]) break;
      s.queue[0].at = 0;
      spawn(true);
    }
    emit("reset");
  }
  function eye() {
    return add(s.p, [0, s.low ? 1 : 1.54, 0]);
  }
  function gaze() {
    return facing(s.yaw, s.pitch + s.kick);
  }
  const active = (o) =>
    !o.done &&
    (o.requires || []).every((id) =>
      s.objectives.some((a) => a.id === id && a.done),
    );
  function hitPlayer(amount, source) {
    if (s.hp <= 0) return;
    s.hp = Math.max(0, s.hp - amount);
    s.shake = 0.16;
    s.recovery = scene.recovery ?? 4;
    emit("hurt", { source });
  }
  function startReload() {
    if (!s.reload && s.ammo < kit.capacity && s.reserve > 0) {
      s.reload = kit.reload;
      emit("reload");
    }
  }
  function damage(e, p, strength, weak) {
    s.hits++;
    e.hp -= strength;
    e.hit = 0.12;
    e.last = [...s.p];
    e.memory = 4;
    emit("hit", { p, weak });
    if (e.hp <= 0) {
      s.score++;
      emit("down", { p });
      s.actors = s.actors.filter((a) => a !== e);
    }
  }
  function fire(close = false) {
    if (s.cool > 0 || (s.reload > 0 && !close)) return;
    if (!close && s.ammo === 0) {
      startReload();
      return;
    }
    const origin = eye();
    const spread = close ? 0 : kit.spread * (1 - 0.8 * s.aim) * (1 + s.move);
    const dir = facing(
      s.yaw + (rand() - 0.5) * spread,
      s.pitch + s.kick + (rand() - 0.5) * spread,
    );
    const max = close ? 1.7 : kit.range;
    s.shots++;
    s.cool = close ? 0.55 : kit.interval;
    if (!close) {
      s.ammo--;
      s.flash = 0.065;
      s.kick = Math.min(0.13, s.kick + kit.recoil * (1 - 0.45 * s.aim));
    }
    emit(close ? "swing" : "fire");
    for (const e of s.actors) {
      if (flatDistance(origin, e.p) < (kit.noise ?? 12)) {
        e.last = [...s.p];
        e.memory = 3;
      }
    }
    let dist = Math.min(grid.wall(origin, dir, max), max),
      enemy = null,
      weak = false;
    for (const e of s.actors) {
      const center = add(e.p, [0, e.def.center ?? 0.72, 0]);
      const base = castSphere(
        origin,
        dir,
        center,
        (e.def.radius ?? 0.49) + (close ? 0.18 : 0),
      );
      const spot = castSphere(
        origin,
        dir,
        add(center, [0, e.def.weakY ?? 0.53, 0]),
        e.def.weakRadius ?? 0.26,
      );
      if (Math.min(spot, base) < dist) {
        weak = spot <= base;
        enemy = e;
        dist = Math.min(spot, base);
      }
    }
    const p = add(origin, mul(dir, dist));
    if (enemy)
      damage(
        enemy,
        p,
        (close ? kit.power * 2 : kit.power) * (weak ? 1.8 : 1),
        weak,
      );
    else if (dist < max) {
      s.decals.push({ p: add(p, mul(dir, -0.025)), time: 3 });
      if (s.decals.length > 20) s.decals.shift();
      emit("impact", { p });
    }
  }
  function player(a, dt) {
    s.yaw += a.lookX || 0;
    s.pitch = bound(s.pitch + (a.lookY || 0), -1.42, 1.42);
    s.aim += (Number(!!a.aim && !s.reload) - s.aim) * Math.min(1, dt * 14);
    s.kick *= Math.exp(-dt * 10);
    s.shake = Math.max(0, s.shake - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.cool = Math.max(0, s.cool - dt);
    s.recovery = Math.max(0, s.recovery - dt);
    if (!s.recovery && s.hp > 0)
      s.hp = Math.min(health, s.hp + (scene.regen ?? 5) * dt);
    if (s.reload > 0) {
      s.reload = Math.max(0, s.reload - dt);
      if (!s.reload) {
        const n = Math.min(kit.capacity - s.ammo, s.reserve);
        s.ammo += n;
        s.reserve -= n;
        emit("loaded");
      }
    }
    if (a.reload) startReload();
    s.low = !!a.crouch || !grid.free(s.p);
    const h = s.low ? 1.15 : 1.75;
    const speed =
      (scene.speed ?? 4.7) * (s.low ? 0.47 : a.aim ? 0.6 : a.sprint ? 1.55 : 1);
    const wish = [a.right || 0, 0, a.forward || 0],
      len = Math.max(1, Math.hypot(...wish));
    const step = mul(
      add(
        mul(facing(s.yaw), wish[2]),
        mul(facing(s.yaw + Math.PI / 2), wish[0]),
      ),
      (dt * speed) / len,
    );
    const before = [...s.p];
    for (const i of [0, 2]) {
      const q = [...s.p];
      q[i] += step[i];
      if (grid.free(q, 0.32, h)) s.p = q;
    }
    s.move = flatDistance(before, s.p) / (speed * dt);
    s.step += flatDistance(before, s.p) * 2.75;
    if (a.jump && s.ground && !s.low) {
      s.v = 6.1;
      s.ground = false;
      emit("jump");
    }
    s.v -= 18 * dt;
    const q = add(s.p, [0, s.v * dt, 0]);
    if (q[1] <= 0) {
      q[1] = 0;
      s.v = 0;
      s.ground = true;
    }
    if (!grid.free(q, 0.32, h)) {
      if (s.v < 0) s.ground = true;
      s.v = 0;
    } else {
      s.p = q;
      if (q[1] > 0.001) s.ground = false;
    }
    if (kit.mode !== "observe") {
      if (a.melee) fire(true);
      else if (a.fire) fire();
      if (!s.ammo && !s.cool) startReload();
    }
  }
  function enemies(dt) {
    let attacks = s.actors.filter((e) => e.wind > 0).length;
    for (const e of s.actors) {
      const def = e.def;
      e.hit = Math.max(0, e.hit - dt);
      e.wait -= dt;
      e.memory -= dt;
      if (def.passive) continue;
      const center = add(e.p, [0, def.center ?? 0.72, 0]);
      const dist = flatDistance(center, s.p);
      const cone = Math.cos(((def.fieldOfView ?? 360) * Math.PI) / 360);
      const inSight =
        (Math.sin(e.turn) * (s.p[0] - e.p[0]) +
          Math.cos(e.turn) * (s.p[2] - e.p[2])) /
          Math.max(0.001, dist) >=
        cone;
      const sees =
        (inSight || dist < 1.5) &&
        dist < (def.sight ?? 15) &&
        grid.visible(center, eye());
      if (sees) {
        e.last = [...s.p];
        e.memory = 4;
        for (const ally of s.actors)
          if (ally.memory <= 0 && flatDistance(e.p, ally.p) < 6) {
            ally.memory = 2;
            ally.last = [...s.p];
          }
      }
      const range = def.range ?? 7;
      if (e.wind > 0) {
        e.wind = Math.max(0, e.wind - dt);
        if (!e.wind) {
          e.wait = def.delay ?? 2;
          if (range <= 2) {
            if (sees && dist < range + 0.25) hitPlayer(def.power ?? 8, e.p);
          } else {
            s.orbs.push({
              p: center,
              dir: e.shotDir,
              ttl: 3,
              speed: def.shotSpeed ?? 8,
              power: def.power ?? 9,
            });
            emit("incoming", { p: center });
          }
        }
        continue;
      }
      if (sees && dist <= range) {
        e.state = "engage";
        e.turn = Math.atan2(s.p[0] - e.p[0], s.p[2] - e.p[2]);
        if (e.wait <= 0 && attacks < (scene.attackers ?? 2)) {
          e.wind = def.tell ?? 0.62;
          e.shotDir = unit(sub(eye(), center));
          attacks++;
          emit("warning", { p: center });
        }
        continue;
      }
      e.state = sees ? "pursue" : e.memory > 0 ? "search" : "patrol";
      let dest = e.memory > 0 && e.last ? e.last : e.home;
      if (e.state === "patrol" && flatDistance(e.home, e.p) < 3) {
        const walk = s.t * 0.57 + e.id;
        dest = add(e.home, [Math.cos(walk) * 1.7, 0, Math.sin(walk) * 1.7]);
      }
      e.navTime -= dt;
      if (e.navTime <= 0) {
        e.navTime = 0.36 + rand() * 0.18;
        const field = grid.flow(dest),
          id = field[grid.closest(e.p)];
        e.path = id >= 0 ? grid.pos(id) : null;
      }
      if (
        e.path &&
        (!grid.visible(center, add(dest, [0, 0.72, 0])) || !def.fly) &&
        flatDistance(e.p, dest) > 0.75
      )
        dest = e.path;
      const delta = sub(dest, e.p);
      delta[1] = 0;
      if (Math.hypot(...delta) < 0.08) continue;
      const next = add(
        e.p,
        mul(
          unit(delta),
          dt * (def.speed ?? 1.65) * (e.state === "patrol" ? 0.38 : 1),
        ),
      );
      if (
        grid.free(next, 0.29, def.fly ? 0.7 : 1.3) &&
        flatDistance(next, s.p) > 0.77 &&
        s.actors.every((o) => o === e || flatDistance(next, o.p) > 0.77)
      ) {
        e.p = next;
        e.turn = Math.atan2(delta[0], delta[2]);
      }
    }
    s.orbs = s.orbs.filter((o) => {
      o.ttl -= dt;
      const travel = o.speed * dt;
      const hit = castSphere(o.p, o.dir, add(eye(), [0, -0.22, 0]), 0.48),
        block = grid.wall(o.p, o.dir, travel);
      if (hit <= travel && hit < block) {
        hitPlayer(o.power, o.p);
        return false;
      }
      if (block <= travel || o.ttl <= 0) return false;
      o.p = add(o.p, mul(o.dir, travel));
      return true;
    });
  }
  function missions(a, dt) {
    s.focus = null;
    let best = -2;
    for (const o of s.objectives) {
      if (!active(o) || o.kind === "score") continue;
      const point = xyz(o.at, o.height ?? 1.2),
        v = sub(point, eye());
      const aim = dot(unit(v), gaze()),
        r = flatDistance(s.p, point);
      o.near =
        r <= (o.radius ?? (o.kind === "scan" ? 14 : 2)) &&
        grid.visible(eye(), point);
      if (
        o.near &&
        aim > (o.kind === "scan" ? (o.accuracy ?? 0.96) : 0.38) &&
        aim > best &&
        ["scan", "hold"].includes(o.kind)
      ) {
        s.focus = o;
        best = aim;
      }
    }
    for (const o of s.objectives) {
      if (!active(o)) continue;
      let ok = false;
      if (o.kind === "score") o.progress = Math.min(1, s.score / o.count);
      else if (o.kind === "reach") o.progress = o.near ? 1 : 0;
      else {
        if (o.kind === "defend")
          ok =
            o.near &&
            !s.actors.some(
              (e) => flatDistance(e.p, xyz(o.at)) < (o.clearRadius ?? 1.4),
            );
        else
          ok = s.focus === o && (o.kind === "scan" ? a.fire || a.use : a.use);
        o.progress = bound(
          o.progress + ((ok ? 1 : -(o.decay ?? 0.45)) * dt) / (o.seconds ?? 1),
          0,
          1,
        );
      }
      if (o.progress >= 1 - 1e-7) {
        o.progress = 1;
        o.done = true;
        queue(o.wave, o.delay ?? 0.7);
        if (o.resupply) s.reserve += o.resupply;
        emit("complete", { id: o.id, title: o.title });
      }
    }
  }
  function tick(a = {}) {
    if (s.status !== "playing") return;
    s.t += STEP;
    s.timeLeft -= STEP;
    spawn();
    player(a, STEP);
    enemies(STEP);
    missions(a, STEP);
    for (const d of s.decals) d.time -= STEP;
    s.decals = s.decals.filter((d) => d.time > 0);
    if (s.hp <= 0 || s.timeLeft <= 0) s.status = "lost";
    else if (s.objectives.every((o) => o.done)) s.status = "won";
    if (s.status !== "playing") emit(s.status);
  }
  reset();
  return { s, tick, eye, gaze, active, reset, drain: () => events.splice(0) };
}
