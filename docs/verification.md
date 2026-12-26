# Verification

The production build passed TypeScript checking and emitted a standalone 498,255-byte HTML file (165.04 kB gzipped as reported by Vite). Playwright opened the built file from disk. The offline case disabled networking and observed zero HTTP or HTTPS requests.

| Test group | Passed | Coverage |
|---|---:|---|
| Original language | 18 | Syntax, types, scopes, native arguments, immutable bindings, source diagnostics |
| Collections and math | 18 | All nine functions, named arguments, bounds and domain errors, nested lists and loops, filtering with paid observations, catch unwinding, shadowed helper names and bound-stop return handling |
| Original runtime, energy, special and invariants | 19 | Core operations, blueprints, identity, binding, conservation, output windows, concurrent destruction, recovery, spatial and temporal effects |
| Laboratory | 7 | Force and mass, commit-time discovery, transfer reconciliation, v2 defaults, tier boundaries, cumulative ledgers after log eviction and captured executor context |
| Library and starting worlds | 22 | All 20 example outcomes, nine starting scenarios and complexity profiles |
| Production browser | 11 | All seven original cases plus material creation/discovery/reload, structured law editing, overlapping casts and focus, resource exhaustion with retained effects, movement trails and reset |

The original 18 spells retained their expected outcomes, including the examples designed to fail or withdraw. The separately executed DesignArena engine suite passed 20/20 before changes.

## Benchmarks

Windows x64, Intel Core i5-13420H, Node 24.22.1 and headless Chrome 159.0.8154.113. Each engine workload warmed up first. Parser, compiler and Thermal exchange execution used batches of ten. The concurrent workload used batches of three. Its four machines ran the Mass survey against one four-entity world, interleaved one instruction at a time.

| Workload | Samples | Median | p95 |
|---|---:|---:|---:|
| Tokenize and parse Thermal exchange | 150 | 0.009 ms | 0.021 ms |
| Compile Thermal exchange | 150 | 0.016 ms | 0.045 ms |
| Clone world and run compiled Thermal exchange | 150 | 0.040 ms | 0.075 ms |
| Four concurrent mass surveys, including one world clone | 100 | 0.142 ms | 0.469 ms |
| Redraw four entities with pixel readback | 60 | 2.1 ms | 2.6 ms |
| Redraw 64 entities with pixel readback | 60 | 5.1 ms | 8.0 ms |

The canvas workload toggled the production grid at 1440 × 900 with pixel ratio one and forced synchronous pixel readback. It used stationary entities. Browser tests separately verified drawing a trail after movement and clearing it on reset. Timings describe this machine and run. Coverage includes a 390-pixel browser viewport. Other browser engines, physical phones and larger moving scenes remain unmeasured.

## Reproduce

Run `npm test`, `npm run build`, `npm run test:browser`, then `npm run benchmark`. Browser setup is in the [launch guide](../README.md). Full-precision timings and the UTC timestamp are in [benchmark.json](benchmark.json).
