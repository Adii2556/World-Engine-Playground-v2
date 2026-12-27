# World Engine language · edition 2
The One Wizard built a universal compiler. Access, range and compilation have no magical price or delay. Each activation has one executor. Self is its immutable identity. Observation and changes draw on that executor. Binding restricts voluntary withdrawal. Completed instructions survive failure. One ME corresponds to 5,000 J. Pricing coefficients, proficiency classification and recovery periods remain experimental.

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

## Open research questions
Final prices, training curves, time per recovery cycle, practical precision, binding authority, handoff authorization, global time reversal and causal paradoxes remain open. The simulator models local state and permits logical errors. Host execution limits bound browser work.

## Results and identity

Successful calls unwrap their Value for ordinary expressions. Save the envelope in `const result = LastResult` immediately after an operation to inspect it after further calls. Status is Success, Partial, Failed or Interrupted. Progress is 1 after an atomic native effect and 0 for an uncommitted effect. Partial identifies a resource or budget termination after earlier completed operations. The timeline and variables retain the completed prefix. A catch block receives a message for recoverable runtime faults. Compiler errors prevent activation.

`Self` always resolves to the executing identity. An ordinary assignment cannot replace it. The experimental `Modify.ReassignExecutor(target)` instruction charges the current executor and hands the next instruction to a compatible target. A bound executor must first be released. Stored entity references retain the identity they originally referenced.

The [operation and parameter reference](operations.md) lists every native signature, value type, unit and property permission.
