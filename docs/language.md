# World Engine language · edition 2
The One Wizard built a universal compiler. Access and compilation have no magical price or delay. Each activation has one executor at a time. Self refers to the current executor and can change through explicit reassignment. Observation and changes draw on that executor, while existing upkeep stays with its recorded suppliers. Binding restricts voluntary withdrawal. Completed instructions survive failure. One ME corresponds to 5,000 J. Pricing coefficients, proficiency classification and recovery periods remain experimental.

## Grammar
```
program   = statement*
statement = [ "const" | "let" ] name "=" expression
          | expression | "if" expression block [ "else" block ]
          | "for" name "in" expression block
          | "while" expression block | "return" [expression] | "stop"
          | "fn" name "(" [name ":" type {"," name ":" type}] ")" ":" type block
          | "try" block "catch" name block | "import" string
block     = "{" statement* "}"
atom      = number | string | true | false | name | "[" expressions "]"
          | "(" expression ")" | "(" expression "," expression "," expression ")"
          | "[" expression "for" name "in" expression [ "if" expression ] "]"
postfix   = atom { "[" expression "]" | "." name | "(" [argument {"," argument}] ")" }
argument  = [name "="] expression
```
Newlines or semicolons delimit adjacent simple statements. # and // start line comments. In descending precedence, the operators are unary ! and -, multiplication and division, addition and subtraction, ordered comparisons, equality, && and ||. Strings use double quotes. Names are case-sensitive. Initial assignment infers a variable’s type. `let` explicitly declares a block-local variable and `const` declares an immutable binding. A constant entity reference still permits paid changes to writable properties of that entity.

Functions accept positional or named arguments and declare parameter and return types. Function frames own their variables. Pass outer values as parameters. Imports load local source modules once and reject cycles. The playground resolves quoted module names against open tabs, saved spells and its bundled thermal module. Imported top-level statements execute in the caller's activation.

```text
import "thermal"
fn prepareSample(amount: Number): Entity {
  const sample = Create(Water, Quantity=amount)
  heat(sample, 60)
  return sample
}

W = prepareSample(amount=10)
try {
  first = Observe.Search(Name="Unknown sample").First
  Print(Observe(first.Identity))
} catch message {
  Print(message)
}
Print(Observe(W.Temperature))
```

## Working with a list

A list holds values of one inferred type. Indexes start at zero and must be integers within the list bounds. `First(items)`, `Last(items)` and their property forms raise a catchable error on an empty list. `Len(items)`, `Count(items)` and `items.Count` return its length. Iteration evaluates the source list once. Each element binding is local and read-only. A comprehension evaluates its filter before its result expression. Observing properties in either expression charges the active executor.

```text
samples = Observe.Detect()
masses = [Observe(e.Mass) for e in samples]
heavy = [kg for kg in masses if kg >= 1]
for kg in heavy { Print(Clamp(Round(kg), 0, 100)) }
if Count(heavy) > 0 { Print(heavy[0]) }
```

Abs, Min, Max, Ceil, Floor, Round, Sqrt, Pow and Clamp work on finite numbers. Round chooses the greater integer at a tie. Sqrt requires a nonnegative input. Pow requires a finite real result. Clamp checks that Low is at most High. Math, indexing and list helpers consume interpreter instructions and preserve the previous operation envelope. Named user functions take precedence over the added helpers.

## Types and operations
Number, Bool, String, Vector, Entity, Material, Blueprint, Geometry, Record, Void, homogeneous lists and typed property references. A native call returns a Result internally. Expressions unwrap Value on success. LastResult.Status, .Value, .Error and .Progress expose the last operation envelope. Ordinary runtime errors can enter a catch block. Exhaustion, interruption and the host instruction budget terminate the activation. Observation is explicit. Modify takes a property address without reading it on behalf of the caster.

