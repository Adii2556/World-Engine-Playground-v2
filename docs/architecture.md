# Architecture and laboratory models

## Runtime boundaries

The headless engine imports no browser UI code. The application uses TypeScript and Vite with direct DOM controls, CodeMirror 6 and a Canvas 2D renderer. The portable production build embeds its dependencies in one HTML file.

| Module | Responsibility |
|---|---|
| language/lexer.ts | Tokenize with line, column and character offsets |
| language/parser.ts and ast.ts | Recursive-descent statement grammar, expression precedence and source-positioned AST |
| language/compiler.ts | Resolve local imports and functions, infer lexical bindings, check native signatures, lower validated expressions to stack instructions |
| language/catalog.ts | Operation names, typed parameters, property permissions, units, materials and directions |
| engine/runtime.ts | Activation frames, lexical scopes, result envelopes, exceptions, instruction budget, tracing, pause/step/withdrawal |
| engine/native.ts and special.ts | Validate operation arguments and world references, prepare changes and commit completed operations |
| engine/costs.ts and energy.ts | Independent quotes, policy validation, reserve protection, rate meters, transfer losses and recovery |
| engine/classification.ts | Experimental multidimensional classification |
| world/ | Entity identity, storage, material defaults, geometry and deterministic clock advancement |
| scenarios/library.ts | Starting worlds, scenario-dependent executors and editable executable examples |
| playground/ | Editor, command routing, debugger, inspector, Canvas projection, JSON interchange and local persistence |

Compile once and activate with an explicitly chosen executor. A future casting interface can produce the AST or validated instructions for the same runtime. The desktop interface normally drives a single main activation. The headless API supports several machines sharing one world. Call their step methods in a chosen order to reproduce conflicts. Native effects are atomic within a step.

```ts
import { compile } from './src/language/compiler'
import { Machine } from './src/engine/runtime'
import { scenario } from './src/scenarios/library'
import { advance } from './src/world/simulation'

const world = scenario(1)
const program = compile('W=Create(Water,Velocity=Right)\nPrint(Observe(W.Mass))')
const spell = new Machine(program, world).run()
advance(world, 0.1)
console.log(spell.state, spell.spent, spell.variables.get('W'))
```

## Execution and energy

Each native operation validates live references, computes a quote, checks resources and commits the effect. Each successful operation remains in the world. An invalid target or range can enter a DSL catch block. Insufficient available energy and exhausted rate limits terminate the activation. A binding blocks voluntary withdrawal and explicit executor handoff until it is released. A missing executor interrupts its activation. The host can pause or reset the experiment independently.

Ordinary matter creation, growth, blueprint copies and mass restored by Temporal.Reverse use the positive difference between proposed and current mass. Multiply that difference by the material's configured J/kg to obtain the materialization component. A custom record without a coefficient uses the registry's ordinary-matter default of 5,000 J/kg. An explicit zero is honored. Removing mass has zero materialization work.

The quote in `src/engine/costs.ts` adds the applicable joule components, converts them using the current executor's efficiency, then adds casting overhead in ME. The existing quantity and magnitude fees are zero for the mass changes covered by this component. Efficiency applies to the physical supply. Transfer principal, recipient delivery losses and policy overhead have separate accounting. A zero-efficiency executor can perform operations with zero physical work.

The energy details contain `componentsJ`, `physicalJ`, `supplyME`, `efficiencyLossME` and `overheadME`. The ME breakdown sums to the quoted fee, including useful physical work at the fixed conversion rate and the loss from supplying it. For example, creating 2 kg at 7,500 J/kg with 25% efficiency requires 15,000 J and draws 12 ME for the physical work. A default spherical creation task adds 1.55 ME, for a total fee of 13.55 ME.

The built-in runtime prepares the proposed effect and payment before applying either. New identities, debits, rate meters and consumption totals are committed only after resource checks succeed. A rejected resource check logs the attempted quote and zero actual expenditure. The estimator runs this same path on a cloned world. Trusted headless integrations that replace the charge hook own their custom accounting.

Ordinary matter stores `provenance` in the world. Scenario and sandbox matter starts with a `world` origin. Spell creation, including creation from a blueprint, sets a `temporary` origin and records the paying executor's identity. The origin remains attached to that entity when the cast ends or hands off. Scans and temporal records contain physical properties only. Creating a copy assigns its new payer, and reversing a record prices and attributes any regrown mass to the executor performing the reversal.

