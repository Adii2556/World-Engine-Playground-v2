# Phase 3 finalization

Branch `sandbox/3d-phase-a`. Preparation checkpoint `0dbb1b7`; playable checkpoint `1c8de56`; recovery baseline `611f7f3`.

## Recovery and independent baseline (M0–M1)

The latest recovery commits include the interrupted Water proxy, particle host wiring, transaction tests, chunk streaming, and spellbook integration. `HANDOVER.md` records the prior interrupted-task reconstruction and superseded standalone experiments. This session independently inspected those changes and the actual implementation, relying on the checked-in recovery record for the earlier delegated conversations. Direct transcripts of those interrupted tasks were not independently recovered in this session, so any undocumented delegation remains uncertain. The untracked `codespells-analysis/` directory was left alone.

| Check at `611f7f3` | Result |
| --- | --- |
| `npm test` | 435/435, 37 files |
| `npm run sandbox:build` | Passed, 5.41 MB JS bundle, Vite size warning |
| `npm run sandbox:test` | All six browser tests reported passing; test runner shutdown did not immediately return |
| `npm run build` | Passed |
| `npm run test:browser` | 31/31 passed |

Baseline verification matrix (automated browser and real WEP/Rapier integration fixtures):

| Area | Status | Evidence / qualification |
| --- | --- | --- |
| Startup, offline assets and rendered field | Verified | Browser diagnostic blocks nonlocal requests and checks WebGL 2 and real paid cast. |
| Keyboard, pointer lock, jump, sprint, collision | Verified | Browser field input and headless Rapier integration tests. Mouse sensitivity was fixed. |
| Real editor, compiler diagnostics, casting, reserve/output checks, interruption | Verified | Browser and transaction suites. Single active UI activation. |
| Detect/Search, observations, translation, force, rotation | Implemented and tested, variants need audit | Resident registry only; explicit incomplete radius rejects before payment. Player force and velocity edits were blocked. |
| Ground, liquid Water, transformations, stabilization and cleanup | Verified within prototype limits | WEP comparison tests, Rapier collider and mesh lifecycle, shortage and release. |
| World and spell persistence | Partial | Stable IDs and moved/destroyed state tested. Active casts skipped saves, corrupt/quota recovery absent. |
| Streaming and offscreen supply | Partial | 2,560 Rapier walking ticks and offscreen pinned-effect tests passed; archive grew with full records. |
| Mass edits, reconstruction, thermal, Fire/Air/Energy, spacetime, biological operations | Unsupported | Host explicitly rejects these variants. |
| Impact response and cues | Verified in part | Rapier response and actual contact-start cues; WEP structural impact damage absent. |
| Rotation | Partial | Paid yaw supported, all bodies locked against spontaneous rotation. |
| Sound and graphics | Implemented, insufficiently tested | Local assets readable; spatial audio and sustained GPU performance not independently measured. |

## M2–M3: integration and persistence work

- Reject unsupported or unrepresentable saved physical states and noncanonical active IDs before attaching any Rapier bodies. Original WEP validation remains the authority for saved world data.
- Procedural dormant records now store their slot and complete position/velocity, reconstructing unchanged metadata from the seed and saved rules. Modified records remain full; identity and tombstone history remain exact, so storage still grows with exploration. Snapshot version 2 reads old version-1 full-record archives. The storage key remains the same; older sandbox builds cannot read version 2.
- Save snapshots include the committed prefix of active spells. VM instruction stacks are session-local; reloading does not repeat completed instructions. Corrupt saves are retained until explicit replacement; manual retry, world download/import and reset are available in the editor's World & controls panel. Mouse sensitivity is configurable.

All 436 unit/integration tests passed following the persistence changes, the sandbox production build passed, and all eight sandbox browser tests reported passing (including active-cast reload and corrupt-save recovery). The runner again hung during server cleanup and was interrupted after the test results.

## First measured gameplay workload

Reproduce with `npm run sandbox:build` and `node scripts/sandbox-benchmark.mjs`. Hardware: i5-13420H, RTX 3050 6 GB laptop GPU, 16 GB reported browser device memory, hardware WebGL ANGLE Direct3D 11 in headless Chromium, 1920×1080, device pixel ratio 1. Measurements taken after M3 and before M4 physics changes.

