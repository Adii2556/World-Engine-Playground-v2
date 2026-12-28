# Verification

## Milestone 16 final overhaul

The final `overhaul/physical-energy` regression was verified on Windows x64, Intel Core i5-13420H, Node 24.22.1 and Chrome 159.0.8154.113. The production build emitted a self-contained **570,141-byte** HTML file (188.42 kB gzip), up 14.4% from the 498,255-byte M0 build.

| Check | Result | Evidence |
|---|---:|---|
| Full Vitest regression | 325 passed, 25 files | All existing suites and 26 new final regression cases |
| Final conservation/precision/extreme-input suite | 26 passed | Combined cast/handoff and upkeep accounting, permanent mass, high-balance and rate-window precision, structural balance, rejected extremes, all nine scenario round trips |
| Production Playwright suite | 30 passed | Existing workflows, Load Spell, old and current saves, load control configuration, estimate and live work receipts |
| Type-checked offline build | Passed | `npm run build` |
| Benchmark and balance references | Passed | `npm run benchmark`, [benchmark.json](benchmark.json) |

### M0 versus M16 performance

These are the same six warmed workloads and recorded M0 baseline in [implementation progress](implementation-progress.md#milestone-0-baseline). Both executions used the same model of CPU, Node and Chromium versions. The browser timing uses a 1440 × 900 viewport at pixel ratio one and synchronous pixel readback. Lower timing is faster.

| Workload | M0 median / p95 (ms) | M16 median / p95 (ms) | Median change |
|---|---:|---:|---:|
| Parse Thermal exchange | 0.0164 / 0.0422 | 0.0089 / 0.0252 | −46% |
| Compile Thermal exchange | 0.0371 / 0.0548 | 0.0180 / 0.0467 | −52% |
| Clone and run Thermal exchange | 0.0816 / 0.1751 | 0.0779 / 0.1826 | −5% |
| Four concurrent mass surveys | 0.3631 / 0.6441 | 0.4281 / 0.8982 | +18% |
| Redraw 4 entities | 2.3 / 3.4 | 2.0 / 3.1 | −13% |
| Redraw 64 entities | 7.8 / 12.6 | 4.4 / 7.3 | −44% |

Most median timings decreased. The four concurrent surveys took 18% longer at the median and 39% longer at p95. Interpreter p95 increased about 4%. These are single-run measurements with the full physical and information accounting enabled in M16. Timing fluctuations and individual subsystem contributions have not been isolated. Physical mobile devices, other browser engines and dense moving/impact-heavy scenes remain unmeasured.

### Energy balance references

The M0 reference Fire cases were rerun in fresh default laboratories with the current quote and debit path. Prices are total operation fees in ME. Work values are the delivered physical/fictional components in joules.

| Case | M0 fee (ME) | M16 fee (ME) | M16 result |
|---|---:|---:|---|
| Fire radius 0.2 m, then velocity 20 m/s | 2.1870 | 2.4771 | 2,513.274 J phenomenon + 20 J kinetic + 2 J momentum |
| Fire radius 0.2 m, velocity 20 m/s at creation | 1.6535 | 2.0821 | Same work, one fewer cast |
| Fire radius 2 m, velocity 200 m/s | 1.6535 | 52.2445 | 251,327.412 J phenomenon + 2,000 J kinetic + 20 J momentum |
| Explicit default 600 °C, radius 0.2 m, velocity 20 m/s | 1.7035 | 2.0821 | Same delivered work and fee as the equivalent default |
| Fire requested at 20 billion °C | 1.7035 | 0 (rejected) | Temperature outside model domain; no debit |

Wood and Iron retain their design calibration targets at full efficiency. The observed total includes a 0.176 ME `Observe.Material` lookup, plus a separate creation operation with ordinary overhead.

| Reference | Mass (kg) | Materialization (ME) | Create fee (ME) | Total cast with lookup (ME) | Upkeep (ME/s) |
|---|---:|---:|---:|---:|---:|
| Wood | 0.480 | 10 | 11.60 | 11.776 | 0.05 |
| Iron | 1.574 | 60 | 61.60 | 61.776 | 0.50 |

One Wood and one Iron reference require 33 ME per world minute at full efficiency, before recovery. An ordinary 200 ME mage can fund both creation calls in one default output window; repeated production, long upkeep and reduced efficiency increase pressure on the output and usable balance. Reconstructed matter retains the lower permanent assembly coefficient while consuming verified compatible stock. The 5,000 J/ME conversion, materialization targets, thermal calibration, recovery profiles and stability thresholds were retained after these checks.

Explicit supported structural loads are now priced using fictional load control work of 0.1 J per applied N, configurable under `cost.loadJPerN`. The original setup fee for the same one-cycle ground-sample load was force-independent (0.445 ME at the reference settings). The calibration keeps small specimen experiments inexpensive and prevents arbitrarily large static control from sharing that price. Receipts from a default mage at full efficiency, excluding the separate target lookup, are shown below.

| Applied force (N) | Load work (J) | Required ME | Paid ME | Result |
|---|---:|---:|---:|---|
| 100 | 10 | 0.447 | 0.447 | Completed |
| 10,000 | 1,000 | 0.645 | 0.645 | Completed |
| 1,000,000 | 100,000 | 20.445 | 20.445 | Completed |
| 10,000,000 | 1,000,000 | 200.445 | 0 | Rejected by usable balance/output constraints |

The final conservation cases reconcile the combined balance decrease with casting fees, transfer loss and all three upkeep ledgers. Compensated balances and input/output meters retain sub-ULP debits and deliveries across save/reload, including near large protected reserves and output limits. Unrepresentable value/rate changes are rejected within the participating operation's control domain. Permanent mass, physical work and unsupported extreme spells are checked separately. Simulated prices remain tunable gameplay calibration rather than universal physical laws.

## Original V2 historical verification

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

### Original V2 benchmarks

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

Run `npm test`, `npm run build`, `npm run test:browser`, then `npm run benchmark`. Browser setup is in the [launch guide](../README.md). The latest full-precision timings, balance experiments and UTC timestamp are in [benchmark.json](benchmark.json); the historical timing table above is retained for comparison.