Base mass is the entity mass less any temporary additions. A spell that grows a body attributes the gained kilograms to its payer. Contributions from the same supplier are combined. Reductions consume additions in reverse order of supplier insertion before reducing the base mass. Sandbox growth extends the base origin. The inspector shows the base origin, its supplier when applicable, and the supplier and mass of each addition. A deleted supplier's identity remains recorded in the save.

Worlds marked `provenanceVersion: 1` validate ordinary matter origins, supplier identities and addition masses on load. Older unmarked matter receives the `legacy` origin because its creator cannot be recovered. Scenario import, reset baselines and workspace reload use the same migration.

### Atomic reconstruction

`Create` with `RawMaterials` resolves the requested body first. The planner checks every supplied identity, computes withdrawals from permanent mass, sizes each leftover at its original density, and quotes assembly and state changes. The interpreter checks the executor's reserve and output before applying the exchange. A stale withdrawal or identity fails before insertion. Once committed, the receipt and output provenance list the identity, material and kilograms taken from each source. Those historical quantities describe the original exchange even after the output is resized.

Reconstruction leaves all supplier-owned additions on the donor. Partially consumed stock keeps its identity and links. Exhausted stock uses ordinary entity removal, including portal cleanup. A later temporal restoration of consumed kilograms is a spell-funded mass gain with temporary provenance. The output's reconstructed origin and input record survive save/load and stay outside copyable blueprint properties. The supported compatibility rules and pricing are in the [material registry](material-registry.md#permanent-reconstruction-recipes).

### World-clock stabilization

Each positive world-clock advance reads the current mass, provenance and material coefficients. Each supplier covers its own share at its current efficiency. Stored-energy executors use their own pool through the same mechanism as living executors. Replenishment accrues concurrently with draw and is capped by storage capacity. The output limit is the supplier's output scaled by condition and stability. Casts, transfers and stabilization share the same per-second output meter.

Within each integer world-second the allocator considers targets in ascending numeric identity order. For a world or legacy body it considers its additions in their stored order. Earlier commitments get first claim on available balance above reserve, ongoing recovery, and output for the rest of that second. A later commitment can use the remaining supply for a fractional second. Only elapsed time is debited. At the first shortage the clock removes the affected matter and recomputes commitments. A fully financed window can finish exactly at reserve. The next positive interval requires a new allocation.

A temporary object needs all suppliers of its positive mass. Losing one removes the object and its portal links. A world or legacy body loses only the unfunded addition and resizes at its current density. Zero target condition also ends its obligations. Destroying a target cancels its upkeep immediately. A missing supplier is detected on the next positive clock step. Executor handoff and completed casts leave recorded supplier identities intact.

No live spell frame is needed on reload. The world saves time, balances, per-second meters, cumulative ME supplied and rounding remainders for balances, time, input and output. Cast fees, transfer principal and delivery, and clock recovery/upkeep preserve the balance remainder. Limit checks account for the residual when the displayed balance or meter is at the limit. Provenance reconstructs outstanding obligations. Old saves with provenance begin paying on their next clock step. Legacy matter with no recorded supplier incurs no retroactive debt.

`src/engine/thermal.ts` prices the common mass between two states from its current temperature and any gained mass from the material reference. Each contribution adds `mass × specific heat × |ΔT|` and `mass × latent heat` for each crossed boundary. Heating pays the full amount. Cooling multiplies it by the configured cooling work ratio and records the extracted heat in `heatRemovedJ`. Removed mass carries away its own thermal state. The same comparison prices geometry edits, scanned copies and temporal restoration.

For fire the state energy is `area × PhenomenonJPerM2 × ((°C + 273.15) / 873.15)^exponent`. Creating the phenomenon pays the full state energy. Later edits pay the positive change and dissipate any decrease to the surroundings. Quote details describe the attempted operation, and the consumption ledger accumulates only committed work and released heat. Legacy saves remain inspectable. A stored temperature outside its supported profile must be corrected in the sandbox before using that state for thermal work.

`src/engine/motion.ts` computes the signed kinetic change `½m(|v₁|² − |v₀|²)` and the impulse magnitude `m|v₁ − v₀|`. The quote bills positive kinetic work and a configurable momentum-control component in joules. Braking records dissipated energy in `kineticRemovedJ`. The same calculation runs for motion at creation, velocity edits, finite impulses, copies, body resizing and temporal restoration. Retained mass starts at its previous velocity, added mass starts at rest, and removed mass carries its motion away. A simultaneous mass and velocity change accounts for each portion independently.