| Workload | Duration | Average FPS | Frame p50 / p95 / p99 (ms) | JS heap start → end | World time |
| --- | ---: | ---: | --- | --- | ---: |
| Sprint, jump, traverse chunks | 30.07 s | 143.68 | 6.9 / 7.1 / 7.3 | 19.77 → 22.04 MiB | 30.1 s |
| 15 paid creations and movement | 30.67 s | 141.21 | 6.9 / 7.1 / 7.3 | 23.18 → 26.29 MiB | 30.2 s |

All 15 casts finished; zero page errors. Startup 2.19 s. After ~192 m net travel, 30 chunks had been visited, 84 dormant records were compact, 52 entities remained resident and the save occupied 44,162 JSON characters. This is a short real GPU workload, not a multi-hour memory stability test. Browser heap readings exclude Wasm/GPU allocations.

## M4 physics work

- Paid Self velocity and force now use the native WEP transaction, with the control system allowing the resulting horizontal motion to coast until deliberate movement input. Gravity and collisions remain Rapier-owned.
- Non-player bodies support physical yaw with the result mirrored into WEP Angle; pitch and roll remain locked because the original representation has no full orientation. Angular velocity is session-local while archived or saved.
- Contact-start Rapier solver impulses drive WEP compression damage, using the existing 0.01 s response calibration and reinforcement/material rules. Representative section area is the approximation, since a contact manifold supplies no exact patch area. Damage is committed after clock segment balances and supply losses; Rapier response is applied once. No biological player damage is enabled.
- A 100 m/s compact projectile reproduced excessive floor penetration with CCD alone. High-speed clock segments now use up to 32 bounded Rapier substeps, with no extra world time. The test passes against both laboratory and streamed terrain.

## M5 operation integration

- Supported material/blueprint creation now uses WEP's prepared result. Air, Fire and Energy are non-solid velocity-based Rapier sensor representations; ordinary solids and liquid Water retain physical colliders. Air has genuine temporary-matter upkeep. Fire and Energy retain the native WEP lifetime and pricing. No fluid flow, combustion propagation or heat transfer is inferred by the renderer.
- Mass, quantity, density, geometry, temperature, pressure and resistance edits reuse the native prepared transaction. Reconstruction exposes the output and surviving stock to prepayment checks, preserving native donor withdrawal and provenance. A donor with only temporary mass remaining is rejected because a later loss would require a zero-mass metadata body. Living/projection creation and unsupported phase transitions reject explicitly.
- Temporal.Record and bounded non-player Temporal.Reverse use genuine WEP records and restoration pricing. Portal connections reuse the laboratory's sampled 0.75 m entry rule, supplying and removing links on the WEP clock. Rapier owns the physical motion before sampled teleportation; active anchors remain pinned and display persistent rings.

### Operation support matrix

All catalog names are covered below. **Verified** denotes focused integration or underlying WEP helper regression coverage; **Partial** denotes a supported subset or game-specific representation and an explicit preflight boundary.

