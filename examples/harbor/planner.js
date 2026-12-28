// Original, fictional itinerary planner. The boarding cutoff is inclusive.
export const legs = [
  { place: "Glass Bay", minutes: 4, extra: 4, sights: 2 },
  { place: "Sunset Key", minutes: 4, extra: 8, sights: 5 },
  { place: "Cape Iris", minutes: 4, extra: 6, sights: 4 },
  { place: "North Pier", minutes: 4, extra: 3, sights: 1 },
];
export const deadline = 30;
export function schedule(detours) {
  let elapsed = 0,
    sights = 0;
  for (const [i, scenic] of detours.entries()) {
    elapsed += legs[i].minutes + (scenic ? legs[i].extra : 0);
    sights += scenic ? legs[i].sights : 0;
  }
  return { elapsed, sights, onTime: elapsed <= deadline };
}