`cost.momentumJPerNs` is the experimental price of controlling momentum, measured in joules per N·s. Saved settings inherit the default of 1 when the coefficient is absent. Both the velocity setter and ApplyForce use the resulting vector change. Force duration enters the impulse once and adds no ongoing maintenance. A stationary cast, direct displacement, or change in facing does no translational work. The clock integrates sandbox acceleration and coasting independently of the spell ledger. The model represents orientation with an angle and has no angular momentum or gravitational field.

The runtime logs estimated cost, actual fee, transferred principal, cost components, remaining energy and completion reason. Native instructions have zero simulated duration. The trace also records measured host execution time in milliseconds. Compile performs parsing and validation. Estimate rehearses up to 3,000 instructions on a cloned world. Its reported consumption covers the simulated prefix when it reaches a limit. The live browser activation has a 100,000-instruction budget. These are host work budgets.

Default human reserve is 5 ME. Available supply is the positive difference between current energy and the reserve. Transfers debit the fee and the full sent amount from Self. Recipient efficiency and stability determine delivered energy. A transfer that exceeds capacity or the current rate window fails before debit. Every activation shares the same entity meters. The output check uses output × condition × stability within a simulated-second window. The receiving meter tracks delivered energy. Frozen clock time intentionally keeps the current rate window open.

Living entities recover energy when the clock advances. Condition and the local time rate capped at 1 scale recovery and growth. Local acceleration cannot generate additional magical energy or storage capacity. The recovery period is editable. Storage devices retain energy across clock ticks. The pricing settings support additive component costs and component costs scaled by the operation base. Setting a coefficient to zero is an explicit laboratory choice. The default fees are experimental.

Reference capacity benchmarks are 20–30 ME for a newborn, 150–200 for an ordinary adult and roughly 5,000 for a practitioner with about fifty years of experience. Recovery benchmarks are 2–3 and 5–10 per unspecified cycle for newborns and adults respectively. Veteran values and training curves remain configurable. The starting-world capacities are examples.

### Spatial and temporal supply

Spatial and temporal setup work is fictional and configurable in `cost`. The same physical quote and executor efficiency conversion used for ordinary work apply to these components.

| Effect | Default setup work |
|---|---|
| Connect | `portalJPerMeter` = 250 J/m, multiplied by anchor separation at casting with a minimum of 1 m |
| Compress or Expand | `spatialScaleJPerDoubling` = 500 J per doubling of the requested factor, using `log₂(factor)` |
| Isolate | `spatialIsolationJ` = 500 J per anchor |
| Accelerate, Decelerate or Freeze | `temporalRateJPerUnit` = 1,000 J per unit of absolute deviation from normal time rate |
| Reverse | `temporalReverseJPerSecond` = 250 J/s of elapsed world time since recording, plus `temporalReverseJPerMeter` = 250 J/m of restored displacement, together with ordinary physical restoration work |

Each persistent spell effect records its actual supplier and setup work multiplied by `spacetimeUpkeepPerSecond` (default 0.1/s) as delivered watts. The assignment stays at its contracted power until recast. Ongoing supply costs `powerW / (5,000 × current efficiency)` ME per world second, including while the affected entity or supplier is frozen. Record and Reverse have no continuing supply. The clock reserves minimum matter stabilization first, then local space and time effects in ascending entity identity and scale/isolation/time order, then portals in link order, then optional reinforcement. All use the same protected balances and per-second output meters. `spacetimePaid` records ongoing expenditures by supplier separately from setup fees and matter stabilization.

A paid recast replaces the corresponding supply assignment. Normal scale or time rate ends that assignment. A shortage removes the specific portal, isolation, scale or time effect at the end of the funded interval. Positions, motion and other changes already delivered are retained. Removing a portal anchor removes its link. Reassigning an executor does not move earlier commitments. Old scenario-authored and saved effects without suppliers remain laboratory state. Scans and temporal records contain physical fields only, so they cannot restore supply assignments, storage balances, or past meter windows.

## Supported models and limits