| Operations | Status | Sandbox behavior |
| --- | --- | --- |
| `Abs`, `Min`, `Max`, `Ceil`, `Floor`, `Round`, `Sqrt`, `Pow`, `Clamp`, `Len`, `Count`, `First`, `Last` | Verified | Original WEP helpers and values. |
| `Print`, `Sphere`, `Cube`, `Cuboid`, `Cylinder`, `Cone`, `Plane` | Verified | Original formatting and geometry constructors; Plane is a value, not a supported physical collider. |
| `Observe`, `Observe.Detect`, `Observe.Search`, `Observe.Identify`, `Observe.Scan`, `Observe.Material` | Verified within streamed domain | Paid live state and discovery; explicit radius rejected if incomplete; no-radius enumerates residents. |
| `Observe.Blueprint` | Partial | Native lookup if a named blueprint exists in the saved world; no separate blueprint library UI. Scan results can be used directly. |
| `Create` | Partial | Registered solid matter, liquid Water, gaseous Air, Fire and Energy, compatible blueprints, permanent reconstruction. Projection/living bodies, planes, unsupported phases and unrepresentable dimensions reject. Non-solid sensors are gameplay proxies. |
| `Destroy`, `Modify.Move`, `Modify.ApplyForce` | Verified within bounds | Identity and physical state reconcile immediately. Self movement and force supported; Self destruction rejected. Native massless-motion restrictions apply. |
| `Modify`, `Modify.Transform`, `Modify.Rotate` | Partial | Position, velocity, yaw, direction, name, condition, mass, quantity, density, geometry, temperature, pressure and resistance; native pricing and body guards. Self allows movement and metadata but no capsule/body/condition/yaw changes. No sustained acceleration. |
| `Modify.ReleaseStabilization`, `Modify.ApplyLoad`, `Modify.Bind`, `Modify.Unbind` | Verified within supported targets | WEP supplier and binding rules, structural failure; player structural load deferred. |
| `Modify.TransferEnergy` | Partial | Eligible temporary-solid reinforcement with clock upkeep. Other storage partners absent. |
| `Temporal.Record`, `Temporal.Reverse` | Partial | Real physical records and bounded reversal of existing non-player bodies. No ME/global rollback. |
| `Spatial.Connect`, `Spatial` | Partial | Named Connect and generic Connect dispatch. Sampled endpoint travel and real upkeep. |
| `Spatial.Compress`, `Spatial.Expand`, `Spatial.Isolate` | Deferred | Require compatible custom collision and local motion treatment. Rejected before payment. |
| `Temporal`, `Temporal.Freeze`, `Temporal.Accelerate`, `Temporal.Decelerate` | Deferred | Local time-rate dynamics not yet represented in Rapier. Rejected before payment. |
| `Modify.Incorporate`, `Modify.ReassignExecutor` | Deferred | No relevant intake simulation or alternative compatible caster. Rejected before payment. |

## M6 prototype limits

| Limit | Before | Current | Rationale |
| --- | ---: | ---: | --- |
| Active entities | 80 | 128 | Validated with 127 pinned temporary bodies plus Self, with overflow rejected unpaid. |
| Paid speed | 35 m/s | 120 m/s | Bounded fast-solver subdivisions and high-speed projectile regression. |
| Paid placement height | 20 m | 256 m | Supported by existing metre-scale Rapier world. |
| Matter mass | 0.001–1,000 kg | 0.001–10,000 kg | Larger supported bodies, subject to native ME limits. |
| Dimensions | 0.04–2 m | 0.04–6 m | Preserve minimum single-precision contact size; allow larger supported props. |
| Source / instruction budget | 16,000 / 20,000 | unchanged | Bounded compiler and VM workload; real-time slices remain 160 instructions or ~3 ms. |
| Concurrent active UI casts | 1 | 1 | Shared activation/binding UX remains single-focus; simultaneous player casting deferred. |
| Spell horizontal placement | ±65,536 m | unchanged | Single-precision coordinate accuracy. Floating origin and multi-hour traversal beyond the calibrated range remain open. |

## M7–M8 gameplay and presentation

- Existing spell editor and four slots retained. Added original WEP-compatible import/export, validated world file import/export, save retry, reset, mouse sensitivity and a live requested upkeep/paid ledger HUD. The old experimental GLB loader had no source consumers and was removed; its prepared local asset files remain available. The renderer retains physics-matched procedural geometry, adds distinct solid/material/effect colors, Air/Fire/Energy proxies, and persistent linked-anchor rings. Actual creation and impact cues select bounded local sound pools; impact volume decreases with distance. No claim of by-ear or full spatial audio validation.

M0–M8 checkpoint verification: 452/452 Vitest cases, 37 files; both production builds; 31/31 original WEP browser cases; 9/9 sandbox production browser cases. An independent dev-mode diagnostic passed on port 5176 because the normal 5174 port was occupied. The sandbox test command now owns and terminates its Vite process directly, resolving the observed runner-shutdown hang. The extended archive fixture performed 60 relocations and three save/reload cycles; a saved player position of 65,600 m also reloaded successfully beyond the conservative spell-placement threshold.

Implementation checkpoint: `ed3eb8ad1e093e7d8f0cc388d6e690b02d6e44e0` (consolidated M0–M8).

