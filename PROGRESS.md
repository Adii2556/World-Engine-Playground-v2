# World Engine Playground V2

Branch `overhaul/physical-energy`. Latest verified milestone: M15. Previous milestone: M14 (`6a3b67b`). The implementation checkpoint `9a55127` passed 299 unit tests (5 interface and migration tests), 28 browser tests and the production build. The targeted regression passed 103 unit tests and 11 browser tests.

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

## Pending milestones

- M16 (next): Regression, balancing and benchmarks.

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

## Known issues and limits

- Collision proxies are world-aligned boxes for solid classical matter, living bodies and projections at constant velocity. Curved shapes use bounding boxes, round sections use representative axial strength, and nonclassical time/space, sustained acceleration, liquids, friction and rotation are outside the current contact approximation. Portal travel keeps its existing endpoint teleport behavior. Stationary initial overlaps are permitted. Simultaneous event processing is bounded.
- Biological boundaries are explicit events: overlap or external impact is not intake. No anatomy, metabolism, tissue regeneration, clone intelligence or fluid contact simulation. Old living records without provenance are unverified legacy bodies; direct sandbox edits remain trusted laboratory controls.
- Structural coefficients, fatigue and advanced control thresholds are provisional simulation approximations. No fragment generation or mastery progression system yet.
- Precision prices additional numeric resolution effort; the deterministic simulation still returns exact supported values. Information units are experimental gameplay pricing proxies.
- Portal span and persistent-effect upkeep are calibrated at casting. Moving anchors can change the effective travel span; portals retain sampled endpoint entry and have no per-traversal fee. Separate voluntary release commands for portals and isolation, physically complete spacetime mechanics and balance calibration remain outside this checkpoint.
- The existing checkpoint `9a55127` contains the M15 implementation together with previously unrelated editor, storage, launcher and Vite changes. The M15 verification covers that complete checkout.

## Working method

- Inspect relevant files only and reuse existing utilities. Avoid speculative features, unrelated refactoring, redundant tools and unnecessary agents.
- Implement first, run targeted tests, then full unit/browser regression and production build. Commit independently working milestones and update this file after verification.
- Keep summaries concise. Detailed prior results remain in [checkpoint history](docs/implementation-progress.md), with acceptance criteria in the [milestone plan](docs/implementation-plan.md).
