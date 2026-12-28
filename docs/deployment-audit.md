# Deployment and feature verification audit

## Synchronization

| Location at audit start | Commit / state |
|---|---|
| Local `overhaul/physical-energy` | `260f9c77eb00614ce4714a94707120c43c77c503`, clean |
| GitHub `overhaul/physical-energy` | Same SHA; no unpushed changes |
| GitHub `main` | `b7757f2961763b1e2e75fda23f5121c672693742` |
| Vercel production | Ready, Git branch `main`, same `b7757f2` SHA |
| Initial Vercel overhaul preview | Ready, Git branch `overhaul/physical-energy`, same `260f9c7` SHA |

Git confirmed a 20-commit development branch ahead of main: M0–M16, saved-workspace files, Load Spell and the documentation changes. Production matched main but was missing the overhaul. A clean Chromium context visiting production returned HTTP 200, showed Save and zero Load Spell buttons, compiled and ran Thermal exchange, printed 100, increased the entity count from four to five and restored five entities after Save and reload with no page errors. The source history identifies the loader introduction as `bf11be3`. No promotion or main update is part of this audit.

## Feature-by-feature disposition

The full source inventory is [FEATURES.md](../FEATURES.md). The table below covers its feature groups and their individual capabilities, including the older version. It was cross-checked against the actual main and overhaul catalog, runtime, simulator, storage, application controls and [M0–M16 acceptance plan](implementation-plan.md). Each overhaul row is backed by executed compiler/runtime cases or browser tests in the indicated areas. **Earlier** means a baseline implementation exists on main with less complete laws or safeguards; **absent** means that overhaul capability is missing in deployed main; **baseline** means present in the original implementation. Developer tools and deliberate model boundaries are identified separately.

The production browser regression exercised 11 original-commit cases against the deployed URL, rather than against local files. The broader overhaul tests exercise the implementation on the development build. Features outside the explicit acceptance criteria (full numerical physics, real biology, continuous learning, shared storage) retain their documented partial status; the audit does not treat their theoretical extensions as existing broken features.

| Inventory section | Production — baseline functionality | Production — earlier or missing overhaul functionality | Development verification evidence |
|---|---|---|---|
| 1. Core simulation | Identity/reference lookup; clock; compiler/interpreter; concurrent spells; interruption and error states. | Entity model, atomic casting and numeric guards have earlier implementations. Modern provenance, compensated accounting and deterministic contacts are absent. | Runtime, invariants, energy, final-regression and library suites; overlapping casts, partial failures and clock browser checks. |
| 2. Language | Lexer/parser, static typing, variables/constants, arithmetic/comparisons, flow control, lists/comprehensions, typed functions, modules, named/positional calls, math/list helpers, intrinsic values, material/geometry literals, property addressing, result envelopes and Print. | Native families: 49 in main vs 52 in overhaul; `Modify.ApplyLoad`, `Modify.Incorporate`, `Modify.ReleaseStabilization` and Create.RawMaterials are absent; newer parameter and validation rules are earlier. | Language, collections, library, editor tests and all 293 native guide examples plus heat and programming patterns. |
| 3. Magic/energy | Pools, reserve/capacity, legacy configurable fees, ordinary transfer, recovery/growth and resource-safe termination. | Physical J/ME quotes, matter and spacetime upkeep and ordered continuing supply are absent. Transfer, recovery and resource accounting use earlier algorithms. | Energy, physical-energy, motion, stabilization, spacetime-energy, final-regression; browser estimates and energy inspector. |
| 4. Matter | Material registry/discovery, creation, metadata edits, geometry constructors, blueprint copies and Fire/Energy categories. | Mass/density/geometry consistency, resizing and blueprint copying are earlier; Wood/Iron calibrated registry, supplier provenance, deliberate release, reconstruction and configurable recipes are absent. | Materials, geometry, materialization, reconstruction, stabilization and library tests; discovery, creation, recipe and blueprint browser experiments. |
| 5. Physics | Position/translation, clock kinematics, velocity/impulse, acceleration, orientation, temperature edits, Fire instantiation, pressure metadata. | Kinetic/momentum costs, sensible/latent heat accounting, nonlinear fire pricing, dissipation accounting, swept collisions, response and contact tracking are absent. Rotation and sustained acceleration are earlier. Fluid, gravity, elasticity and full thermal transport remain incomplete on overhaul. | Motion, thermal, collision, physical-energy and final-regression; braking, cooling, impact, movement/trail and viewport browser cases. |
| 6. Structure/destruction | Direct destruction and manually writable condition. | Material strength, load assessment, progressive failure, temporary/permanent strength factors, contact damage, failure consequences and advanced reinforcement are absent. | Structure, collision, stabilization, reinforcement and final-regression; explicit load/failure and reinforcement browser experiments. |
| 7. Biology/healing | Living entities, condition edits and ordinary healing. | Living impacts, four incorporation modes, temporary rejection, permanent Water intake and living-mass guards are absent. Blueprint copying is earlier and lacks the projection supply model. | Biology, materialization, reconstruction, collision, final-regression; biological boundary and projection persistence browser tests. |
| 8. Space/time | Dispatchers, paired portals, scale, isolation, local rates/freeze, record and local restore. | Portal and temporal primitives have earlier laws; ongoing supply, configurable spatial/temporal work, physical restoration safeguards and recovery cap are absent. | Special, spacetime-energy, final-regression and stabilization; temporal shortage and saved effect browser cases; all named and generic operation examples. |
| 9. Casters | Executor selection, magician profiles, crystal/instrument/storage executors, collective casting, handoff, binding/withdrawal and spell classification. | Handoff/accounting and descriptive classification are earlier. Mastery/control and the qualified Veteran reinforcement profile are absent. | Energy, reinforcement, task-pricing, library, runtime, final-regression; cast/process, bound withdrawal and executor UI checks. |
| 10. Detection/observation | Detect/Search, property reads, Identify, Scan, material knowledge and named blueprint library. | Information-aware pricing, channel-based precision and discovery-safe rehearsal are absent or earlier. | Task-pricing, materials, language, editor; browser discovery, observation pricing and blueprint import. |
| 11. Editor/controls | Nine scenarios, scenario construction/duplication, sandbox add/edit, entity selection, compile/run, execution/clock controls, reset/scenario switching. | Sandbox physical validation, baseline rules retention and supply/refined state inspectors are earlier. | Editing, simulation, laboratory, experiments and interface-energy browser tests; geometry and migration cases. |
| 12. Interface/visualization | Workspace layout, spell library/tabs, syntax editor, completion and diagnostics, isometric view, camera/overlays, entity inspector, energy monitor, estimate/live comparison, debugger/process UI, reference and shortcuts. | Load Spell is absent. Current costs/ledger and Upkeep inspector, newer condition information and precision aids are absent or earlier. Render performance was measured in M16; no new benchmark claim here. | All local browser tests; load responsive and unsaved-draft checks at 1440, 900 and 390 px; editor, interface-energy, simulation, debugger and task-pricing. |
| 13. Settings/persistence | Magical/material configuration, advanced JSON, local workspace save/reload, spell/scenario/blueprint exchange, basic v2 migration and persistence. | Overhaul material, thermal, structural and spacetime settings, provenance/meter/blueprint normalization and modern-world migration are absent. Vite server mirror was added in development; static sites intentionally use browser storage. | Laboratory, interface-energy, materials, invariants, final-regression and mirror tests; source/world/scenario roundtrip, load and restore tests. |
| 14. Developer tools | Development server/preview, type-checked offline bundle, unit/browser tests, baseline benchmark and runtime/diagnostic extension API exist in the repository. | Neither developer test harness nor benchmarks are website features. Overhaul benchmark/balance evidence and generated guide are repository-only. | Full test suites, production build, generator check. Benchmarks from M16 remain historical. |
| 15. Other | Bundled 20 experiment spells, automatic scenario/executor selection, offline HTML distribution. | Updated starter fixtures/examples are earlier; Windows launchers are local tools and absent on deployed website. External quick tunnel was not exercised. | Library, debugger, workspace and load tests; offline navigation in local browser; 11 older hosted tests. |
| Developer-only | Base experimental fee/tier policies, trusted sandbox data, stored physical properties and prototype clock/meter handling. | Discipline, reinforcement eligibility/activation/gain/supply, calibrated material, structural, impact, biology, thermal, motion, spacetime, information and numeric allocation rules are absent or earlier. Potential/thermal conduction/elasticity remain dormant; server mirror is local. | Conservation/extreme-input, physical-energy, final-regression, stabilization, spacetime, reinforcement, biology, materials, motion and mirror suites. |

