import {
  Journey,
  walkTicks,
  bloomTicks,
} from "../examples/canopy-lock/garden/rules";

const colors = [0, 1, 2, 3];
const full = 0b1111;
const limit = 420;

function check(j: Journey, mask: number) {
  if (
    j.visited !== mask ||
    j.count !== colors.filter((i) => mask & (1 << i)).length ||
    j.complete !== (mask === full) ||
    !Number.isFinite(j.progress) ||
    j.progress < 0 ||
    j.progress > 1
  )
    throw Error("Inconsistent garden visit, completion or progress");
}

function rest(j: Journey, mask: number, color: number) {
  check(j, mask);
  if (
    j.phase !== "rest" ||
    j.target !== color ||
    j.current !== color ||
    j.pending !== null ||
    j.progress !== 1
  )
    throw Error("Garden failed to settle on selected color");
}

// A change in current, not a tap, records an arrival. Check every intervening tick.
function travel(j: Journey, next: number) {
  const from = j.current,
    previous = j.visited;
  j.select(next);
  check(j, previous);
  if (j.phase !== "walk" || j.progress !== 0)
    throw Error("First frame must begin a fresh walk");
  let steps = 0;
  while (steps < walkTicks + bloomTicks && steps < limit) {
    j.step();
    steps++;
    if (steps < walkTicks + bloomTicks) {
      const expectedPhase = steps < walkTicks ? "walk" : "bloom";
      if (
        j.phase !== expectedPhase ||
        j.current !== from ||
        j.target !== next ||
        j.progress !== steps / (walkTicks + bloomTicks)
      )
        throw Error("Color visit recorded too early or wrong transition phase");
    }
    check(j, previous | (1 << j.current));
  }
  rest(j, previous | (1 << next), next);
  if (steps === 0 || steps >= limit)
    throw Error("Garden transition outside tested duration");
  return steps;
}

export function journeyTest() {
  const times = new Map<string, number>();
  const orders: number[][] = [];
  for (const a of colors.slice(1)) {
    for (const b of colors.slice(1).filter((i) => i !== a)) {
      const c = colors.find((i) => i !== 0 && i !== a && i !== b)!;
      const j = new Journey();
      rest(j, 1, 0);
      const route = [a, b, c, 0, b]; // Two more choices after seeing all colors.
      for (const to of route) {
        const key = j.current + "→" + to;
        times.set(key, travel(j, to));
        const mask = j.visited;
        for (let n = 0; n < 3; n++) {
          j.select(to);
          j.step();
          rest(j, mask, to);
        }
        if (to === c && !j.complete) throw Error("Missing last color");
      }
      rest(j, full, b);
      orders.push([0, a, b, c]);
    }
  }
  const j = new Journey();
  for (let n = 0; n < 600; n++) {
    j.step();
    rest(j, 1, 0);
  }
  j.select(1);
  j.step();
  j.select(2);
  j.select(1); // tapping the active destination withdraws the queued change
  if (j.pending !== null || j.elapsed !== 1)
    throw Error(
      "Reselecting the destination should clear the queue without restarting",
    );
  j.select(2);
  for (let n = 1; n < walkTicks; n++) {
    j.step();
    check(j, 1);
  }
  j.select(3);
  check(j, 1);
  const arrivals = [0];
  let steps = walkTicks;
  while (j.phase !== "rest" && steps < limit * 2) {
    j.step();
    steps++;
    if (j.current !== arrivals[arrivals.length - 1]) arrivals.push(j.current);
    check(
      j,
      arrivals.reduce((mask, i) => mask | (1 << i), 0),
    );
  }
  rest(j, 0b1011, 3);
  if (arrivals.join() !== "0,1,3")
    throw Error(
      "Queued choice should retain only the last distinct destination",
    );
  j.select(2);
  j.step();
  j.select(1);
  j.reset();
  for (let n = 0; n < limit; n++) {
    j.step();
    rest(j, 1, 0);
  }
  return {
    orders,
    times: Object.fromEntries(times),
    queuedArrivals: arrivals,
    walkTicks,
    bloomTicks,
    idleSteps: 600,
    resetSteps: limit,
    continuedChoices: 2,
  };
}
