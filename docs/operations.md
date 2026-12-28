# Operation and parameter reference

Arguments use their declared order or case-sensitive names. A question mark marks an optional argument. Source accepts a Material or Blueprint. Property accepts a typed address. Observed and Matched take the underlying property type. Printable accepts ordinary values, including unwrapped spatial and temporal states. Magical operations and constructors record a result envelope. Pure math and list helpers preserve it. Element denotes the inferred list element type.

| Signature | Unwrapped value | Meaning |
|---|---|---|
| `Abs(Value Number)` | `Number` | Absolute value. |
| `Min(A Number, B Number)` | `Number` | Smaller of two numbers. |
| `Max(A Number, B Number)` | `Number` | Larger of two numbers. |
| `Ceil(Value Number)` | `Number` | Round toward positive infinity. |
| `Floor(Value Number)` | `Number` | Round toward negative infinity. |
| `Round(Value Number)` | `Number` | Round to nearest integer, ties toward positive infinity. |
| `Sqrt(Value Number)` | `Number` | Square root of a nonnegative number. |
| `Pow(Base Number, Exponent Number)` | `Number` | Finite real power. |
| `Clamp(Value Number, Low Number, High Number)` | `Number` | Limit a number to an inclusive interval. |
| `Len(Items List)` | `Number` | Number of items in a list. |
| `Count(Items List)` | `Number` | Number of items in a list. |
| `First(Items List)` | `Element` | First item of a nonempty list. |
| `Last(Items List)` | `Element` | Last item of a nonempty list. |
| `Spatial(Region Entity, Transformation String, Factor? Number, Destination? Entity, Precision? Number)` | `SpatialState` | Apply a supplied spatial transformation to an anchor. Connect uses Destination; Compress and Expand use Factor. |
| `Temporal(Target Entity, Transformation String, Rate? Number, Precision? Number)` | `TemporalState` | Apply a supplied local time transformation. Accelerate and Decelerate use Rate; Freeze uses zero. |
| `Observe(Property Property, Precision? Number)` | `Observed` | Read a live property and pay observation cost. |
| `Create(Source Source, Quantity? Number, Mass? Number, Name? String, Position? Vector, Geometry? Geometry, Radius? Number, Diameter? Number, Temperature? Number, Velocity? Vector, Acceleration? Vector, Speed? Number, Direction? Vector, Density? Number, Pressure? Number, Angle? Number, Precision? Number, Duration? Number, RawMaterials? List:Entity)` | `Entity` | Instantiate a material or blueprint. Supplying compatible permanent stock reconstructs a permanent object. |
| `Destroy(Target Entity, Precision? Number)` | `Void` | Remove an entity from the world. |
| `Modify.ReleaseStabilization(Target Entity)` | `Void` | The unbound executor withdraws its stabilization from the target. A fully temporary object disappears. A world or legacy body loses only that executor's temporary addition. |
| `Modify(Property Property, Value Matched, Precision? Number)` | `Matched` | Write a compatible value to a property address. |
| `Observe.Detect(Name? String, Radius? Number, Identity? String, Precision? Number)` | `List:Entity` | Find matching entities within a radius around Self. |
| `Observe.Blueprint(Name String)` | `Blueprint` | Retrieve an imported, named physical blueprint. |
| `Observe.Scan(Target Entity, Precision? Number)` | `Blueprint` | Capture copyable physical properties. |
| `Observe.Identify(Target Entity, Precision? Number)` | `String` | Identify an existing entity. |
| `Modify.ApplyForce(Target Entity, Force Vector, Duration Number, Precision? Number)` | `Entity` | Apply an impulse in N·s to a positive mass. Velocity changes by force × seconds / kg. |
| `Modify.ApplyLoad(Target Entity, Force Number, Mode String, Axis? String, LeverArm? Number, ContactArea? Number, Precision? Number)` | `Number` | Apply one supported load cycle in newtons, priced by the configurable load-control coefficient. Returns remaining condition (0–1). The receipt records stress and breaking force. See [structural load tests](language.md#structural-load-tests). |
| `Modify.Incorporate(Target Entity, Source Entity, Mode String, Mass? Number, Precision? Number)` | `Number` | Cross an explicit biological boundary. Temporary kilograms vanish. The result is the mass of compatible permanent material retained by the target. |
| `Observe.Material(Name String)` | `Material` | Look up a known material definition by name. |
| `Modify.Move(Target Entity, Offset Vector, Precision? Number)` | `Entity` | Translate an entity by a world-space offset. |
| `Modify.Rotate(Target Entity, Angle Number, Precision? Number)` | `Entity` | Rotate around the vertical axis in degrees. |
| `Modify.Transform(Target Entity, Geometry Geometry, Precision? Number)` | `Entity` | Replace geometry while preserving identity. |
| `Modify.ReassignExecutor(Target Entity)` | `Entity` | Hand this activation to another compatible executor. Existing supply obligations retain their suppliers. |
| `Modify.Bind(Target Entity)` | `Entity` | Prevent the target executor from voluntarily withdrawing. |
| `Modify.Unbind(Target Entity)` | `Entity` | Remove the withdrawal binding. |
| `Modify.TransferEnergy(Target Entity, Amount Number, Precision? Number)` | `Number` | Transfer from Self with storage and rate limits. |
| `Spatial.Connect(Target Entity, Destination Entity, Precision? Number)` | `SpatialState` | Connect two distinct anchors. Setup depends on span at casting; the supplier sustains the portal on the world clock. |
| `Spatial.Compress(Target Entity, Factor Number, Precision? Number)` | `SpatialState` | Compress the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply. |
| `Spatial.Expand(Target Entity, Factor Number, Precision? Number)` | `SpatialState` | Expand the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply. |
| `Spatial.Isolate(Target Entity, Precision? Number)` | `SpatialState` | Isolate an anchor from portal travel and supported classical contacts while supplied. |
| `Temporal.Record(Target Entity, Precision? Number)` | `Record` | Record the entity’s physical state for paid local restoration. |
| `Temporal.Reverse(State Record, Precision? Number)` | `Entity` | Restore the original existing entity’s recorded physical state. Pay for elapsed time, displacement and physical changes. |
| `Temporal.Freeze(Target Entity, Precision? Number)` | `TemporalState` | Set local time rate to zero while supplied. World-clock upkeep continues. |
| `Temporal.Accelerate(Target Entity, Rate Number, Precision? Number)` | `TemporalState` | Set supplied local time rate to at least 1. Rate 1 ends time supply; recovery is capped at normal time. |
| `Temporal.Decelerate(Target Entity, Rate Number, Precision? Number)` | `TemporalState` | Set supplied local time rate between 0 and 1. Rate 1 ends time supply. |
| `Print(Value Printable)` | `Void` | Print an ordinary value in the console. |
| `Observe.Search(Name? String, Radius? Number, Identity? String, Precision? Number)` | `List:Entity` | Search the world by name and optional distance. |
| `Sphere(Radius Number)` | `Geometry` | Construct Sphere geometry in metres. |
| `Cube(Length Number)` | `Geometry` | Construct Cube geometry in metres. |
| `Cuboid(Length Number, Width Number, Height Number)` | `Geometry` | Construct Cuboid geometry in metres. |
| `Cylinder(Radius Number, Height Number)` | `Geometry` | Construct Cylinder geometry in metres. |
| `Cone(Radius Number, Height Number)` | `Geometry` | Construct Cone geometry in metres. |
| `Plane(Length Number, Width Number)` | `Geometry` | Construct Plane geometry in metres. |

## Parameters and units

| Parameter | Default unit |
|---|---|
| Quantity | × 100 g |
| Mass | kg |
| Position | m |
| Distance | m |
| Length | m |
| Width | m |
| Height | m |
| Radius | m |
| Diameter | m |
| Temperature | °C |
| Speed | m/s |
| Force | N |
| Velocity | m/s |
| Acceleration | m/s² |
| Duration | s |
| Angle | ° |
| Area | m² |
| Volume | m³ |
| Pressure | Pa |
| Density | kg/m³ |
| Energy | ME |
| TimeRate | × |

## Live entity properties

| Property | Type | Ordinary access |
|---|---|---|
| Name | String | Observe, Modify |
| Identity | String | Observe |
| Position | Vector | Observe, Modify |
| Direction | Vector | Observe, Modify |
| Velocity | Vector | Observe, Modify |
| Acceleration | Vector | Observe, Modify |
| Temperature | Number | Observe, Modify |
| Mass | Number | Observe, Modify |
| Material | String | Observe |
| Condition | Number | Observe, Modify |
| Geometry | Geometry | Observe, Modify |
| Angle | Number | Observe, Modify |
| TimeRate | Number | Observe |
| Density | Number | Observe, Modify |
| Pressure | Number | Observe, Modify |
| Resistance | Number | Observe, Modify |
| Speed | Number | Observe |
| Quantity | Number | Observe, Modify |
| Distance | Number | Observe |
| Radius | Number | Observe |
| Diameter | Number | Observe |
| Length | Number | Observe |
| Width | Number | Observe |
| Height | Number | Observe |
| Area | Number | Observe |
| Volume | Number | Observe |

Energy fields available through Observe are `Energy.Current`, `Energy.Maximum`, `Energy.Available`, `Energy.Replenishment`, `Energy.Output`, `Energy.VitalReserve`, `Energy.Input`, `Energy.Efficiency`, `Energy.Stability`. Ordinary assignment cannot replace an energy account.

Create accepts Mass or Quantity. Shape construction requires positive dimensions. Radius, Diameter and Geometry are alternative shape inputs. Speed uses Direction, or Forward when omitted. Velocity supplies a complete vector. Distance measures distance from the world origin. Detection radius measures distance from Self. Reading a dimension that a shape lacks raises a catchable runtime error.

Rate must be at least 1 for acceleration and between 0 and 1 for deceleration. Spatial factors must be at least 1. Spatial transformations accept Connect, Compress, Expand or Isolate. Temporal transformations accept Accelerate, Decelerate or Freeze. Use the named Record and Reverse operations for snapshots.

Lists expose First, Last and Count. First and Last on an empty list raise a catchable runtime error. Integer subscripts start at zero. Named operations and constructors share the signature catalog used by semantic validation, editor completion and hover help.