| Family | Inputs → value |
|---|---|
| Observe | Property<T> → T |
| Observe.Detect / Search | optional Name and Radius → entity list |
| Observe.Scan / Identify | Entity → Blueprint / String |
| Create | Material or Blueprint and optional named properties → fresh Entity |
| Destroy | Entity → Void |
| Modify | writable Property<T>, T → T |
| Modify.Move / Rotate / Transform | Entity, Vector / Number / Geometry → Entity |
| Modify.ApplyForce | Entity, force Vector in newtons, duration in seconds → Entity with updated velocity |
| Observe.Material | known material name String → Material definition |
| Modify.Bind / Unbind | Entity → Entity |
| Modify.TransferEnergy | recipient Entity, amount Number → delivered Number |
| Spatial.Connect / Compress / Expand / Isolate | entity endpoints or anchor and factor → spatial state |
| Temporal.Accelerate / Decelerate / Freeze | Entity and optional rate → temporal state |
| Temporal.Record / Reverse | Entity / recorded state → recorded state / Entity |

## Quantities and coordinates
Quantity is 0.1 kg per unit. Mass is kg. Distance, dimensions, radius and diameter use metres. XYZ position, velocity and acceleration use m, m/s and m/s². Speed is m/s, duration seconds, angle degrees, area m², volume m³, pressure Pa, density kg/m³, temperature °C, energy magical units and time rate a dimensionless ratio. Bare numbers adopt parameter units. Absolute temperatures below −273.15 °C and negative extents are invalid. World axes are +X right, +Y forward, +Z up. Direction literals are world aligned. Shapes are Sphere, Cube, Cuboid, Cylinder, Cone and Plane. Built-in material tokens Water, Fire, Ground, Air and Energy denote definitions. Fire is a phenomenon and Energy represents an energy form. Neither creates spendable executor energy.

### Sizing ordinary matter

For an entity of kind `matter`, mass in kg equals density in kg/m³ times volume in m³. Quantity is always ten times mass. Doubling a sphere's radius at fixed density therefore multiplies its mass by eight. Fire and Energy keep their separately configured effective masses.

| Inputs to Create | Result for ordinary matter |
|---|---|
| No dimensions | Use the requested mass or quantity, or the source's default mass. Uniformly scale the source shape at the requested or source density. |
| Geometry, Radius or Diameter | Use the supplied dimensions and the requested or source density to calculate mass. |
| Dimensions and mass or quantity | Keep both. Calculate the density they imply. |
| Dimensions, density and mass or quantity | Check all three. A mismatch beyond a relative tolerance of 10⁻¹² fails before payment. Zero must match exactly. |

Mass and Quantity are alternative inputs, as are Geometry, Radius and Diameter. The same rules apply to a scanned blueprint, using its stored properties as defaults. A mass-only edit, including `Modify(x.Quantity,100)` for 10 kg, resizes the existing shape at fixed density. A density-only edit holds dimensions fixed and changes mass. Writing Geometry or calling Modify.Transform holds density fixed and changes mass. Gained kilograms incur the material's physical materialization cost on these edits and on temporal restoration. Executor efficiency determines the ME supply required. Removing mass gives no energy refund.

`Plane(length,width)` has one face with area length × width, zero volume and zero ordinary mass. Use a Cuboid with positive height for a material sheet with mass. Giving a plane positive ordinary mass fails. Setting a solid to zero mass at positive density collapses all its dimensions to zero. Giving it mass again grows the same shape from unit proportions. Geometry constructors require positive dimensions.

### Heating, cooling and fire

Creating Water at a requested temperature conditions it from the material's default of 20 °C. Creating the same mass at 20 °C and then setting its temperature requires the same physical work. Crossing a configured melting or boiling point also pays for the phase change. At the boundary itself the warmer phase applies. Blueprint copies and additional mass in a hot or cold object incur the corresponding conditioning cost.

Cooling releases heat to the surroundings. The default cooling model spends 0.25 J of physical work per joule removed. The operation log reports the removed heat separately from the executor's fee. A 10 g Water sample taken from 20 °C to −10 °C releases 4,600 J, including freezing, and requires 1,150 J of cooling work.

