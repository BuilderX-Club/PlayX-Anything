// A level can define viability through its own solver. Undo boundaries stay in the game.
export function rewindCost<T>(
  history: readonly T[],
  current: T,
  canFinish: (s: T) => boolean,
) {
  if (canFinish(current)) return 0;
  for (let i = history.length - 1; i >= 0; i--)
    if (canFinish(history[i])) return history.length - i;
  return null;
}
export function rank(
  steps: number,
  target: number,
  bonus: boolean,
  assisted: boolean,
) {
  return 1 + Number(bonus) + Number(bonus && steps <= target && !assisted);
}
export function recordRun(
  previous: { best: number; stars: number },
  steps: number,
  stars: number,
) {
  return {
    best: previous.best ? Math.min(previous.best, steps) : steps,
    stars: Math.max(stars, previous.stars),
  };
}

// Explanations and recovery advice do not reveal a move. Only a requested
// solution or a confirmed rescue consumes eligibility under this policy.
export function guidance(
  previous: "none" | "clue" | "solution" | "offer",
  deadEnd: boolean,
) {
  if (deadEnd) return previous === "offer" ? "rescue" : "offer";
  return previous === "clue" ? "solution" : "clue";
}
export function hintCost(action: ReturnType<typeof guidance>) {
  return action === "solution" || action === "rescue";
}
export function freshClue(current: string, candidates: string[]) {
  const normalize = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
  return (
    candidates.find(
      (c) => normalize(c) && normalize(c) !== normalize(current),
    ) ?? null
  );
}
