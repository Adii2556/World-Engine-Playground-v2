# World Engine Playground V2 — Feature audit

**Source checkpoint:** M16 and the post-overhaul fixes, merged from `overhaul/physical-energy` into `main` and released at application commit `4faea07ffe184b45e145501880cb5a5bb7d8ff0c`. This inventory includes the original V2 implementation, Load Spell and all overhaul milestones. It was verified against source, runtime execution, local browser tests and the [live production deployment](https://world-engine-playground-v2.vercel.app/). The release passed all 31 live browser tests, all three targeted live Load Spell tests, 328 local unit tests and 31 local browser tests. See [verification.md](docs/verification.md) for M16 benchmarks and [PROGRESS.md](PROGRESS.md) for the production release evidence.

**Status key**

- **Fully implemented** — working implementation path for the stated capability, within its documented domain.
- **Partially implemented** — a usable subset, proxy, experimental model or incomplete integration.
- **Planned** — remaining work explicitly identified by the project; no completed implementation claimed.
- **Broken** — a source-confirmed failure of an advertised behavior. Test execution would be needed to establish additional failures.

The public-facing sections describe available behavior. Internal implementation details are maintained in developer records. Source links identify the owning implementation for each group.

## 1. Core engine and world simulation

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Entity model | Independent entities with identity, category, geometry, physical, magical and optional energy state. | `Create`, `Destroy`, `Observe`; `World`, `Entity` | Fully implemented | Single simulated world per workspace view. |
| Identity and references | Monotonic `ENT-...` IDs, live typed references, lookup, stale-target errors and cleanup. | `Observe.Detect(Identity=...)`, `Observe(e.Identity)` | Fully implemented | Names may be shared; IDs identify individual entities. Reset restores a prior identity sequence. |
| World clock | Explicit elapsed simulation time advances movement, recovery, upkeep and supported contacts. | Step clock, Play clock, `advance(world, dt)` | Fully implemented | Finite steps; event solver bounded; interpreter instructions consume zero simulated seconds. |
| Interpreter engine | Compiles source to instructions and executes using operand stacks, frames, scopes and native dispatch. | `compile`, `Machine.step`, `Machine.run` | Fully implemented | Session-local call stacks; instruction budget. |
| Atomic casting | Prepares physical state, validates funds and limits, then applies the operation and debits energy. | All paid native operations | Fully implemented | Prior successful operations survive subsequent failure; no whole-spell rollback. |
| Concurrent spells | Multiple activations share one world, energy accounts and rate windows; browser schedules them in creation order. | Spell processes, Start another cast | Fully implemented | Cooperative single-thread scheduling, eight active and 24 retained process records. |
| Interruption and error states | Distinguishes success, partial resource failure, failed operation and withdrawal; destroyed executors interrupt casts. | `LastResult`, Stop, Withdraw | Fully implemented | Ordinary runtime errors may be caught; budget/exhaustion bypass catch and terminate the cast. |
| Numeric guards and deterministic accounting | Finite-range checks, identity guards, compensated balances across casts/transfers/recovery, input/output windows and clock updates, plus prepared state transitions. | Internal validation and simulation accounting | Fully implemented | Floating-point representability and extreme-input limits remain; unrepresentable aggregate supply rates are released. |

**Source evidence** — [world/model.ts](src/world/model.ts), [world/simulation.ts](src/world/simulation.ts), [engine/runtime.ts](src/engine/runtime.ts), [engine/native.ts](src/engine/native.ts), [engine/energy.ts](src/engine/energy.ts), [playground/app.ts](src/playground/app.ts), [world/units.ts](src/world/units.ts).

## 2. Spell programming language, syntax and built-in functions

| Feature | Functionality | Functions or syntax | Status | Limits |
|---|---|---|---|---|
| Lexer and parser | Case-sensitive WE Script with line and column diagnostics, comments, literals, grouping and precedence. | `#`, `//`, newlines or `;`, double-quoted strings, decimal/scientific numbers, `true`, `false` | Fully implemented | Custom language; JavaScript/Python syntax and arbitrary host execution are unsupported. |
| Static typing | Infers bindings and checks operation arguments, return types, property access and homogeneous collections. | `Number`, `String`, `Bool`, `Vector`, `Entity`, `Material`, `Blueprint`, `Geometry`, `Record`, `Void`, `SpatialState`, `TemporalState`; inferred lists | Fully implemented | No user-defined types, classes or general generic type annotations. |
| Variables and constants | Implicit first assignment, explicit mutable/immutable declarations, lexical block scopes and reassignment type checks. | `x=...`, `let x=...`, `const x=...` | Fully implemented | Constant entity references may still be passed to paid operations. Reserved intrinsics cannot be assigned. |
| Arithmetic and comparisons | Numeric arithmetic, ordered comparisons, structural equality and finite-result validation. | `+ - * /`, `== != < > <= >=`, unary `-` | Fully implemented | Equality requires matching types; object equality uses serialized values. No modulo operator or string concatenation. |
| Boolean and vector expressions | Short-circuit `&&`/`\|\|`, Boolean negation and 3-axis vector arithmetic. | `!`, `(x,y,z)`, vector `+`, `-`, vector `*` number | Fully implemented | Vector division, dot/cross products and scalar-left multiplication are unsupported. |
| Flow control | Conditional branches, while loops and scoped iteration over a list snapshot. | `if ... { } else { }`, `while`, `for x in items { }` | Fully implemented | No `break`, `continue`, or range-loop syntax; execution bounded by host budget. |
| Lists and comprehensions | Typed lists, indexing, optional filtering, list properties and pure list helpers. | `[a,b]`, `items[i]`, `[x for x in items if condition]`, `items.First/Last/Count`, `Len`, `Count`, `First`, `Last` | Fully implemented | Zero-based integer indexes; missing/empty elements error; no list mutation, slicing or sorting built-ins. |
| Typed functions | Module-scope declarations, typed parameters, named calls, local frames and return checking. | `fn name(x: Number): Number { return ... }`, `return` | Fully implemented | No closures over caller variables, function values or arbitrary dynamic calls. |
| Local modules | Imports expand local source once, detect cycles and share declared functions. | `import "thermal"`, `heat(target,degrees)`, `import "spell_id"` | Fully implemented | Modules resolve from bundled module definitions, saved spells and open tabs; no remote/package imports. `heat` sets the target temperature. |
| Named and positional calls | Signature catalog binds required/optional parameters and rejects duplicates, unknown or missing arguments. | `Create(Water, Mass=1)`, `Observe.Detect(Radius=5)` | Fully implemented | Positional binding uses declared argument order. |
| Math helpers | Absolute value, min/max, rounding, square root, exponentiation and clamping. | `Abs`, `Min`, `Max`, `Ceil`, `Floor`, `Round`, `Sqrt`, `Pow`, `Clamp` | Fully implemented | Finite real results; square roots require nonnegative inputs; ties round upward. |
| Intrinsic values | Current executor, last result and six direction constants. | `Self`, `LastResult`, `Forward`, `Backward`, `Right`, `Left`, `Up`, `Down` | Fully implemented | `Self` switches only on explicit executor reassignment. |
| Material and geometry literals | Five predefined material tokens and six callable geometry constructors. | `Water`, `Fire`, `Ground`, `Air`, `Energy`; `Sphere`, `Cube`, `Cuboid`, `Cylinder`, `Cone`, `Plane` | Fully implemented | Additional materials require discovery and lookup. Constructor dimensions must be positive. |
| Explicit property addresses | Typed addresses are passed to paid read/write operations rather than evaluated implicitly. | `Observe(x.Mass)`, `Modify(x.Mass,2)`, `Observe(x.Energy.Available)` | Fully implemented | Identity, material, energy accounts and derived properties are read-only through ordinary `Modify`. |
| Exceptions, envelopes and output | Catchable ordinary errors, activation stop, printable results and latest operation envelope. | `try { } catch err { }`, `stop`, `Print`, `LastResult.Status/Value/Error/Progress` | Fully implemented | `Value` is dynamically typed with limited typed use; progress is a completed/failed operation indicator rather than continuous cast progress. Pure helpers preserve the previous envelope. |
| Native operation families | 52 catalogued callable names in total, including helpers and constructors. Magic uses six classified families. | `Observe.*`, `Create`, `Destroy`, `Modify.*`, `Spatial.*`, `Temporal.*`; full list below and [operation reference](docs/operations.md) | Fully implemented | Catalog-backed calls only; implemented domains are described by category. |

**Source evidence** — [language/lexer.ts](src/language/lexer.ts), [language/parser.ts](src/language/parser.ts), [language/compiler.ts](src/language/compiler.ts), [language/catalog.ts](src/language/catalog.ts), [engine/runtime.ts](src/engine/runtime.ts), [engine/helpers.ts](src/engine/helpers.ts).

## 3. Magic and energy system

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Magical energy units | Fixed 1 ME = 5,000 J conversion plus configurable casting overhead. | `joulesToME`, `meToJoules`; Energy monitor | Fully implemented | Physical work and fictional work use the same conversion. Coefficients are experimental. |
| Energy pools | Current, maximum, reserve, replenishment, output, input, efficiency and stability; available energy is derived. | `Observe(e.Energy.Current/Maximum/Available/Replenishment/Output/Input/Efficiency/Stability/VitalReserve)` | Fully implemented | Accounts can only be changed through supported engine operations or trusted sandbox editing. |
| Protected reserve and capacity | Rejects unaffordable spending, excessive input/output and over-capacity transfers, including limits reached through fractional rounding residuals. | All paid operations | Fully implemented | Output window is one world second. Effective output = nominal output × condition × stability. Displayed balances are rounded, with residuals persisted. |
| Physical energy quotation | Component-level J work, conversion loss, ME overhead and actual debit shared by rehearsal and live casting. | Estimate spell cost, Consumption breakdown | Fully implemented | Available physical components depend on the action; potential-energy pricing has no implementation. |
| Legacy and configurable fees | Base family cost, magnitude, quantity, complexity, precision, duration, resistance, maintenance and information fees. | Laboratory settings, additive/scaled policies | Fully implemented | Physical quotes suppress legacy magnitude/quantity double-charging. `Duration` contributes fees for applicable operations, not an elapsed casting animation or general sustained effect. |
| Magical transfer | Sends principal between compatible storage entities; recipient efficiency and stability determine delivery, with separate caster fee. | `Modify.TransferEnergy(Target, Amount, Precision?)` | Fully implemented | Positive delivery, different recipient, available capacity and both rate windows required. |
| Energy recovery and capacity growth | Continuous recovery for living entities, scaled by condition and local rate capped at one; optional capacity growth per cycle. | Clock; recovery-period/growth settings | Fully implemented | Default period 60 s and growth zero; ordinary storage devices have no passive recovery. |
| Temporary matter maintenance | Supplier-owned mass obligations debit ongoing physical stabilization through the shared clock budget. | `Create`, `Modify.ReleaseStabilization`, Inspector Upkeep | Fully implemented | Clock shortages remove affected matter; frozen local time does not suspend upkeep. |
| Spatial/temporal maintenance | Persistent spell effects record a supplier and power and expire on shortage. | Spatial/Temporal operations, Inspector Upkeep | Fully implemented | Setup-time contracted power; world time controls billing. |
| Ongoing supply priorities | Reserves baseline material stabilization, then spacetime effects, then optional additional supply; records expenditure separately. | Clock, energy ledgers | Fully implemented | Ordering is deterministic; requested rates can exceed available supply. |
| Resource-safe termination | Failed quote preserves the current operation's protected balances, meters and world effects. | Exhaustion handling, `stop`, Withdraw | Fully implemented | Completed changes and existing obligations persist. No refund for undoing or destroying matter. |

**Source evidence** — [engine/costs.ts](src/engine/costs.ts), [engine/energy.ts](src/engine/energy.ts), [world/stabilization.ts](src/world/stabilization.ts), [world/units.ts](src/world/units.ts), [engine/runtime.ts](src/engine/runtime.ts).

## 4. Material and matter manipulation

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Material registry | Configured material kind, mass, temperature, density, default shape and optional physical coefficients. | Built-in constants, `Observe.Material(Name)`, Material registry, settings | Fully implemented | Data-driven approximations; currently ships Water, Fire, Ground, Air, Energy, Basalt, Wood and Iron. |
| Material creation | Creates independent entities with new identity and selected geometry/physical state. | `Create(Source, Quantity?, Mass?, Name?, Position?, Geometry?, Radius?, Diameter?, Temperature?, Velocity?, Acceleration?, Speed?, Direction?, Density?, Pressure?, Angle?, Precision?, Duration?, RawMaterials?)` | Fully implemented | Defaults to near Self; conflicting sizing and motion arguments rejected. Sustained spell acceleration is restricted. |
| Matter dimensions and units | Six shapes, computed surface area, volume, quantity, dimensions and mass-density consistency. | `Sphere(Radius)`, `Cube(Length)`, `Cuboid(Length,Width,Height)`, `Cylinder(Radius,Height)`, `Cone(Radius,Height)`, `Plane(Length,Width)` | Fully implemented | Ordinary mass = density × volume; quantity = mass × 10. Plane has zero volume; zero-mass solids may collapse. |
| Resizing, density and transformation | Updates mass, quantity, density or geometry using shared body equations; preserves entity identity. | `Modify(e.Mass/Quantity/Density/Geometry, ...)`, `Modify.Transform(Target,Geometry,Precision?)` | Fully implemented | Changing dimensions at fixed density changes mass; positive gains are paid. Living growth is separately restricted. |
| Physical metadata editing | Changes names, direction, pressure, resistance and orientation as typed properties. | `Modify(e.Name/Direction/Pressure/Resistance/Angle,...)` | Fully implemented | Pressure is stored metadata; direction/facing do not automatically steer velocity. |
| Temporary creation and provenance | Created ordinary matter and projections record their initial payer; future gains record supplier-specific mass additions. | `Create`, mass/geometry edits, `Temporal.Reverse` | Fully implemented | Legacy stock without supplier history is unverified. Shrinking consumes additions before base; no energy refund. |
| Deliberate release | Supplier voluntarily ends its stabilization. | `Modify.ReleaseStabilization(Target)` | Fully implemented | Bound caster cannot release; fully temporary object disappears, permanent/legacy body loses only that supplier's addition. |
| Permanent reconstruction from stock | Builds permanent registered ordinary matter from verified compatible inputs, preserving leftovers and lineage. | `Create(Material, ..., RawMaterials=[...])`, blueprint-based reconstruction | Fully implemented | Requires positive output mass, sufficient compatible permanent stock and no storage/living/projection donor. Temporary additions stay with the donor. |
| Configurable composition recipes | Uses matching permanent material first then configured ingredient fractions to fill missing mass; prices assembly and source conditioning. | `ReconstructionInputs`, `ReconstructionJPerKg` in registry JSON | Fully implemented | Fractions must sum to one; supported recipes are direct, with no self/cyclic or nested recipe ingredients. Chemical reactions and elemental conversion trees are unsupported. |
| Blueprint copies | Captures physical data and instantiates a new entity from it; copies nonmatter entities as supplied projections. | `Observe.Scan`, `Observe.Blueprint`, `Create(Blueprint,...)` | Fully implemented | Copies exclude energy pools, identity, authority, provenance, obligations and spacetime state. |
| Phenomenon and Energy entities | Instantiates Fire as a phenomenon and Energy as a distinct energy-form entity. | `Create(Fire,...)`, `Create(Energy)` | Partially implemented | Fire has thermal pricing; Energy has no spendable storage account. No energy harvesting or freely created caster pool. |

**Source evidence** — [world/materials.ts](src/world/materials.ts), [world/geometry.ts](src/world/geometry.ts), [world/provenance.ts](src/world/provenance.ts), [engine/native.ts](src/engine/native.ts), [engine/reconstruction.ts](src/engine/reconstruction.ts), [world/model.ts](src/world/model.ts).

## 5. Physics, thermodynamics and collisions

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Position and translation | Stores 3-D coordinates and immediately changes absolute position or adds a displacement. | `Modify(e.Position,Vector)`, `Modify.Move(Target,Offset,Precision?)` | Fully implemented | Teleport-like edits use casting control fees; no potential/gravity work. |
| Kinematics | Integrates constant velocity and optional sandbox acceleration; computes speed and distance. | Clock, `Observe(e.Speed/Distance/Velocity/Acceleration)` | Fully implemented | Distance is from world origin; spatial scale and time rate modify motion. |
| Velocity and impulse | Sets velocity or derives it from initial speed/direction; applies a finite impulse using F × duration / mass. | `Modify(e.Velocity,Vector)`, `Create(...,Speed/Velocity,Direction)`, `Modify.ApplyForce(Target,Force,Duration,Precision?)` | Fully implemented | Positive mass for motion; spell velocity cap 3,000,000 m/s. Force duration integrated once. |
| Kinetic and momentum costs | Bills positive kinetic work and impulse control on launches, redirection, creation, growth, copying and restoration. | Energy receipts, `momentumJPerNs` | Fully implemented | Braking dissipates energy; mass removal/motion changes yield no ME refund. |
| Sustained acceleration | Clock supports acceleration from laboratory state and allows clearing an acceleration vector. | Sandbox `Acceleration`, `Modify(e.Acceleration,(0,0,0))` | Partially implemented | New nonzero continuous spell acceleration is rejected; finite paid impulses are supported. |
| Rotation and facing | Stores direction and angle; rotation adds a relative angle. | `Modify.Rotate(Target,Angle,Precision?)`, `Modify(e.Angle/Direction,...)` | Partially implemented | No angular velocity, torque, inertia, rotational kinetic work or oriented collision boxes. |
| Thermal conditioning | Pays mass × specific heat × absolute temperature change and material-specific cooling work. | `Create(...,Temperature=...)`, `Modify(e.Temperature,...)`, `heat` | Fully implemented | Valid material ranges and positive heat capacity required; nonmatter/projection temperature changes have restricted models. |
| Phase changes | Charges latent fusion/vaporization on crossing configured melting/boiling thresholds; warmer phase owns the boundary. | Temperature operations; registry heat/phase parameters | Partially implemented | Phase thresholds affect pricing, solid/liquid eligibility and heat release; no expansion, pressure-driven equilibrium or phase-flow simulation. |
| Fire model | Energy scales with measured area and absolute Kelvin temperature; shrinking/cooling releases energy. | `Create(Fire,...)`, geometry and temperature modification | Partially implemented | Experimental fire energy curve. No spread, ignition, fuel, oxygen depletion, heat diffusion or smoke. |
| Heat and motion dissipation | Tracks released cooling heat and removed kinetic joules in cast receipts. | `heatRemovedJ`, `kineticRemovedJ` | Fully implemented | Accounting only; surroundings do not gain simulated temperature or energy stores. |
| Swept collision detection | Finds first contact between classical load-bearing bodies, splitting the world step at impact. | Clock, impact events | Partially implemented | Uses world-aligned box proxies (including curves); initial stationary overlaps allowed. Liquids, acceleration, nonclassical effects and isolated bodies excluded. |
| Collision response | Inelastic normal impulse equalizes normal velocity according to mass, preserving tangential components; logs impulse/energy/contact stress. | Automatic at supported contacts | Partially implemented | No restitution, friction, rotation, resting solver, fragmentation or heat coupling. |
| Contact tracking | Stable pair order, persistent contact ledger and one damage cycle until separation; ongoing contacts can transfer momentum. | `collisionContacts`, world clock | Fully implemented | Bounded simultaneous/event iterations; subject to the supported collision domain. |
| Broader physical interactions | Pressure, thermal conductivity and stored motion/geometry provide input fields or metadata. | `Pressure`, registry `ConductivityWPerMK`, `ElasticModulusPa` | Partially implemented | Gravity, fluids, drag, elasticity/deformation, pressure dynamics and heat conduction solvers are absent. |

**Source evidence** — [engine/motion.ts](src/engine/motion.ts), [engine/thermal.ts](src/engine/thermal.ts), [engine/physical.ts](src/engine/physical.ts), [world/simulation.ts](src/world/simulation.ts), [world/collision.ts](src/world/collision.ts), [world/geometry.ts](src/world/geometry.ts), [engine/native.ts](src/engine/native.ts).

## 6. Structural strength, reinforcement and destruction

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Material strength | Mode-specific tensile, compressive, shear and flexural strengths with configured condition and origin scaling. | Material settings, `Modify.ApplyLoad` | Fully implemented | Supported solid profiles only; strengths are representative and experimental. |
| Load assessment | Calculates section, stress and breaking force using geometry, axis, contact area or bending lever arm; prices fictional force control through `cost.loadJPerN` (0.1 J/N default). | `Modify.ApplyLoad(Target,Force,Mode,Axis?,LeverArm?,ContactArea?,Precision?)` | Fully implemented | Modes `Tension`, `Compression`, `Shear`, `Bending`; round columns use representative Z section. One supported load cycle per call, with zero modeled displacement. |
| Progressive damage | Damage threshold, condition-dependent strength and nonlinear damage accumulation below breaking load. | ApplyLoad, collision damage, `Observe(e.Condition)` | Fully implemented | Condition scalar, no accumulated strain field, cracks or endurance-time simulation. |
| Temporary vs permanent integrity | Temporary/legacy matter has reduced strength; verified permanent fraction has full baseline strength. | Provenance and `TemporaryStrengthFactor` | Fully implemented | Mixed temporary additions use a mass-weighted factor. |
| Collision-induced structural failure | Converts impact impulse to representative compression force, area and condition change for both bodies. | Automatic clock contacts | Partially implemented | Simplified contact duration and patch; physical damage cannot model fractures or actual contact geometry. |
| Failure consequences | Fully temporary matter/projection disappears; structural failure of permanent material leaves it at zero condition and sheds temporary additions. | Load, collisions, stabilization loss | Fully implemented | Existing momentum/physical changes persist. Direct condition editing uses the property setter; temporary stabilization checks the condition on the clock. No fragments or debris entities. |
| Explicit destruction | Removes any referenced entity and cleans its portal links, current meter and collision contacts. | `Destroy(Target,Precision?)` | Fully implemented | Paid removal, no resource harvesting or refund; supplier-dependent effects resolve via clock. |

**Source evidence** — [world/structure.ts](src/world/structure.ts), [world/collision.ts](src/world/collision.ts), [world/model.ts](src/world/model.ts), [engine/native.ts](src/engine/native.ts).

## 7. Biological and healing systems

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Living organisms | Living actors have physical mass, condition, provenance and optional magical storage; condition affects effective output/recovery. | Starting scenarios, `Observe(Self.Condition)` | Partially implemented | Single organism entity; anatomy, species physiology and autonomous movement are absent. |
| Condition healing | Paid direct condition edits and progressive healing via ordinary spell control flow. | `Modify(e.Condition,0..1)`, Progressive healing example | Fully implemented | Scalar condition recovery using casting overhead without a separate biological joule model; caster with exhausted output may require another executor. |
| Living impacts | Applies an abstract biological load profile to supported physical contact, preserving delivered injury/momentum when external matter vanishes. | Clock collisions | Partially implemented | Condition proxy only; no actual medical injury or anatomy model. |
| Biological boundary modes | Explicit ingestion, absorption, injection or incorporation separates temporary and verified permanent input. | `Modify.Incorporate(Target,Source,Mode,Mass?,Precision?)` | Partially implemented | Four labels use the same boundary mechanism; overlap/contact causes no intake. |
| Temporary matter rejection | Crossing temporary material, including projections/additions, dematerializes it before permanent intake. | `Modify.Incorporate` | Fully implemented | Source is consumed or reduced; vanished mass adds no living mass or condition. |
| Permanent intake | Verified compatible liquid Water increases living mass with reconstruction, thermal and motion work; returns retained kilograms. | `Modify.Incorporate` | Partially implemented | Water only, both source and target thermal compatibility, positive living condition; no digestion, metabolism, nutrition or general tissue conversion. |
| Living-mass conservation | Rejects direct and temporal living mass gains; prevents copied organisms from creating biological authority or energy accounts. | `Modify`, `Create(Observe.Scan(...))`, `Temporal.Reverse` | Fully implemented | Trusted sandbox edits can override experimental states. Condition of an existing body can be restored; destroyed identity cannot. Full life/death lifecycle absent. |
| Nonliving projections of scanned bodies | Physical copies of living/storage bodies use temporary projection category with supplied mass and abstract structural failure. | `Observe.Scan`, `Create(Blueprint)` | Partially implemented | No clone intelligence, living intake, energy storage or inherited mastery. |

**Source evidence** — [world/biology.ts](src/world/biology.ts), [world/provenance.ts](src/world/provenance.ts), [engine/native.ts](src/engine/native.ts), [engine/special.ts](src/engine/special.ts), [world/structure.ts](src/world/structure.ts), [scenarios/library.ts](src/scenarios/library.ts).

## 8. Spatial and temporal manipulation

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Spatial dispatcher | Generic transformation routes to four supported named spatial operations. | `Spatial(Region,Transformation,Factor?,Destination?,Precision?)` | Fully implemented | Supported names only; Connect requires Destination. |
| Two-way portals | Creates a distinct paired anchor link; traveler entering one proximity region emerges at the other with its relative offset and velocity. | `Spatial.Connect(Target,Destination,Precision?)` | Partially implemented | Sampled 0.75 m endpoint entry; fast motion can skip. Uses current endpoints, no per-traversal charge, orientation mapping or collision-correct swept transit. |
| Spatial compression/expansion | Scales only the affected entity's displacement; factor 1 restores normal scale. | `Spatial.Compress`, `Spatial.Expand` (`Target,Factor,Precision?`) | Fully implemented | Factor ≥1; no geometry/mass change, area volume warping or field radius. |
| Isolation | Excludes entity or portal anchor from portal traversal and affected body from classical contact eligibility. | `Spatial.Isolate(Target,Precision?)` | Partially implemented | No general barrier or observation/spell immunity; no explicit isolation release command. |
| Temporal dispatcher | Generic local time transformation uses named operations. | `Temporal(Target,Transformation,Rate?,Precision?)` | Fully implemented | Freeze/Accelerate/Decelerate only; Record/Reverse are named operations. |
| Acceleration, deceleration and freeze | Changes local motion progression, including zero rate; normal rate clears the ongoing assignment. | `Temporal.Accelerate(Target,Rate,Precision?)`, `Temporal.Decelerate(...)`, `Temporal.Freeze(Target,Precision?)` | Fully implemented | Accelerate ≥1; decelerate 0–1. Energy recovery/growth capped at normal time; cast execution and world upkeep continue. |
| Temporal snapshots | Records original entity ID, world timestamp and copyable physical state. | `Temporal.Record(Target,Precision?)` | Fully implemented | Record lives in the current activation; protected state is excluded. |
| Local physical reversal | Restores the referenced existing entity's recorded physical data, paying age, displacement and ordinary physical work. | `Temporal.Reverse(State,Precision?)` | Partially implemented | No global rewind, resurrection of destroyed identity, energy/meter rewind, supplier restoration, or causal undo. Regrown matter is charged and temporary. |
| Spacetime effect supply and loss | Setup is priced; paid recast replaces an assignment. Shortage resets scale/time, removes isolation or link. | Spatial/Temporal casts, clock, Upkeep | Fully implemented | Portal/isolation voluntary release command absent; deleting anchors removes links. Legacy unsupplied state is permitted. |

**Source evidence** — [engine/special.ts](src/engine/special.ts), [world/spacetime.ts](src/world/spacetime.ts), [world/simulation.ts](src/world/simulation.ts), [world/stabilization.ts](src/world/stabilization.ts), [engine/costs.ts](src/engine/costs.ts).

## 9. Caster abilities, mastery and limitations

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Executor selection | Any compatible entity holding an energy pool can execute spells. | Energy monitor Executor selector, `Self` | Fully implemented | Available energy and effective output govern paid actions. Ordinary spells have no class-tier unlock requirement. |
| Magician profiles | Ordinary, experienced and veteran mages have different starting pools/replenishment; healing scenario has reduced condition. | Starting scenarios | Fully implemented | Presets; no character creation/progression interface. |
| Alternative executors | Crystals, relay instruments and storage spells have configured accounts and can cast. | Energy storage scenario, Crystal casting example | Fully implemented | Nonliving executors have no passive regeneration; copies do not inherit accounts. |
| Collective casting | Multiple contributors can transfer into a common store, cast from it or run distinct activations. | Collective casting scenario, `Modify.TransferEnergy`, Spell processes | Fully implemented | Shared account/meter constraints; no automatic group cost sharing. |
| Executor handoff | Explicit paid action reassigns the current activation while preserving historical effect suppliers. | `Modify.ReassignExecutor(Target)` | Fully implemented | Target must have compatible storage; current executor must be unbound. |
| Binding and withdrawal | Binding prevents voluntary interruption; paid unbind permits withdrawal; `stop` attempts voluntary withdrawal. | `Modify.Bind(Target)`, `Modify.Unbind(Target)`, `stop`, Stop, Withdraw, Unbind | Fully implemented | Binding does not bypass energy exhaustion, budget restrictions or executor destruction. Target control is simplified. |
| Descriptive spell classification | Six families, complexity, precision, scale, required knowledge, cost and difficulty produce tier I/II/III and score. | Compile, Estimate; configurable classification weights and tier thresholds | Fully implemented | Descriptive only; estimated tier does not unlock powers or alter execution fees. |

**Source evidence** — [scenarios/library.ts](src/scenarios/library.ts), [engine/runtime.ts](src/engine/runtime.ts), [engine/energy.ts](src/engine/energy.ts), [engine/classification.ts](src/engine/classification.ts).

## 10. Detection, observation and identification

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Entity detection and search | Filters live references by exact name, identity and optional Euclidean radius around Self. | `Observe.Detect(Name?,Radius?,Identity?,Precision?)`, `Observe.Search(...)` | Fully implemented | Alias behavior, includes Self when matched; omitted radius searches entire world; no line-of-sight, obstruction or nearest-first guarantee. |
| Property observation | Paid typed reading of physical, derived and energy fields. | `Observe(Property,Precision?)` | Fully implemented | Missing dimensions or accounts error; inspector has privileged direct access. |
| Identification | Returns entity name, material and identity; registers material discovery on payment. | `Observe.Identify(Target,Precision?)` | Fully implemented | Identification output is a descriptive string. No particle analysis or full chemistry scan. |
| Physical scanning | Captures physical blueprint fields and records material discovery. | `Observe.Scan(Target,Precision?)` | Fully implemented | Excludes protected accounts, identity, effects, discipline and provenance. |
| Material knowledge | World-specific discovery registry with initial five material constants; identified material definitions can be retrieved. | `Observe.Material(Name)`, Material registry | Fully implemented | A discovered material with no configured definition needs a blueprint or a registry entry for creation. A live Material property read alone does not register discovery. |
| Blueprint library | Retrieves previously imported named physical data through paid observation. | `Observe.Blueprint(Name)` | Fully implemented | Named per-world entries; scanning alone returns an activation-local value. |
| Information-based costs | Uses normalized access, depth, range, candidates, filtering, result count and structural complexity. | Observation receipts; `cost.information` | Fully implemented | Experimental information units; unlearned material coefficients excluded from discovery quotes. |
| Precision effort | Additional nonnegative resolution levels price appropriate numeric/control channels. | `Precision=` on supported operations | Partially implemented | Price changes; deterministic supported readings and physical outcomes have no added resolution/noise model. |
| Discovery-safe estimate | Rehearses on a cloned world, quotes an undiscovered material observation and stops before using its hidden result. | Estimate spell cost | Fully implemented | Completed-prefix estimates only; live discovery and subsequent estimate are separate. |

**Complete DSL property inventory.** Readable/writable — `Name`, `Position`, `Direction`, `Velocity`, `Acceleration`, `Temperature`, `Mass`, `Condition`, `Geometry`, `Angle`, `Density`, `Pressure`, `Resistance`, `Quantity`. Read-only — `Identity`, `Material`, `TimeRate`, `Speed`, `Distance`, `Radius`, `Diameter`, `Length`, `Width`, `Height`, `Area`, `Volume`, and the nine `Energy.*` fields in section 3. Geometry-dependent properties require an applicable shape. `Acceleration` writes have the restrictions in section 5.

**Source evidence** — [engine/native.ts](src/engine/native.ts), [engine/information.ts](src/engine/information.ts), [engine/task.ts](src/engine/task.ts), [language/catalog.ts](src/language/catalog.ts), [world/model.ts](src/world/model.ts), [engine/runtime.ts](src/engine/runtime.ts).

## 11. World editor and simulation controls

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Built-in scenarios | Empty/base, experienced/veteran, energy storage, collective, healing, spacetime and binding starting configurations. | Scenario library, All scenarios | Fully implemented | Nine deterministic predefined worlds; Empty includes a magician. |
| Scenario construction and duplication | Creates a named empty laboratory or duplicates the current world and rules as a stored scene. | Manage scenarios → Save scenario | Fully implemented | No visual level-building mesh editor or scenario scripting beyond spell source/data. |
| Sandbox entity creation | Adds a configured material at entered XYZ coordinates with a custom name. | Sandbox property editing → Add sandbox entity | Fully implemented | Registered material definitions only; direct world-created provenance. |
| Sandbox property edits | Directly edits selected entity name, temperature, mass, condition, XYZ position/velocity/acceleration and all present pool fields with validation. | Edit sandbox properties → Apply changes | Fully implemented | Trusted experimental bypass of cast costs and biological restrictions; no general geometry/material/delete UI. |
| Entity selection | Select by canvas hit-testing or dropdown; selected object and next executor can differ. | Selected entity, Executor | Fully implemented | Hit-testing uses projected symbolic radius. |
| Compilation and run controls | Compile, execute, pause, step one VM instruction, stop/withdraw and unbind. | Toolbar, Energy monitor | Fully implemented | Pause halts running casts and clock; bound withdrawal may be refused. |
| Simulation controls | Single 0.1 s step, independent play/pause clock and scheduler speeds 0.25×, 1×, 2×, 5×. | Step clock, Play/Pause clock, Simulation speed | Fully implemented | Speed controls host scheduling interval; physical timestep remains 0.1 s. |
| Reset and scenario switching | Restores the captured starting snapshot, rules, identities, balances and time; clears activation list and movement history. | Reset, scenario selection | Fully implemented | Full snapshot restoration is a trusted laboratory control, separate from temporal magic. |

**Source evidence** — [playground/app.ts](src/playground/app.ts), [playground/storage.ts](src/playground/storage.ts), [world/model.ts](src/world/model.ts), [scenarios/library.ts](src/scenarios/library.ts).

## 12. UI/UX and visualization

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Workspace layout | Dark responsive playground with explorer, editor, toolbar, canvas, inspector, console and status footer. | Collapsible explorer, mobile library | Fully implemented | Browser UI; no native desktop/mobile app. |
| Spell library and tabs | Grouped/filterable built-in and saved spells, new spell creation, per-tab editor state, open/close/switch tabs. | Filter spells, New spell, Library, tabs | Fully implemented | Saved source is browser-local; undo history stays in current editor session. |
| Load Spell | Search previously saved workspace spells and built-in examples by name, ID, group or code; browse short previews, load source directly and confirm unsaved-draft replacement. Save, refresh and load were verified on production, including responsive visibility and no automatic execution. | Load Spell beside Save above the editor; searchable mobile Spell library | Fully implemented | Saved spells are from the current browser workspace; other drafts stay open. Loading source leaves the current simulation and execution controls independent. |
| Syntax-aware editor | CodeMirror highlighting, gutters, line count, bracket matching, selection, wrapping, font size, undo/redo and search/replace. | Editor options, Ctrl+F, Ctrl+Space | Fully implemented | Lexical highlight scheme and catalog-based assistance; no general language server. |
| Completion, documentation and diagnostics | Native namespaces, entity/energy/list/result fields and named-argument suggestions; hover signatures and inline compiler errors. | Automatic completion, explicit completion, hover, Compile | Fully implemented | Completion is heuristic and catalog-based; member suggestions are not full static type inference. |
| Isometric visualization | Canvas ground grid/axes, origin, entity symbol silhouettes, size hints, height guides, labels and depth ordering. | World viewport, ResizeObserver | Fully implemented | Symbolic, 2-D projection of 3-D coordinates; no freely orbitable 3-D scene or exact geometry rendering. |
| Camera and viewport actions | Pointer pan, click selection, wheel and button zoom, fit/recenter, fullscreen-style viewport expansion. | Zoom in/out, Fit world, double-click, Expand viewport, Esc | Fully implemented | Zoom clamped; no pinch-specific or orbit camera. |
| Movement/effect overlays | Velocity guides, sampled trails, temperature labels, binding/local-time rings, portal anchors/link lines and recent transfer lines. | Grid, Toggle movement trails, Temperature labels | Fully implemented | Trails retain up to 24 positions per entity; transfer lines visible for three world seconds; not a continuous physics replay. |
| Rendering performance | Device-pixel-ratio cap, cached symbol tiles for scenes above 12 entities, label suppression for dense scenes. | Automatic viewport renderer | Fully implemented | Cache bounded; very large worlds and physical mobile performance unverified. |
| Selected-entity inspector | Properties, origin, temporary additions, condition meter, more physical fields; Effects shows binding, local rate, scale, isolation, portals and active spells. | Properties, Effects | Fully implemented | Privileged laboratory information; editor access bypasses DSL observation fees. |
| Upkeep inspector | Received and supplied obligations show target/supplier, kilograms, delivered W, requested ME/s and unavailable states. | Upkeep, Requested upkeep | Fully implemented | Requests reflect current rules/efficiency; actual funding depends on shared balance/output. |
| Energy monitor | Current/max/reserve/usable energy, nominal/effective output, window usage, replenishment, upkeep paid, selected storage and transfer sources. | Executor selector, Energy monitor | Fully implemented | Displays focused active executor or selected next caster; cumulative ledgers are per supplier. |
| Estimate/live comparison | Cost summaries display total J, per-component physical work, ME fee breakdown, dissipation and transfer principal/loss. | Estimated breakdown, Consumption breakdown, console receipts | Fully implemented | Estimate is a bounded snapshot of the world at rehearsal time; later execution may differ as state changes. |
| Debugger and process UI | Console, Diagnostics, Timeline and Variables; expandable operation details, focused cast list, runtime status and source lines. | Spell processes, Clear console, Compile, Step | Fully implemented | Bounded history, no breakpoints, watch expressions or step-back debugger. |
| In-app reference and keyboard shortcuts | Catalog of signatures, units, examples and simulation limits; editor controls via keyboard. | Language reference, Ctrl+Enter, Ctrl+S, Ctrl+F | Fully implemented | Documentation covers supported operations; no guided tutorial engine. |

**Source evidence** — [playground/app.ts](src/playground/app.ts), [playground/editor.ts](src/playground/editor.ts), [playground/viewport.ts](src/playground/viewport.ts), [playground/symbols.ts](src/playground/symbols.ts), [playground/energy-view.ts](src/playground/energy-view.ts), [playground/style.css](src/playground/style.css), [playground/ui.ts](src/playground/ui.ts).

## 13. Settings, storage and persistence

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Magical law configuration | Editable family fees, additive/scaled policy, information/precision/control costs, momentum, structural load pricing, spacetime setup/upkeep, recovery and tier thresholds. | Laboratory settings, Apply settings, Load defaults | Fully implemented | Physical coefficients experimental; zero values honored where valid. |
| Material law configuration | Material picker exposes materialization, stabilization, reconstruction, heat/phase, phenomenon and structural thresholds/strengths. | Material energy and structural condition | Fully implemented | Some optional/advanced fields and custom recipes require JSON. |
| Full advanced JSON | Edit custom materials, coefficients, classification weights and optional developer controls, synchronized with labeled controls. | Laboratory configuration | Fully implemented | Invalid config rejected on apply; no standalone settings import/export button. |
| Local workspace save/load | Persists current world, baseline, source tabs, active tab, library, scenarios, settings and font in browser storage. | Save, Ctrl+S, reload; `world-engine.workspace.v2` | Fully implemented | Per-file/origin/browser profile; explicit save. Corrupt/invalid workspace falls back to fresh defaults silently. |
| Spell import/export | Versioned editable source JSON, duplicate IDs renamed on import. | Editor options → Export spell / Import spell | Fully implemented | File-based, one spell at a time; no activation stack. |
| Scenario import/export | Versioned JSON with physical state, rules, supplies, discovery, blueprints, meters, contacts and time; imported into scenario library. | Manage scenarios → Export current / Import scenario | Fully implemented | Valid v2 format; imported scene captures its own baseline when opened. |
| Blueprint file interchange | Paid scan exports geometry-versioned physical blueprint; import validates and strips nonphysical fields. | Scan selected blueprint / Import blueprint | Fully implemented | Requires active caster for paid scan. Imported blueprint is data only; creation costs separately. |
| Old v2 migration | Reconciles legacy geometry/mass, upgrades material registry and settings, preserves valid zeroes, marks unknown provenance legacy and fills missing per-world rules. | Automatic `validateWorld`, `validateWorkspace`, `validateSettings` | Fully implemented | Valid v2 inputs only. Unsupported/inconsistent current records reject; legacy provenance is unverified. |
| Modern state persistence | Round-trips assignments, upkeep totals, contact state, clock carry, world-specific rules, discovery and protected energy accounts. | Save/reload, scenario export/import, Reset | Fully implemented | Living snapshots and ongoing obligations persist; active VM stacks, detailed cast ledgers/debugger history and viewport trails are session-local. |
| Server-side workspace mirror | Vite dev/preview advertises its local workspace mirror; Save submits JSON to it and merges library/tab spells by validated ID. Static production builds use browser storage directly. | Save over Vite dev/preview, `POST /__workspace/save` | Partially implemented | Write-only mirror with 16 MiB request limit and basic payload/ID checks. Browser reads localStorage. Automatic restore from disk, authentication and cross-process durable synchronization remain absent. Mirror failures are logged separately. |

**Source evidence** — [playground/storage.ts](src/playground/storage.ts), [playground/app.ts](src/playground/app.ts), [world/materials.ts](src/world/materials.ts), [world/geometry.ts](src/world/geometry.ts), [world/provenance.ts](src/world/provenance.ts), [engine/costs.ts](src/engine/costs.ts), [vite.config.ts](vite.config.ts).

## 14. Developer tools and testing

| Feature | Functionality | Commands | Status | Limits |
|---|---|---|---|---|
| Development server and preview | Vite dev and production preview serving. | `npm run dev`, `npm run preview` | Fully implemented | Dev config currently uses all network interfaces and permits `trycloudflare.com` hosts; see developer-only deployment notes. |
| Type-checked offline build | TypeScript checks and Vite bundles scripts and CSS into a self-contained HTML file with local icons. | `npm run build`, `dist/index.html` | Fully implemented | Modern browser required; HTTP mirror features require server. |
| Unit and integration tests | Vitest covers compiler, library, runtime, collections, energy, geometry, matter, physics, biology, spacetime, pricing, migration and editor assistance. | `npm test` | Fully implemented | Post-overhaul verification recorded 328 passing cases, including 26 final-regression cases. |
| Browser regression | Playwright covers offline UI, debugger, editing, save/import/reload, scenarios, Load Spell and physical/upkeep experiments. | `npm run test:browser` | Fully implemented | 31 passing local cases and 31 passing live production cases; desktop Chromium with responsive viewport coverage, one worker. |
| Benchmarks | Parser/compiler/interpreter timing, four concurrent survey casts, 4/64-entity viewport timings, and measured reference cast, matter and structural costs. | `npm run benchmark`, `docs/benchmark.json` | Fully implemented | M0 comparison recorded in [verification.md](docs/verification.md). Single-run desktop metrics; larger dynamic worlds and physical mobile devices unmeasured. |
| Reference generator | Generates operation/parameter/property tables from the shared signature catalog. | `node scripts/reference.mjs` | Fully implemented | Generated output targets `docs/operations.md`; manually added explanatory rows require care when regenerating. |
| Runtime extension and diagnostics API | `Machine` supports supplied materials/policy, trace, instruction budget, native extension/charge hooks and structured logs for host integrations. | `MachineOptions`, `prepare`, `quote`, `estimateProgram` | Fully implemented | Host-side TypeScript API; external operations require compatible compiled programs/catalog. No in-app plugin manager. |
| Overhaul final benchmarking and balancing | Full regression, integrated energy and mass conservation, extreme-value checks, all nine scenarios and twenty built-in spell outcomes, force-price calibration and M0 benchmark comparison. | M16, `tests/final-regression.test.ts`, `npm run benchmark` | Fully implemented | All planned milestones complete. Concurrent survey median increased 18% versus M0; remaining model boundaries and provisional calibration are documented. |

**Source evidence** — [package.json](package.json), [vite.config.ts](vite.config.ts), [tsconfig.json](tsconfig.json), [vitest.config.ts](vitest.config.ts), [playwright.config.ts](playwright.config.ts), [scripts/benchmark.ts](scripts/benchmark.ts), [scripts/reference.mjs](scripts/reference.mjs), [tests/](tests/), [PROGRESS.md](PROGRESS.md).

## 15. Other implemented functionalities

| Feature | Functionality | Functions or controls | Status | Limits |
|---|---|---|---|---|
| Bundled experiment content | 20 editable examples covering basic creation, motion, observation, energy, binding, healing, failure and spacetime. | Explorer → spell library | Fully implemented | Examples are predefined demonstrations; identity-check and exhaustion intentionally fail. |
| Automatic scenario/executor selection for examples | Scenario-specific examples select their intended starting world and optionally its caster. | Click built-in spell | Fully implemented | Loads a fresh scenario snapshot, replacing current world state in session. |
| Offline/local distribution | Built HTML can be opened from disk or copied to another compatible browser without dependency downloads. | `dist/index.html` | Fully implemented | Native file import/export and localStorage availability depend on browser policies. |
| Windows development launchers | Start Vite on port 5173, wait for readiness, optionally launch Cloudflare quick tunnel, copy/open generated URL. V2 launcher uses Windows Terminal tabs. | `Launch-WEP.bat`, `Launch-WEP-v2.bat` | Partially implemented | Requires npm, cloudflared, network and (V2) Windows Terminal. External tunnel operation was not exercised in this audit. |

**Source evidence** — [scenarios/library.ts](src/scenarios/library.ts), [playground/app.ts](src/playground/app.ts), [vite.config.ts](vite.config.ts), [Launch-WEP.bat](Launch-WEP.bat), [Launch-WEP-v2.bat](Launch-WEP-v2.bat).

**Built-in inventory:**

- **Nine scenarios:** Empty laboratory, Elemental laboratory, Experienced magician, Veteran magician, Energy storage, Collective casting, Healing laboratory, Spacetime research, Binding laboratory.
- **20 spells:** Thermal exchange, Water creation, Fire impulse, Object detection, Blueprint copy, Levitation, Energy transfer, Cooling cycle, Binding cycle, Crystal casting, Progressive healing, Resource exhaustion, Bound withdrawal, Collective transfer, Spatial portals, Local acceleration, Conflicting effects, Executor identity check, Mass survey, Impulse trial.

## Developer-only mechanisms

The internal verification inventory is maintained in developer records.

## Audit summary

M0–M16 are complete and deployed on production, including the original V2 language, editor, world simulation, persistence, Load Spell and expanded physical-energy mechanics. M16 passed 325 unit and 30 browser tests, the production build and benchmark suite. The released application passed 328 local unit tests, all 31 local browser tests, all 31 live production browser tests, the three targeted live Load Spell tests and verification of 305 spell examples and programming patterns. The main partially implemented areas remain full physical interaction, biological detail, general spatial/temporal physics, mastery progression, physical rendering and server-side workspace synchronization. Model boundaries and provisional balance details remain documented for future development. Remaining limits are recorded in [verification.md](docs/verification.md#milestone-16-final-overhaul).