Fire creation scales with surface area and absolute temperature. At the default 600 °C, doubling the radius of a sphere quadruples the phenomenon component. Reducing its area or intensity dissipates stored energy. The supported ranges and advanced settings are in the [material registry](material-registry.md#thermal-settings).

### Motion, turning and braking

Creating a moving body, writing its `Velocity`, and applying a force that gives it the same velocity all require the same physical work from the same starting state. The operation log shows kinetic energy gained in joules, the impulse magnitude in N·s, and the cost of controlling that impulse. Laboratory settings default to 1 J per N·s of momentum change. This positive coefficient is an experimental magical cost. Executor efficiency and casting overhead determine the final ME debit.

For a 2 kg sample at rest, each of these launches adds 9 J of kinetic energy and applies 6 N·s of impulse. The default motion work is 15 J.

```text
Create(Water,Mass=2,Velocity=Right*3)

X=Create(Water,Mass=2)
Modify(X.Velocity,Right*3)

Y=Create(Water,Mass=2)
Modify.ApplyForce(Y,Right*2,3)
```

Reversing that sample from 3 m/s right to 3 m/s left uses 12 N·s and leaves its kinetic energy unchanged. Stopping it takes 6 N·s and dissipates 9 J without crediting the caster. Coasting on the clock is free. Editing `Direction` sets facing. To turn the trajectory, edit `Velocity` or apply an impulse. `Modify.Move`, position edits, portal travel and angle edits preserve velocity. This world has no simulated gravity or angular velocity.

Spell-driven motion requires positive mass and supports classical speeds up to 3,000,000 m/s. Nonzero sustained acceleration can be supplied by a sandbox scenario. For spell propulsion, use `Modify.ApplyForce` with a finite duration. The impulse is applied once, at cast time.

### Permanent reconstruction

Pass a nonempty list of entity references as `RawMaterials` to reconstruct permanent matter. This spell uses 0.25 kg from the Elemental laboratory's 1 kg Water sample. The remaining 0.75 kg keeps its identity, temperature, velocity and density.

```text
stock = Observe.Detect(Name="Water sample").First
piece = Create(Water, Mass=0.25, RawMaterials=[stock])
```

A scanned or imported blueprint can supply the output shape and physical defaults. The raw entities supply the mass. For each material, withdrawals follow the order of references in the list. Fully consumed entities disappear. World-origin and reconstructed stock are eligible, including their permanent portion after a spell adds temporary mass. Temporary, unknown legacy and energy-bearing stock cannot fund reconstruction. Each source identity may appear once.

The reconstructed base has zero stabilization cost and can be used as stock again. Later spell-grown kilograms retain their temporary suppliers. A shortage of ingredients or energy leaves the inputs, identity counter and balances at their values immediately before `Create`. Earlier successful operations, including observation, keep their effects and fees.

### Stabilization

Ordinary matter created by a spell draws ongoing energy from its recorded supplier. World and legacy matter incur upkeep only on kilograms added by spells. Local time effects leave the world-clock obligation in force. A crystal or storage entity can supply its own creations when explicitly chosen as executor. Executor handoff, stopping a cast and withdrawing from a running spell preserve its completed creations and their suppliers.

An unbound supplier can end its obligation by casting `Modify.ReleaseStabilization(target)`. This drops a fully temporary object or removes that supplier's temporary addition to a world or legacy body. Losing the target's last point of condition, losing a required supplier or exhausting usable energy or output can also end stabilization. The world log identifies the affected object and supplier.

## Open research questions

Final prices, training curves, time per recovery cycle, practical precision, binding authority, handoff authorization, global time reversal and causal paradoxes remain open. The simulator models local state and permits logical errors. Host execution limits bound browser work.

## Results and identity

Successful calls unwrap their Value for ordinary expressions. Save the envelope in `const result = LastResult` immediately after an operation to inspect it after further calls. Status is Success, Partial, Failed or Interrupted. Progress is 1 after an atomic native effect and 0 for an uncommitted effect. Partial identifies a resource or budget termination after earlier completed operations. The timeline and variables retain the completed prefix. A catch block receives a message for recoverable runtime faults. Compiler errors prevent activation.

`Self` always resolves to the executing identity. An ordinary assignment cannot replace it. The experimental `Modify.ReassignExecutor(target)` instruction charges the current executor and hands the next instruction to a compatible target. A bound executor must first be released. Stored entity references retain the identity they originally referenced.

The [operation and parameter reference](operations.md) lists every native signature, value type, unit and property permission.
## Structural load tests

In the Elemental laboratory, cast the following spell to test two Ground cubes with 1 cm sides under the same tensile load.

```text
stock = Observe.Detect(Name="Ground sample").First
t = Create(Ground, Name="Temporary", Geometry=Cube(0.01))
p = Create(Ground, Name="Permanent", Geometry=Cube(0.01), RawMaterials=[stock])
Modify.ApplyLoad(t, 85, "Tension")
Modify.ApplyLoad(p, 85, "Tension")
```

Each cube has a cross-section of 0.0001 m². With the default Ground profile, the temporary cube fails at 77.5 N and disappears. The permanent cube starts with a 100 N breaking force and survives the first 85 N load at about 90.74% condition. A second identical load causes further damage. The third breaks the permanent specimen, which remains in the world at zero condition with its mass and identity.

`Modify.ApplyLoad` models one cycle on an ideal supported specimen. The operation returns remaining condition, and its receipt gives the failure mode, local axis, applied stress, effective strength and breaking force before damage. The fixture holds the body stationary with zero modeled displacement. The cast pays the usual operation overhead plus fictional structural control work at `cost.loadJPerN` (default 0.1 J/N). A larger applied force therefore requires more magical energy, even though the fixture holds position. `Modify.ApplyForce` applies a free-body impulse. Automatic contacts use the collision model and draw no spell casting fee.

Choose `"Tension"`, `"Compression"`, `"Shear"` or `"Bending"` and a nonnegative force in N. The local section normal is `"X"`, `"Y"` or `"Z"`. Cubes and cuboids default to X (length). Rectangular sections normal to X or Y bend through their height, and those normal to Z bend through their width. For a direct load, optional `ContactArea` in m² can limit the loaded patch up to the full cross-section. For bending, optional `LeverArm` in metres sets the load's distance from the evaluated section, up to the specimen span, which is the default.

Cylinders use their circular section normal to Z. Cones also use Z and approximate the section at mid-height with half the base radius. Spheres use a central circular section. A specimen must have a positive mass and a supported load-bearing body. Living bodies and projections use abstract gameplay condition coefficients. Zero-thickness planes have no load-bearing section. The [material registry](material-registry.md#structural-strength-and-condition) describes strength and progressive damage settings.

## Biological boundaries

`Modify.Incorporate(Target, Source, Mode, Mass=...)` explicitly crosses a biological boundary; choose `"Ingestion"`, `"Absorption"`, `"Injection"` or `"Incorporation"`. Omit Mass to use the entire source. The source loses the crossing kilograms. Temporary mass vanishes first, and verified permanent liquid Water can be retained at an assembly and conditioning cost. The operation returns the retained mass. Incompatible or unverified permanent input fails before consumption.

```text
water = Create(Water, Mass=0.1)
retained = Modify.Incorporate(Self, water, "Ingestion")
Print(retained)
```

This returns zero and leaves the organism's mass and condition as they were. Merely touching or colliding with an external object is not incorporation. An impact can leave persistent changes to condition and momentum even when the temporary object later disappears. The boundary model has no digestion or tissue regeneration. Healing existing condition remains available, while direct and temporal living-mass increases require permanent input.

Creating a copy of a scanned living entity produces a temporary projection with its own supplier and no energy storage. Projections destabilize on structural failure or loss of stabilization. They cannot serve as a living target or permanent ingredient.

## Information and precision

Observation receipts separate information units from physical work. A property reading uses its depth and the logarithmic distance from the executor. Search and detection use the region extent, candidates examined, filters and returned references. Scans and blueprint retrieval charge for their physical data fields. Identification uses structural and category proxies, including the complexity of a known material's configured composition. Estimates quote an undiscovered material observation and stop there until the material is discovered through live execution, so later pricing cannot depend on its hidden result.

Task complexity reflects resolved geometry and independent control channels. A cuboid requires more geometric control than a sphere, while equivalent mass and quantity spell arguments cost the same. Existing supplier obligations add a small logarithmic coordination fee.

```text
near = Observe.Detect(Radius=2, Precision=2)
temperature = Observe(Self.Temperature, Precision=4)
Create(Water, Mass=1, Geometry=Cube(0.1), Precision=4)
```

`Precision` is a nonnegative requested resolution level. Each level costs the precision coefficient times the numeric control or observation channels involved. Categorical values have no additional numeric resolution charge. The deterministic simulation returns the same supported properties at every resolution level. Information and precision are separate ME overhead components; physical work continues to use J/ME conversion and executor efficiency. The laboratory settings expose the information, complexity and precision coefficients.

## Spatial transformations and local time

Spatial compression and expansion change the target's travel distances. Factors must be at least 1. Local time rates change the target's motion on the world clock. Accelerate accepts rates of at least 1, Decelerate accepts rates from 0 to 1, and Freeze sets a rate of zero. The following experiment uses an ordinary world sample.

```text
W=Observe.Detect(Name="Water sample").First
Modify(W.Velocity,Right)
Spatial.Expand(W,2)
Temporal.Decelerate(W,0.5)
```

In the Elemental laboratory, run the spell, then step the clock. The two transformations combine to give the sample normal translational displacement, with no acceleration applied. Select the sample and open Upkeep. Each effect has its own delivered power and responsible supplier. A factor or rate of 1 restores the corresponding normal state and ends that obligation through a paid cast.

```text
W=Observe.Detect(Name="Water sample").First
Spatial.Expand(W,1)
Temporal.Accelerate(W,1)
```

`Spatial.Connect(A,B)` connects distinct anchors. The default physical setup is 250 J/m of anchor span at casting, with a minimum span of 1 m for pricing. Compression and expansion cost 500 J per doubling of their factor. Isolation costs 500 J per anchor. Local time effects cost 1,000 J per unit of deviation from normal rate. The defaults are editable under **Spatial and temporal energy**. Each persistent effect requests a fraction of its casting joules as watts on the world clock (0.1/s by default). The actual ME/s debit depends on supplier efficiency. Portals use sampled entrance proximity, so a large step can skip an entrance. Moving anchors can change the portal span after casting.

`Temporal.Record` pays for physical information. `Temporal.Reverse` restores the original existing entity and bills ordinary physical changes plus a fictional cost for record age and displacement. This example returns the sample to the recorded position.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify.Move(W,Right*4)
Temporal.Reverse(R)
```

The energy accounts, global clock, identities, supplier assignments and output meters persist through a reversal. Restored temporary kilograms still need materialization and stabilization; living-mass growth must use permanent input. Freezing a supplier cannot suspend its obligations, and acceleration cannot increase normal recovery or capacity growth. A world-clock shortage ends the unfunded transformation while retaining movement already delivered.

See the [spacetime cost table](architecture.md#spatial-and-temporal-supply) for coefficients and [operation signatures](operations.md) for named and generic forms.

## Viewing laboratory results

The Inspector's Properties tab shows condition from 0 to 100%, with the matching DSL value from 0 to 1. The Upkeep tab shows ongoing requests by supplier and target. Its delivered watts convert to requested ME/s using the live efficiency of that supplier. The clock allocates actual supply against the shared output limit and usable balance.

The Energy monitor separates one-time casting fees from ongoing upkeep paid. **Estimate spell cost** opens an estimated breakdown for the completed prefix of a rehearsal. **Consumption breakdown** shows physical component joules and ME fee components for the focused cast, including successful operations whose detailed logs have been evicted. The console receipts retain per-operation values while their logs are present. Energy transferred to another store and transfer loss have separate accounting.
