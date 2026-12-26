# World Engine Playground implementation report

[Open the offline application](../dist/index.html). The local Codex compiler, stack machine, shared world model, CodeMirror editor and canvas renderer are the delivered implementation. The [pre-change comparison matrix](comparison.md) records the baseline and the decision for each requested feature.

## Existing and retained

| Feature | Reason to retain it | Verification |
|---|---|---|
| Typed variables and functions, conditions, while loops, local source imports, named parameters, XYZ vectors and units | Existing spells depend on this syntax, scope and unit system | Compiler suite and all original library examples |
| Create, Destroy, Modify, Observe, Spatial and Temporal | The six families already implement explicit observation and local transformations | Runtime, special and invariant suites |
| Scan, imported blueprints and duplication | Physical copies receive fresh identities and exclude protected energy pools | Blueprint browser round trip and invariant suite |
| Singular executor, storage, reserve, transfer limits, recovery, binding and withdrawal | These rules preserve ownership and constrain concurrent draws on shared resources | Energy and cross-system invariant suites |
| Transport controls, editable spell library, persistent scenarios and offline deployment | Existing entry points already cover editing, imports, export, stepping, clock control, speed and reset | Original seven production browser cases |

## Improved

| Feature | Delivered change | Reason |
|---|---|---|
| Language validation and editor help | Strict list element and index types, finite math domains, catchable errors with source locations, catalog-based completion and hover help. A bound stop can no longer produce a false typed return. | Preserve declared types and explain failures at their origin. |
| Energy accounting and classification | The monitor reconciles fee components, sent principal, received energy and loss. Lifetime totals and maximum scale survive log eviction. The compile and estimate reports show a weighted score and tier. | Detailed logs have a bounded retention window. Principal and fees have different effects on balances. |
| Laws panel | Labeled controls for operation prices, coefficients, recovery and tier boundaries. Validated advanced JSON retains access to weights and custom material defaults. Older v2 settings receive descriptive tier defaults. | Common experiments can change one variable at a time. |
| Debugger and inspector | Console entries identify the cast and source line. Partial execution shows the failing line, preserved prefix, reason and paid fee. Inspector shows acceleration, per-cast consumption and effects. | An exhausted cast can leave successful changes in the world. |
| Long-running activations | Browser schedules multiple machines in creation order and exposes selection, pause, step and withdrawal. Generic temporal/spatial dispatch uses the executing machine’s context. | Spells need separate control while competing for the same storage and rate windows. |
| Viewport | Bounded movement trails can be toggled alongside velocity, binding, temporal, portal and transfer indicators. Reset and entity deletion clear the relevant history. | A velocity guide alone cannot show where an entity actually moved. |

## Newly implemented

- **Nine numeric helpers.** Abs, Min, Max, Ceil, Floor, Round, Sqrt, Pow and Clamp support typed positional and named inputs.
- **Collection operations.** Len, Count, First, Last, zero-based indexing, scoped for-in loops and filtered comprehensions operate on homogeneous lists. Existing .First and .Count spells still work.
- **Force.** Modify.ApplyForce uses a vector in newtons and a duration in seconds. It validates mass and result before charging, changes velocity once, and leaves displacement to clock advancement.
- **Discovery and sandbox creation.** Paid identification or scanning records the material in the world. Observe.Material resolves a known, configured definition. Sandbox creation can place an undiscovered sample using its defaults. Discovery persists with the scenario.
- **Examples.** Open **Mass survey** for paid observations, filtering and iteration. Open **Impulse trial**, cast it, then step the world clock to inspect the velocity and trail.

## Rejected

| Reference behavior | Reason |
|---|---|
| Fractionally manifested operations, automatic destruction refunds and binding discounts | These change Codex’s atomic-commit and pricing laws. |
| Free live-property reads, unrestricted energy writes, Drain and instruction-based regeneration | They bypass paid observation, shared storage accounting or simulation-time recovery. |
| One global active-spell lock | Codex assigns one executor per activation and permits concurrent machines. |
| A second interpreter, React shell, alternate function/import grammar and in-app test runner | Codex already supplies the corresponding runtime, editor and automated test entry points. |
| Automatic thermodynamics and planar world bounds | The reference’s per-tick interactions would change existing deterministic 3D scenarios and introduce material laws the user has left open. |

## Decisions and unresolved questions

The tier defaults of 20 and 50 are editable laboratory thresholds. They describe a spell and leave its fee formula independent. A discovered material needs a configured definition for creation by name. Physical blueprints remain available for sampled entities. These choices preserve the five built-in materials and existing creation behavior.

The eight-active-cast limit, 24 retained process records, 24 trail samples per entity and existing 100,000-instruction live budget bound browser work. Saving captures world state and discovery. Resuming an in-flight call stack across reload remains outside the v2 format. Canonical energy prices, training curves, authority to reassign a bound executor, continuous maintenance, collision physics and global time reversal remain unresolved. The [architecture guide](architecture.md) describes the model boundaries.

## Acceptance

| Milestone | Result |
|---|---|
| Audit | Before application edits, 57 original engine tests, seven original browser tests and the 20 reference engine tests passed. |
| Language | 74 tests and a type-checked production build passed after the initial language changes. |
| Runtime | 77 tests and TypeScript checking passed after force, discovery and accounting changes. |
| Experimentation | 79 tests and a production build passed after tiering, settings validation and migration. |
| Interface and delivery | Final build passed 84 engine/library tests and 11 browser tests. All 20 bundled examples matched their declared outcomes. |

The final median was 0.040 ms for cloning and running Thermal exchange, 0.142 ms for four concurrent mass surveys, and 5.1 ms for a 64-entity redraw with pixel readback. The [verification report](verification.md) gives workloads, percentiles, environment and reproduction commands. The [language guide](language.md) and [operation reference](operations.md) cover the new syntax and signatures.
