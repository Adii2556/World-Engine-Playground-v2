# World Engine Playground V2 — User guide

This guide covers the completed physical-energy overhaul. The laboratory is an offline programmable world simulator. A spell is a program in WE Script that reads and changes the world by executing operations with an executor's available magical energy.

Use the [spell programming cheatsheet](SPELL_CHEATSHEET.md) for every native operation, parameter, geometry constructor, mathematical and list helper, plus the bundled thermal module. Each operation and each declared parameter has at least five independently verified examples. The [feature inventory](../FEATURES.md) describes the implementation boundaries and experimental functionality.

## 1. Getting started

1. Open [dist/index.html](../dist/index.html) in a desktop browser. Alternatively, run `npm run build` from the project directory with dependencies installed, then open the generated file. The production file can be used offline.
2. Select **Elemental laboratory** in Explorer. Pause the world clock during controlled experiments.
3. Click **New spell** or select a built-in spell. Paste a complete code block from the cheatsheet into the editor.
4. Select **Magician** as executor. Click **Compile** to find syntax and type errors.
5. Use **Estimate spell cost** for a bounded rehearsal on a copy of the world. Review the predicted fees, work components and available energy.
6. Click **Run**. Read the console and select the affected entity in the viewport or entity list.
7. **Step clock** or **Play clock** advances simulation, motion, recovery and upkeep. **Reset** restores the scenario's starting state and rules.
8. **Save** retains your workspace in this browser. Export spells and scenarios if you intend to move them to another browser or machine.

