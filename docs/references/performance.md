# Performance notes

`node evals/perf.mjs` (`npm run perf`) measures the compile, layout, runtime and
CLI paths with medians and min–max ranges. Run it from the repository root and
run the same script on both revisions to compare; the machine load matters, so
alternate the two sides and report ranges.

## Measured on Windows / Node 24.20 / 4 logical cores

Interleaved A/B runs (5 rounds, alternating order, median of all iterations; the
machine had roughly 50% external load, so absolute numbers drift, ratios hold):

| workload | baseline `97ed446` | after | speedup |
|---|---|---|---|
| `compile(field)` full (3 art directions) | 1062 ms | 21.8 ms | 48.7x |
| `compile(tide, review)` | 30.9 ms | 3.2 ms | 9.6x |
| `layout(field scene)` | 44.0 ms | 3.1 ms | 14.0x |
| `createWorld(field scene)` | 45.3 ms | 4.0 ms | 11.3x |
| `world tick x3000` (field, active input) | 63.3 ms | 30.0 ms | 2.1x |

## What changed

- `compile()`/`verifyDesign()` used to build full geometry for every model and
  every look and throw it away. Validation now runs without emitting vertex
  buffers (`forms.js` `validateForm`), reuses geometry across looks by a content
  signature, caches scene-object forms, and clones only what `resolve()` edits.
- `layout()` uses bucketed collision lookup, flat CSR adjacency, an `Int32Array`
  BFS queue, a small flow-field cache, and ring search for `closest()`.
- Runtime `player/enemies/missions` hoist per-tick values, skip idle work, and
  avoid per-tick temporary arrays; deterministic replay traces stay identical.
- Generated game HTML grows by about 8% (`compile(field)`: 117,624 → 126,868
  bytes) because the validation helpers live in the same source modules. The
  arcade page embeds those games and grows from 7,868,703 to 7,923,647 bytes.

## Remaining limits

Node startup (180–300 ms), HTML/JS parsing (parse5 + acorn), DEFLATE and PNG
encoding bound the CLI, `inspect()` and sprite paths. Further options: a
conservative HTML scanner with parse5 fallback, native `node:zlib` (changes ZIP
bytes), content-hash caching of validation, and manual JSON assembly in
`studioBuild()`.
