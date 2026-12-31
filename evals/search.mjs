// Keep fast-check in development. The result includes the replay path and the
// shrunk input. An exception is a broken experiment, never a design verdict.
import * as fc from "fast-check";
export async function search(
  actions,
  run,
  holds,
  { seed = 12301, numRuns = 600, maxLength = 26 } = {},
) {
  let result;
  await fc.assert(
    fc.asyncProperty(fc.array(actions, { maxLength }), async (sequence) => {
      const observed = await run(sequence);
      return holds(observed);
    }),
    {
      seed,
      numRuns,
      noDefaultPlugins: true,
      plugins: [
        () => ({
          onAllRunsComplete: (r) => {
            result = r;
          },
        }),
      ],
    },
  );
  if (
    !result ||
    result.interrupted ||
    (result.failed && !result.counterexample)
  )
    throw Error("Incomplete policy search");
  const sequence = result.counterexample?.[0];
  const outcome = sequence ? await run(sequence) : null;
  if (sequence && holds(outcome) !== false)
    throw Error("Counterexample did not reproduce");
  return {
    status: sequence ? "counterexample" : "not-found",
    seed: result.seed,
    path: result.counterexamplePath,
    runs: result.numRuns,
    shrinks: result.numShrinks,
    sequence,
    outcome,
  };
}
export async function restrictedTravel(travelRoute, sitesCount) {
  return search(
    fc.integer({ min: 0, max: sitesCount - 1 }),
    travelRoute,
    (o) => o.colours < sitesCount,
  );
}