For a first independently tested experiment, try [creating a water droplet](SPELL_CHEATSHEET.md#create-01), then [printing the temperature and other matter properties](SPELL_CHEATSHEET.md#observe-03) in a fresh laboratory. The left panel's **Language reference** offers a compact signature and unit lookup. The full cheatsheet is suitable for offline searching and copy/paste.

### Starting laboratories

| Scenario | Starting setup and purpose |
|---|---|
| Empty laboratory | Magician only; blank environment for custom experiments. |
| Elemental laboratory | Magician (200 ME maximum), Aether crystal (40 of 120 ME), 1 kg Water sample and 2 kg Ground sample. Default practice scenario. |
| Experienced magician | 1,000 ME caster; larger casting budget. |
| Veteran magician | 5,000 ME caster, high mastery/control and higher recovery; advanced reinforcement. |
| Energy storage | Adds an empty 400 ME Relay and a Storage spell with 25 of 65 ME. |
| Collective casting | Adds Relay and a Contributor with 180 ME; practice transfer and executor handoff. |
| Healing laboratory | Magician starts at Condition 0.45 and 42 ME. |
| Spacetime research | Includes a pre-existing crystal-to-Ground portal. |
| Binding laboratory | Starts with a bound Magician. |
| Guide laboratory (import separately) | Elemental laboratory plus Basalt, Wood, Iron, a flame and five named imported physical blueprints. |

To add the last scenario, open **Manage scenarios**, choose **Import scenario**, then select [guide-laboratory.json](examples/guide-laboratory.json). Select the imported scenario from the scenario list. It contains default rules, so it works independently of changes to your previous experiments. The guides identify cases requiring this scenario.

## 2. Interface and workflow

| Area/control | Use |
|---|---|
| Explorer / Filter spells | Browse built-in and custom spells; search the collection. Built-in spells with a scenario may switch the active laboratory when opened. |
| New spell / editor tabs | Open editable programs, switch among drafts, use editor options for undo, redo, font size, imports and exports. |
| Load Spell | Beside Save in the toolbar above the editor. Search saved and built-in spells by name or code; review the short preview and select an entry. A warning offers cancellation if drafts have unsaved changes. Loading a saved version can replace its draft; another open tab's edits remain available. |
| Compile / Run | Compile validates the program; Run starts or resumes execution. Loading source does not run it. |
| Pause / Step | Pause suspends casts and the clock. Step executes one interpreter instruction in the selected process. |
| Stop / Withdraw / Unbind | Request voluntary termination; binding can prevent it. Unbind executes a separate paid native operation. |
| Spell processes | Start additional casts of the current source with individual executors; inspect a selected process. All share the current world and energy limits. |
| Estimate spell cost | Rehearse a bounded copy and inspect the estimated breakdown. Unknown material discovery can stop the estimate until performed in the live world. |
| Reset / Save | Restore scenario baseline and clear process list; save world, open spells, saved scenarios and rules to browser storage. |
| Viewport / Fit world | Pan by dragging, zoom by scrolling, click entities to inspect and recenter with Fit world. View temperature labels, paths and effects. |
| World clock / Simulation speed | Step simulated time or play continuously at 0.25×, 1×, 2× or 5×. World time is independent of interpreter instructions. |
| Console / Variables / Timeline | View printed values, fees, failure messages, variables and executed instructions. Expand native receipts for detailed work. |
| Inspector / Properties / Effects / Upkeep | Inspect identity, physical condition, provenance, state, supply assignments and maintenance. Select a supplier to see its current obligations. |
| Energy monitor | View usable ME, reserve, output and input limits, casting expenses, replenishment and world-clock supply spending. |
| Material registry | Inspect known/unknown materials and their configured definitions. |
| Inspector settings | Enable direct sandbox editing, add entities, adjust physical data, energy settings and test conditions. Sandbox edits are direct experimental interventions. |
| Manage scenarios / All scenarios | Open, save, import and export laboratory snapshots. |
| Laboratory settings | Configure cost laws, material properties, structural rules, mastery settings, recovery and classification. |

Keyboard shortcuts include Ctrl+Space (autocomplete), Ctrl+F (find/replace), Ctrl+Enter (run) and Ctrl+S (save). Code spans are highlighted on compilation faults. Spell loading and scenario management are distinct actions. Activate the scenario and executor required by each cheatsheet block before casting.

## 3. WE Script essentials

WE Script is case-sensitive, statically checks supported types, and evaluates statements in order. Use a newline or semicolon to separate statements, and `#` or `//` for a line comment.

| Construct | Form / explanation |
|---|---|
| Numbers, booleans, text | Decimal and scientific notation (finite), `true`, `false`, double-quoted strings with escapes. |
| Variables | `x=1` creates/infer types on first assignment. `let x=1` declares in current scope; `const x=1` creates immutable binding. Subsequent assignments must respect type. |
| Arithmetic | `+ - * /`; unary minus. No implicit unit conversion. |
| Logic | `! && \|\|`, boolean expressions. |
| Comparison | `== != < <= > >=` on supported compatible types. |
| Vectors | `(x,y,z)`, addition/subtraction, vector × scalar. Direction constants can be used as vectors. |
| Lists | `[1,2,3]`; homogeneous types; indexed from zero using integer indexes. `.Count`, `.First`, `.Last`; equivalent helpers. |
| Conditionals | `if condition { ... } else { ... }` |
| Iteration | `for e in items { ... }`, `while condition { ... }`. A loop's element binding is local and read-only. |
| Comprehension | `[expression for e in items if condition]`; the filter is optional, evaluated before the result. |
| Functions | `fn name(arg: Number): Number { return arg * 2 }`; module-scope declarations with explicit parameter/return types, local frames. |
| Local imports | `import "thermal"` or import an open/saved spell by module name. Import cycles are rejected and a module loads once. Imported top-level code executes within the activation. |
| Recoverable faults | `try { ... } catch message { ... }` for ordinary execution errors, with an error message variable. |
| Termination | `return value` in a function, `return` for Void and `stop` for voluntary activation withdrawal. |
| Named arguments | `Create(Water, Mass=0.1, Name="Drop")`; positional order follows the native signature. Unknown/duplicate/missing required arguments fail. |
| Native property addresses | `Observe(E.Mass)` reads and charges. `Modify(E.Mass,0.5)` writes and charges. Use the observed value for arithmetic. |

The cheatsheet provides seven executable [programming patterns](SPELL_CHEATSHEET.md#programming-patterns), including math, vectors, functions, conditionals, loops, lists, errors, results and stop.

### Data types

| Type | Purpose |
|---|---|
| Number | Finite numeric value. Bounds depend on the operation. |
| String / Bool | Text and truth values. |
| Vector | XYZ triple used for coordinates, velocity, acceleration, force and direction. |
| Entity | Stable reference to an existing world object. Its mutable name is independent of its identity. |
| Material | Source definition token from a starter constant or Observe.Material. |
| Blueprint | A physical template produced by Scan or retrieved from imported library. |
| Geometry | Shape and dimensions produced by one of the six constructors. |
| Record | Physical snapshot returned by Temporal.Record for restoration of that entity. |
| SpatialState / TemporalState | Describes the applied local effect. |
| List / List:Entity / other element type | Homogeneous collection, commonly returned by detection. |
| Property / Matched / Observed | Native signature placeholders for a typed property address and its compatible value. |
| Source / Printable | Accepted material/blueprint source and ordinary printable value respectively. |
| Void | No ordinary return value. |

`Self` denotes the current activation's executor. It changes when a handoff succeeds. `LastResult.Status`, `LastResult.Value`, `LastResult.Error` and `LastResult.Progress` describe the latest native result. Status values are `"Success"`, `"Partial"`, `"Failed"`, `"Interrupted"`. Ordinary successful expressions unwrap the returned value. Preserve an envelope in a variable if a subsequent paid operation could overwrite it. Math and list helpers preserve the previous envelope. Exhaustion, interruption and instruction-budget termination cannot be recovered by ordinary catch blocks. Completed operations persist.

### Units and constants

| Quantity | Unit |
|---|---|
| Mass / Quantity | kg / units of 100 g (10 per kg) |
| Position, distance, radius, diameter, length, width, height, offset, lever arm | m |
| Velocity / Speed | m/s |
| Acceleration | m/s² |
| Force / impulse | N / N·s |
| Contact area / volume | m² / m³ |
| Pressure / strength | Pa |
| Density | kg/m³ |
| Temperature | °C |
| Duration / world clock | s |
| Angle | Degrees about vertical axis |
| Condition | 0–1 |
| Scale and time rate | Dimensionless factors |
| Energy / work / upkeep | ME / joules / watts or ME/s |

Coordinate constants are `Right=(1,0,0)`, `Left=(-1,0,0)`, `Forward=(0,1,0)`, `Backward=(0,-1,0)`, `Up=(0,0,1)`, `Down=(0,0,-1)`. The starter material constants (case-sensitive) are Water, Ground, Fire, Air and Energy.

## 4. All operation families

The full parameter reference includes types, required/optional status, constraints and five linked examples for every parameter.

| Family | Operations and examples |
|---|---|
| Survey and observation | [Observe](SPELL_CHEATSHEET.md#observe), [Observe.Detect](SPELL_CHEATSHEET.md#observe-detect), [Observe.Search](SPELL_CHEATSHEET.md#observe-search), [Observe.Identify](SPELL_CHEATSHEET.md#observe-identify), [Observe.Scan](SPELL_CHEATSHEET.md#observe-scan), [Observe.Material](SPELL_CHEATSHEET.md#observe-material), [Observe.Blueprint](SPELL_CHEATSHEET.md#observe-blueprint) |
| Matter and properties | [Create](SPELL_CHEATSHEET.md#create), [Destroy](SPELL_CHEATSHEET.md#destroy), [Modify](SPELL_CHEATSHEET.md#modify), [Modify.ReleaseStabilization](SPELL_CHEATSHEET.md#modify-releasestabilization) |
| Motion | [Modify.Move](SPELL_CHEATSHEET.md#modify-move), [Modify.Rotate](SPELL_CHEATSHEET.md#modify-rotate), [Modify.Transform](SPELL_CHEATSHEET.md#modify-transform), [Modify.ApplyForce](SPELL_CHEATSHEET.md#modify-applyforce) |
| Structural / biological | [Modify.ApplyLoad](SPELL_CHEATSHEET.md#modify-applyload), [Modify.Incorporate](SPELL_CHEATSHEET.md#modify-incorporate) |
| Energy, autonomy and binding | [Modify.TransferEnergy](SPELL_CHEATSHEET.md#modify-transferenergy), [Modify.ReassignExecutor](SPELL_CHEATSHEET.md#modify-reassignexecutor), [Modify.Bind](SPELL_CHEATSHEET.md#modify-bind), [Modify.Unbind](SPELL_CHEATSHEET.md#modify-unbind) |
| Space | [Spatial](SPELL_CHEATSHEET.md#spatial), [Spatial.Connect](SPELL_CHEATSHEET.md#spatial-connect), [Spatial.Compress](SPELL_CHEATSHEET.md#spatial-compress), [Spatial.Expand](SPELL_CHEATSHEET.md#spatial-expand), [Spatial.Isolate](SPELL_CHEATSHEET.md#spatial-isolate) |
| Time | [Temporal](SPELL_CHEATSHEET.md#temporal), [Temporal.Record](SPELL_CHEATSHEET.md#temporal-record), [Temporal.Reverse](SPELL_CHEATSHEET.md#temporal-reverse), [Temporal.Freeze](SPELL_CHEATSHEET.md#temporal-freeze), [Temporal.Accelerate](SPELL_CHEATSHEET.md#temporal-accelerate), [Temporal.Decelerate](SPELL_CHEATSHEET.md#temporal-decelerate) |
| Geometry | [Sphere](SPELL_CHEATSHEET.md#sphere), [Cube](SPELL_CHEATSHEET.md#cube), [Cuboid](SPELL_CHEATSHEET.md#cuboid), [Cylinder](SPELL_CHEATSHEET.md#cylinder), [Cone](SPELL_CHEATSHEET.md#cone), [Plane](SPELL_CHEATSHEET.md#plane) |
| Calculations | [Abs](SPELL_CHEATSHEET.md#abs), [Min](SPELL_CHEATSHEET.md#min), [Max](SPELL_CHEATSHEET.md#max), [Ceil](SPELL_CHEATSHEET.md#ceil), [Floor](SPELL_CHEATSHEET.md#floor), [Round](SPELL_CHEATSHEET.md#round), [Sqrt](SPELL_CHEATSHEET.md#sqrt), [Pow](SPELL_CHEATSHEET.md#pow), [Clamp](SPELL_CHEATSHEET.md#clamp) |
| Lists | [Len](SPELL_CHEATSHEET.md#len), [Count](SPELL_CHEATSHEET.md#count), [First](SPELL_CHEATSHEET.md#first), [Last](SPELL_CHEATSHEET.md#last) |
| Console / module | [Print](SPELL_CHEATSHEET.md#print), [heat](SPELL_CHEATSHEET.md#bundled-module-heat) |

### Live property reference

All properties below can be addressed by Observe. Writable properties can also be passed to Modify. [Observe examples](SPELL_CHEATSHEET.md#observe) cover every listed field, and [Modify examples](SPELL_CHEATSHEET.md#modify) exercise all writable fields.

| Property | Type / units | Writable | Meaning |
|---|---|---|---|
| Identity | String | No | Unique stable entity ID. |
| Name | String | Yes | Editable display name. |
| Material | String | No | Registry material identification; observing alone does not unlock discovery. |
| Position | Vector, m | Yes | XYZ location. |
| Direction | Vector | Yes | Nonzero facing (does not turn velocity). |
| Velocity | Vector, m/s | Yes | Current motion; energy paid on change. |
| Acceleration | Vector, m/s² | Yes | Existing acceleration, with spell restrictions on sustained acceleration. |
| Speed | Number, m/s | No | Magnitude of velocity. |
| Distance | Number, m | No | Distance from world origin. |
| Temperature | Number, °C | Yes | Profile-bounded thermal state. |
| Mass | Number, kg | Yes | Physical mass; living growth restricted. |
| Quantity | Number, 100 g | Yes | Ten times the mass in kg. |
| Density | Number, kg/m³ | Yes | Density, reconciled with mass and geometry. |
| Pressure | Number, Pa | Yes | Nonnegative physical metadata. |
| Condition | Number, 0–1 | Yes | Structural integrity or living condition; repair consumes work. |
| Resistance | Number | Yes | Nonnegative resistance to effects, affecting costs. |
| Geometry | Geometry | Yes | Shape and dimensions; edits may change mass. |
| Angle | Number, degrees | Yes | Orientation about vertical axis. |
| TimeRate | Number, × | No | Effect-controlled local time multiplier. |
| Radius / Diameter | Number, m | No | Available for appropriate round shapes. |
| Length / Width / Height | Number, m | No | Dimensions when supported by the geometry. |
| Area / Volume | Number, m² / m³ | No | Derived geometric measures. |

Energy fields are read-only in spells and require an entity with an energy pool.

| Energy property | Meaning |
|---|---|
| Energy.Current | Current stored ME. |
| Energy.Maximum | Storage capacity in ME. |
| Energy.Available | Usable balance over vital reserve. |
| Energy.VitalReserve | Protected minimum ME. |
| Energy.Replenishment | ME recovered per normal cycle before modifiers. |
| Energy.Output | Energy output cap per world second. |
| Energy.Input | Energy input cap per world second. |
| Energy.Efficiency | Work conversion fraction from 0 to 1; positive physical work requires positive efficiency. |
| Energy.Stability | Energy stability fraction, used in transfer/control. |

Get detailed properties by selecting an entity in the Inspector. Entity references cannot be used as raw numbers, and a property address is distinct from its observed value. Geometry-dependent fields may be unavailable for incompatible shapes.

## 5. Matter, surveying and reconstruction

### Finding entities and materials

Detect and Search return entity lists filtered by exact name, identity and optional radius around Self; the empty result is valid. Check Count before First or indexing if a match is uncertain. Identify returns a descriptive name/material/identity string and Scan captures a physical blueprint. Both enable discovery of a material that was initially unknown.

Use Observe.Material after discovery to obtain a Material source. Basalt, Wood and Iron are registered by default and initially undiscovered. Add a specimen through sandbox editing or import the Guide laboratory provided here. Discovery is retained in the current saved world. A scanned blueprint is a value within the spell; to make a persistent named blueprint, use the application import/export workflow.

### Creating and sizing bodies

Create accepts a Material or Blueprint and the 18 optional parameters in the [Create reference](SPELL_CHEATSHEET.md#create).

| Rules for ordinary matter | Result |
|---|---|
| Provide only Mass or Quantity | Resize the base shape uniformly using its density; omit both to use the source default quantity. |
| Provide only dimensions | Use the geometry plus source/requested density to derive mass. |
| Provide dimensions and Mass | Keep both and compute implied density. |
| Provide dimensions, Mass and Density | All three must agree within the engine's numerical tolerance. |
| Change Mass or Quantity | Maintain density and resize shape. |
| Change Geometry or Density | Change mass consistently. Newly added material requires physical energy. |
| Plane | Zero ordinary volume and mass. For solid sheets, use a positive-thickness Cuboid. |

The mutually exclusive pairs/groups are Mass vs Quantity, Geometry vs Radius vs Diameter, and Velocity vs Speed. Default position is Self plus (1,1,0). Temperature uses the material/blueprint default when omitted. Speed follows normalized Direction. Nonzero sustained spell-created acceleration is unsupported. Duration influences fees in Create and does not advance the world clock. Fire and Energy represent special nonordinary categories with configured effective mass.

Blueprint copies inherit supported physical defaults, while identity, energy accounts, mastery, binding, supplier assignments and execution state are not copied. Copies of living/energy-bearing entities become physical projections without independent casting capacity.

### Permanence

- Ordinary magically generated matter is temporary, with a recorded supplier and ongoing stabilization obligations. World-origin and reconstructed matter can contain temporary additions if magically grown.
- Create with RawMaterials consumes compatible permanent stock to reconstruct the output. Same-material stock is accepted first, followed by configured recipe inputs. Each raw identity must be distinct. Remaining stock retains identity and physical properties.
- Temporary matter, unverified legacy material and energy-bearing objects are excluded as reconstruction inputs. A reconstructed base is permanent and incurs assembly, conditioning and motion work.
- Modify.ReleaseStabilization removes the current supplier's temporary material or added kilograms. The supplier must be unbound and actually supply the target.
- Destroy removes an existing target, subject to its casting cost. No ME is credited when material is removed.

Try the five permanent reconstruction geometries at [Create example 3](SPELL_CHEATSHEET.md#create-03) and subsequent reconstruct examples; these use stock explicitly.

## 6. Physics, structure and biology

### Motion and thermodynamics

Velocity changes pay for kinetic energy gained and impulse control. ApplyForce integrates an impulse at cast time, changing velocity by Force × Duration / Mass. Its Duration is not elapsed world time. Move and Rotate manipulate location/orientation, while Transform replaces the geometry and reconciles mass. Step the world clock to see motion. The simulation supports local collision contacts, simplified structural damage, traces and temperature labels; extreme speeds are bounded.

Temperature uses configured specific heat and latent energy at phase transitions, with default cooling work equal to 25% of heat removed. Thermal receipts identify heat, phase change and dissipated work. Absolute temperatures and physical/material domain ranges are validated. Fire uses area and Kelvin temperature scaling rather than a general combustion chemistry model. The default 600 °C fire reference is 5,000 J/m², scaling approximately with absolute temperature squared.

### Structural experiments

ApplyLoad simulates one supported load cycle on a solid, suitable projection or living specimen, returning remaining Condition. It charges 0.1 J/N of default physical control work plus fees.

| Mode | Typical parameters |
|---|---|
| Tension, Compression, Shear | Force, optional Axis, optional ContactArea ≤ supported cross-section. |
| Bending | Force, optional Axis, optional LeverArm ≤ local span. |

Use only one of LeverArm and ContactArea, as appropriate to the load. Axis is local X, Y or Z; cylindrical/conical supported loads use their axial Z direction. Breaking force depends on material strength, geometry, origin factor and existing Condition. The default temporary strength factor is 0.775. Fully temporary solids can disappear when broken; permanent material retains its zero-condition base. Inspect the load receipt for stress, current capacity and damage.

Passive contacts charge no spell casting fee. They use simplified collision and strength rules rather than detailed rigid-body meshes, friction or fragmentation. No general gravity or angular dynamics are simulated; pressure is editable metadata rather than full fluid simulation.

### Healing and biological boundaries

Modify can restore Condition of existing living bodies at ordinary casting overhead, using an abstract condition scalar. Its valid range is 0–1. A living entity cannot gain mass through arbitrary Mass/Quantity/Geometry writes. Use Modify.Incorporate to transfer compatible verified permanent liquid Water into a living target using Ingestion, Absorption, Injection or Incorporation. The returned value is the permanently retained kg. Temporary input crosses the boundary but vanishes without becoming permanent mass. Mixed-source and partial withdrawals respect provenance. Healing does not recreate a destroyed entity. Digestion, anatomy, diseases and detailed metabolism are outside the simulation.

Use [Modify example 5](SPELL_CHEATSHEET.md#modify-05) in Healing laboratory and [the five Incorporate examples](SPELL_CHEATSHEET.md#modify-incorporate) for biological boundary experiments.

## 7. Energy, conservation and casters

One ME represents 5,000 J. In the default additive policy, physical work consumes work / (5,000 × caster efficiency) in ME, plus configured operation, complexity, information, precision and other overheads. A legacy scaled policy is also available. All figures are simulator rules and can be configured in Laboratory settings.

| Resource | Effect |
|---|---|
| Available energy | Current minus protected vital reserve; fees stop when usable supply is insufficient. |
| Input/output | Shared world-second limits across casts, transfers and upkeep. Multiple processes cannot multiply the allowance. |
| Efficiency / Stability | Affect energy work and transfer losses; greater efficiency reduces required supply. |
| Recovery | Standard 60-second cycle, capped at normal local rate; condition and temporal slowing can reduce recovery. Defaults are scenario-specific. Growth per cycle defaults to zero. |
| Construction work | Material creation, reconstruction, thermal changes, added mass, kinetic gain and structural control. |
| Information / Precision | Scope, candidates, property/blueprint information and numeric resolution channels contribute to overhead. Precision defaults to zero, and changes the fee while results remain deterministic. |
| Stabilization | Delivered watts per temporary kg; world-clock upkeep even after finishing a spell. |
| Spacetime / reinforcement | Continuous assignments require their own supply while active. |

Select an entity to inspect its requested upkeep and supplier. The simulator prioritizes minimum matter stabilization, then spacetime effects, then additional reinforcement. Shortage can remove an unfunded matter addition, terminate a temporary object or end a supplied effect. There is no refund for discarded mass, removed heat or kinetic energy. An operation that cannot pay does not commit its physical change.

### Transfer, storage, and executor control

Magicians, compatible crystals, instruments and storage spells can execute programs. Use Modify.TransferEnergy to send positive ME to a compatible receiver within storage and rate limits. Receipts distinguish debited principal, delivered energy, loss and overhead. An Energy material projection is not a spendable energy pool. Handoff with Modify.ReassignExecutor requires a compatible target and a valid, unbound current executor; Self refers to the new owner afterward. Existing stabilization and effects retain their original suppliers.

Modify.Bind prevents voluntary withdrawal; Modify.Unbind removes this restriction. It does not create extra ME. Use the inspector to check availability and the process panel to select which activation you are debugging. In collective casting, separate contributors can transfer energy to a shared store. Their individual resource windows still apply.

### Advanced mastery-gated reinforcement

The Veteran magician is configured with high mastery (0.95) and control (0.95). In the default control profile, eligible reinforcement requires mastery ≥0.85, control ≥0.8, stability ≥0.8, output ≥5 and minimum ongoing assignment conditions. Eligible targets are the caster's own stabilized temporary solids. TransferEnergy then interprets Amount as delivered ME per second rather than an ordinary deposit. Zero withdraws that extra allocation. This feature augments supported strength up to a configured cap (default factor 3) and reverts on supply loss. Use the [five Veteran examples](SPELL_CHEATSHEET.md#modify-transferenergy-06); advance the world clock and inspect the Upkeep and structural receipts.

Tier I, II and III classify complexity and estimated cost using configurable score thresholds (20 and 50 by default) and weights. Normal operations remain available across tiers; mastery and control also govern the experimental reinforcement mechanism.

## 8. Space and time

| Spell | Operation |
|---|---|
| Spatial / Spatial.Connect | Join two distinct anchors. Setup uses current separation. Portal travel supports local entry near an endpoint (default 0.75 m). |
| Spatial.Compress / Expand | Scale the target's travel, with Factor ≥1. Factor 1 releases scale upkeep. |
| Spatial.Isolate | Isolate an anchor from supported collisions and portal travel while supplied. |
| Temporal.Freeze | Rate 0; the global clock and supplier upkeep still run. |
| Temporal.Accelerate | Rate ≥1. Rate 1 clears supply. |
| Temporal.Decelerate | Rate between 0 and 1. Rate 1 clears supply. |
| Temporal.Record | Store a target's physical state in a program-local Record. |
| Temporal.Reverse | Restore that record on the original still-existing entity, charging elapsed age, displacement and physical changes. |

The generic Spatial and Temporal operations accept case-sensitive transformation names and the appropriate transformation-specific parameters. Every named variant is also available. Local rate affects simulated evolution without accelerating usable energy recovery above normal or bypassing upkeep. Reversal does not restore a destroyed target, duplicate matter for free, rewind energy, identity, ownership, world time, or supplies. Added kilograms are charged and remain temporary.

Default experimental settings for spatial and temporal work:

| Law | Default |
|---|---:|
| Portal span | 250 J/m |
| Spatial scale | 500 J per doubling |
| Isolation | 500 J/anchor |
| Local time rate | 1,000 J per unit of deviation |
| Reverse age | 250 J/s |
| Reverse displacement | 250 J/m |
| Spacetime upkeep | 0.1 per second of effect reference work |

Try [the generic portal and scale examples](SPELL_CHEATSHEET.md#spatial), followed by [Temporal.Reverse](SPELL_CHEATSHEET.md#temporal-reverse). For ongoing effects, pause and step the world clock to observe actual maintenance and possible expiration. These are local experimental transformations, not global time travel or a full relativity model.

## 9. Settings and sandbox

Open Laboratory settings to inspect and configure laws. Save the workspace or export the scenario to preserve the rules. Reset restores the scenario baseline, so save a named scenario before relying on custom laws for a new experiment.

| Setting category | Examples of editable values |
|---|---|
| Operation fees | Observe 0.12 ME, Create 1.5, Modify 0.35, Destroy 0.6, Spatial 2, Temporal 1.25 base fees. |
| Overheads | Complexity, precision, information, resistance, duration, maintenance, legacy magnitude and quantity coefficients and policy mode. |
| Physical work | Momentum control (default 1 J/N·s), structural load (0.1 J/N) and spacetime laws above. |
| Material definitions | Category, source shape, density/mass/temperature, materialization J/kg, stabilization W/kg, reconstruction J/kg, recipe inputs. |
| Thermal | Specific heat, phase points and latent energy, bounds, cooling ratio, fire area/temperature exponent. |
| Structural | Tensile, compressive, shear and flexural strength, origin factor, damage threshold and damage coefficient. |
| Caster / recovery | Recovery period, growth, tier thresholds, classification weights, sandbox energy pools and advanced JSON control profile. Entity mastery/control values are stored in scenario JSON. |

The default general ordinary matter coefficients are 5,000 J/kg materialization, 5 W/kg stabilization and 1,000 J/kg reconstruction. Individual registry profiles override these. Reference Wood and Iron swords cost 10 and 60 ME for materialization respectively before fees and require 0.05 and 0.5 ME/s at full efficiency. These calibrations are adjustable. See [material registry and settings](material-registry.md) for exact profile fields and recipes, and [architecture](architecture.md) for the cost model.

Inspector sandbox editing permits direct property corrections and entity setup; it is appropriate for creating samples, damaged test subjects, distinct energies and custom worlds. Ordinary WE Script spells remain subject to validation, paid observations, conservation, material compatibility, output limits and maintenance.

## 10. Saving and exchanging work

- Click Save to store the open scripts and current simulation workspace locally in the browser. The storage key is `world-engine.workspace.v2`; origin/profile matters.
- Use Load Spell to recover a saved version or built-in through the searchable dialog; review its preview and unsaved-draft warning.
- Use Editor options for spell JSON import/export. Scanning the selected entity to export a blueprint invokes a paid scan. Import a named blueprint, then retrieve it with Observe.Blueprint and pass it to Create.
- Use Manage scenarios to save or export worlds containing entities, identities, links, time, rules, discoveries, energy and supply assignments and imported blueprints. The supplied Guide laboratory uses this format.
- Version 2 older workspaces and scenarios migrate on load, including missing material rules, legacy dimensions and provenance. Existing supported explicit zero settings are retained. A legacy scenario with no rules inherits the current import settings. Save or export the migrated result.
- Active process stacks, execution trace and debugger history are session-local. Export JSON when switching browser, file origin or device to retain the experiment data.
- Vite development and preview servers also mirror saved workspace files to the local project when their mirror capability is present. Portable HTML and the static Vercel deployment store the workspace in the browser.

## 11. Troubleshooting

| Symptom | What to do |
|---|---|
| Compile fails | Inspect the marked line and column, verify case, types, argument spelling and required arguments. |
| Search is empty | Check exact name/ID, radius from Self and scenario. Use Count before First. |
| Material unknown | Identify or scan a real sample, then Observe.Material. |
| Blueprint unknown | Import the named blueprint into the current scenario or use the Guide laboratory. |
| Insufficient energy/output/receiver capacity | Inspect Current, Available, reserve and meter. Reduce physical scale or use an appropriate funded caster; reset/advance clock if needed. |
| Cast partially succeeds | Earlier operations remain committed. Inspect console, LastResult and timeline, then decide whether to reset or resume a new experiment. |
| Temperature or geometry invalid | Check profile bounds and mass/density/volume consistency; avoid supplying conflicting parameters. |
| Entity disappears during clock advance | Inspect stabilization supplier, upkeep, Condition and collision effects. |
| Stop refuses | The executor is bound. Use the separate Unbind operation if sufficient fees are available. |
| Program prints values but world does not move | Advance the separate world clock; Force modifies velocity instantly. |
| Saved work seems absent | Open the same browser profile and origin, or import exported spell/scenario JSON. |

For further detail use the [language specification](language.md), [operations reference](operations.md), [architecture](architecture.md), [material registry](material-registry.md), [verification report](verification.md), and [features inventory](../FEATURES.md).

## 12. Verifying the documented examples

The example source and parameter coverage checker are in [guide-examples.ts](../scripts/guide-examples.ts). It compiles and executes each exact reference snippet in a fresh default scenario using the production interpreter and validates the importable Guide laboratory with the application's scenario validator. It checks the catalog for missing operations and verifies that each required or optional parameter occurs explicitly in five distinct successful examples. The voluntary-stop programming pattern is checked for its intended interrupted state.

With project dependencies installed, run from the project directory:

```powershell
npm exec --offline -- vite-node scripts/guide-examples.ts --check
```

Without `--check`, the script regenerates the cheatsheet and practice scenario after successful verification. Casting cost figures in the reference are generated from these executions. Upkeep after casting, custom settings and changes made without resetting the scenario can change real-world results.
