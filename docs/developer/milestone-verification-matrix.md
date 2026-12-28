# Independent verification matrix — overhaul M0–M16

**Scope.** Developer audit of `main` at `b79e28bf6b66bfaac85b303b9235f27b494b5138` and the independently corrected local branch `audit/milestones-0-16` at fix checkpoint `01b1e47`. The user confirmed the controlling specification is the original [M0–M16 implementation plan](../implementation-plan.md) from commit `79deb00`. Its acceptance criteria and explicit design-law versus calibration distinctions control the assessment.

**Classification.** Verified means the stated requirement is supported by source inspection and executed evidence. Partial means a bounded implementation or remaining gap. Missing means no implementation was found. Failed means a test or source-confirmed contradiction. The matrix records status after the corrections on the audit branch; the original failures are retained in the defect log. Earlier milestone completion labels alone are not evidence.

## Defects reproduced during the independent audit

| Finding | Baseline | Reproduction / evidence | Audit-branch correction |
|---|---|---|---|
| Loss of supplier mass at extreme scale | Failed | A caster added 1 kg to a permanent 1 kg object; a second caster could then grow it to 10¹⁶ kg. The first 1 kg share could no longer be represented as a subtraction, allowing removal/reconstruction to change the permanent base. The independent regression expected the growth to fail and initially received a completed cast. | Growth and saved provenance now validate representable withdrawal of every temporary share; paid growth preserves the base origin mass. Rejected operations retain the pre-operation physical state. The regression also checks release and invalid saved shares. |
| Effective pool balance outside capacity | Failed | Saved balance at maximum with a positive rounding carry, or zero with a negative carry, was recognized as structurally valid. The first regression initially accepted it. | Validate the active residual against the real storage bounds; valid negative headroom at maximum remains accepted. |
| Unusable imported clock | Failed | A saved clock above Number.MAX_SAFE_INTEGER passed validation even though the world clock could not advance it. | Apply the simulation's numeric range to imported world time. |
| Player-facing disclosure of hidden techniques | Failed | The public user guide and generated cheatsheet described the activation, eligibility thresholds and five advanced examples; the public feature table exposed the alternate call. | The public guide now contains only ordinary usage. Hidden examples remain executable in [developer fixtures](verified-hidden-examples.md) and internals in [developer inventory](feature-internals.md). A regression scans the public-facing documents for leaked activation details. |

The three numerical defects and the disclosure were independently checked against source and targeted regression. All corrections are local audit work. Previously published Git history, developer source, and the current deployment have not been altered by this audit.

## M0 — Audit and baseline

