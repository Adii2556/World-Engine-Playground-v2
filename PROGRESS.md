# World Engine Playground V2

Branch `overhaul/physical-energy`. Latest verified milestone: M11. Previous checkpoint: M10 (`7f3dc2e`). 253 unit tests (12 reinforcement tests), 22 browser tests and production build passed on the isolated staged checkpoint.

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

## Pending milestones

- M12 (next): Biological boundaries and provenance.
- M13: Observation, complexity and precision pricing.
- M14: Spatial and temporal pricing and obligations.
- M15: Interface, guides and migration.
- M16: Regression, balancing and benchmarks.

## Architectural decisions

- 1 ME = 5,000 J. Prepare physical work and validate funding before committing effects.
- World-clock upkeep belongs to the recorded suppliers of temporary kilograms. Reconstructed permanent stock needs no upkeep.
- Geometry determines load-bearing sections. Strength uses the selected failure mode, origin factor (temporary default 0.775) and saved condition.
- `Modify.ApplyLoad` evaluates one supported load cycle. `Modify.ApplyForce` applies a free-body impulse.
- Permanent structural failure preserves mass and identity at zero condition. Fully temporary failure removes the entity.
- Collisions split world-clock intervals at first contact. Normal velocity is shared according to mass, and tangential velocity is retained. Contact impulse / 0.01 s supplies compression force. The smaller load-bearing section limits the overlapping contact patch (1% minimum for edge contacts). Continuing contacts can transmit additional impulses without another damage cycle until separation.
- Developer-only M11: A disciplined living caster may use the existing `Modify.TransferEnergy` on their own temporary solid. Amount is requested delivered ME/s. Setup costs one second's equivalent physical work plus cast overhead; the clock charges additional power divided by efficiency. Zero withdraws the assignment. Minimum stabilization has priority, and partial shortages end only the extra supply.
- Developer-only balance: `discipline.mastery >= 0.85`, `control >= 0.8`, stability >= 0.8 and effective output >= 5 ME/s. The factor is capped at 3 and equals `1 + 0.75 × mastery × control × stability × ln(1 + additional / max(minimum, 0.01))`; additional power is capped at 20 ME/s. Optional `advancedControl` settings override these values. The new veteran scenario has a qualified profile; older saves without a profile retain ordinary eligibility.

## Known issues and limits

- Collision proxies are world-aligned boxes for solid classical matter at constant velocity. Curved shapes use bounding boxes, round sections use representative axial strength, and nonclassical time/space, sustained acceleration, liquids, living bodies, friction and rotation are outside the current contact approximation. Portal travel keeps its existing endpoint teleport behavior. Stationary initial overlaps are permitted. Simultaneous event processing is bounded.
- Structural coefficients, fatigue and advanced control thresholds are provisional simulation approximations. No fragment generation or mastery progression system yet.
- Unrelated editor, storage, launcher and Vite changes exist in the working tree. Keep them outside milestone commits.

## Working method

- Inspect relevant files only and reuse existing utilities. Avoid speculative features, unrelated refactoring, redundant tools and unnecessary agents.
- Implement first, run targeted tests, then full unit/browser regression and production build. Commit independently working milestones and update this file after verification.
- Keep summaries concise. Detailed prior results remain in [checkpoint history](docs/implementation-progress.md), with acceptance criteria in the [milestone plan](docs/implementation-plan.md).