Where a feature is exposed only through WE Script, native examples verify its actual execution. The inspector and editor browser suites verify UI entry points where those are intended. The tests exercise paths within each group; this does not certify every possible parameter combination, browser, physical device or exceptional condition.

## Confirmed issues and fixes

1. **Production Load Spell absence.** The published app was built from main, before the loader was implemented. Development reuses the saved-spell collection and dialog. The labeled Load Spell button sits directly beside Save, without a duplicate loader. The action group stays together and the labels remain visible at narrow breakpoints. Save, refresh, searching by name/code, previews, loading existing and built-in source, preserved drafts, cancel/confirm replacement and leaving the world and execution idle passed.
2. **Static preview attempted a nonexistent mirror.** The previous hosted overhaul returned HTTP 404 for the local Vite `/__workspace/save` POST even though browser storage retained the workspace. The Vite server now advertises its mirror explicitly. The portable/hosted build omits this marker and saves to localStorage. Vite dev/preview both still emit one mirror POST on Save (intercepted browser checks). The server validates workspace structure and filename-safe spell IDs, limits payloads to 16 MiB, retains valid prior IDs and reports mirror failure without claiming a remote synchronization.

No other operation or UI regression was reproduced in the executed suites. The deliberately partial mechanics in the inventory continue to meet the implementation plan's bounded acceptance cases.

## Test results

| Check | Result |
|---|---:|
| Production original main browser regression, using published HTTPS URL | 11/11 passed |
| Targeted Load Spell local browser (desktop/tablet/mobile and save/reload workflow) | 3/3 passed |
| Targeted mirror and migration unit cases | 8/8 passed |
| Vite dev and preview capability/browser Save | Both passed |
| Full local unit/integration and conservation regression | 328/328 passed |
| Full local Playwright regression | 31/31 passed |
| Cheatsheet example verification | 293 native + 5 thermal + 7 programming patterns passed |
| TypeScript and production Vite build | Passed |

## Remaining limits

- Production is still main at `b7757f2`. The corrected development branch needs authorization to be released to production.
- Physics intentionally uses simplified box collision proxies, local portal sampling, finite classical motion and calibrated structural/thermal models. Gravity, fluids, fragmentation, conduction and realistic anatomy are future modeling work.
- Mastery is profile-gated, not a progression system; precision prices numeric effort without changing exact deterministic readings. Reversal is local physical restoration of an existing entity.
- Save data belongs to its browser profile and origin. Vite's local mirror remains write-only and intended for trusted experimentation; authenticated cross-device sync and durable cross-process concurrency are outside the current implementation.
- The executed browser regressions use desktop Chromium, including simulated responsive viewports. Other browser engines, actual mobile hardware and public quick-tunnel behavior were not audited. Final benchmark comparisons remain recorded at M16 in [verification.md](verification.md#milestone-16-final-overhaul).