## M9 final performance

Reproduced with `node scripts/sandbox-benchmark.mjs` against the built implementation checkpoint on the same GPU and browser configuration as the earlier workload. The actual field controls and WEP editor were used throughout, with all external requests blocked. The final run exited successfully. Startup took 1.94 s.

| Workload | Duration | Average FPS | Frame p50 / p95 / p99 (ms) | JS heap start → end | Objects at end |
| --- | ---: | ---: | --- | --- | ---: |
| Exploration | 30.06 s | 143.59 | 6.9 / 7.1 / 7.2 | 18.73 → 20.01 MiB | 37 |
| Repeated creation and movement | 30.38 s | 143.24 | 6.9 / 7.1 / 7.2 | 21.11 → 25.40 MiB | 51 |
| Dense supplied bodies and movement | 37.06 s | 143.89 | 6.9 / 7.1 / 7.2 | 25.40 → 30.44 MiB | 105 |

All 15 casts in the regular workload and 54 of the 70 stress attempts completed. The other 16 attempts were explicitly refused by native WEP reserve validation (13 on creation, three on observation). The reserve remained intact at 5.20/200 ME, with zero page errors. An earlier identical stress pass also completed 54/70, but the original benchmark counted all failures as unexpected. Recording the rejection reasons verified the intended exhaustion behavior on rerun.

The player travelled approximately 252 m net; 36 chunks visited; 108 compact dormant records, no full dormant records and 106 resident entities. The snapshot occupied 76,869 JSON characters. World-clock durations were 30.1, 30.3 and 37.1 seconds. The 60 FPS target was exceeded on the measured roughly 97.5-second workload. Browser JS heap grew as the active population increased; this is not a multi-hour or Wasm/GPU memory measurement. Further rendering optimization was not justified by the measured frame times.

## M10 delivery verification

| Command or check | Result |
| --- | --- |
| `npm test` | 452/452 across 37 test files |
| `npm run sandbox:build` | Passed; 5.425 MB JS, 1.963 MB gzip; Vite bundle-size warning |
| `npm run sandbox:test` | 9/9, clean exit after the runner fix |
| `npm run build` | Passed; original WEP remains independently buildable |
| `npm run test:browser` | 31/31 original laboratory browser tests |
| Development-mode field | 1/1 real paid rock-spell diagnostic on isolated port 5176 |
| Real browser playthrough | Walk, sprint, jump, aim, move/force spell, repeated magic and exhaustion; visual editor/field screenshots inspected |
| World lifecycle | 2,560 fixed walking ticks, 127 pinned temporary bodies plus Self, 60 additional relocations over three save/reload cycles, portal and supply shortage, spell and world import/export, quota retry and corrupt-save recovery |
| Offline production field | Passed with nonlocal requests blocked |

**Readiness — READY WITH LIMITATIONS.** The field, real spell interpreter, persistence and ordinary gameplay are operational on the verified hardware. All milestones were reviewed; advanced physical models, full streaming-history scalability and single-activation UI concurrency remain bounded as described below. The test-driven playthrough and visual inspection do not substitute for a separate human by-ear audio evaluation or a multi-hour stress session.

The [player guide](USER-GUIDE.md) contains exact launch commands. The implementation and this delivery record are local to `sandbox/3d-phase-a`.

## Remaining limitations

- Exact first-visit identities and destruction history grow with explored chunks. Compact procedural records substantially reduce the archive; storage remains browser-quota bounded and the world can be downloaded. No IndexedDB or floating-origin conversion was added. Extended multi-hour memory and extreme-distance physics remain unverified.
- Independent unloaded bodies pause, and active VM instruction stacks are never persisted; committed effects and supply obligations are saved. Cast concurrency remains one in the UI.
- Full 3D angular orientation, angular velocity persistence, fragment generation, full fluid/combustion models, arbitrary matter phase transitions and biological damage are deferred. Structural contact load area uses representative sections. Portals remain sampled, so fast objects may cross the entry radius between samples as in WEP.
- Full-scale local time and spatial scale/isolation require future physical integration. No changes to magical laws or material coefficients were made.