| Requirement | Status | Source / evidence | Known limitation |
|---|---|---|---|
| Trace paid operation and transaction boundaries | Verified | [runtime.ts](../../src/engine/runtime.ts) `Machine.step`, [native.ts](../../src/engine/native.ts) `prepare`, [energy.ts](../../src/engine/energy.ts) `prepareCharge`; physical-energy and runtime tests. | Atomicity is per native call; a failed later call leaves the successful prefix committed. |
| Identify persistence/discovery boundaries | Verified | [storage.ts](../../src/playground/storage.ts) `validateWorld`, `validateWorkspace`, `saveWorkspace`; [model.ts](../../src/world/model.ts) `physical`, `knowsMaterial`; materials, task-pricing, laboratory and browser import tests. | Sandbox/JSON inputs are user-authored experimental state. |
| Historical baseline test/build/spell and performance measurement | Verified | [original M0 checkpoint](../implementation-progress.md#milestone-0-baseline) at `79deb00`: 84 unit cases, 11 browser cases, offline build and six workloads; benchmark source and [M16 comparison](../verification.md#milestone-16-final-overhaul). | Historical M0 results were inspected; M0 was not rebuilt. The audited implementation receives fresh tests and measurements below. |
| Development checkpoint and independence of later work | Verified | Git history contains the baseline commit and ordered milestone commits; new work lives on `audit/milestones-0-16`. | No push or deployment is authorized. |

## M1 — Material registry and energy units

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Fixed conversion 1 ME = 5,000 J; finite nonnegative work | Verified | [units.ts](../../src/world/units.ts) `JOULES_PER_ME`, `joulesToME`, `meToJoules`; materials, physical-energy, independent formula sweep. | Unrepresentable results reject; efficiency must exceed zero for positive work. |
| Extend material registry; five starter constants remain; Wood/Iron by-name discovery | Verified | [materials.ts](../../src/world/materials.ts) `defaults`, `validateMaterials`; [catalog.ts](../../src/language/catalog.ts); [native.ts](../../src/engine/native.ts) Identify/Scan/Material; materials and materialization tests. | Known and imported physical blueprints are independent sources of physical information; direct by-name lookup requires discovery. |
| Validate default/custom settings and migrate older registry revisions | Verified | `validateMaterials`, `validateReconstructionInputs`, [costs.ts](../../src/engine/costs.ts) `validateSettings`; materials, stabilization, task-pricing, thermal and interface-energy tests. | User-requested explicit zero coefficients remain valid where the law allows them. |

## M2 — Geometry and mass

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Six supported geometry measurements; kg, m², m³, sphere cubic scaling | Verified | [geometry.ts](../../src/world/geometry.ts) `measure`, `derived`; geometry and guide tests. | Supported ideal primitives; Plane has zero volume, no mesh/irregular shape solver. |
| Resolve mass, density, volume precedence and Quantity alias (0.1 kg/unit) | Verified | `resolveBody`, `massFromQuantity`, `defaultBody`; [native.ts](../../src/engine/native.ts) Create and Modify; geometry and independent equivalent-launch tests. | Explicit triples must agree within relative 10⁻¹² mass tolerance; physically tiny unrepresentable combinations reject. |
| Create/modify/blueprint conflicts, planes and legacy geometry | Verified | `restoreBody`, [storage.ts](../../src/playground/storage.ts) `sanitizeBlueprint`; geometry/materialization, editing and blueprints browser tests. | Ordinary matter/projections enforce mass-volume-density; phenomenon/energy effective mass and living profiles are modeled separately. |

## M3 — Physical energy accounting

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| One quote for physical components + overhead and executor efficiency | Verified | [costs.ts](../../src/engine/costs.ts) `quote`; [physical.ts](../../src/engine/physical.ts) `physicalChange`; `supplyME = ΣJ/(5000 × efficiency)` plus configured overhead; physical-energy, motion, thermal and independent formula sweep. | Legacy scaled and additive overhead policies differ; physical equivalence does not imply equal total fees when instruction/control tasks differ. |
| Reserve, input/output and transfer loss control | Verified | [energy.ts](../../src/engine/energy.ts) `transfer`, `prepareCharge`, `outputCapacity`; energy, invariants, physical-energy, final-regression. | Shared one-second rate windows; authored changes to trusted sandbox pools remain outside DSL conservation. |
| Nonfinite/out-of-range failures, no debit/mutation of rejected physical operation | Verified | [units.ts](../../src/world/units.ts) `finite`, `addWithRemainder`; prepared effects in `Machine.step`; physical-energy/final-regression and independent regression. | Prior successful calls, including observation, remain paid; binary64 component summation and bounded representability apply. |
| Estimate matches same execution and source state | Verified | [runtime.ts](../../src/engine/runtime.ts) `estimateProgram` clones world and uses same cast path; [app.ts](../../src/playground/app.ts) `estimate`; physical-energy, debugger, task-pricing and audit equivalent-launch/fire tests. | Completed rehearsal equals live cast on unchanged initial state. Rehearsal is intentionally capped at 3,000 instructions and stops at unseen discoveries; competing casts/time changes alter the quote. |

## M4 — Heat and phenomena

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Sensible heat `m c ΔT`, fusion/vaporization per crossed boundary | Verified | [thermal.ts](../../src/engine/thermal.ts) `thermalChange`, `latentHeat`; thermal and debugger tests. | Configured fixed transitions; no phase-volume expansion or pressure-dependent/mixed-phase equilibrium. |
| Cooling removes heat, default 0.25 work per joule, no refund | Verified | `thermalChange` cooling ratio and separate heatRemovedJ; thermal, physical-energy, final-regression cases. | Surroundings are an implicit heat sink; no heat diffusion/energy extraction. |
| Fire surface-area design law and adjustable intensity model | Verified | `fireEnergy`, [materials.ts](../../src/world/materials.ts) `thermalDefaults`: 5,000 J/m² at 873.15 K, default exponent 2; thermal and independent fire sweep compare absolute-temperature formula. | Calibration is provisional; Fire has no combustion propagation or collision heat transfer. |
| Temperature boundaries, invalid extreme input, creation/copy/modify/restore consistency | Verified | `checkTemperature`, `physicalChange`; thermal, physical-energy, final-regression and geometry cases. | Supported material profile ranges, not universal physical phase simulation. Legacy authored state may require sandbox correction. |

## M5 — Motion

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Kinetic delta and momentum pricing across Create/Modify/finite impulse | Verified | [motion.ts](../../src/engine/motion.ts) `motionChange`; [native.ts](../../src/engine/native.ts) ApplyForce; retained mass positive kinetic gain plus gained mass ½mv², controlled impulse and 1 J/N·s; motion and independent equivalent-launch tests. | Classical speed cap of 3,000,000 m/s on spell-controlled motion. |
| Equivalent launches, braking, direction changes, coasting and direct displacement | Verified | Motion tests and independent sweep check computed final velocity, joules, estimator parity; [simulation.ts](../../src/world/simulation.ts) `move`; debugger/simulation browser cases. | Position and orientation edits have cast overhead distinct from kinetic work; braking gives no ME refund. |
| Define gravity/rotation/acceleration domain | Verified | `checkSpellAcceleration`, `move`, [language guide](../language.md#motion-turning-and-braking), motion tests. | No gravitational field, torque or angular work solver. Nonzero sustained spell acceleration is rejected; sandbox may author it. |

## M6 — Temporary materialization

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Temporary versus verified permanent origin, capture paying supplier; resizes/copies | Verified | [provenance.ts](../../src/world/provenance.ts) `resizeProvenance`, `validateProvenance`; [native.ts](../../src/engine/native.ts) Create/Modify; materialization/stabilization/reconstruction tests. | Unknown older material becomes legacy; temporary creation and added mass do not become verified stock. |
| Reference sword geometry and physical pricing: Wood 0.48 kg → 10 ME, Iron 1.574 kg → 60 ME | Verified | [materials.ts](../../src/world/materials.ts) `referenceSwords`, [costs.ts](../../src/engine/costs.ts) `materializationWork`; materialization calibration cases. | Reference sizes/coefficient calibrations are editable; figures exclude casting overhead. |
| Preserve supplier shares across extreme growth and saves | Verified | Independent audit regression was initially Failed; guarded representability in `resizeProvenance` and `validateProvenance`; 96-case targeted matter regression and full suite. | Unrepresentable share changes are rejected rather than silently converted into permanent mass. |

## M7 — Automatic maintenance

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| World-owned ongoing stabilization independent of cast lifetime/clock partition | Verified | [stabilization.ts](../../src/world/stabilization.ts) `planStabilization`, `supplyGroups`, `prepareStabilizationLedger`; [simulation.ts](../../src/world/simulation.ts) `advance`; stabilization, final-regression, simulation browser tests. | No upkeep while world time is paused; supplied watts divided by 5,000 and current supplier efficiency. |
| Reference Wood 0.05 ME/s and Iron 0.5 ME/s, shared limits and ordered competing objects | Verified | `referenceSwords`, `stabilizationPower`, budget/reservation logic; stabilization/materialization/final-regression tests. | Values at full efficiency; eligible zero configured coefficients intentionally eliminate charge. |
| Supply interruption, loss, release, handoff and reload, extreme balance headroom | Verified | `prepareSupplyLoss`, `advance`, `energyRemainder`; stabilization, reconstruction, reinforcement and final-regression. | A shortage removes temporary matter or unfunded additions; explicit release is restricted to supplier authority. |

## M8 — Permanent reconstruction and equivalent exchange

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Consume compatible verified permanent stock with optional configured composition | Verified | [reconstruction.ts](../../src/engine/reconstruction.ts) `collectStock`, `planWithdrawals`, `prepareReconstruction`; [materials.ts](../../src/world/materials.ts) recipe validation; reconstruction tests. | Equivalent exchange is mass and configured material compatibility, not chemistry or arbitrary transmutation. |
| Preserve leftovers and atomic consumption; reject temporary/legacy/stale/duplicate inputs | Verified | `planWithdrawals`, guarded commit, provenance and geometry; reconstruction, final-regression, independent extreme-mass regression; browser reconstruction. | Unrepresentable withdrawals reject. Recipes accept only configured nonrecursive ingredients. |
| Permanent base has zero upkeep; configurable assembly and conditioning | Verified | `ReconstructionJPerKg` default 1,000 J/kg, per-input thermal/motion delta, provenance; reconstruction, stabilization and browser reload/zero-upkeep tests. | Assembly and conversion are calibrated magical work; no chemical enthalpy model for changing material composition. |

## M9 — Structural integrity

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Material geometry/area/section modulus and condition set strength | Verified | [structure.ts](../../src/world/structure.ts) `section`, `structuralStrength`, `structuralLoad`; tension/compression/shear/bending cases, structure tests. | Ideal representative section strength; cones use representative radius/axial section. |
| Temporary factor 0.775; permanent/temporary mixtures, progressive damage and geometric scaling | Verified | `structuralLoad`: strength × origin factor × condition × control factor; direct force/area or bending via section modulus. Default damage onset 0.3, coefficient 0.15; structure, reinforcement, final-regression. | Condition scalar and quadratic damage model, no strain or fragment solver. |
| Breakage/damage consequences, paid explicit loads | Verified | `prepareStructuralDamage`, [native.ts](../../src/engine/native.ts) ApplyLoad, `cost.loadJPerN` default 0.1 J/N plus overhead; structure/impact/browser tests. | Temporary breaks disappear; permanent material remains damaged. Ordinary explicit condition edits act on scalar condition rather than simulate repair chemistry. |

## M10 — Physical interactions and collisions

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Bounded deterministic contacts, swept time-of-impact, momentum/energy accounting | Verified | [collision.ts](../../src/world/collision.ts) `collider`, `firstCollision`, `resolveCollision`; `advance` splits clock at first impact. Reduced mass × closing speed gives impulse; lost normal energy = ½ impulse × closing speed; collision suite and browser impact test. | Classical constant-velocity supported bodies only. AABB proxies, sampled portals. |
| Once-per-contact damage, failure, delivered effects and persistence | Verified | `pruneContacts`, `prepareStructuralDamage`, saved contact pair validation; collision, biology, reinforcement and final-regression tests. | Default representative contact duration 0.01 s; contact area bounded by sections. Events have deterministic numerical/event-count caps. |
| Full physical interactions beyond the bounded contact domain | Partial | Source excludes liquids, phenomena, isolated or time/spatially transformed bodies, and sustained acceleration; no friction/restitution/rotation solver. | These extensions are outside the finalized M10 contact model. Fire has no impact heat/damage, and no gravity or fluid dynamics. |

## M11 — Hidden advanced techniques (developer-only)

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Independent mastery/control eligibility, own temporary solid, stability/output and protected funds | Verified | [reinforcement.ts](../../src/world/reinforcement.ts) `controlSupply`, `prepareControlTransfer`; [costs.ts](../../src/engine/costs.ts) `controlDefaults`; reinforcement tests. | Fixed discipline profile rather than skill progression. |
| Diminishing returns, cap, paid setup and continuing extra supply | Verified | `reinforcementFactor` and `controlSupply`; gain rises logarithmically with delivered power relative to minimum supply, capped at configured maximum. Setup and ongoing supply are billed independently; reinforcement and collision tests. | Strength benefits restricted to supported solid mechanics; eligible assignments are evaluated live. |
| Supply loss removes only extra reinforcement; no free repair or copied authority | Verified | `planStabilization`, `prepareControlTransfer`, physical blueprint/record field filter; reinforcement, stability and final-regression tests. | Existing damage persists. No hidden authority is exported in physical templates. |
| Keep techniques in developer records | Verified | Previously Failed on baseline; player-facing guide/cheatsheet/feature rows sanitized, internal inventory and examples relocated, checker tests public docs and executes five internal fixtures. | Open source and repository history remain accessible to repository readers. This audit does not revoke past disclosures or change production. |

## M12 — Biological boundaries

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Temporary matter transformations, explicit incorporation and permanent intake | Verified | [biology.ts](../../src/world/biology.ts) `prepareIncorporation`, `checkLivingGrowth`, provenance; biology, reconstruction, materialization and browser cases. | Compatible verified liquid Water is the supported permanent intake. Four incorporation modes share one abstract boundary mechanism. |
| Temporary mass vanishes on intake; prior injury/impact persists; no direct living-mass creation | Verified | `prepareIncorporation`, `checkLivingGrowth`, collision/structural and rewind integration; biology, final-regression, spacetime tests. | Living physiology uses condition and mass; no tissue, digestion, organ health or nutrition model. |
| Detailed biological modeling beyond explicit boundary events | Partial | Abstract body profile and condition implemented; comprehensive physiology absent. | Outside the finalized boundary-event acceptance scope. |

## M13 — Observation, complexity and precision

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Paid information effort by access, scope, candidates/filter/results, depth | Verified | [information.ts](../../src/engine/information.ts) `rangeUnits`, observation/identify/blueprint metrics; [native.ts](../../src/engine/native.ts) Search/Detect; task-pricing tests. | Logarithmic distance and information values are configurable proxies, not an information-theory model. |
| Semantic task complexity and requested precision channels; equivalent forms | Verified | [task.ts](../../src/engine/task.ts) `creationTask`, `bodyTask`, `controlTask`; [costs.ts](../../src/engine/costs.ts) `quote`; task-pricing/physical-energy tests and guide coverage. | Same physical work can have different operation overhead. Requested precision affects fee rather than adding measurement noise. |
| Preserve discovery despite preparation/rehearsal | Verified | `knowsMaterial`, discovery-required actions and rehearsal guard in runtime; task-pricing, materials and browser cases. | Discovery is world-local; trusted registry/configuration/blueprint inputs are available for explicit experiments. |

## M14 — Spatial and temporal manipulation

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Configurable setup work and upkeep for supported local effects | Verified | [special.ts](../../src/engine/special.ts), [costs.ts](../../src/engine/costs.ts) `spacetimeDefaults`: portal 250 J per meter with 1 m floor, scale 500 J/doubling, isolation 500 J, local time deviation 1,000 J/unit, reverse 250 J/s age plus 250 J/m displacement; ongoing 0.1/s of initial work; spacetime-energy tests. | Fictional calibrated setup and contracted upkeep. No per-traversal charge. |
| Portal, scale, local time, shortage, handoff and restoration conservation | Verified | `special`, [spacetime.ts](../../src/world/spacetime.ts), `planStabilization`, `advance`, `cyclesPerSecond`; spacetime-energy, special, final-regression and browser tests. | Accelerated local time does not increase normal energy recovery. Reverse cannot create a destroyed identity or restore energy/ownership. It charges regrowth. |
| General spacetime behavior beyond local supported transformations | Partial | Endpoint-sampled portal travel, local scale/isolation/time effects only. | No full global time travel, relativity, portal orientation mapping, or explicit general portal/isolation release operator; unsupported domains remain documented. |

## M15 — Interface, guides, migration and persistence

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Expose component joules/ME, condition, supplier obligations and upkeep | Verified | [app.ts](../../src/playground/app.ts), [energy-view.ts](../../src/playground/energy-view.ts), [storage.ts](../../src/playground/storage.ts) UI settings and inspects; interface-energy, debugger, task-pricing, load/clock browser tests. | Inspector shows current simulated state and estimates for rehearsal prefix. |
| Expose configurable law settings without losing custom/zero values | Verified | `settingsPanel`, `validateSettings`, `validateMaterials`; interface-energy, material, task and migration tests. | Local experimental rules; changes affect later quotes/maintenance. |
| Legacy world/workspace/scenario/blueprint import, load, reset and export | Verified | `validateWorld`, `validateWorkspace`, `sanitizeBlueprint`; geometry, stabilization, interface-energy, browser migration/blueprints/laboratory; independent invalid-carry and unusable-clock guards. | Trusted authored worlds may contain older unsupplied effects and legacy matter. Script activation stacks are session-local. |
| Save, reload and Load Spell with draft protection/no implicit execution | Verified | `saveWorkspace`, app loader and toolbar; 3 loader cases, local mirror and workspace roundtrip. | Browser-origin storage; separate optional Vite local mirror. |
| Player documentation and hidden developer record separation | Verified | [public guide](../USER_GUIDE.md), [public cheatsheet](../SPELL_CHEATSHEET.md); 288 public native examples covering 52 functions/134 parameter slots at least five times each, 5 thermal and 7 syntax patterns; five hidden developer fixtures execute separately. | No player-facing activation instructions on this branch; a public source repository cannot make developer-source techniques confidential. |

## M16 — Final regression and calibration

| Requirement | Status | Source / executed evidence | Known limitation |
|---|---|---|---|
| Complete unit/integration and conservation/extreme-input regressions | Verified | `npm test` — **340/340** cases in 27 files, including 26 original final-regression and 12 independent audit cases. | Regression coverage is bounded by authored cases, not proof over all binary64 inputs. |
| Full production build and browser suite | Verified | `npm run build` succeeded, TypeScript checked, 571.10 kB offline HTML. `npm run test:browser` — **31/31** passed on the same local artifact, including offline execution, persistence, migration, pricing, responsive Load Spell and physical effects. | Desktop Chromium, simulated responsive screen sizes; no deployment. |
| All nine starting scenarios, twenty original spell outcomes and operation reference examples | Verified | Library/final-regression and `npm exec --offline -- vite-node scripts/guide-examples.ts --check` passed **305** total public/developer examples and patterns. | Intentional exhaustion/identity failure scenarios verify failure semantics. |
| Balance and compare the six M0 workloads with current build | Verified | `npm run benchmark` completed all six workloads and balance reference casts; [raw audit measurements](audit-benchmark.json). The M0/M16 comparison below retains historical results. | Single-machine run; Thermal exchange mass workload changed from 2 kg to 0.1 kg during M4 so interpreter timings are not strictly like-for-like. |

## Additional placeholder and domain classification

| Functionality | Status | Source | Limitation / scope |
|---|---|---|---|
| Gravitational potential-work calculation, actual thermal conduction and elastic-deformation solver | Missing | [costs.ts](../../src/engine/costs.ts) exposes a potential component; [materials.ts](../../src/world/materials.ts) stores conductivity and elastic modulus. There is no corresponding calculation in [physical.ts](../../src/engine/physical.ts) or [simulation.ts](../../src/world/simulation.ts). | Dormant metadata, deliberately beyond the specified M5/M10 physical domain. |
| Complete combustion, automatic fire damage, fluid and rotational interactions | Missing | [thermal.ts](../../src/engine/thermal.ts), [collision.ts](../../src/world/collision.ts), [simulation.ts](../../src/world/simulation.ts). | Pricing, unsupported-geometry checks and bounded classical collisions operate. Full interactions are not completed capabilities. |
| Actual learning/progression, detailed biological physiology and global temporal causality | Missing | [reinforcement.ts](../../src/world/reinforcement.ts), [biology.ts](../../src/world/biology.ts), [special.ts](../../src/engine/special.ts). | The finalized plan uses profile-gated control, explicit intake boundaries and local physical snapshots; no broader simulation was specified. |
| Authenticated workspace sharing and cross-device automatic read-back | Partial | [storage.ts](../../src/playground/storage.ts), [vite.config.ts](../../vite.config.ts), mirror tests. | Local browser storage and optional write-only Vite mirror work. Authenticated sharing and durable concurrent read-back remain outside M15. |

## Independent performance comparison

All workloads completed on the same CPU model, Node and Chromium versions as the historical M0/M16 records. Values are median ms, lower is faster.

| Workload | M0 | M16 | Audit | Audit p95 |
|---|---:|---:|---:|---:|
| Parse Thermal exchange | 0.0164 | 0.0089 | 0.0088 | 0.0253 |
| Compile Thermal exchange | 0.0371 | 0.0180 | 0.0166 | 0.0450 |
| Clone/run Thermal exchange | 0.0816 | 0.0779 | 0.0840 | 0.1750 |
| Four concurrent mass surveys | 0.3631 | 0.4281 | 0.4250 | 0.7547 |
| Viewport redraw, 4 entities | 2.3 | 2.0 | 2.1 | 2.9 |
| Viewport redraw, 64 entities | 7.8 | 4.4 | 5.5 | 7.0 |

Concurrent surveys remain approximately 17% slower than M0. The audit 64-entity median is approximately 25% slower than its single M16 measurement and 29% faster than M0; its p95 improved against both. These are relative timings for single warmed runs, not a stable performance certification. No optimization target was added to the original milestone.

Balance references retained Wood 10 ME / 0.05 ME/s and Iron 60 ME / 0.5 ME/s physical setup/upkeep before applicable fees; Fire creation with separate launch and combined launch both reported 2,513.274 J phenomenon, 20 J kinetic and 2 J momentum work. Their total fees differed by operation overhead. The unsupported extreme-temperature fire cast charged zero. A 1 MN supported load paid 20.445 ME, while the unaffordable 10 MN case quoted 200.445 ME and paid zero.

## Reproducibility and final checkpoint

Executed targeted tests: the original mass-share reproduction failed, then the 96-case matter/conservation regression passed; the two malformed-save reproductions failed before the validation fix, then the 53-case targeted persistence/conservation run passed. The final independent numeric sweep and documentation regression passed 12/12. The complete local unit suite, 31 browser tests, generated reference checker, production build and benchmark/balance runs all passed. The historical M16 benchmark was preserved.

Main and the production application remain untouched by all audit changes.
