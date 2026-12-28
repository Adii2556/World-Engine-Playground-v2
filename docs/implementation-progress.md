# Physical energy overhaul · developer checkpoint

**Milestone 16 complete on `overhaul/physical-energy`.** Compensated accounting now retains balance and rate-meter rounding residuals across casts, transfers, recovery, upkeep and save/reload. Huge reserves and meter values retain usable headroom within numeric precision; unrepresentable aggregate rates fail independently. Explicit structural loads pay a configurable 0.1 J/N default control component. Wood and Iron reference targets remain unchanged. The full regression passed 325 unit tests (26 final cases), 30 browser tests and the type-checked production build. All six M0 timing workloads and reference balance experiments ran; the [final verification and comparison](verification.md#milestone-16-final-overhaul) documents the measurements and remaining unsupported cases. M0–M16 are complete.

**Milestone 15 complete on `overhaul/physical-energy`.** The inspector shows physical work components, casting fees, condition and ongoing supplier requests. The settings dialog exposes labeled material and spacetime pricing, and the player-facing guides describe the verified behavior. Legacy workspace snapshots, scenario files and blueprints migrate through existing validation, and reset restores the captured scenario rules. Modern supplied effects and their paid ledgers survive export and reimport. The implementation checkpoint `9a55127` passed the 103-case targeted unit regression, 11 targeted browser cases, all 299 unit tests, all 28 browser tests and the production build. Resume at Milestone 16.

**Milestone 14 complete on `overhaul/physical-energy`.** Configurable spatial and temporal work enters the existing physical quotes. Persistent effects record their supplier and delivered power, compete in the shared world-clock budget and expire independently on shortage. Restoration preserves live energy, world time and obligations, while recovery and growth are capped at the normal local rate. The isolated staged checkpoint passed all 287 unit tests, all 25 browser tests and the production build. The targeted mechanics regression passed 163 tests. The [spacetime supply model](architecture.md#spatial-and-temporal-supply) records the defaults and behavior. Resume at Milestone 15.

**Milestone 13 complete on `overhaul/physical-energy`.** Observation costs now use information depth, access, scope, filtering and result counts. Complexity and precision derive from the resolved task, active obligations and independent channels. Rehearsals stop at undiscovered material observations until live discovery. All 276 unit tests, 24 browser tests and the production build passed. Resume at Milestone 14.

**Milestone 12 complete on `overhaul/physical-energy`.** Explicit biological incorporation discards temporary kilograms and accepts only verified compatible permanent intake. Living-mass growth cannot bypass that boundary through direct edits or temporal regrowth. Physical blueprint copies are temporary, supplied projections, and external impacts retain their effects after dematerialization. All 265 unit tests, 23 browser tests and the production build passed.

**Milestone 11 complete on `overhaul/physical-energy`.** Mastery-gated internal structural control uses paid setup, diminishing returns and independently metered ongoing supply. Shortages remove the extra effect without repairing condition. All 253 unit tests and 22 browser tests passed, as did the production build. Developer-only decisions are in [PROGRESS.md](../PROGRESS.md).

**Milestone 10 complete on `overhaul/physical-energy`.** Swept classical-solid contacts transfer normal momentum, estimate compression damage, split stabilization billing at failure and remember active pairs across save/load. All 241 unit tests and 21 browser tests passed, as did the production build. Current scope and limitations are in [PROGRESS.md](../PROGRESS.md).

**Milestone 9 complete on `overhaul/physical-energy`.** Supported loads use mode-specific strength, local cross-sections, bending leverage, material origin and saved condition. The [matched-load experiment](language.md#structural-load-tests) compares temporary and reconstructed Ground under the same 85 N load.

**Verification.** The isolated staged checkpoint passed all 231 unit tests (including 13 structural tests), all 20 browser tests and the type-checked production build. The matched-load regression checks dematerialization, progressive weakening, preservation of permanent mass and the saved condition.

**Milestone 8 complete on `overhaul/physical-energy`.** `Create(..., RawMaterials=[...])` reconstructs permanent matter from verified stock. Inputs of the output material are used first. An optional registry recipe specifies the mass fractions for the remainder. The operation prices reconstruction and physical state changes, commits consumption with creation, preserves leftovers and records the consumed identities and kilograms. Reconstructed mass incurs zero stabilization. The [language guide](language.md#permanent-reconstruction) includes an example for the Elemental laboratory.

**Verification.** The staged checkpoint passed all 218 unit tests, all 19 browser tests and the production build. The 23 reconstruction unit tests cover multi-source allocation, leftover dimensions, thermal and kinetic pricing, numerical precision, protected reserves, competing casts, stale sources and temporal regrowth. The browser test reconstructs 0.25 kg from a 1 kg water sample and verifies that the 0.75 kg leftover and zero upkeep persist after save, reload and a clock step.

**Milestone 7 complete on `overhaul/physical-energy`.** The world clock draws stabilization from the suppliers recorded in material provenance. At full efficiency the reference Wood object uses 0.05 ME/s and Iron uses 0.5 ME/s. Older entities have first claim within each simulated second. A shortage removes an unfunded temporary object or the affected addition to world matter. The [world-clock rules](architecture.md#world-clock-stabilization) describe fractional funding, recovery, shared output meters, explicit release and resuming from a save.

**Verification.** The isolated checkpoint passed all 195 Vitest tests, the type-checked production build and all 18 Playwright tests. The stabilization suite checks both reference rates, simultaneous suppliers, reserve and output limits, exact funding across 1,000 fractional steps, release, deletion and old settings. The browser regression resumes partway through a supply window, observes the younger object disappear and checks the surviving object's supplier balance.

**Milestone 6 complete on `overhaul/physical-energy`.** Spell-created matter records its temporary origin and paying executor. Copies receive their own supplier. Added kilograms retain their supplier through resizing, handoff, and save/load. Older matter with no provenance is marked legacy. The [reference swords](material-registry.md#reference-swords) define the cuboid geometry and density-derived masses used to calibrate Wood to 50,000 J (10 ME) and Iron to 300,000 J (60 ME). Casting overhead is itemized separately.

**Verification.** All 176 Vitest cases and 17 Playwright cases passed, and the type-checked production build succeeded. Tests compare estimates and execution, scale the creation component with mass, preserve custom settings, and check provenance through copies, temporal restoration, supplier deletion and failed casts. The browser test creates the Wood reference, saves, reloads, and checks its supplier in the inspector.

**Milestone 5 complete on `overhaul/physical-energy`.** Create (including Speed and Direction), velocity edits and finite impulses price the same kinetic and momentum changes. Moving copies and restored or added mass use the same calculation. Braking dissipates kinetic energy, equal-speed turns require momentum control, and constant-speed coasting incurs no further work. The [motion guide](language.md#motion-turning-and-braking) records the default calibration, speed domain and propulsion limits.

**Verification.** All 161 Vitest cases passed, including 21 motion cases. TypeScript and the production build passed. All 16 Playwright cases passed. The browser rehearsal and live receipt agree that stopping a 2 kg sample from 3 m/s costs 6 J of momentum control and dissipates 9 J under the default settings.

**Milestone 4 complete on `overhaul/physical-energy`.** Creation, edits, blueprint copies and temporal restoration use shared before/after pricing for sensible heat, latent heat and fire energy. Cooling work and released heat are tracked separately. Supported ranges, phase boundaries, cooling efficiency assumptions and the fire calibration are documented in the [material registry](material-registry.md#thermal-settings).

**Verification.** All 140 Vitest cases passed, including 19 thermal cases. All 15 Playwright cases passed against the type-checked production build. A browser test reconciles a 10 g freezing sample's estimate and actual ledger. Thermal exchange now boils a 0.1 kg sample within the starter's output budget. Its earlier benchmark used a 2 kg sample, so record this workload change when comparing interpreter timings. The exhaustion fixture uses a supported, unaffordable temperature and the copy lifecycle fixture uses a target it can fund.

**Milestone 3 complete on `overhaul/physical-energy`.** The estimator, runtime debit and operation logs share one physical quote. The first component prices ordinary mass gains from the prepared state, including blueprint creation and temporal restoration. Supply uses the active executor's efficiency. Rejected operations preserve balances, identities, entities, rate meters and committed totals. Estimate still reports the completed prefix when a rehearsal stops early. The [energy accounting notes](architecture.md#execution-and-energy) document the equations, units and scope.

**Verification.** All 121 Vitest cases and all 14 Playwright cases passed. TypeScript and the Vite production build passed. The new tests compare a cloned rehearsal with live execution, exercise executor handoff, and compare world snapshots after reserve, output, input, numeric and identity failures. Existing geometry and rate-window test fixtures now allow for the physical cost of the matter they create. The registry supplies the existing provisional 5,000 J/kg default for custom matter without a coefficient.

**Milestone 2 complete on `overhaul/physical-energy`.** Ordinary matter now uses a shared mass, density and geometry calculation in native operations, sandbox editing and persistence. Quantity is a writable mass alias. Gains in matter enter the existing fee calculation before the change commits. Geometry revision 1 migrates old v2 worlds and blueprints, including mass-bearing planes. The [language guide](language.md#sizing-ordinary-matter) records precedence and plane behavior. The [architecture guide](architecture.md#persistence-and-determinism) records migration policy.

**Verification.** All 109 Vitest cases passed, including 18 geometry cases. TypeScript checking and the production build passed. All 13 Playwright cases passed against the built HTML, including migration of the live world, reset baseline and saved scenario followed by a sandbox mass edit and reload. No new balancing coefficients were introduced.

**Milestone 1 complete on `overhaul/physical-energy`.** The shared registry supplies material definitions to headless casts, sandbox creation and laboratory settings. Wood and Iron require discovery. Settings revision 1 migrates saved registries across workspace and scenario loading. `src/world/units.ts` defines J/ME conversion, including executor efficiency. The [registry reference](material-registry.md) records units, representative values and provisional coefficients.

| Milestone 1 verification | Result |
|---|---|
| Targeted registry and laboratory tests | 14 passed |
| Full Vitest suite | 91 passed across 9 files |
| TypeScript and Vite production build | Passed |
| Playwright against the production build | 12 passed, including reload and resave of legacy world, baseline, workspace settings and saved scenario |


## Milestone 0 baseline

**Milestone 0 complete, 2026-12-26.** Branch `overhaul/physical-energy` starts at `b7757f2`. This checkpoint adds the audit and the [milestone plan](implementation-plan.md). The application still uses its v2 pricing. The baseline included a pre-existing working-tree edit to `vite.config.ts`. Two untracked Windows launchers were also present. These three files are outside the checkpoint.

## Reference spell

Each row used a fresh default `scenario()`, the shipped `compile` function and `new Machine(program, world).run()`. All five casts finished. The numbers are the executor fees from `Machine.spent`.

| Fire spell | Baseline ME |
|---|---:|
| `F=Create(Fire,Radius=0.2)` followed by `Modify(F.Velocity,Forward*20)` | 2.1870 |
| `Create(Fire,Radius=0.2,Velocity=Forward*20)` | 1.6535 |
| `Create(Fire,Radius=2,Velocity=Forward*200)` | 1.6535 |
| `Create(Fire,Radius=0.2,Temperature=600,Velocity=Forward*20)` | 1.7035 |
| `Create(Fire,Radius=0.2,Temperature=20000000000,Velocity=Forward*20)` | 1.7035 |

The first two spells produced the same mass (0.1 kg), radius, temperature and final velocity. In the Create path, `src/engine/native.ts` supplies mass and argument count to the quote. Radius, requested velocity and temperature affect the entity without increasing those inputs when only their values change. Explicitly supplying the default temperature costs 0.05 ME. Treat these measurements as comparisons for later milestones.

## Integration and migration findings

| Area | Existing behavior and implication |
|---|---|
| Language and materials | The lexer and parser feed the compiler, which checks signatures against `src/language/catalog.ts`. Its five material constants are also used by `intrinsic` and `knowsMaterial` in `src/world/model.ts`. Registry membership, a per-world discovery, and a compiler constant are distinct. Basalt already demonstrates a configured material reached through discovery. Paid Identify and Scan commit the discovery in the native action. |
| Registry and saves | The headless runtime resolves materials from machine options, world rules, then model defaults. The UI passes its settings registry. `validateSettings` requires every key in model defaults to be present in saved rules. Adding Wood and Iron there without a migration would reject old saves. Exercise standalone scenarios, workspace settings, the reset baseline and saved scenarios, including custom material values. |
| Dimensions and entities | `src/world/geometry.ts` computes area, volume and derived properties. Default mass and dimensions are independent. Create rejects simultaneous Mass and Quantity, converts quantity at 0.1 kg per unit, then applies geometry separately. Old entities can therefore have inconsistent density, volume and mass. M2 must choose a deterministic load rule before enforcing the new relationship. |
| Pricing and commits | `Machine.step` calls `prepare`, then `charge`, then the action's `apply`. The quote lives in `src/engine/costs.ts`. Reserve checks, shared per-second meters, transfer principal and fee logging live in `src/engine/energy.ts`. Validate the complete proposed state before charging. An earlier successful operation survives a later failure. |
| Estimation and UI | The Estimate command runs the same machine on a cloned world with a 3,000-instruction budget. Extend the existing quote, consumption ledger and inspector so a completed rehearsal can be compared with execution. Preserve the prefix semantics when estimation reaches its budget. |
| Time and ownership | `src/world/simulation.ts` advances motion, portals, recovery and world time. Maintenance is currently a duration term in a fee. Future ongoing obligations need supplier identity in world state, with checks on deletion, reassignment and reload. The renderer and cast lifetime cannot own the deductions. |
| Snapshots and copies | `physical(e)` supplies an explicit field list to scanned blueprints and temporal records. Blueprint import validates fields against that shape. Define which new fields can be copied, restored or recomputed before extending it. Test creation from old blueprints, restoration of an existing entity, sandbox duplication and preservation of energy accounts and supplier obligations. |
| Scenarios | The library suite checks 20 declared spell outcomes, including intended failures, and starting-world coverage. When pricing changes, identify whether a new failure is a reserve, output or physical-model issue before revising a fixture. |

## Verification

| Command | Observed result |
|---|---|
| `npm test` | 84 passed across 8 Vitest files |
| `npm run build` | TypeScript and Vite succeeded. Standalone `dist/index.html` measured 498,255 bytes. |
| `npm run test:browser` | 11 passed against the built HTML, including offline execution, estimation, discovery, persistence and blueprint import |
| `npm run benchmark` | All six workloads finished on Windows x64, i5-13420H, Node 24.22.1, Chromium 159.0.8154.113 |

| Benchmark workload | Samples | Median (ms) | p95 (ms) |
|---|---:|---:|---:|
| Parse Thermal exchange | 150 | 0.0164 | 0.0422 |
| Compile Thermal exchange | 150 | 0.0371 | 0.0548 |
| Clone world and run Thermal exchange | 150 | 0.0816 | 0.1751 |
| Four concurrent mass surveys | 100 | 0.3631 | 0.6441 |
| Redraw with pixel readback, 4 entities | 60 | 2.3 | 3.4 |
| Redraw with pixel readback, 64 entities | 60 | 7.8 | 12.6 |

These are single-run baselines. Repeat the same workloads on comparable hardware at M16. The earlier v2 delivery measurements remain in [verification](verification.md).
