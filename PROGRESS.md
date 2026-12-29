# World Engine Playground V2

Developer implementation and release record.

Latest verified milestone: M16, released from `overhaul/physical-energy` to `main` at application commit `4faea07ffe184b45e145501880cb5a5bb7d8ff0c`. [Vercel production](https://world-engine-playground-v2.vercel.app/) is Ready. The M16 regression passed 325 unit tests (26 final conservation, balance and extreme-input cases), 30 browser tests and the production build. All six benchmark workloads and balance references completed. Subsequent fixes expanded verification to 328 unit tests and 31 browser tests, with all 31 passing on the live production website. See [final verification and M0 comparison](docs/verification.md#milestone-16-final-overhaul).

## Post-overhaul deployment audit

- The audit found production serving the original `main` commit `b7757f2`. The overhaul was subsequently fast-forwarded into `main` and deployed successfully. Load Spell is adjacent to Save in the toolbar, with persistent labeled controls across desktop, tablet and mobile widths.
- Static hosted Save now uses browser storage without sending an unavailable local mirror request. Vite dev and preview advertise the local mirror, which validates incoming spell IDs and workspace shape and rejects oversized requests. A browser check confirmed both Vite modes still request the mirror. The targeted mirror and migration suite passed eight cases.
- Final local regression passed 328 unit tests, 31 browser tests, type checking and the production build. The complete cheatsheet re-executed 305 examples and programming patterns. [Deployment and feature audit](docs/deployment-audit.md) records the pre-release comparison and remaining model boundaries.
- Production release verification passed all three targeted Load Spell browser cases and all 31 full browser regression cases against the live website. Tests covered responsive Save/Load visibility, Save → refresh → load, saved and built-in spell search and preview, draft protection, loading without execution, legacy save migration, physical energy accounting, matter reconstruction, collisions, biological boundaries, reinforcement, spacetime upkeep and other UI workflows.
- Production deployment `dpl_9m4tATREoSaWtMrsvucVVv845VBe` was confirmed Ready on `main` at the verified application commit. The local and remote development and production branches matched at release.

## Independent post-release audit (local development branch)

- Audited the original checked-in M0–M16 plan from `79deb00`. The [requirement-by-requirement developer matrix](docs/developer/milestone-verification-matrix.md) records source evidence, independently reproduced defects, corrections, actual test results, and the remaining physical-model boundaries.
- Corrected loss of temporary supplier shares at extreme mass precision, invalid imported storage residuals and unusable saved clock values. Player-facing documentation was also corrected, with internal instructions retained only in developer records.
- All 340 unit/integration cases (including 12 independent audit regressions), all 31 local browser cases, 305 public/internal executable examples and patterns, production build, and all six performance workloads passed. [Audit benchmark](docs/developer/audit-benchmark.json) is separate from the historical M16 measurement.
- These corrections exist on the local `audit/milestones-0-16` branch. No production change or remote push was made for this audit.

## Completed milestones

- M0: Audit, baseline and implementation plan.
- M1: Material registry, discovery, shared J/ME units and settings migration.
- M2: Consistent mass, quantity, density and geometry.
- M3: Shared energy quotes, efficiency and atomic paid operations.
- M4: Heating, cooling, phase transitions and fire pricing.
- M5: Kinetic work, momentum control and braking.
- M6: Temporary matter provenance, suppliers and reference calibration.
- M7: Clock-based stabilization and deterministic shortages.
- M8: Permanent reconstruction, compatible stock and leftovers.
- M9: Structural strength, geometry, condition and progressive failure.
- M10: Swept contacts, inelastic normal impulses, impact stress, and persisted contact pairs.
- M11: Mastery-gated structural control, diminishing returns, independent ongoing supply and release.
- M12: Explicit biological boundaries, temporary matter consumption, verified permanent intake and dependent projections.
- M13: Information-based observation, semantic control complexity, resolution-channel precision and safe pricing previews.
- M14: Configurable spatial and temporal work, world-clock supplier obligations, conservation safeguards and paid restoration.
- M15: Component-level energy reporting, condition and supplier inspection, labeled physical pricing settings, updated guides and validated v2 save migration.
- M16: Final regression across all nine scenarios and twenty built-in spells, combined energy/material conservation, extreme-input guards, force-scaled structural load pricing and M0 benchmark comparison.

## Pending milestones

- All planned overhaul milestones M0–M16 are complete. The model boundaries below remain for future work.

## Architectural decisions

- 1 ME = 5,000 J. Prepare physical work and validate funding before committing effects.
- World-clock upkeep belongs to the recorded suppliers of temporary kilograms. Reconstructed permanent stock needs no upkeep.
- Geometry determines load-bearing sections. Strength uses the selected failure mode, origin factor (temporary default 0.775) and saved condition.
- `Modify.ApplyLoad` evaluates one supported load cycle. `Modify.ApplyForce` applies a free-body impulse.
- Permanent structural failure preserves mass and identity at zero condition. Fully temporary failure removes the entity.
- Collisions split world-clock intervals at first contact. Normal velocity is shared according to mass, and tangential velocity is retained. Contact impulse / 0.01 s supplies compression force. The smaller load-bearing section limits the overlapping contact patch (1% minimum for edge contacts). Continuing contacts can transmit additional impulses without another damage cycle until separation.
- Developer-only M11: A disciplined living caster may use the existing `Modify.TransferEnergy` on their own temporary solid. Amount is requested delivered ME/s. Setup costs one second's equivalent physical work plus cast overhead; the clock charges additional power divided by efficiency. Zero withdraws the assignment. Minimum stabilization has priority, and partial shortages end only the extra supply.
- Developer-only balance: `discipline.mastery >= 0.85`, `control >= 0.8`, stability >= 0.8 and effective output >= 5 ME/s. The factor is capped at 3 and equals `1 + 0.75 × mastery × control × stability × ln(1 + additional / max(minimum, 0.01))`; additional power is capped at 20 ME/s. Optional `advancedControl` settings override these values. The new veteran scenario has a qualified profile; older saves without a profile retain ordinary eligibility.
- `Modify.Incorporate` is an explicit boundary crossing. Temporary kilograms vanish first; verified compatible permanent liquid Water may be retained at an assembly and conditioning cost. Direct or temporal increases of living mass are rejected. Condition healing remains supported.
- Living entities retain world or unverified legacy provenance. Nonmatter physical blueprint copies become temporary projections with paid creation, supplier upkeep, and abstract condition-based impact failure. They carry no energy store or biological authority.
- Information costs use normalized access, depth, search extent, candidate, filtering and returned-result units (default 0.006 ME/unit). Material identification uses visible structural/category proxies rather than hidden registry values. Rehearsals quote and stop at undiscovered material observations until live discovery; the estimate display omits rehearsal results.
- Task complexity uses resolved geometry and independent physical control channels, plus logarithmic coordination for existing supplier obligations. Precision is requested extra resolution levels multiplied by applicable channels and the existing precision coefficient. Information and precision are charged once, separately from physical joules and efficiency.
- Spatial setup work defaults to 250 J/m of portal span at casting (1 m minimum), 500 J per doubling of compression or expansion factor, and 500 J per isolated anchor. Temporal setup work defaults to 1,000 J per unit of deviation from normal time rate. Reverse adds 250 J/s of record age and 250 J/m of restored displacement to the applicable physical restoration work. All coefficients are configurable under `cost` and use the normal executor-efficiency conversion.
- Persistent effects request delivered watts equal to setup joules times `cost.spacetimeUpkeepPerSecond` (default 0.1/s). The clock shares the existing balance and output budget across minimum stabilization, spacetime and optional reinforcement, in that priority order. Local effects use entity identity and scale/isolation/time order; portals use saved link order. `spacetimePaid` tracks the actual supplier's ongoing ME expenditure. A shortage releases only the affected transformation at the last funded instant, retaining already delivered physical changes.
- Executor handoff preserves existing obligations. A paid recast replaces one assignment, and a normal scale or time rate clears its assignment. Portal removal follows anchor removal. Scans and temporal records exclude supply assignments and energy state. Recovery and capacity growth use condition and `min(1, TimeRate)` on the world clock, so acceleration grants no extra energy and freezing cannot suspend obligations. Older settings inherit defaults; existing scenario-authored or legacy effects without suppliers remain laboratory state.
- The Energy monitor displays accumulated physical components in joules and casting fee components in ME for live casts and completed rehearsal prefixes. These totals survive detailed log eviction. The Upkeep tab derives supplier requests from the current matter and effect assignments, including delivered watts and ME/s at current efficiency. Paid upkeep ledgers remain separate. Condition, effective output and the three upkeep categories are visible in the inspector.
- Laboratory settings exposes labeled casting, spacetime, material energy and structural condition coefficients alongside the full editable JSON. Existing settings, including explicit valid zeroes and optional fields, are preserved through migration.
- Workspace loading validates active world, reset baseline and scenario library separately. Missing world rules inherit an independent copy of workspace rules (or current laboratory rules on standalone scenario import). An active world's saved rules drive the editor and simulation. Reset restores the full scenario snapshot, including rules. Old physical blueprints are normalized and nonphysical fields are stripped; no supplier history is invented for legacy matter.
- M16 balance: `Modify.ApplyLoad` charges configurable fictional structural work `forceN × cost.loadJPerN` (0.1 J/N default), alongside the normal overhead and efficiency conversion. Small 85 N specimen tests remain inexpensive, a 1 MN reference costs 20.445 ME, and a 10 MN reference requires 200.445 ME and is rejected by the ordinary caster. The 5,000 J/ME exchange, Wood/Iron 10/60 ME materialization and 0.05/0.5 ME/s upkeep calibrations remain intact.
- M16 conservation: cast fees, transfer principal/delivery and clock changes use compensated balance remainders. Input/output meters retain residuals across saves; boundary checks include the residual and clock allocation recognizes small representable headroom alongside huge reserves or meters. Unrepresentable aggregate material supply rates terminate the affected obligation. Existing save fields remain compatible; missing `loadJPerN` defaults on load.
- Final M0 benchmark medians (ms, M0 → M16): parse 0.0164 → 0.0089, compile 0.0371 → 0.0180, interpreter 0.0816 → 0.0779, concurrent surveys 0.3631 → 0.4281, viewport 4 entities 2.3 → 2.0, viewport 64 entities 7.8 → 4.4. Concurrent surveys increased 18% at the median and 39% at p95; the final offline HTML grew 14.4%. Full precision and measured energy references are in [benchmark.json](docs/benchmark.json).

## Known issues and limits

- Collision proxies are world-aligned boxes for solid classical matter, living bodies and projections at constant velocity. Curved shapes use bounding boxes, round sections use representative axial strength, and nonclassical time/space, sustained acceleration, liquids, friction and rotation are outside the current contact approximation. Portal travel keeps its existing endpoint teleport behavior. Stationary initial overlaps are permitted. Simultaneous event processing is bounded.
- Biological boundaries are explicit events: overlap or external impact is not intake. No anatomy, metabolism, tissue regeneration, clone intelligence or fluid contact simulation. Old living records without provenance are unverified legacy bodies; direct sandbox edits remain trusted laboratory controls.
- Structural coefficients, fatigue and advanced control thresholds are provisional simulation approximations. No fragment generation or mastery progression system yet.
- Precision prices additional numeric resolution effort; the deterministic simulation still returns exact supported values. Information units are experimental gameplay pricing proxies.
- Portal span and persistent-effect upkeep are calibrated at casting. Moving anchors can change the effective travel span; portals retain sampled endpoint entry and have no per-traversal fee. Separate voluntary release commands for portals and isolation and physically complete spacetime mechanics remain outside the overhaul. Numerical results use bounded floating-point precision and the calibrated coefficients remain experimental.
- Final benchmarks measure single-run desktop Chromium workloads. Other browser engines, physical mobile devices and larger moving/impact-heavy scenes remain unmeasured. Browser activation stacks stay session-local. The existing HTTP workspace mirror has no automatic read-back or authenticated synchronization.

## 3D sandbox bridge recovery

- Reviewed the original preparation/P0 conversation, the four interrupted subsystem conversations and the current branch. The playable P0, spell library, bridge edge suite, and local assets were already delivered in Skydive's checkpoint. The standalone nonsolid helper was superseded by integrated Water. Chunk streaming and particles were present but still had host-integration gaps requiring the recovery changes.

- Verified the unchanged `water_creation` library spell through the integrated streamed sandbox and Three mesh lifecycle. The interrupted standalone helper was superseded by Skydive's existing cohesive Water parcel. Added a prepared-action phase guard for ice and vapor creation, seven regression cases, and documented the retained proxy limitations in the [sandbox handover](docs/skydive/HANDOVER.md#recovery-verification--water-representation).

- Recovered the committed particle pool and completed its host event wiring. Successful operation and supply-loss positions are captured before bodies can disappear or stream out. Rapier contact-start events with solver impulses provide impact positions. Ten focused FX and host-event tests passed. See [sandbox handover](docs/skydive/HANDOVER.md#recovery-verification--magic-particles).

- Skydive's checkpoint `1c8de56` included the previously interrupted 24-case bridge edge suite and fixed stale Rapier-to-WEP state by synchronizing before each instruction. Its bounded transform and structural-load support superseded the original rejection fixtures for those operations; the dedicated integration suite covers their successful and rejected cases.
- Ran 55 focused bridge and external-clock tests. All passed, including five new cases for streamed coordinate limits. Reproduced and corrected a host exception after an otherwise paid creation at `Position=(Pow(10,20),0,3)`. The new prepared-action guard rejects unrepresentable streamed coordinates before mutation/payment, with the supported limit recorded in [WEP integration](docs/skydive/WEP-INTEGRATION.md#references-and-risks).
- Completed chunk integration recovery. Removed the overlapping legacy arena population from fresh streamed worlds, synchronized streaming with the Rapier/WEP lifecycle, matched ground meshes to colliders, and validated snapshot slot and entity identities. All seven chunk unit tests and four new live-host tests passed, including 2,560 walking ticks across signed coordinates. See [sandbox handover](docs/skydive/HANDOVER.md#recovery-verification--chunk-streaming).
- The combined recovery Vitest run passed 435 tests across 37 files. Both production builds passed, all 31 original WEP browser tests passed and all five sandbox browser tests passed. Further activity on this branch is tracked in the [sandbox handover](docs/skydive/HANDOVER.md).

- Verified the previously integrated spell library and corrected field feedback for empty and busy quick-cast slots. The four assignments are visible in the HUD, draft and field casts share the guarded dispatcher, and gameplay checks focused input. The new browser regression brings the sandbox browser suite to six passing cases. Re-ran all 435 automated tests, both builds and all 31 original WEP browser cases. See [spell management recovery](docs/skydive/HANDOVER.md#recovery-verification--spell-management).

## Working method

Phase 3 finalization is recorded in [the sandbox Phase 3 report](docs/skydive/PHASE-3.md), with play instructions in [the sandbox player guide](docs/skydive/USER-GUIDE.md). The independent recovery baseline is `611f7f3`; the consolidated implementation checkpoint is `ed3eb8a`. Final verification passed 452 unit/integration cases, both builds, 31 original browser cases, nine sandbox browser cases and the isolated dev-mode field diagnostic. The final 1080p RTX 3050 workload averaged 143–144 FPS in all three phases with native reserve exhaustion correctly enforced. Readiness is READY WITH LIMITATIONS; the report lists operation and streaming boundaries.

- Inspect relevant files only and reuse existing utilities. Avoid speculative features, unrelated refactoring, redundant tools and unnecessary agents.
- Implement first, run targeted tests, then full unit/browser regression and production build. Commit independently working milestones and update this file after verification.
- Keep summaries concise. Detailed prior results remain in [checkpoint history](docs/implementation-progress.md), with acceptance criteria in the [milestone plan](docs/implementation-plan.md).