| System | Implemented behavior | Model boundary |
|---|---|---|
| Identity and observation | Typed references, explicit observation, scan, search, fresh identity on creation, destroyed-target errors | The inspector and debugger have privileged read access. Physical blueprints omit energy accounts and execution relationships. |
| Movement | Three-axis positions, velocity, constant acceleration and a deterministic explicit clock | Entities can overlap. Collision response, gravity, fluid dynamics, thermal diffusion and biological processes are outside this model. |
| Geometry | Dimensions, surface area, volume and simple projection | Canvas uses legible symbolic silhouettes. Its drawing is an approximation of shape and size. |
| Biology | Condition and progressive paid changes, with condition-dependent output and recovery | Healing examples operate on one condition scalar. Anatomy, injury diagnosis and regeneration require future models. |
| Space | Supplied portal anchors, local displacement scaling, isolation | Portal entry is sampled at clock-step endpoints within 0.75 m. Large steps can skip an entrance. Spatial scale applies to the target’s own travel. |
| Time | Supplied local rates and freeze, paid restoration of a recorded entity’s physical properties | A record requires the original identity to exist. Energy balances, identity creation, active spells and the global clock stay outside restoration. |
| Complexity | Separate class set, structural depth, requested precision, observed scale, knowledge proxy, projected fee and difficulty | Weights are editable. The metrics support comparisons within experiments. They do not establish canonical tiers. |
| Exchange | Configurable casting overhead, physical work at 5,000 J per ME, and world-clock stabilization debits against the responsible suppliers | Initial fees and continuous supply are accounted for separately. |

The One Wizard’s universal compiler contributes knowledge and instantaneous fictional compilation. Executors supply energy. Open questions include permanent pricing, reserve exceptions, the authority required for advanced reassignment, realistic resistance, biological growth and causal time travel.

## Persistence and determinism

Worlds and exported blueprints now carry `geometryVersion: 1` inside the existing v2 format. For legacy ordinary matter, loading preserves mass, density, shape and aspect ratios by resizing the dimensions. A positive-mass solid saved with zero density keeps its volume and takes the density implied by its mass. A positive-mass plane becomes a cuboid with the same footprint and a height calculated from mass and density. When that legacy plane also has zero density, migration uses a 1 m height and derives density. A massless plane retains its footprint. The migration leaves accounts and identities intact.

Current-revision saves must already satisfy the [sizing rules](language.md#sizing-ordinary-matter). World validation checks the entities, blueprints, links and meters before applying migrated bodies. Active worlds, reset baselines, saved scenarios and standalone blueprint imports use the same validation.

Scenario and spell files are human-readable version 2 JSON. A workspace save also retains the baseline used by Reset. Loading a scenario starts a fresh activation context. Replaying a spell with the same world, executor, policies and ordered clock steps reproduces the model changes. Compiler timings, elapsed host timings, viewport layout and browser frame scheduling vary by device. Version 2 is the first supported interchange format in this repository.

Workspace loading validates active world, baseline and each saved scenario separately. A v2 snapshot with its own rules retains those rules. A snapshot without rules receives a separate copy of the workspace settings, and a standalone scenario import without rules receives the importing laboratory's current settings. The active world's rules drive both the settings editor and simulation. Scenario selection captures a new baseline with its rules; Reset restores that entire snapshot. World and blueprint validation reconcile legacy dimensions, preserve protected identities and balances, and strip nonphysical blueprint fields. Existing unverified matter is marked `legacy` without inventing a supplier. Modern snapshots preserve provenance, supplied effects and clock ledgers. Save and scenario export write the migrated state in the same v2 envelope.


## Laboratory extensions

Each browser scheduling cycle visits running machines in creation order. Each gets up to 80 bytecode instructions and yields after one native operation. The optional world clock advances once after the group. All casts share the same entities, reserve checks and per-second meters. The UI admits eight active casts and retains up to 24 process records. The interpreter budget applies to each cast independently. Machine state, movement trails, and debugger history last for the session.

A paid Identify or Scan commits the observed material name to the world registry. Version 2 worlds without discovery data start with the five built-ins. Basalt, Wood and Iron have creation defaults available after discovery. A material without a configured definition can still be duplicated from a physical blueprint. See the [material registry and energy units](material-registry.md) for the properties, conversion API and settings migration.

ApplyForce computes impulse as force times duration, then adds impulse divided by positive mass to velocity. The cost policy sees impulse magnitude, mass, duration and resistance. Time advances through the world clock. The viewport retains up to 24 distinct sampled positions per live entity and clears history on world replacement.

The classification score sums the six weighted metrics in the compiler or estimate report. Compile uses static information. Estimate includes observed scale and fees from its bounded rehearsal. The default inclusive tier boundaries are 20 and 50. These are editable descriptive thresholds. A process ledger sums committed fee components in ME and physical work components in joules for its whole lifetime, including after older logs have been evicted. Transfer principal, delivered energy and loss are tracked separately. The Inspector displays this ledger and its rehearsal counterpart, along with live requested supplier rates derived from the stabilization model.
