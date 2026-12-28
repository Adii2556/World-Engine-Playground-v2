# Spell programming cheatsheet

World Engine Playground V2, post-overhaul. Companion to the [user guide](USER_GUIDE.md).

This reference covers **52 native operations, 134 native parameter slots and 293 independently executed native examples**, plus five examples of both parameters of the bundled thermal routine and seven programming patterns. Every operation has at least five distinct successful examples; every parameter is explicitly supplied in at least five of its operation's examples. Multiple parameters can share examples. The last column links to five such examples directly. Costs shown are actual casting charges for the complete snippet, excluding subsequent world-clock upkeep.

## How to use

1. Select the scenario indicated above each snippet and reset it to its initial state before running. Use default laws. For Guide laboratory examples, import [guide-laboratory.json](examples/guide-laboratory.json) through Manage scenarios and select it.
2. Choose Magician as executor unless a specific executor is listed. Copy the whole code block into the editor, then Run. Loading or editing code never executes it.
3. Inspect the console, entity details or visualization; advance simulation separately when an effect requires world time. Search operations only match exact names and identities.
4. All examples are isolated; never run the whole document as one spell. Costs, discoveries and persistent changes otherwise accumulate.

`?` marks an optional argument. Positional form follows the signature; named arguments use `Name=value`. Parameter rows document required arguments and common constraints. See the user guide for units, syntax, energy and model limits.

## Operation index

- [Abs](#abs)
- [Min](#min)
- [Max](#max)
- [Ceil](#ceil)
- [Floor](#floor)
- [Round](#round)
- [Sqrt](#sqrt)
- [Pow](#pow)
- [Clamp](#clamp)
- [Len](#len)
- [Count](#count)
- [First](#first)
- [Last](#last)
- [Spatial](#spatial)
- [Temporal](#temporal)
- [Observe](#observe)
- [Create](#create)
- [Destroy](#destroy)
- [Modify](#modify)
- [Observe.Detect](#observe-detect)
- [Observe.Blueprint](#observe-blueprint)
- [Observe.Scan](#observe-scan)
- [Observe.Identify](#observe-identify)
- [Modify.ApplyForce](#modify-applyforce)
- [Modify.ApplyLoad](#modify-applyload)
- [Modify.Incorporate](#modify-incorporate)
- [Observe.Material](#observe-material)
- [Modify.ReleaseStabilization](#modify-releasestabilization)
- [Modify.Move](#modify-move)
- [Modify.Rotate](#modify-rotate)
- [Modify.Transform](#modify-transform)
- [Modify.ReassignExecutor](#modify-reassignexecutor)
- [Modify.Bind](#modify-bind)
- [Modify.Unbind](#modify-unbind)
- [Modify.TransferEnergy](#modify-transferenergy)
- [Spatial.Connect](#spatial-connect)
- [Spatial.Compress](#spatial-compress)
- [Spatial.Expand](#spatial-expand)
- [Spatial.Isolate](#spatial-isolate)
- [Temporal.Record](#temporal-record)
- [Temporal.Reverse](#temporal-reverse)
- [Temporal.Freeze](#temporal-freeze)
- [Temporal.Accelerate](#temporal-accelerate)
- [Temporal.Decelerate](#temporal-decelerate)
- [Print](#print)
- [Observe.Search](#observe-search)
- [Sphere](#sphere)
- [Cube](#cube)
- [Cuboid](#cuboid)
- [Cylinder](#cylinder)
- [Cone](#cone)
- [Plane](#plane)
- [Bundled module: heat](#bundled-module-heat)
- [Programming patterns](#programming-patterns)

## Examples

<a id="abs"></a>

## Abs

`Abs(Value: Number) → Number`

Absolute value.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Any finite number. | [1](#abs-01), [2](#abs-02), [3](#abs-03), [4](#abs-04), [5](#abs-05) |

<a id="abs-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `7`.

```text
Print(Abs(Value=-7))
```

<a id="abs-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Abs(Value=0))
```

<a id="abs-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `4`.

```text
Print(Abs(Value=4))
```

<a id="abs-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0.25`.

```text
Print(Abs(Value=-0.25))
```

<a id="abs-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `100`.

```text
Print(Abs(Value=-100))
```

<a id="min"></a>

## Min

`Min(A: Number, B: Number) → Number`

Smaller of two numbers.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `A` | `Number` | Required | First numeric operand. | [1](#min-01), [2](#min-02), [3](#min-03), [4](#min-04), [5](#min-05) |
| `B` | `Number` | Required | Second numeric operand. | [1](#min-01), [2](#min-02), [3](#min-03), [4](#min-04), [5](#min-05) |

<a id="min-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Min(A=2,B=8))
```

<a id="min-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-5`.

```text
Print(Min(A=-5,B=-1))
```

<a id="min-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Min(A=0,B=0))
```

<a id="min-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0.9`.

```text
Print(Min(A=1.2,B=0.9))
```

<a id="min-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-3`.

```text
Print(Min(A=9,B=-3))
```

<a id="max"></a>

## Max

`Max(A: Number, B: Number) → Number`

Larger of two numbers.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `A` | `Number` | Required | First numeric operand. | [1](#max-01), [2](#max-02), [3](#max-03), [4](#max-04), [5](#max-05) |
| `B` | `Number` | Required | Second numeric operand. | [1](#max-01), [2](#max-02), [3](#max-03), [4](#max-04), [5](#max-05) |

<a id="max-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `8`.

```text
Print(Max(A=2,B=8))
```

<a id="max-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-1`.

```text
Print(Max(A=-5,B=-1))
```

<a id="max-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Max(A=0,B=0))
```

<a id="max-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1.2`.

```text
Print(Max(A=1.2,B=0.9))
```

<a id="max-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `9`.

```text
Print(Max(A=9,B=-3))
```

<a id="ceil"></a>

## Ceil

`Ceil(Value: Number) → Number`

Round toward positive infinity.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Input value; for Modify its type must match Property. | [1](#ceil-01), [2](#ceil-02), [3](#ceil-03), [4](#ceil-04), [5](#ceil-05) |

<a id="ceil-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Ceil(Value=1.2))
```

<a id="ceil-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-1`.

```text
Print(Ceil(Value=-1.2))
```

<a id="ceil-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Ceil(Value=0))
```

<a id="ceil-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `5`.

```text
Print(Ceil(Value=4.01))
```

<a id="ceil-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `7`.

```text
Print(Ceil(Value=7))
```

<a id="floor"></a>

## Floor

`Floor(Value: Number) → Number`

Round toward negative infinity.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Input value; for Modify its type must match Property. | [1](#floor-01), [2](#floor-02), [3](#floor-03), [4](#floor-04), [5](#floor-05) |

<a id="floor-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Floor(Value=1.9))
```

<a id="floor-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-2`.

```text
Print(Floor(Value=-1.2))
```

<a id="floor-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Floor(Value=0))
```

<a id="floor-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `4`.

```text
Print(Floor(Value=4.99))
```

<a id="floor-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `7`.

```text
Print(Floor(Value=7))
```

<a id="round"></a>

## Round

`Round(Value: Number) → Number`

Round to nearest integer, ties toward positive infinity.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Input value; for Modify its type must match Property. | [1](#round-01), [2](#round-02), [3](#round-03), [4](#round-04), [5](#round-05) |

<a id="round-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Round(Value=1.4))
```

<a id="round-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Round(Value=1.5))
```

<a id="round-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-1`.

```text
Print(Round(Value=-1.5))
```

<a id="round-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Round(Value=0))
```

<a id="round-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Round(Value=2.75))
```

<a id="sqrt"></a>

## Sqrt

`Sqrt(Value: Number) → Number`

Square root of a nonnegative number.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Nonnegative number. | [1](#sqrt-01), [2](#sqrt-02), [3](#sqrt-03), [4](#sqrt-04), [5](#sqrt-05) |

<a id="sqrt-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Sqrt(Value=0))
```

<a id="sqrt-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Sqrt(Value=1))
```

<a id="sqrt-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Sqrt(Value=4))
```

<a id="sqrt-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1.41421`.

```text
Print(Sqrt(Value=2))
```

<a id="sqrt-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `12`.

```text
Print(Sqrt(Value=144))
```

<a id="pow"></a>

## Pow

`Pow(Base: Number, Exponent: Number) → Number`

Finite real power.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Base` | `Number` | Required | Base number. | [1](#pow-01), [2](#pow-02), [3](#pow-03), [4](#pow-04), [5](#pow-05) |
| `Exponent` | `Number` | Required | Exponent; the result must be finite and real. | [1](#pow-01), [2](#pow-02), [3](#pow-03), [4](#pow-04), [5](#pow-05) |

<a id="pow-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `8`.

```text
Print(Pow(Base=2,Exponent=3))
```

<a id="pow-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Pow(Base=9,Exponent=0.5))
```

<a id="pow-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0.01`.

```text
Print(Pow(Base=10,Exponent=-2))
```

<a id="pow-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `16`.

```text
Print(Pow(Base=-2,Exponent=4))
```

<a id="pow-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Pow(Base=5,Exponent=0))
```

<a id="clamp"></a>

## Clamp

`Clamp(Value: Number, Low: Number, High: Number) → Number`

Limit a number to an inclusive interval.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Number` | Required | Input value; for Modify its type must match Property. | [1](#clamp-01), [2](#clamp-02), [3](#clamp-03), [4](#clamp-04), [5](#clamp-05) |
| `Low` | `Number` | Required | Inclusive lower bound, no greater than High. | [1](#clamp-01), [2](#clamp-02), [3](#clamp-03), [4](#clamp-04), [5](#clamp-05) |
| `High` | `Number` | Required | Inclusive upper bound, no less than Low. | [1](#clamp-01), [2](#clamp-02), [3](#clamp-03), [4](#clamp-04), [5](#clamp-05) |

<a id="clamp-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Clamp(Value=-3,Low=0,High=1))
```

<a id="clamp-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Clamp(Value=2,Low=0,High=1))
```

<a id="clamp-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0.3`.

```text
Print(Clamp(Value=0.3,Low=0,High=1))
```

<a id="clamp-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `20`.

```text
Print(Clamp(Value=20,Low=10,High=30))
```

<a id="clamp-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `-4`.

```text
Print(Clamp(Value=-4,Low=-5,High=-2))
```

<a id="len"></a>

## Len

`Len(Items: List) → Number`

Number of items in a list.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Items` | `List` | Required | Homogeneous list. First and Last require a nonempty list. | [1](#len-01), [2](#len-02), [3](#len-03), [4](#len-04), [5](#len-05) |

<a id="len-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Len(Items=[3,1,7]))
```

<a id="len-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Len(Items=["Fire","Water"]))
```

<a id="len-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Len(Items=[true,false]))
```

<a id="len-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Len(Items=[0]))
```

<a id="len-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Len(Items=[x*2 for x in [1,2,3]]))
```

<a id="count"></a>

## Count

`Count(Items: List) → Number`

Number of items in a list.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Items` | `List` | Required | Homogeneous list. First and Last require a nonempty list. | [1](#count-01), [2](#count-02), [3](#count-03), [4](#count-04), [5](#count-05) |

<a id="count-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Count(Items=[3,1,7]))
```

<a id="count-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Count(Items=["Fire","Water"]))
```

<a id="count-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(Count(Items=[true,false]))
```

<a id="count-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `1`.

```text
Print(Count(Items=[0]))
```

<a id="count-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(Count(Items=[x*2 for x in [1,2,3]]))
```

<a id="first"></a>

## First

`First(Items: List) → Element`

First item of a nonempty list.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Items` | `List` | Required | Homogeneous list. First and Last require a nonempty list. | [1](#first-01), [2](#first-02), [3](#first-03), [4](#first-04), [5](#first-05) |

<a id="first-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `3`.

```text
Print(First(Items=[3,1,7]))
```

<a id="first-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `Fire`.

```text
Print(First(Items=["Fire","Water"]))
```

<a id="first-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `true`.

```text
Print(First(Items=[true,false]))
```

<a id="first-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(First(Items=[0]))
```

<a id="first-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `2`.

```text
Print(First(Items=[x*2 for x in [1,2,3]]))
```

<a id="last"></a>

## Last

`Last(Items: List) → Element`

Last item of a nonempty list.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Items` | `List` | Required | Homogeneous list. First and Last require a nonempty list. | [1](#last-01), [2](#last-02), [3](#last-03), [4](#last-04), [5](#last-05) |

<a id="last-01"></a>

**1. Calculation 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `7`.

```text
Print(Last(Items=[3,1,7]))
```

<a id="last-02"></a>

**2. Calculation 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `Water`.

```text
Print(Last(Items=["Fire","Water"]))
```

<a id="last-03"></a>

**3. Calculation 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `false`.

```text
Print(Last(Items=[true,false]))
```

<a id="last-04"></a>

**4. Calculation 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `0`.

```text
Print(Last(Items=[0]))
```

<a id="last-05"></a>

**5. Calculation 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `6`.

```text
Print(Last(Items=[x*2 for x in [1,2,3]]))
```

<a id="spatial"></a>

## Spatial

`Spatial(Region: Entity, Transformation: String, Factor?: Number, Destination?: Entity, Precision?: Number) → SpatialState`

Apply a supplied spatial transformation to an anchor. Connect uses Destination; Compress and Expand use Factor.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Region` | `Entity` | Required | Live anchor entity whose spatial transformation is requested. | [1](#spatial-01), [2](#spatial-02), [3](#spatial-03), [4](#spatial-04), [5](#spatial-05) |
| `Transformation` | `String` | Required | One of "Connect", "Compress", "Expand", "Isolate"; supply Destination or Factor as appropriate. | [1](#spatial-01), [2](#spatial-02), [3](#spatial-03), [4](#spatial-04), [5](#spatial-05) |
| `Factor` | `Number` | Optional | Travel scale factor ≥ 1, required for Compress/Expand. 1 releases the scale supply. | [2](#spatial-02), [4](#spatial-04), [6](#spatial-06), [8](#spatial-08), [10](#spatial-10) |
| `Destination` | `Entity` | Optional | Distinct live destination anchor; required for Connect. | [1](#spatial-01), [3](#spatial-03), [5](#spatial-05), [7](#spatial-07), [9](#spatial-09) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#spatial-01), [2](#spatial-02), [3](#spatial-03), [4](#spatial-04), [5](#spatial-05) |

<a id="spatial-01"></a>

**1. Generic connection from Magician** — Elemental laboratory. Casting cost: 2.734 ME. Expected console: `{"tag":"spatial","a":"ENT-001","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Magician").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=0.2))
```

<a id="spatial-02"></a>

**2. Generic compression 1.2** — Elemental laboratory. Casting cost: 2.300 ME. Expected console: `{"tag":"spatial","target":"ENT-001","scale":0.8333333333333334}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Spatial(Region=A,Transformation="Compress",Factor=1.2,Precision=0.2))
```

<a id="spatial-03"></a>

**3. Generic connection from Aether crystal** — Elemental laboratory. Casting cost: 2.758 ME. Expected console: `{"tag":"spatial","a":"ENT-002","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Aether crystal").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=0.4))
```

<a id="spatial-04"></a>

**4. Generic expansion 1.4** — Elemental laboratory. Casting cost: 2.330 ME. Expected console: `{"tag":"spatial","target":"ENT-002","scale":1.4}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Spatial(Region=A,Transformation="Expand",Factor=1.4,Precision=0.4))
```

<a id="spatial-05"></a>

**5. Generic connection from Water sample** — Elemental laboratory. Casting cost: 2.880 ME. Expected console: `{"tag":"spatial","a":"ENT-003","b":"ENT-004"}`.

```text
A=Observe.Detect(Name="Water sample").First
B=Observe.Detect(Name="Ground sample").First
Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=0.6))
```

<a id="spatial-06"></a>

**6. Generic compression 1.6** — Elemental laboratory. Casting cost: 2.357 ME. Expected console: `{"tag":"spatial","target":"ENT-003","scale":0.625}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=A,Transformation="Compress",Factor=1.6,Precision=0.6))
```

<a id="spatial-07"></a>

**7. Generic connection from Ground sample** — Elemental laboratory. Casting cost: 2.896 ME. Expected console: `{"tag":"spatial","a":"ENT-004","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Ground sample").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=0.8))
```

<a id="spatial-08"></a>

**8. Generic expansion 1.8** — Elemental laboratory. Casting cost: 2.382 ME. Expected console: `{"tag":"spatial","target":"ENT-004","scale":1.8}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Spatial(Region=A,Transformation="Expand",Factor=1.8,Precision=0.8))
```

<a id="spatial-09"></a>

**9. Generic connection from Relay** — Energy storage. Casting cost: 2.940 ME. Expected console: `{"tag":"spatial","a":"ENT-005","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Relay").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=1))
```

<a id="spatial-10"></a>

**10. Generic compression 2** — Energy storage. Casting cost: 2.415 ME. Expected console: `{"tag":"spatial","target":"ENT-005","scale":0.5}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Spatial(Region=A,Transformation="Compress",Factor=2,Precision=1))
```

<a id="spatial-11"></a>

**11. Generic isolation** — Elemental laboratory. Casting cost: 2.374 ME. Expected console: `{"tag":"spatial","target":"ENT-003","isolated":true}`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Spatial(Region=W,Transformation="Isolate",Precision=0.2))
```

<a id="temporal"></a>

## Temporal

`Temporal(Target: Entity, Transformation: String, Rate?: Number, Precision?: Number) → TemporalState`

Apply a supplied local time transformation. Accelerate and Decelerate use Rate; Freeze uses zero.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#temporal-01), [2](#temporal-02), [3](#temporal-03), [4](#temporal-04), [5](#temporal-05) |
| `Transformation` | `String` | Required | One of "Accelerate", "Decelerate", "Freeze"; supply Rate for acceleration/deceleration. | [1](#temporal-01), [2](#temporal-02), [3](#temporal-03), [4](#temporal-04), [5](#temporal-05) |
| `Rate` | `Number` | Optional | Local time multiplier: Accelerate ≥ 1, Decelerate 0–1; both require Rate. Freeze sets 0 without Rate. 1 releases the time supply. | [1](#temporal-01), [2](#temporal-02), [3](#temporal-03), [4](#temporal-04), [5](#temporal-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-01), [2](#temporal-02), [3](#temporal-03), [4](#temporal-04), [5](#temporal-05) |

<a id="temporal-01"></a>

**1. Generic local rate 1.2** — Elemental laboratory. Casting cost: 1.564 ME. Expected console: `{"tag":"temporal","target":"ENT-001","rate":1.2}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Temporal(Target=A,Transformation="Accelerate",Rate=1.2,Precision=0.2))
```

<a id="temporal-02"></a>

**2. Generic local rate 0.5** — Elemental laboratory. Casting cost: 1.632 ME. Expected console: `{"tag":"temporal","target":"ENT-002","rate":0.5}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Temporal(Target=A,Transformation="Decelerate",Rate=0.5,Precision=0.4))
```

<a id="temporal-03"></a>

**3. Generic local rate 1.6** — Elemental laboratory. Casting cost: 1.660 ME. Expected console: `{"tag":"temporal","target":"ENT-003","rate":1.6}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Temporal(Target=A,Transformation="Accelerate",Rate=1.6,Precision=0.6))
```

<a id="temporal-04"></a>

**4. Generic local rate 0.5** — Elemental laboratory. Casting cost: 1.648 ME. Expected console: `{"tag":"temporal","target":"ENT-004","rate":0.5}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Temporal(Target=A,Transformation="Decelerate",Rate=0.5,Precision=0.8))
```

<a id="temporal-05"></a>

**5. Generic local rate 2** — Energy storage. Casting cost: 1.765 ME. Expected console: `{"tag":"temporal","target":"ENT-005","rate":2}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Temporal(Target=A,Transformation="Accelerate",Rate=2,Precision=1))
```

<a id="temporal-06"></a>

**6. Generic freeze** — Elemental laboratory. Casting cost: 1.724 ME. Expected console: `{"tag":"temporal","target":"ENT-003","rate":0}`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Temporal(Target=W,Transformation="Freeze",Precision=0.2))
```

<a id="observe"></a>

## Observe

`Observe(Property: Property, Precision?: Number) → Observed`

Read a live property and pay observation cost.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Property` | `Property` | Required | Live property address, e.g. W.Mass; Modify requires a writable property. | [1](#observe-01), [2](#observe-02), [3](#observe-03), [4](#observe-04), [5](#observe-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#observe-01), [2](#observe-02), [3](#observe-03), [4](#observe-04), [5](#observe-05) |

<a id="observe-01"></a>

**1. Identity and condition** — Elemental laboratory. Casting cost: 1.517 ME. Expected console: `Magician`, `ENT-001`, `Human`, `1`, `1`, `1`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Observe(Property=Self.Name,Precision=0.2))
Print(Observe(Property=Self.Identity,Precision=0.2))
Print(Observe(Property=Self.Material,Precision=0.2))
Print(Observe(Property=Self.Condition,Precision=0.2))
Print(Observe(Property=Self.Resistance,Precision=0.2))
Print(Observe(Property=Self.TimeRate,Precision=0.2))
```

<a id="observe-02"></a>

**2. Motion** — Elemental laboratory. Casting cost: 1.943 ME. Expected console: `(2, -2.4, 0)`, `(0, 1, 0)`, `(0, 0, 0)`, `(0, 0, 0)`, `0`, `3.1241`, `0`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Observe(Property=W.Position,Precision=0.2))
Print(Observe(Property=W.Direction,Precision=0.2))
Print(Observe(Property=W.Velocity,Precision=0.2))
Print(Observe(Property=W.Acceleration,Precision=0.2))
Print(Observe(Property=W.Speed,Precision=0.2))
Print(Observe(Property=W.Distance,Precision=0.2))
Print(Observe(Property=W.Angle,Precision=0.2))
```

<a id="observe-03"></a>

**3. Matter and thermal state** — Elemental laboratory. Casting cost: 1.651 ME. Expected console: `20`, `1`, `10`, `1000`, `101325`, `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.06203504908994001}}`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Observe(Property=W.Temperature,Precision=0.2))
Print(Observe(Property=W.Mass,Precision=0.2))
Print(Observe(Property=W.Quantity,Precision=0.2))
Print(Observe(Property=W.Density,Precision=0.2))
Print(Observe(Property=W.Pressure,Precision=0.2))
Print(Observe(Property=W.Geometry,Precision=0.2))
```

<a id="observe-04"></a>

**4. Geometry measures** — Elemental laboratory. Casting cost: 1.833 ME. Expected console: `0.06204`, `0.12407`, `0.04836`, `0.001`, `0.09687`, `0.09687`, `0.09687`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Observe(Property=W.Radius,Precision=0.2))
Print(Observe(Property=W.Diameter,Precision=0.2))
Print(Observe(Property=W.Area,Precision=0.2))
Print(Observe(Property=W.Volume,Precision=0.2))
Print(Observe(Property=G.Length,Precision=0.2))
Print(Observe(Property=G.Width,Precision=0.2))
Print(Observe(Property=G.Height,Precision=0.2))
```

<a id="observe-05"></a>

**5. Energy pool** — Elemental laboratory. Casting cost: 2.141 ME. Expected console: `199.56898`, `200`, `194.18898`, `7`, `100`, `5`, `100`, `1`, `1`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Observe(Property=Self.Energy.Current,Precision=0.2))
Print(Observe(Property=Self.Energy.Maximum,Precision=0.2))
Print(Observe(Property=Self.Energy.Available,Precision=0.2))
Print(Observe(Property=Self.Energy.Replenishment,Precision=0.2))
Print(Observe(Property=Self.Energy.Output,Precision=0.2))
Print(Observe(Property=Self.Energy.VitalReserve,Precision=0.2))
Print(Observe(Property=Self.Energy.Input,Precision=0.2))
Print(Observe(Property=Self.Energy.Efficiency,Precision=0.2))
Print(Observe(Property=Self.Energy.Stability,Precision=0.2))
```

<a id="create"></a>

## Create

`Create(Source: Source, Quantity?: Number, Mass?: Number, Name?: String, Position?: Vector, Geometry?: Geometry, Radius?: Number, Diameter?: Number, Temperature?: Number, Velocity?: Vector, Acceleration?: Vector, Speed?: Number, Direction?: Vector, Density?: Number, Pressure?: Number, Angle?: Number, Precision?: Number, Duration?: Number, RawMaterials?: List:Entity) → Entity`

Create from a material or blueprint. Supply RawMaterials to reconstruct permanent matter from compatible stock.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Source` | `Source` | Required | One of Water, Fire, Ground, Air, Energy; a discovered Material; or a physical Blueprint; required. | [1](#create-01), [2](#create-02), [3](#create-03), [4](#create-04), [5](#create-05) |
| `Quantity` | `Number` | Optional | Number of 100 g units. Alternative to Mass; one unit is 0.1 kg. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Mass` | `Number` | Optional | Kilograms; nonnegative where supported. In Create alternative to Quantity; in Incorporate positive amount up to source mass (omitted = whole source). | [2](#create-02), [5](#create-05), [8](#create-08), [11](#create-11), [14](#create-14) |
| `Name` | `String` | Optional | Optional display name; defaults to the material or blueprint name. | [1](#create-01), [3](#create-03), [4](#create-04), [6](#create-06), [7](#create-07) |
| `Position` | `Vector` | Optional | World-space vector (x,y,z) in metres; defaults to Self plus (1,1,0). | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Geometry` | `Geometry` | Optional | Geometry constructor/result; mutually exclusive with Radius/Diameter in Create. | [3](#create-03), [6](#create-06), [9](#create-09), [12](#create-12), [15](#create-15) |
| `Radius` | `Number` | Optional | Positive sphere radius in metres; exclusive with Geometry and Diameter. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Diameter` | `Number` | Optional | Positive diameter in metres; alternative to Radius and Geometry. | [2](#create-02), [5](#create-05), [8](#create-08), [11](#create-11), [14](#create-14) |
| `Temperature` | `Number` | Optional | Degrees Celsius; material temperature bounds apply. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Velocity` | `Vector` | Optional | Metres per second vector; mutually exclusive with Speed. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Acceleration` | `Vector` | Optional | Metres per second squared; creation allows only zero sustained acceleration. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Speed` | `Number` | Optional | Nonnegative metres per second along Direction, alternative to Velocity. | [2](#create-02), [5](#create-05), [8](#create-08), [11](#create-11), [14](#create-14) |
| `Direction` | `Vector` | Optional | Nonzero facing vector; default Forward for a material. Speed uses its normalized direction. | [1](#create-01), [2](#create-02), [4](#create-04), [5](#create-05), [7](#create-07) |
| `Density` | `Number` | Optional | Kilograms per cubic metre; ordinary positive-mass bodies need positive density. Mass, density and dimensions must be consistent. | [3](#create-03), [6](#create-06), [9](#create-09), [12](#create-12), [15](#create-15) |
| `Pressure` | `Number` | Optional | Nonnegative pascals; stored physical metadata. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Angle` | `Number` | Optional | Degrees about the vertical axis; Create sets absolute orientation, Rotate adds an angle. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#create-01), [2](#create-02), [4](#create-04), [5](#create-05), [7](#create-07) |
| `Duration` | `Number` | Optional | Seconds ≥ 0; fee input in Create, impulse integration interval in ApplyForce. | [1](#create-01), [4](#create-04), [7](#create-07), [10](#create-10), [13](#create-13) |
| `RawMaterials` | `List:Entity` | Optional | List of compatible permanent registered stock entities; consumes stock to reconstruct permanent output. | [3](#create-03), [6](#create-06), [9](#create-09), [12](#create-12), [15](#create-15) |

<a id="create-01"></a>

**1. Measured quantity, radius and velocity 1** — Elemental laboratory. Casting cost: 2.089 ME. Expected console: `0.1`.

```text
X=Create(Source=Water,Quantity=1,Radius=0.03,Name="Droplet 1",Position=(0,1,0),Temperature=20,Velocity=(0,0.1,0),Acceleration=(0,0,0),Direction=Forward,Pressure=101100,Angle=10,Precision=0.2,Duration=1)
Print(Observe(X.Mass))
```

<a id="create-02"></a>

**2. Mass, diameter and speed 1** — Elemental laboratory. Casting cost: 1.986 ME. Expected console: `(0.1, 0, 0)`.

```text
X=Create(Source=Ground,Mass=0.1,Diameter=0.2,Speed=0.1,Direction=Right,Precision=0.2)
Print(Observe(X.Velocity))
```

<a id="create-03"></a>

**3. Reconstruct permanent Water using Cube(0.05)** — Elemental laboratory. Casting cost: 1.999 ME. Expected console: `0.125`.

```text
W=Observe.Detect(Name="Water sample").First
X=Create(Source=Water,Geometry=Cube(0.05),Density=1000,RawMaterials=[W],Name="Reconstructed water")
Print(Observe(X.Mass))
```

<a id="create-04"></a>

**4. Measured quantity, radius and velocity 2** — Elemental laboratory. Casting cost: 2.500 ME. Expected console: `0.2`.

```text
X=Create(Source=Water,Quantity=2,Radius=0.04,Name="Droplet 2",Position=(0,2,0),Temperature=21,Velocity=(0,0.2,0),Acceleration=(0,0,0),Direction=Forward,Pressure=101200,Angle=20,Precision=0.4,Duration=2)
Print(Observe(X.Mass))
```

<a id="create-05"></a>

**5. Mass, diameter and speed 2** — Elemental laboratory. Casting cost: 2.126 ME. Expected console: `(0.2, 0, 0)`.

```text
X=Create(Source=Ground,Mass=0.2,Diameter=0.3,Speed=0.2,Direction=Right,Precision=0.4)
Print(Observe(X.Velocity))
```

<a id="create-06"></a>

**6. Reconstruct permanent Water using Sphere(0.04)** — Elemental laboratory. Casting cost: 2.028 ME. Expected console: `0.26808`.

```text
W=Observe.Detect(Name="Water sample").First
X=Create(Source=Water,Geometry=Sphere(0.04),Density=1000,RawMaterials=[W],Name="Reconstructed water")
Print(Observe(X.Mass))
```

<a id="create-07"></a>

**7. Measured quantity, radius and velocity 3** — Elemental laboratory. Casting cost: 3.047 ME. Expected console: `0.3`.

```text
X=Create(Source=Water,Quantity=3,Radius=0.05,Name="Droplet 3",Position=(0,3,0),Temperature=22,Velocity=(0,0.3,0),Acceleration=(0,0,0),Direction=Forward,Pressure=101300,Angle=30,Precision=0.6,Duration=3)
Print(Observe(X.Mass))
```

<a id="create-08"></a>

**8. Mass, diameter and speed 3** — Elemental laboratory. Casting cost: 2.266 ME. Expected console: `(0.3, 0, 0)`.

```text
X=Create(Source=Ground,Mass=0.3,Diameter=0.4,Speed=0.3,Direction=Right,Precision=0.6)
Print(Observe(X.Velocity))
```

<a id="create-09"></a>

**9. Reconstruct permanent Water using Cuboid(0.04,0.05,0.06)** — Elemental laboratory. Casting cost: 2.048 ME. Expected console: `0.12`.

```text
W=Observe.Detect(Name="Water sample").First
X=Create(Source=Water,Geometry=Cuboid(0.04,0.05,0.06),Density=1000,RawMaterials=[W],Name="Reconstructed water")
Print(Observe(X.Mass))
```

<a id="create-10"></a>

**10. Measured quantity, radius and velocity 4** — Elemental laboratory. Casting cost: 3.761 ME. Expected console: `0.4`.

```text
X=Create(Source=Water,Quantity=4,Radius=0.06,Name="Droplet 4",Position=(0,4,0),Temperature=23,Velocity=(0,0.4,0),Acceleration=(0,0,0),Direction=Forward,Pressure=101400,Angle=40,Precision=0.8,Duration=4)
Print(Observe(X.Mass))
```

<a id="create-11"></a>

**11. Mass, diameter and speed 4** — Elemental laboratory. Casting cost: 2.406 ME. Expected console: `(0.4, 0, 0)`.

```text
X=Create(Source=Ground,Mass=0.4,Diameter=0.5,Speed=0.4,Direction=Right,Precision=0.8)
Print(Observe(X.Velocity))
```

<a id="create-12"></a>

**12. Reconstruct permanent Water using Cylinder(0.03,0.05)** — Elemental laboratory. Casting cost: 2.027 ME. Expected console: `0.14137`.

```text
W=Observe.Detect(Name="Water sample").First
X=Create(Source=Water,Geometry=Cylinder(0.03,0.05),Density=1000,RawMaterials=[W],Name="Reconstructed water")
Print(Observe(X.Mass))
```

<a id="create-13"></a>

**13. Measured quantity, radius and velocity 5** — Elemental laboratory. Casting cost: 4.643 ME. Expected console: `0.5`.

```text
X=Create(Source=Water,Quantity=5,Radius=0.07,Name="Droplet 5",Position=(0,5,0),Temperature=24,Velocity=(0,0.5,0),Acceleration=(0,0,0),Direction=Forward,Pressure=101500,Angle=50,Precision=1,Duration=5)
Print(Observe(X.Mass))
```

<a id="create-14"></a>

**14. Mass, diameter and speed 5** — Elemental laboratory. Casting cost: 2.546 ME. Expected console: `(0.5, 0, 0)`.

```text
X=Create(Source=Ground,Mass=0.5,Diameter=0.6,Speed=0.5,Direction=Right,Precision=1)
Print(Observe(X.Velocity))
```

<a id="create-15"></a>

**15. Reconstruct permanent Water using Cone(0.03,0.08)** — Elemental laboratory. Casting cost: 2.014 ME. Expected console: `0.0754`.

```text
W=Observe.Detect(Name="Water sample").First
X=Create(Source=Water,Geometry=Cone(0.03,0.08),Density=1000,RawMaterials=[W],Name="Reconstructed water")
Print(Observe(X.Mass))
```

<a id="create-16"></a>

**16. A small fire projection** — Elemental laboratory. Casting cost: 1.865 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.1}}`.

```text
X=Create(Source=Fire,Radius=0.1,Temperature=600)
Print(Observe(X.Geometry))
```

<a id="create-17"></a>

**17. Air** — Elemental laboratory. Casting cost: 1.784 ME. Expected console: `0.05`.

```text
X=Create(Source=Air,Mass=0.05)
Print(Observe(X.Mass))
```

<a id="create-18"></a>

**18. Energy projection on a plane** — Elemental laboratory. Casting cost: 1.771 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":0.1,"Width":0.2}}`.

```text
X=Create(Source=Energy,Geometry=Plane(0.1,0.2))
Print(Observe(X.Geometry))
```

<a id="create-19"></a>

**19. Copy a scanned physical blueprint** — Elemental laboratory. Casting cost: 2.389 ME. Expected console: `ENT-005`.

```text
W=Observe.Detect(Name="Water sample").First
B=Observe.Scan(W)
X=Create(Source=B,Mass=0.1)
Print(Observe(X.Identity))
```

<a id="create-20"></a>

**20. Material discovered from a sample** — Guide laboratory. Casting cost: 2.463 ME. Expected console: `Basalt`.

```text
B=Observe.Detect(Name="Guide Basalt").First
Observe.Identify(B)
X=Create(Source=Observe.Material("Basalt"),Mass=0.1)
Print(Observe(X.Material))
```

<a id="destroy"></a>

## Destroy

`Destroy(Target: Entity, Precision?: Number) → Void`

Remove an entity from the world.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#destroy-01), [2](#destroy-02), [3](#destroy-03), [4](#destroy-04), [5](#destroy-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#destroy-01), [2](#destroy-02), [3](#destroy-03), [4](#destroy-04), [5](#destroy-05) |

<a id="destroy-01"></a>

**1. Remove temporary Water** — Elemental laboratory. Casting cost: 2.344 ME. Expected console: `Success`.

```text
X=Create(Water,Mass=0.1)
Destroy(Target=X,Precision=0.2)
Print(LastResult.Status)
```

<a id="destroy-02"></a>

**2. Remove temporary Ground** — Elemental laboratory. Casting cost: 2.352 ME. Expected console: `Success`.

```text
X=Create(Ground,Mass=0.1)
Destroy(Target=X,Precision=0.4)
Print(LastResult.Status)
```

<a id="destroy-03"></a>

**3. Remove temporary Air** — Elemental laboratory. Casting cost: 2.360 ME. Expected console: `Success`.

```text
X=Create(Air,Mass=0.1)
Destroy(Target=X,Precision=0.6)
Print(LastResult.Status)
```

<a id="destroy-04"></a>

**4. Remove temporary Fire** — Elemental laboratory. Casting cost: 2.381 ME. Expected console: `Success`.

```text
X=Create(Fire,Radius=0.1)
Destroy(Target=X,Precision=0.8)
Print(LastResult.Status)
```

<a id="destroy-05"></a>

**5. Remove temporary Energy** — Elemental laboratory. Casting cost: 2.260 ME. Expected console: `Success`.

```text
X=Create(Energy,Radius=0.1)
Destroy(Target=X,Precision=1)
Print(LastResult.Status)
```

<a id="modify"></a>

## Modify

`Modify(Property: Property, Value: Matched, Precision?: Number) → Matched`

Write a compatible value to a property address.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Property` | `Property` | Required | Live property address, e.g. W.Mass; Modify requires a writable property. | [1](#modify-01), [2](#modify-02), [3](#modify-03), [4](#modify-04), [5](#modify-05) |
| `Value` | `Matched` | Required | Input value; for Modify its type must match Property. | [1](#modify-01), [2](#modify-02), [3](#modify-03), [4](#modify-04), [5](#modify-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-01), [2](#modify-02), [3](#modify-03), [4](#modify-04), [5](#modify-05) |

<a id="modify-01"></a>

**1. Names and placement** — Elemental laboratory. Casting cost: 2.451 ME. Expected console: `Sample renamed`, `(2, -2, 0)`, `(1, 0, 0)`, `15`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Modify(Property=W.Name,Value="Sample renamed",Precision=0.2))
Print(Modify(Property=W.Position,Value=(2,-2,0),Precision=0.2))
Print(Modify(Property=W.Direction,Value=Right,Precision=0.2))
Print(Modify(Property=W.Angle,Value=15,Precision=0.2))
```

<a id="modify-02"></a>

**2. Motion and heat** — Elemental laboratory. Casting cost: 2.590 ME. Expected console: `(0, 0.5, 0)`, `(0, 0, 0)`, `21`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Modify(Property=W.Velocity,Value=(0,0.5,0),Precision=0.2))
Print(Modify(Property=W.Acceleration,Value=(0,0,0),Precision=0.2))
Print(Modify(Property=W.Temperature,Value=21,Precision=0.2))
```

<a id="modify-03"></a>

**3. Mass, quantity and density** — Elemental laboratory. Casting cost: 1.798 ME. Expected console: `0.8`, `5`, `1100`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Modify(Property=W.Mass,Value=0.8,Precision=0.2))
Print(Modify(Property=W.Quantity,Value=5,Precision=0.2))
Print(Modify(Property=W.Density,Value=1100,Precision=0.2))
```

<a id="modify-04"></a>

**4. Shape and physical metadata** — Elemental laboratory. Casting cost: 15.823 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.1}}`, `100000`, `0.9`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Modify(Property=W.Geometry,Value=Sphere(0.1),Precision=0.2))
Print(Modify(Property=W.Pressure,Value=100000,Precision=0.2))
Print(Modify(Property=W.Resistance,Value=0.9,Precision=0.2))
```

<a id="modify-05"></a>

**5. Condition and repair** — Healing laboratory. Casting cost: 3.808 ME. Expected console: `0.5`, `0.9`.

```text
W=Observe.Detect(Name="Water sample").First
G=Observe.Detect(Name="Ground sample").First
Print(Modify(Property=Self.Condition,Value=0.5,Precision=0.2))
Print(Modify(Property=G.Condition,Value=0.9,Precision=0.2))
```

<a id="observe-detect"></a>

## Observe.Detect

`Observe.Detect(Name?: String, Radius?: Number, Identity?: String, Precision?: Number) → List:Entity`

Find matching entities within a radius around Self.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Name` | `String` | Optional | Exact case-sensitive string name; Create assigns a display name, detection filters, blueprint/material lookup requires known name. | [1](#observe-detect-01), [2](#observe-detect-02), [3](#observe-detect-03), [4](#observe-detect-04), [5](#observe-detect-05) |
| `Radius` | `Number` | Optional | Maximum search distance from Self (m); omitted searches all entities. | [1](#observe-detect-01), [2](#observe-detect-02), [3](#observe-detect-03), [4](#observe-detect-04), [5](#observe-detect-05) |
| `Identity` | `String` | Optional | Stable exact entity ID filter (e.g. ENT-003), distinct from display name. | [1](#observe-detect-01), [2](#observe-detect-02), [3](#observe-detect-03), [4](#observe-detect-04), [5](#observe-detect-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#observe-detect-01), [2](#observe-detect-02), [3](#observe-detect-03), [4](#observe-detect-04), [5](#observe-detect-05) |

<a id="observe-detect-01"></a>

**1. Locate Magician** — Elemental laboratory. Casting cost: 0.253 ME. Expected console: `[ENT-001]`.

```text
Print(Observe.Detect(Name="Magician",Radius=10,Identity="ENT-001",Precision=0.2))
```

<a id="observe-detect-02"></a>

**2. Locate Aether crystal** — Elemental laboratory. Casting cost: 0.285 ME. Expected console: `[ENT-002]`.

```text
Print(Observe.Detect(Name="Aether crystal",Radius=10,Identity="ENT-002",Precision=0.4))
```

<a id="observe-detect-03"></a>

**3. Locate Water sample** — Elemental laboratory. Casting cost: 0.317 ME. Expected console: `[ENT-003]`.

```text
Print(Observe.Detect(Name="Water sample",Radius=10,Identity="ENT-003",Precision=0.6))
```

<a id="observe-detect-04"></a>

**4. Locate Ground sample** — Elemental laboratory. Casting cost: 0.349 ME. Expected console: `[ENT-004]`.

```text
Print(Observe.Detect(Name="Ground sample",Radius=10,Identity="ENT-004",Precision=0.8))
```

<a id="observe-detect-05"></a>

**5. Locate Relay** — Energy storage. Casting cost: 0.473 ME. Expected console: `[ENT-005]`.

```text
Print(Observe.Detect(Name="Relay",Radius=10,Identity="ENT-005",Precision=1))
```

<a id="observe-blueprint"></a>

## Observe.Blueprint

`Observe.Blueprint(Name: String) → Blueprint`

Retrieve an imported, named physical blueprint.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Name` | `String` | Required | Exact imported name in the scenario blueprint library. | [1](#observe-blueprint-01), [2](#observe-blueprint-02), [3](#observe-blueprint-03), [4](#observe-blueprint-04), [5](#observe-blueprint-05) |

<a id="observe-blueprint-01"></a>

**1. Imported Water blueprint** — Guide laboratory. Casting cost: 0.326 ME.

```text
B=Observe.Blueprint(Name="Guide Water")
Print(B)
```

<a id="observe-blueprint-02"></a>

**2. Imported Ground blueprint** — Guide laboratory. Casting cost: 0.326 ME.

```text
B=Observe.Blueprint(Name="Guide Ground")
Print(B)
```

<a id="observe-blueprint-03"></a>

**3. Imported Crystal blueprint** — Guide laboratory. Casting cost: 0.332 ME.

```text
B=Observe.Blueprint(Name="Guide Crystal")
Print(B)
```

<a id="observe-blueprint-04"></a>

**4. Imported Magician blueprint** — Guide laboratory. Casting cost: 0.338 ME.

```text
B=Observe.Blueprint(Name="Guide Magician")
Print(B)
```

<a id="observe-blueprint-05"></a>

**5. Imported Fire blueprint** — Guide laboratory. Casting cost: 0.344 ME.

```text
B=Observe.Blueprint(Name="Guide Fire")
Print(B)
```

<a id="observe-scan"></a>

## Observe.Scan

`Observe.Scan(Target: Entity, Precision?: Number) → Blueprint`

Capture copyable physical properties.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#observe-scan-01), [2](#observe-scan-02), [3](#observe-scan-03), [4](#observe-scan-04), [5](#observe-scan-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#observe-scan-01), [2](#observe-scan-02), [3](#observe-scan-03), [4](#observe-scan-04), [5](#observe-scan-05) |

<a id="observe-scan-01"></a>

**1. Scan Magician** — Elemental laboratory. Casting cost: 0.714 ME.

```text
Print(Observe.Scan(Target=Observe.Detect(Name="Magician").First,Precision=0.2))
```

<a id="observe-scan-02"></a>

**2. Scan Aether crystal** — Elemental laboratory. Casting cost: 0.883 ME.

```text
Print(Observe.Scan(Target=Observe.Detect(Name="Aether crystal").First,Precision=0.4))
```

<a id="observe-scan-03"></a>

**3. Scan Water sample** — Elemental laboratory. Casting cost: 1.036 ME.

```text
Print(Observe.Scan(Target=Observe.Detect(Name="Water sample").First,Precision=0.6))
```

<a id="observe-scan-04"></a>

**4. Scan Ground sample** — Elemental laboratory. Casting cost: 1.194 ME.

```text
Print(Observe.Scan(Target=Observe.Detect(Name="Ground sample").First,Precision=0.8))
```

<a id="observe-scan-05"></a>

**5. Scan Relay** — Energy storage. Casting cost: 1.373 ME.

```text
Print(Observe.Scan(Target=Observe.Detect(Name="Relay").First,Precision=1))
```

<a id="observe-identify"></a>

## Observe.Identify

`Observe.Identify(Target: Entity, Precision?: Number) → String`

Identify an existing entity.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#observe-identify-01), [2](#observe-identify-02), [3](#observe-identify-03), [4](#observe-identify-04), [5](#observe-identify-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#observe-identify-01), [2](#observe-identify-02), [3](#observe-identify-03), [4](#observe-identify-04), [5](#observe-identify-05) |

<a id="observe-identify-01"></a>

**1. Identify Magician** — Elemental laboratory. Casting cost: 0.436 ME. Expected console: `Magician · Human · ENT-001`.

```text
Print(Observe.Identify(Target=Observe.Detect(Name="Magician").First,Precision=0.2))
```

<a id="observe-identify-02"></a>

**2. Identify Aether crystal** — Elemental laboratory. Casting cost: 0.453 ME. Expected console: `Aether crystal · Crystal · ENT-002`.

```text
Print(Observe.Identify(Target=Observe.Detect(Name="Aether crystal").First,Precision=0.4))
```

<a id="observe-identify-03"></a>

**3. Identify Water sample** — Elemental laboratory. Casting cost: 0.454 ME. Expected console: `Water sample · Water · ENT-003`.

```text
Print(Observe.Identify(Target=Observe.Detect(Name="Water sample").First,Precision=0.6))
```

<a id="observe-identify-04"></a>

**4. Identify Ground sample** — Elemental laboratory. Casting cost: 0.460 ME. Expected console: `Ground sample · Ground · ENT-004`.

```text
Print(Observe.Identify(Target=Observe.Detect(Name="Ground sample").First,Precision=0.8))
```

<a id="observe-identify-05"></a>

**5. Identify Relay** — Energy storage. Casting cost: 0.487 ME. Expected console: `Relay · Instrument · ENT-005`.

```text
Print(Observe.Identify(Target=Observe.Detect(Name="Relay").First,Precision=1))
```

<a id="modify-applyforce"></a>

## Modify.ApplyForce

`Modify.ApplyForce(Target: Entity, Force: Vector, Duration: Number, Precision?: Number) → Entity`

Apply an impulse in N·s to a positive mass. Velocity changes by force × seconds / kg.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-applyforce-01), [2](#modify-applyforce-02), [3](#modify-applyforce-03), [4](#modify-applyforce-04), [5](#modify-applyforce-05) |
| `Force` | `Vector` | Required | Newtons: vector for ApplyForce, nonnegative scalar for ApplyLoad. | [1](#modify-applyforce-01), [2](#modify-applyforce-02), [3](#modify-applyforce-03), [4](#modify-applyforce-04), [5](#modify-applyforce-05) |
| `Duration` | `Number` | Required | Nonnegative seconds used in the impulse Force × Duration; no world-clock advance. | [1](#modify-applyforce-01), [2](#modify-applyforce-02), [3](#modify-applyforce-03), [4](#modify-applyforce-04), [5](#modify-applyforce-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-applyforce-01), [2](#modify-applyforce-02), [3](#modify-applyforce-03), [4](#modify-applyforce-04), [5](#modify-applyforce-05) |

<a id="modify-applyforce-01"></a>

**1. Impulse 1** — Elemental laboratory. Casting cost: 0.846 ME. Expected console: `(0.1, 0, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.ApplyForce(Target=W,Force=Right*1,Duration=0.1,Precision=0.2)
Print(Observe(W.Velocity))
```

<a id="modify-applyforce-02"></a>

**2. Impulse 2** — Elemental laboratory. Casting cost: 0.854 ME. Expected console: `(0, 0.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.ApplyForce(Target=W,Force=Forward*2,Duration=0.2,Precision=0.4)
Print(Observe(W.Velocity))
```

<a id="modify-applyforce-03"></a>

**3. Impulse 3** — Elemental laboratory. Casting cost: 0.862 ME. Expected console: `(-0.9, 0, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.ApplyForce(Target=W,Force=Left*3,Duration=0.3,Precision=0.6)
Print(Observe(W.Velocity))
```

<a id="modify-applyforce-04"></a>

**4. Impulse 4** — Elemental laboratory. Casting cost: 0.870 ME. Expected console: `(0, 0, 1.6)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.ApplyForce(Target=W,Force=Up*4,Duration=0.4,Precision=0.8)
Print(Observe(W.Velocity))
```

<a id="modify-applyforce-05"></a>

**5. Impulse 5** — Elemental laboratory. Casting cost: 0.879 ME. Expected console: `(0, 0, -2.5)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.ApplyForce(Target=W,Force=Down*5,Duration=0.5,Precision=1)
Print(Observe(W.Velocity))
```

<a id="modify-applyload"></a>

## Modify.ApplyLoad

`Modify.ApplyLoad(Target: Entity, Force: Number, Mode: String, Axis?: String, LeverArm?: Number, ContactArea?: Number, Precision?: Number) → Number`

Apply one supported load in newtons to a solid specimen and return its remaining condition.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-applyload-01), [2](#modify-applyload-02), [3](#modify-applyload-03), [4](#modify-applyload-04), [5](#modify-applyload-05) |
| `Force` | `Number` | Required | Newtons: vector for ApplyForce, nonnegative scalar for ApplyLoad. | [1](#modify-applyload-01), [2](#modify-applyload-02), [3](#modify-applyload-03), [4](#modify-applyload-04), [5](#modify-applyload-05) |
| `Mode` | `String` | Required | One of "Tension", "Compression", "Shear", "Bending". | [1](#modify-applyload-01), [2](#modify-applyload-02), [3](#modify-applyload-03), [4](#modify-applyload-04), [5](#modify-applyload-05) |
| `Axis` | `String` | Optional | Local X, Y or Z; default X except cylinders/cones require Z. | [1](#modify-applyload-01), [2](#modify-applyload-02), [3](#modify-applyload-03), [4](#modify-applyload-04), [5](#modify-applyload-05) |
| `LeverArm` | `Number` | Optional | Positive metres within specimen span (default full span); Bending only; exclusive with ContactArea. | [2](#modify-applyload-02), [4](#modify-applyload-04), [6](#modify-applyload-06), [8](#modify-applyload-08), [10](#modify-applyload-10) |
| `ContactArea` | `Number` | Optional | Positive m² bounded by cross section (default whole section), direct loads only; exclusive with LeverArm. | [1](#modify-applyload-01), [3](#modify-applyload-03), [5](#modify-applyload-05), [7](#modify-applyload-07), [9](#modify-applyload-09) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-applyload-01), [2](#modify-applyload-02), [3](#modify-applyload-03), [4](#modify-applyload-04), [5](#modify-applyload-05) |

<a id="modify-applyload-01"></a>

**1. Tension over contact area 1** — Elemental laboratory. Casting cost: 19.624 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.2))
Print(Modify.ApplyLoad(Target=S,Force=10,Mode="Tension",Axis="X",ContactArea=0.01,Precision=0.2))
```

<a id="modify-applyload-02"></a>

**2. Bending with lever arm 1** — Elemental laboratory. Casting cost: 6.507 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))
Print(Modify.ApplyLoad(Target=S,Force=5,Mode="Bending",Axis="X",LeverArm=0.01,Precision=0.2))
```

<a id="modify-applyload-03"></a>

**3. Compression over contact area 2** — Elemental laboratory. Casting cost: 19.640 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.2))
Print(Modify.ApplyLoad(Target=S,Force=20,Mode="Compression",Axis="Y",ContactArea=0.01,Precision=0.4))
```

<a id="modify-applyload-04"></a>

**4. Bending with lever arm 2** — Elemental laboratory. Casting cost: 6.531 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))
Print(Modify.ApplyLoad(Target=S,Force=10,Mode="Bending",Axis="X",LeverArm=0.02,Precision=0.4))
```

<a id="modify-applyload-05"></a>

**5. Shear over contact area 3** — Elemental laboratory. Casting cost: 19.656 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.2))
Print(Modify.ApplyLoad(Target=S,Force=30,Mode="Shear",Axis="Z",ContactArea=0.01,Precision=0.6))
```

<a id="modify-applyload-06"></a>

**6. Bending with lever arm 3** — Elemental laboratory. Casting cost: 6.555 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))
Print(Modify.ApplyLoad(Target=S,Force=15,Mode="Bending",Axis="X",LeverArm=0.03,Precision=0.6))
```

<a id="modify-applyload-07"></a>

**7. Compression over contact area 4** — Elemental laboratory. Casting cost: 19.672 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.2))
Print(Modify.ApplyLoad(Target=S,Force=40,Mode="Compression",Axis="X",ContactArea=0.01,Precision=0.8))
```

<a id="modify-applyload-08"></a>

**8. Bending with lever arm 4** — Elemental laboratory. Casting cost: 6.579 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))
Print(Modify.ApplyLoad(Target=S,Force=20,Mode="Bending",Axis="X",LeverArm=0.04,Precision=0.8))
```

<a id="modify-applyload-09"></a>

**9. Tension over contact area 5** — Elemental laboratory. Casting cost: 19.689 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.2))
Print(Modify.ApplyLoad(Target=S,Force=50,Mode="Tension",Axis="Y",ContactArea=0.01,Precision=1))
```

<a id="modify-applyload-10"></a>

**10. Bending with lever arm 5** — Elemental laboratory. Casting cost: 6.603 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))
Print(Modify.ApplyLoad(Target=S,Force=25,Mode="Bending",Axis="X",LeverArm=0.05,Precision=1))
```

<a id="modify-incorporate"></a>

## Modify.Incorporate

`Modify.Incorporate(Target: Entity, Source: Entity, Mode: String, Mass?: Number, Precision?: Number) → Number`

Cross a biological boundary with raw matter and return the permanently retained kilograms.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Existing living entity. | [1](#modify-incorporate-01), [2](#modify-incorporate-02), [3](#modify-incorporate-03), [4](#modify-incorporate-04), [5](#modify-incorporate-05) |
| `Source` | `Entity` | Required | A source entity containing compatible Water; temporary matter does not remain in a living body. | [1](#modify-incorporate-01), [2](#modify-incorporate-02), [3](#modify-incorporate-03), [4](#modify-incorporate-04), [5](#modify-incorporate-05) |
| `Mode` | `String` | Required | One of "Ingestion", "Absorption", "Injection", "Incorporation". | [1](#modify-incorporate-01), [2](#modify-incorporate-02), [3](#modify-incorporate-03), [4](#modify-incorporate-04), [5](#modify-incorporate-05) |
| `Mass` | `Number` | Optional | Kilograms; nonnegative where supported. In Create alternative to Quantity; in Incorporate positive amount up to source mass (omitted = whole source). | [1](#modify-incorporate-01), [2](#modify-incorporate-02), [3](#modify-incorporate-03), [4](#modify-incorporate-04), [5](#modify-incorporate-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-incorporate-01), [2](#modify-incorporate-02), [3](#modify-incorporate-03), [4](#modify-incorporate-04), [5](#modify-incorporate-05) |

<a id="modify-incorporate-01"></a>

**1. Ingestion of permanent water** — Elemental laboratory. Casting cost: 0.801 ME. Expected console: `0.01`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Modify.Incorporate(Target=Self,Source=W,Mode="Ingestion",Mass=0.01,Precision=0.2))
```

<a id="modify-incorporate-02"></a>

**2. Absorption of permanent water** — Elemental laboratory. Casting cost: 0.962 ME. Expected console: `0.02`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Modify.Incorporate(Target=Self,Source=W,Mode="Absorption",Mass=0.02,Precision=0.4))
```

<a id="modify-incorporate-03"></a>

**3. Injection of permanent water** — Elemental laboratory. Casting cost: 1.123 ME. Expected console: `0.03`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Modify.Incorporate(Target=Self,Source=W,Mode="Injection",Mass=0.03,Precision=0.6))
```

<a id="modify-incorporate-04"></a>

**4. Incorporation of permanent water** — Elemental laboratory. Casting cost: 1.284 ME. Expected console: `0.04`.

```text
W=Observe.Detect(Name="Water sample").First
Print(Modify.Incorporate(Target=Self,Source=W,Mode="Incorporation",Mass=0.04,Precision=0.8))
```

<a id="modify-incorporate-05"></a>

**5. Ingestion of temporary water** — Elemental laboratory. Casting cost: 2.203 ME. Expected console: `0`.

```text
W=Create(Water,Mass=0.2)
Print(Modify.Incorporate(Target=Self,Source=W,Mode="Ingestion",Mass=0.05,Precision=1))
```

<a id="observe-material"></a>

## Observe.Material

`Observe.Material(Name: String) → Material`

Look up a known material definition by name.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Name` | `String` | Required | Exact registered material name; identify/scan a sample first for nonstarter materials. | [1](#observe-material-01), [2](#observe-material-02), [3](#observe-material-03), [4](#observe-material-04), [5](#observe-material-05) |

<a id="observe-material-01"></a>

**1. Known material Water** — Elemental laboratory. Casting cost: 0.176 ME. Expected console: `{"tag":"material","name":"Water"}`.

```text
M=Observe.Material(Name="Water")
Print(M)
```

<a id="observe-material-02"></a>

**2. Known material Fire** — Elemental laboratory. Casting cost: 0.176 ME. Expected console: `{"tag":"material","name":"Fire"}`.

```text
M=Observe.Material(Name="Fire")
Print(M)
```

<a id="observe-material-03"></a>

**3. Known material Ground** — Elemental laboratory. Casting cost: 0.176 ME. Expected console: `{"tag":"material","name":"Ground"}`.

```text
M=Observe.Material(Name="Ground")
Print(M)
```

<a id="observe-material-04"></a>

**4. Known material Air** — Elemental laboratory. Casting cost: 0.176 ME. Expected console: `{"tag":"material","name":"Air"}`.

```text
M=Observe.Material(Name="Air")
Print(M)
```

<a id="observe-material-05"></a>

**5. Known material Energy** — Elemental laboratory. Casting cost: 0.176 ME. Expected console: `{"tag":"material","name":"Energy"}`.

```text
M=Observe.Material(Name="Energy")
Print(M)
```

<a id="observe-material-06"></a>

**6. Discover basalt, then retrieve its definition** — Guide laboratory. Casting cost: 0.629 ME. Expected console: `Guide Basalt · Basalt · ENT-005`, `{"tag":"material","name":"Basalt"}`.

```text
B=Observe.Detect(Name="Guide Basalt").First
Print(Observe.Identify(B))
Print(Observe.Material(Name="Basalt"))
```

<a id="modify-releasestabilization"></a>

## Modify.ReleaseStabilization

`Modify.ReleaseStabilization(Target: Entity) → Void`

Withdraw your stabilization from a temporary object or your addition to world matter.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-releasestabilization-01), [2](#modify-releasestabilization-02), [3](#modify-releasestabilization-03), [4](#modify-releasestabilization-04), [5](#modify-releasestabilization-05) |

<a id="modify-releasestabilization-01"></a>

**1. Withdraw stabilization from Water** — Elemental laboratory. Casting cost: 2.063 ME. Expected console: `Success`.

```text
X=Create(Water,Mass=0.1)
Modify.ReleaseStabilization(Target=X)
Print(LastResult.Status)
```

<a id="modify-releasestabilization-02"></a>

**2. Withdraw stabilization from Ground** — Elemental laboratory. Casting cost: 2.063 ME. Expected console: `Success`.

```text
X=Create(Ground,Mass=0.1)
Modify.ReleaseStabilization(Target=X)
Print(LastResult.Status)
```

<a id="modify-releasestabilization-03"></a>

**3. Withdraw stabilization from Air** — Elemental laboratory. Casting cost: 2.063 ME. Expected console: `Success`.

```text
X=Create(Air,Mass=0.1)
Modify.ReleaseStabilization(Target=X)
Print(LastResult.Status)
```

<a id="modify-releasestabilization-04"></a>

**4. Remove added mass from permanent water** — Elemental laboratory. Casting cost: 1.338 ME. Expected console: `1`.

```text
W=Observe.Detect(Name="Water sample").First
Modify(W.Mass,1.1)
Modify.ReleaseStabilization(Target=W)
Print(Observe(W.Mass))
```

<a id="modify-releasestabilization-05"></a>

**5. Remove added mass from permanent ground** — Elemental laboratory. Casting cost: 1.337 ME. Expected console: `2`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify(G.Mass,2.1)
Modify.ReleaseStabilization(Target=G)
Print(Observe(G.Mass))
```

<a id="modify-move"></a>

## Modify.Move

`Modify.Move(Target: Entity, Offset: Vector, Precision?: Number) → Entity`

Translate an entity by a world-space offset.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-move-01), [2](#modify-move-02), [3](#modify-move-03), [4](#modify-move-04), [5](#modify-move-05) |
| `Offset` | `Vector` | Required | World-space displacement vector in metres. | [1](#modify-move-01), [2](#modify-move-02), [3](#modify-move-03), [4](#modify-move-04), [5](#modify-move-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-move-01), [2](#modify-move-02), [3](#modify-move-03), [4](#modify-move-04), [5](#modify-move-05) |

<a id="modify-move-01"></a>

**1. Displacement 1** — Elemental laboratory. Casting cost: 0.882 ME. Expected console: `(2.1, -2.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.Move(Target=W,Offset=(0.1,0,0),Precision=0.2)
Print(Observe(W.Position))
```

<a id="modify-move-02"></a>

**2. Displacement 2** — Elemental laboratory. Casting cost: 0.891 ME. Expected console: `(2.2, -2.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.Move(Target=W,Offset=(0.2,0,0),Precision=0.4)
Print(Observe(W.Position))
```

<a id="modify-move-03"></a>

**3. Displacement 3** — Elemental laboratory. Casting cost: 0.900 ME. Expected console: `(2.3, -2.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.Move(Target=W,Offset=(0.3,0,0),Precision=0.6)
Print(Observe(W.Position))
```

<a id="modify-move-04"></a>

**4. Displacement 4** — Elemental laboratory. Casting cost: 0.909 ME. Expected console: `(2.4, -2.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.Move(Target=W,Offset=(0.4,0,0),Precision=0.8)
Print(Observe(W.Position))
```

<a id="modify-move-05"></a>

**5. Displacement 5** — Elemental laboratory. Casting cost: 0.918 ME. Expected console: `(2.5, -2.4, 0)`.

```text
W=Observe.Detect(Name="Water sample").First
Modify.Move(Target=W,Offset=(0.5,0,0),Precision=1)
Print(Observe(W.Position))
```

<a id="modify-rotate"></a>

## Modify.Rotate

`Modify.Rotate(Target: Entity, Angle: Number, Precision?: Number) → Entity`

Rotate around the vertical axis in degrees.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-rotate-01), [2](#modify-rotate-02), [3](#modify-rotate-03), [4](#modify-rotate-04), [5](#modify-rotate-05) |
| `Angle` | `Number` | Required | Degrees about the vertical axis; Create sets absolute orientation, Rotate adds an angle. | [1](#modify-rotate-01), [2](#modify-rotate-02), [3](#modify-rotate-03), [4](#modify-rotate-04), [5](#modify-rotate-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-rotate-01), [2](#modify-rotate-02), [3](#modify-rotate-03), [4](#modify-rotate-04), [5](#modify-rotate-05) |

<a id="modify-rotate-01"></a>

**1. Turn 15 degrees** — Elemental laboratory. Casting cost: 1.022 ME. Expected console: `15`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Rotate(Target=G,Angle=15,Precision=0.2)
Print(Observe(G.Angle))
```

<a id="modify-rotate-02"></a>

**2. Turn 30 degrees** — Elemental laboratory. Casting cost: 1.150 ME. Expected console: `30`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Rotate(Target=G,Angle=30,Precision=0.4)
Print(Observe(G.Angle))
```

<a id="modify-rotate-03"></a>

**3. Turn 45 degrees** — Elemental laboratory. Casting cost: 1.278 ME. Expected console: `45`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Rotate(Target=G,Angle=45,Precision=0.6)
Print(Observe(G.Angle))
```

<a id="modify-rotate-04"></a>

**4. Turn 60 degrees** — Elemental laboratory. Casting cost: 1.406 ME. Expected console: `60`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Rotate(Target=G,Angle=60,Precision=0.8)
Print(Observe(G.Angle))
```

<a id="modify-rotate-05"></a>

**5. Turn 75 degrees** — Elemental laboratory. Casting cost: 1.534 ME. Expected console: `75`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Rotate(Target=G,Angle=75,Precision=1)
Print(Observe(G.Angle))
```

<a id="modify-transform"></a>

## Modify.Transform

`Modify.Transform(Target: Entity, Geometry: Geometry, Precision?: Number) → Entity`

Replace geometry while preserving identity.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-transform-01), [2](#modify-transform-02), [3](#modify-transform-03), [4](#modify-transform-04), [5](#modify-transform-05) |
| `Geometry` | `Geometry` | Required | Geometry constructor/result; mutually exclusive with Radius/Diameter in Create. | [1](#modify-transform-01), [2](#modify-transform-02), [3](#modify-transform-03), [4](#modify-transform-04), [5](#modify-transform-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-transform-01), [2](#modify-transform-02), [3](#modify-transform-03), [4](#modify-transform-04), [5](#modify-transform-05) |

<a id="modify-transform-01"></a>

**1. Reshape solid 1** — Elemental laboratory. Casting cost: 8.054 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.1}}`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Transform(Target=G,Geometry=Sphere(0.1),Precision=0.2)
Print(Observe(G.Geometry))
```

<a id="modify-transform-02"></a>

**2. Reshape solid 2** — Elemental laboratory. Casting cost: 1.046 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.1}}`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Transform(Target=G,Geometry=Cube(0.1),Precision=0.4)
Print(Observe(G.Geometry))
```

<a id="modify-transform-03"></a>

**3. Reshape solid 3** — Elemental laboratory. Casting cost: 3.364 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.1,"Width":0.2,"Height":0.1}}`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Transform(Target=G,Geometry=Cuboid(0.1,0.2,0.1),Precision=0.6)
Print(Observe(G.Geometry))
```

<a id="modify-transform-04"></a>

**4. Reshape solid 4** — Elemental laboratory. Casting cost: 5.837 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.1,"Height":0.1}}`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Transform(Target=G,Geometry=Cylinder(0.1,0.1),Precision=0.8)
Print(Observe(G.Geometry))
```

<a id="modify-transform-05"></a>

**5. Reshape solid 5** — Elemental laboratory. Casting cost: 3.549 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.1,"Height":0.2}}`.

```text
G=Observe.Detect(Name="Ground sample").First
Modify.Transform(Target=G,Geometry=Cone(0.1,0.2),Precision=1)
Print(Observe(G.Geometry))
```

<a id="modify-reassignexecutor"></a>

## Modify.ReassignExecutor

`Modify.ReassignExecutor(Target: Entity) → Entity`

Hand this activation to another compatible executor. Existing supply obligations retain their suppliers.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-reassignexecutor-01), [2](#modify-reassignexecutor-02), [3](#modify-reassignexecutor-03), [4](#modify-reassignexecutor-04), [5](#modify-reassignexecutor-05) |

<a id="modify-reassignexecutor-01"></a>

**1. Mage to aether crystal** — Elemental laboratory. Casting cost: 0.792 ME. Expected console: `ENT-002`.

```text
C=Observe.Detect(Name="Aether crystal").First
Modify.ReassignExecutor(Target=C)
Print(Observe(Self.Identity))
```

<a id="modify-reassignexecutor-02"></a>

**2. Crystal to mage** — Elemental laboratory, select ENT-002 as executor. Casting cost: 0.792 ME. Expected console: `ENT-001`.

```text
M=Observe.Detect(Name="Magician").First
Modify.ReassignExecutor(Target=M)
Print(Observe(Self.Identity))
```

<a id="modify-reassignexecutor-03"></a>

**3. Fund and hand off to relay** — Energy storage. Casting cost: 1.281 ME. Expected console: `ENT-005`.

```text
R=Observe.Detect(Name="Relay").First
Modify.TransferEnergy(R,10)
Modify.ReassignExecutor(Target=R)
Print(Observe(Self.Identity))
```

<a id="modify-reassignexecutor-04"></a>

**4. Mage to storage spell** — Energy storage. Casting cost: 0.801 ME. Expected console: `ENT-006`.

```text
T=Observe.Detect(Name="Storage spell").First
Modify.ReassignExecutor(Target=T)
Print(Observe(Self.Identity))
```

<a id="modify-reassignexecutor-05"></a>

**5. Mage to contributor** — Collective casting. Casting cost: 0.801 ME. Expected console: `ENT-006`.

```text
T=Observe.Detect(Name="Contributor").First
Modify.ReassignExecutor(Target=T)
Print(Observe(Self.Identity))
```

<a id="modify-bind"></a>

## Modify.Bind

`Modify.Bind(Target: Entity) → Entity`

Prevent the target executor from voluntarily withdrawing.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-bind-01), [2](#modify-bind-02), [3](#modify-bind-03), [4](#modify-bind-04), [5](#modify-bind-05) |

<a id="modify-bind-01"></a>

**1. Bind Magician** — Elemental laboratory. Casting cost: 2.878 ME. Expected console: `Success`.

```text
T=Self
Modify.Bind(Target=T)
Print(LastResult.Status)
```

<a id="modify-bind-02"></a>

**2. Bind Aether crystal** — Elemental laboratory. Casting cost: 0.714 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Aether crystal").First
Modify.Bind(Target=T)
Print(LastResult.Status)
```

<a id="modify-bind-03"></a>

**3. Bind Relay** — Energy storage. Casting cost: 0.723 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Relay").First
Modify.Bind(Target=T)
Print(LastResult.Status)
```

<a id="modify-bind-04"></a>

**4. Bind Storage spell** — Energy storage. Casting cost: 0.653 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Storage spell").First
Modify.Bind(Target=T)
Print(LastResult.Status)
```

<a id="modify-bind-05"></a>

**5. Bind Contributor** — Collective casting. Casting cost: 0.723 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Contributor").First
Modify.Bind(Target=T)
Print(LastResult.Status)
```

<a id="modify-unbind"></a>

## Modify.Unbind

`Modify.Unbind(Target: Entity) → Entity`

Remove the withdrawal binding.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-unbind-01), [2](#modify-unbind-02), [3](#modify-unbind-03), [4](#modify-unbind-04), [5](#modify-unbind-05) |

<a id="modify-unbind-01"></a>

**1. Unbind Magician** — Elemental laboratory. Casting cost: 5.756 ME. Expected console: `Success`.

```text
T=Self
Modify.Bind(T)
Modify.Unbind(Target=T)
Print(LastResult.Status)
```

<a id="modify-unbind-02"></a>

**2. Unbind Aether crystal** — Elemental laboratory. Casting cost: 1.212 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Aether crystal").First
Modify.Bind(T)
Modify.Unbind(Target=T)
Print(LastResult.Status)
```

<a id="modify-unbind-03"></a>

**3. Unbind Relay** — Energy storage. Casting cost: 1.221 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Relay").First
Modify.Bind(T)
Modify.Unbind(Target=T)
Print(LastResult.Status)
```

<a id="modify-unbind-04"></a>

**4. Unbind Storage spell** — Energy storage. Casting cost: 1.081 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Storage spell").First
Modify.Bind(T)
Modify.Unbind(Target=T)
Print(LastResult.Status)
```

<a id="modify-unbind-05"></a>

**5. Unbind Contributor** — Collective casting. Casting cost: 1.221 ME. Expected console: `Success`.

```text
T=Observe.Detect(Name="Contributor").First
Modify.Bind(T)
Modify.Unbind(Target=T)
Print(LastResult.Status)
```

<a id="modify-transferenergy"></a>

## Modify.TransferEnergy

`Modify.TransferEnergy(Target: Entity, Amount: Number, Precision?: Number) → Number`

Transfer from Self with storage and rate limits.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#modify-transferenergy-01), [2](#modify-transferenergy-02), [3](#modify-transferenergy-03), [4](#modify-transferenergy-04), [5](#modify-transferenergy-05) |
| `Amount` | `Number` | Required | ME requested for ordinary transfer; mastery-gated reinforcement uses ME/s and zero withdraws additional reinforcement. | [1](#modify-transferenergy-01), [2](#modify-transferenergy-02), [3](#modify-transferenergy-03), [4](#modify-transferenergy-04), [5](#modify-transferenergy-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#modify-transferenergy-01), [2](#modify-transferenergy-02), [3](#modify-transferenergy-03), [4](#modify-transferenergy-04), [5](#modify-transferenergy-05) |

<a id="modify-transferenergy-01"></a>

**1. Send ME to Aether crystal** — Elemental laboratory. Casting cost: 0.640 ME. Expected console: `2`.

```text
T=Observe.Detect(Name="Aether crystal").First
Print(Modify.TransferEnergy(Target=T,Amount=2,Precision=0.2))
```

<a id="modify-transferenergy-02"></a>

**2. Send ME to Relay** — Energy storage. Casting cost: 0.665 ME. Expected console: `3`.

```text
T=Observe.Detect(Name="Relay").First
Print(Modify.TransferEnergy(Target=T,Amount=3,Precision=0.4))
```

<a id="modify-transferenergy-03"></a>

**3. Send ME to Storage spell** — Energy storage. Casting cost: 0.681 ME. Expected console: `4`.

```text
T=Observe.Detect(Name="Storage spell").First
Print(Modify.TransferEnergy(Target=T,Amount=4,Precision=0.6))
```

<a id="modify-transferenergy-04"></a>

**4. Send ME to Relay** — Collective casting. Casting cost: 0.697 ME. Expected console: `5`.

```text
T=Observe.Detect(Name="Relay").First
Print(Modify.TransferEnergy(Target=T,Amount=5,Precision=0.8))
```

<a id="modify-transferenergy-05"></a>

**5. Send ME to Aether crystal** — Experienced magician. Casting cost: 0.704 ME. Expected console: `6`.

```text
T=Observe.Detect(Name="Aether crystal").First
Print(Modify.TransferEnergy(Target=T,Amount=6,Precision=1))
```

<a id="modify-transferenergy-06"></a>

**6. Mastery-gated reinforcement 1** — Veteran magician. Casting cost: 4.371 ME. Expected console: `0.2`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.2,Precision=0.2))
```

<a id="modify-transferenergy-07"></a>

**7. Mastery-gated reinforcement 2** — Veteran magician. Casting cost: 4.571 ME. Expected console: `0.4`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.4,Precision=0.2))
```

<a id="modify-transferenergy-08"></a>

**8. Mastery-gated reinforcement 3** — Veteran magician. Casting cost: 4.771 ME. Expected console: `0.6`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.6,Precision=0.2))
```

<a id="modify-transferenergy-09"></a>

**9. Mastery-gated reinforcement 4** — Veteran magician. Casting cost: 4.971 ME. Expected console: `0.8`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.8,Precision=0.2))
```

<a id="modify-transferenergy-10"></a>

**10. Mastery-gated reinforcement 5** — Veteran magician. Casting cost: 5.598 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=1,Precision=0.2))
Modify.TransferEnergy(Target=S,Amount=0,Precision=0.2)
```

<a id="spatial-connect"></a>

## Spatial.Connect

`Spatial.Connect(Target: Entity, Destination: Entity, Precision?: Number) → SpatialState`

Connect two distinct anchors. Setup depends on span at casting; the supplier sustains the portal on the world clock.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#spatial-connect-01), [2](#spatial-connect-02), [3](#spatial-connect-03), [4](#spatial-connect-04), [5](#spatial-connect-05) |
| `Destination` | `Entity` | Required | Distinct live destination anchor; required for Connect. | [1](#spatial-connect-01), [2](#spatial-connect-02), [3](#spatial-connect-03), [4](#spatial-connect-04), [5](#spatial-connect-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#spatial-connect-01), [2](#spatial-connect-02), [3](#spatial-connect-03), [4](#spatial-connect-04), [5](#spatial-connect-05) |

<a id="spatial-connect-01"></a>

**1. Portal from Magician** — Elemental laboratory. Casting cost: 2.734 ME. Expected console: `{"tag":"spatial","a":"ENT-001","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Magician").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial.Connect(Target=A,Destination=B,Precision=0.2))
```

<a id="spatial-connect-02"></a>

**2. Portal from Aether crystal** — Elemental laboratory. Casting cost: 2.758 ME. Expected console: `{"tag":"spatial","a":"ENT-002","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Aether crystal").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial.Connect(Target=A,Destination=B,Precision=0.4))
```

<a id="spatial-connect-03"></a>

**3. Portal from Water sample** — Elemental laboratory. Casting cost: 2.880 ME. Expected console: `{"tag":"spatial","a":"ENT-003","b":"ENT-004"}`.

```text
A=Observe.Detect(Name="Water sample").First
B=Observe.Detect(Name="Ground sample").First
Print(Spatial.Connect(Target=A,Destination=B,Precision=0.6))
```

<a id="spatial-connect-04"></a>

**4. Portal from Ground sample** — Elemental laboratory. Casting cost: 2.896 ME. Expected console: `{"tag":"spatial","a":"ENT-004","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Ground sample").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial.Connect(Target=A,Destination=B,Precision=0.8))
```

<a id="spatial-connect-05"></a>

**5. Portal from Relay** — Energy storage. Casting cost: 2.940 ME. Expected console: `{"tag":"spatial","a":"ENT-005","b":"ENT-003"}`.

```text
A=Observe.Detect(Name="Relay").First
B=Observe.Detect(Name="Water sample").First
Print(Spatial.Connect(Target=A,Destination=B,Precision=1))
```

<a id="spatial-compress"></a>

## Spatial.Compress

`Spatial.Compress(Target: Entity, Factor: Number, Precision?: Number) → SpatialState`

Compress the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#spatial-compress-01), [2](#spatial-compress-02), [3](#spatial-compress-03), [4](#spatial-compress-04), [5](#spatial-compress-05) |
| `Factor` | `Number` | Required | Travel scale factor ≥ 1, required for Compress/Expand. 1 releases the scale supply. | [1](#spatial-compress-01), [2](#spatial-compress-02), [3](#spatial-compress-03), [4](#spatial-compress-04), [5](#spatial-compress-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#spatial-compress-01), [2](#spatial-compress-02), [3](#spatial-compress-03), [4](#spatial-compress-04), [5](#spatial-compress-05) |

<a id="spatial-compress-01"></a>

**1. Travel scale for Magician** — Elemental laboratory. Casting cost: 2.300 ME. Expected console: `{"tag":"spatial","target":"ENT-001","scale":0.8333333333333334}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Spatial.Compress(Target=A,Factor=1.2,Precision=0.2))
```

<a id="spatial-compress-02"></a>

**2. Travel scale for Aether crystal** — Elemental laboratory. Casting cost: 2.330 ME. Expected console: `{"tag":"spatial","target":"ENT-002","scale":0.7142857142857143}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Spatial.Compress(Target=A,Factor=1.4,Precision=0.4))
```

<a id="spatial-compress-03"></a>

**3. Travel scale for Water sample** — Elemental laboratory. Casting cost: 2.357 ME. Expected console: `{"tag":"spatial","target":"ENT-003","scale":0.625}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Spatial.Compress(Target=A,Factor=1.6,Precision=0.6))
```

<a id="spatial-compress-04"></a>

**4. Travel scale for Ground sample** — Elemental laboratory. Casting cost: 2.382 ME. Expected console: `{"tag":"spatial","target":"ENT-004","scale":0.5555555555555556}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Spatial.Compress(Target=A,Factor=1.8,Precision=0.8))
```

<a id="spatial-compress-05"></a>

**5. Travel scale for Relay** — Energy storage. Casting cost: 4.486 ME. Expected console: `{"tag":"spatial","target":"ENT-005","scale":0.5}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Spatial.Compress(Target=A,Factor=2,Precision=1))
Spatial.Compress(Target=A,Factor=1,Precision=0.2)
```

<a id="spatial-expand"></a>

## Spatial.Expand

`Spatial.Expand(Target: Entity, Factor: Number, Precision?: Number) → SpatialState`

Expand the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#spatial-expand-01), [2](#spatial-expand-02), [3](#spatial-expand-03), [4](#spatial-expand-04), [5](#spatial-expand-05) |
| `Factor` | `Number` | Required | Travel scale factor ≥ 1, required for Compress/Expand. 1 releases the scale supply. | [1](#spatial-expand-01), [2](#spatial-expand-02), [3](#spatial-expand-03), [4](#spatial-expand-04), [5](#spatial-expand-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#spatial-expand-01), [2](#spatial-expand-02), [3](#spatial-expand-03), [4](#spatial-expand-04), [5](#spatial-expand-05) |

<a id="spatial-expand-01"></a>

**1. Travel scale for Magician** — Elemental laboratory. Casting cost: 2.300 ME. Expected console: `{"tag":"spatial","target":"ENT-001","scale":1.2}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Spatial.Expand(Target=A,Factor=1.2,Precision=0.2))
```

<a id="spatial-expand-02"></a>

**2. Travel scale for Aether crystal** — Elemental laboratory. Casting cost: 2.330 ME. Expected console: `{"tag":"spatial","target":"ENT-002","scale":1.4}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Spatial.Expand(Target=A,Factor=1.4,Precision=0.4))
```

<a id="spatial-expand-03"></a>

**3. Travel scale for Water sample** — Elemental laboratory. Casting cost: 2.357 ME. Expected console: `{"tag":"spatial","target":"ENT-003","scale":1.6}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Spatial.Expand(Target=A,Factor=1.6,Precision=0.6))
```

<a id="spatial-expand-04"></a>

**4. Travel scale for Ground sample** — Elemental laboratory. Casting cost: 2.382 ME. Expected console: `{"tag":"spatial","target":"ENT-004","scale":1.8}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Spatial.Expand(Target=A,Factor=1.8,Precision=0.8))
```

<a id="spatial-expand-05"></a>

**5. Travel scale for Relay** — Energy storage. Casting cost: 4.486 ME. Expected console: `{"tag":"spatial","target":"ENT-005","scale":2}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Spatial.Expand(Target=A,Factor=2,Precision=1))
Spatial.Expand(Target=A,Factor=1,Precision=0.2)
```

<a id="spatial-isolate"></a>

## Spatial.Isolate

`Spatial.Isolate(Target: Entity, Precision?: Number) → SpatialState`

Isolate an anchor from portal travel and supported classical contacts while supplied.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#spatial-isolate-01), [2](#spatial-isolate-02), [3](#spatial-isolate-03), [4](#spatial-isolate-04), [5](#spatial-isolate-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#spatial-isolate-01), [2](#spatial-isolate-02), [3](#spatial-isolate-03), [4](#spatial-isolate-04), [5](#spatial-isolate-05) |

<a id="spatial-isolate-01"></a>

**1. Isolate Magician** — Elemental laboratory. Casting cost: 2.374 ME. Expected console: `{"tag":"spatial","target":"ENT-001","isolated":true}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Spatial.Isolate(Target=A,Precision=0.2))
```

<a id="spatial-isolate-02"></a>

**2. Isolate Aether crystal** — Elemental laboratory. Casting cost: 2.382 ME. Expected console: `{"tag":"spatial","target":"ENT-002","isolated":true}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Spatial.Isolate(Target=A,Precision=0.4))
```

<a id="spatial-isolate-03"></a>

**3. Isolate Water sample** — Elemental laboratory. Casting cost: 2.390 ME. Expected console: `{"tag":"spatial","target":"ENT-003","isolated":true}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Spatial.Isolate(Target=A,Precision=0.6))
```

<a id="spatial-isolate-04"></a>

**4. Isolate Ground sample** — Elemental laboratory. Casting cost: 2.398 ME. Expected console: `{"tag":"spatial","target":"ENT-004","isolated":true}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Spatial.Isolate(Target=A,Precision=0.8))
```

<a id="spatial-isolate-05"></a>

**5. Isolate Relay** — Energy storage. Casting cost: 2.415 ME. Expected console: `{"tag":"spatial","target":"ENT-005","isolated":true}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Spatial.Isolate(Target=A,Precision=1))
```

<a id="temporal-record"></a>

## Temporal.Record

`Temporal.Record(Target: Entity, Precision?: Number) → Record`

Record the entity’s physical state for paid local restoration.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#temporal-record-01), [2](#temporal-record-02), [3](#temporal-record-03), [4](#temporal-record-04), [5](#temporal-record-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-record-01), [2](#temporal-record-02), [3](#temporal-record-03), [4](#temporal-record-04), [5](#temporal-record-05) |

<a id="temporal-record-01"></a>

**1. Record Magician** — Elemental laboratory. Casting cost: 1.844 ME.

```text
Print(Temporal.Record(Target=Observe.Detect(Name="Magician").First,Precision=0.2))
```

<a id="temporal-record-02"></a>

**2. Record Aether crystal** — Elemental laboratory. Casting cost: 2.013 ME.

```text
Print(Temporal.Record(Target=Observe.Detect(Name="Aether crystal").First,Precision=0.4))
```

<a id="temporal-record-03"></a>

**3. Record Water sample** — Elemental laboratory. Casting cost: 2.166 ME.

```text
Print(Temporal.Record(Target=Observe.Detect(Name="Water sample").First,Precision=0.6))
```

<a id="temporal-record-04"></a>

**4. Record Ground sample** — Elemental laboratory. Casting cost: 2.324 ME.

```text
Print(Temporal.Record(Target=Observe.Detect(Name="Ground sample").First,Precision=0.8))
```

<a id="temporal-record-05"></a>

**5. Record Relay** — Energy storage. Casting cost: 2.503 ME.

```text
Print(Temporal.Record(Target=Observe.Detect(Name="Relay").First,Precision=1))
```

<a id="temporal-reverse"></a>

## Temporal.Reverse

`Temporal.Reverse(State: Record, Precision?: Number) → Entity`

Restore the original existing entity’s recorded physical state. Pay for elapsed time, displacement and physical changes.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `State` | `Record` | Required | A Record returned by Temporal.Record in the current activation; its original entity must still exist. | [1](#temporal-reverse-01), [2](#temporal-reverse-02), [3](#temporal-reverse-03), [4](#temporal-reverse-04), [5](#temporal-reverse-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-reverse-01), [2](#temporal-reverse-02), [3](#temporal-reverse-03), [4](#temporal-reverse-04), [5](#temporal-reverse-05) |

<a id="temporal-reverse-01"></a>

**1. Restore after Modify.Move (1)** — Elemental laboratory. Casting cost: 3.493 ME. Expected console: `Success`.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify.Move(W,(0.2,0,0))
Temporal.Reverse(State=R,Precision=0.2)
Print(LastResult.Status)
```

<a id="temporal-reverse-02"></a>

**2. Restore after Modify (2)** — Elemental laboratory. Casting cost: 4.513 ME. Expected console: `Success`.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify(W.Temperature,21)
Temporal.Reverse(State=R,Precision=0.4)
Print(LastResult.Status)
```

<a id="temporal-reverse-03"></a>

**3. Restore after Modify (3)** — Elemental laboratory. Casting cost: 3.479 ME. Expected console: `Success`.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify(W.Velocity,Right*0.5)
Temporal.Reverse(State=R,Precision=0.6)
Print(LastResult.Status)
```

<a id="temporal-reverse-04"></a>

**4. Restore after Modify (4)** — Elemental laboratory. Casting cost: 3.595 ME. Expected console: `Success`.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify(W.Mass,0.9)
Temporal.Reverse(State=R,Precision=0.8)
Print(LastResult.Status)
```

<a id="temporal-reverse-05"></a>

**5. Restore after Modify (5)** — Elemental laboratory. Casting cost: 3.561 ME. Expected console: `Success`.

```text
W=Observe.Detect(Name="Water sample").First
R=Temporal.Record(W)
Modify(W.Angle,10)
Temporal.Reverse(State=R,Precision=1)
Print(LastResult.Status)
```

<a id="temporal-freeze"></a>

## Temporal.Freeze

`Temporal.Freeze(Target: Entity, Precision?: Number) → TemporalState`

Set local time rate to zero while supplied. World-clock upkeep continues.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#temporal-freeze-01), [2](#temporal-freeze-02), [3](#temporal-freeze-03), [4](#temporal-freeze-04), [5](#temporal-freeze-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-freeze-01), [2](#temporal-freeze-02), [3](#temporal-freeze-03), [4](#temporal-freeze-04), [5](#temporal-freeze-05) |

<a id="temporal-freeze-01"></a>

**1. Freeze Magician** — Elemental laboratory. Casting cost: 1.724 ME. Expected console: `{"tag":"temporal","target":"ENT-001","rate":0}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Temporal.Freeze(Target=A,Precision=0.2))
```

<a id="temporal-freeze-02"></a>

**2. Freeze Aether crystal** — Elemental laboratory. Casting cost: 1.732 ME. Expected console: `{"tag":"temporal","target":"ENT-002","rate":0}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Temporal.Freeze(Target=A,Precision=0.4))
```

<a id="temporal-freeze-03"></a>

**3. Freeze Water sample** — Elemental laboratory. Casting cost: 1.740 ME. Expected console: `{"tag":"temporal","target":"ENT-003","rate":0}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Temporal.Freeze(Target=A,Precision=0.6))
```

<a id="temporal-freeze-04"></a>

**4. Freeze Ground sample** — Elemental laboratory. Casting cost: 1.748 ME. Expected console: `{"tag":"temporal","target":"ENT-004","rate":0}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Temporal.Freeze(Target=A,Precision=0.8))
```

<a id="temporal-freeze-05"></a>

**5. Freeze Relay** — Energy storage. Casting cost: 1.765 ME. Expected console: `{"tag":"temporal","target":"ENT-005","rate":0}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Temporal.Freeze(Target=A,Precision=1))
```

<a id="temporal-accelerate"></a>

## Temporal.Accelerate

`Temporal.Accelerate(Target: Entity, Rate: Number, Precision?: Number) → TemporalState`

Set supplied local time rate to at least 1. Rate 1 ends time supply; recovery is capped at normal time.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#temporal-accelerate-01), [2](#temporal-accelerate-02), [3](#temporal-accelerate-03), [4](#temporal-accelerate-04), [5](#temporal-accelerate-05) |
| `Rate` | `Number` | Required | Local time multiplier: Accelerate ≥ 1, Decelerate 0–1; both require Rate. Freeze sets 0 without Rate. 1 releases the time supply. | [1](#temporal-accelerate-01), [2](#temporal-accelerate-02), [3](#temporal-accelerate-03), [4](#temporal-accelerate-04), [5](#temporal-accelerate-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-accelerate-01), [2](#temporal-accelerate-02), [3](#temporal-accelerate-03), [4](#temporal-accelerate-04), [5](#temporal-accelerate-05) |

<a id="temporal-accelerate-01"></a>

**1. Local rate for Magician** — Elemental laboratory. Casting cost: 1.564 ME. Expected console: `{"tag":"temporal","target":"ENT-001","rate":1.2}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Temporal.Accelerate(Target=A,Rate=1.2,Precision=0.2))
```

<a id="temporal-accelerate-02"></a>

**2. Local rate for Aether crystal** — Elemental laboratory. Casting cost: 1.612 ME. Expected console: `{"tag":"temporal","target":"ENT-002","rate":1.4}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Temporal.Accelerate(Target=A,Rate=1.4,Precision=0.4))
```

<a id="temporal-accelerate-03"></a>

**3. Local rate for Water sample** — Elemental laboratory. Casting cost: 1.660 ME. Expected console: `{"tag":"temporal","target":"ENT-003","rate":1.6}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Temporal.Accelerate(Target=A,Rate=1.6,Precision=0.6))
```

<a id="temporal-accelerate-04"></a>

**4. Local rate for Ground sample** — Elemental laboratory. Casting cost: 1.708 ME. Expected console: `{"tag":"temporal","target":"ENT-004","rate":1.8}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Temporal.Accelerate(Target=A,Rate=1.8,Precision=0.8))
```

<a id="temporal-accelerate-05"></a>

**5. Local rate for Relay** — Energy storage. Casting cost: 3.086 ME. Expected console: `{"tag":"temporal","target":"ENT-005","rate":2}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Temporal.Accelerate(Target=A,Rate=2,Precision=1))
Temporal.Accelerate(Target=A,Rate=1,Precision=0.2)
```

<a id="temporal-decelerate"></a>

## Temporal.Decelerate

`Temporal.Decelerate(Target: Entity, Rate: Number, Precision?: Number) → TemporalState`

Set supplied local time rate between 0 and 1. Rate 1 ends time supply.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Target` | `Entity` | Required | Live entity reference; requirements depend on the operation. | [1](#temporal-decelerate-01), [2](#temporal-decelerate-02), [3](#temporal-decelerate-03), [4](#temporal-decelerate-04), [5](#temporal-decelerate-05) |
| `Rate` | `Number` | Required | Local time multiplier: Accelerate ≥ 1, Decelerate 0–1; both require Rate. Freeze sets 0 without Rate. 1 releases the time supply. | [1](#temporal-decelerate-01), [2](#temporal-decelerate-02), [3](#temporal-decelerate-03), [4](#temporal-decelerate-04), [5](#temporal-decelerate-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#temporal-decelerate-01), [2](#temporal-decelerate-02), [3](#temporal-decelerate-03), [4](#temporal-decelerate-04), [5](#temporal-decelerate-05) |

<a id="temporal-decelerate-01"></a>

**1. Local rate for Magician** — Elemental laboratory. Casting cost: 1.564 ME. Expected console: `{"tag":"temporal","target":"ENT-001","rate":0.8}`.

```text
A=Observe.Detect(Name="Magician").First
Print(Temporal.Decelerate(Target=A,Rate=0.8,Precision=0.2))
```

<a id="temporal-decelerate-02"></a>

**2. Local rate for Aether crystal** — Elemental laboratory. Casting cost: 1.612 ME. Expected console: `{"tag":"temporal","target":"ENT-002","rate":0.6}`.

```text
A=Observe.Detect(Name="Aether crystal").First
Print(Temporal.Decelerate(Target=A,Rate=0.6,Precision=0.4))
```

<a id="temporal-decelerate-03"></a>

**3. Local rate for Water sample** — Elemental laboratory. Casting cost: 1.660 ME. Expected console: `{"tag":"temporal","target":"ENT-003","rate":0.4}`.

```text
A=Observe.Detect(Name="Water sample").First
Print(Temporal.Decelerate(Target=A,Rate=0.4,Precision=0.6))
```

<a id="temporal-decelerate-04"></a>

**4. Local rate for Ground sample** — Elemental laboratory. Casting cost: 1.708 ME. Expected console: `{"tag":"temporal","target":"ENT-004","rate":0.19999999999999996}`.

```text
A=Observe.Detect(Name="Ground sample").First
Print(Temporal.Decelerate(Target=A,Rate=0.19999999999999996,Precision=0.8))
```

<a id="temporal-decelerate-05"></a>

**5. Local rate for Relay** — Energy storage. Casting cost: 3.086 ME. Expected console: `{"tag":"temporal","target":"ENT-005","rate":0}`.

```text
A=Observe.Detect(Name="Relay").First
Print(Temporal.Decelerate(Target=A,Rate=0,Precision=1))
Temporal.Decelerate(Target=A,Rate=1,Precision=0.2)
```

<a id="print"></a>

## Print

`Print(Value: Printable) → Void`

Print an ordinary value in the console.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Value` | `Printable` | Required | A printable evaluated value, e.g. number, string, vector or list. | [1](#print-01), [2](#print-02), [3](#print-03), [4](#print-04), [5](#print-05) |

<a id="print-01"></a>

**1. Print value type 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `42`.

```text
Print(Value=42)
```

<a id="print-02"></a>

**2. Print value type 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `Hello, magician`.

```text
Print(Value="Hello, magician")
```

<a id="print-03"></a>

**3. Print value type 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `true`.

```text
Print(Value=true)
```

<a id="print-04"></a>

**4. Print value type 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `(1, 2, 3)`.

```text
Print(Value=(1,2,3))
```

<a id="print-05"></a>

**5. Print value type 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `[1, 3, 5]`.

```text
Print(Value=[1,3,5])
```

<a id="observe-search"></a>

## Observe.Search

`Observe.Search(Name?: String, Radius?: Number, Identity?: String, Precision?: Number) → List:Entity`

Search the world by name and optional distance.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Name` | `String` | Optional | Exact case-sensitive string name; Create assigns a display name, detection filters, blueprint/material lookup requires known name. | [1](#observe-search-01), [2](#observe-search-02), [3](#observe-search-03), [4](#observe-search-04), [5](#observe-search-05) |
| `Radius` | `Number` | Optional | Maximum search distance from Self (m); omitted searches all entities. | [1](#observe-search-01), [2](#observe-search-02), [3](#observe-search-03), [4](#observe-search-04), [5](#observe-search-05) |
| `Identity` | `String` | Optional | Stable exact entity ID filter (e.g. ENT-003), distinct from display name. | [1](#observe-search-01), [2](#observe-search-02), [3](#observe-search-03), [4](#observe-search-04), [5](#observe-search-05) |
| `Precision` | `Number` | Optional | Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result. | [1](#observe-search-01), [2](#observe-search-02), [3](#observe-search-03), [4](#observe-search-04), [5](#observe-search-05) |

<a id="observe-search-01"></a>

**1. Locate Magician** — Elemental laboratory. Casting cost: 0.253 ME. Expected console: `[ENT-001]`.

```text
Print(Observe.Search(Name="Magician",Radius=10,Identity="ENT-001",Precision=0.2))
```

<a id="observe-search-02"></a>

**2. Locate Aether crystal** — Elemental laboratory. Casting cost: 0.285 ME. Expected console: `[ENT-002]`.

```text
Print(Observe.Search(Name="Aether crystal",Radius=10,Identity="ENT-002",Precision=0.4))
```

<a id="observe-search-03"></a>

**3. Locate Water sample** — Elemental laboratory. Casting cost: 0.317 ME. Expected console: `[ENT-003]`.

```text
Print(Observe.Search(Name="Water sample",Radius=10,Identity="ENT-003",Precision=0.6))
```

<a id="observe-search-04"></a>

**4. Locate Ground sample** — Elemental laboratory. Casting cost: 0.349 ME. Expected console: `[ENT-004]`.

```text
Print(Observe.Search(Name="Ground sample",Radius=10,Identity="ENT-004",Precision=0.8))
```

<a id="observe-search-05"></a>

**5. Locate Relay** — Energy storage. Casting cost: 0.473 ME. Expected console: `[ENT-005]`.

```text
Print(Observe.Search(Name="Relay",Radius=10,Identity="ENT-005",Precision=1))
```

<a id="sphere"></a>

## Sphere

`Sphere(Radius: Number) → Geometry`

Construct Sphere geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Radius` | `Number` | Required | Metres. Positive geometry radius (Create/constructors), or nonnegative search radius around Self (Detect/Search). | [1](#sphere-01), [2](#sphere-02), [3](#sphere-03), [4](#sphere-04), [5](#sphere-05) |

<a id="sphere-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.1}}`.

```text
Print(Sphere(Radius=0.1))
```

<a id="sphere-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.2}}`.

```text
Print(Sphere(Radius=0.2))
```

<a id="sphere-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.3}}`.

```text
Print(Sphere(Radius=0.3))
```

<a id="sphere-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.4}}`.

```text
Print(Sphere(Radius=0.4))
```

<a id="sphere-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Sphere","dims":{"Radius":0.5}}`.

```text
Print(Sphere(Radius=0.5))
```

<a id="cube"></a>

## Cube

`Cube(Length: Number) → Geometry`

Construct Cube geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Length` | `Number` | Required | Positive length in metres. | [1](#cube-01), [2](#cube-02), [3](#cube-03), [4](#cube-04), [5](#cube-05) |

<a id="cube-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.1}}`.

```text
Print(Cube(Length=0.1))
```

<a id="cube-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.2}}`.

```text
Print(Cube(Length=0.2))
```

<a id="cube-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.3}}`.

```text
Print(Cube(Length=0.3))
```

<a id="cube-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.4}}`.

```text
Print(Cube(Length=0.4))
```

<a id="cube-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cube","dims":{"Length":0.5}}`.

```text
Print(Cube(Length=0.5))
```

<a id="cuboid"></a>

## Cuboid

`Cuboid(Length: Number, Width: Number, Height: Number) → Geometry`

Construct Cuboid geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Length` | `Number` | Required | Positive length in metres. | [1](#cuboid-01), [2](#cuboid-02), [3](#cuboid-03), [4](#cuboid-04), [5](#cuboid-05) |
| `Width` | `Number` | Required | Positive width in metres. | [1](#cuboid-01), [2](#cuboid-02), [3](#cuboid-03), [4](#cuboid-04), [5](#cuboid-05) |
| `Height` | `Number` | Required | Positive height in metres. | [1](#cuboid-01), [2](#cuboid-02), [3](#cuboid-03), [4](#cuboid-04), [5](#cuboid-05) |

<a id="cuboid-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.1,"Width":0.2,"Height":0.3}}`.

```text
Print(Cuboid(Length=0.1,Width=0.2,Height=0.3))
```

<a id="cuboid-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.2,"Width":0.3,"Height":0.4}}`.

```text
Print(Cuboid(Length=0.2,Width=0.3,Height=0.4))
```

<a id="cuboid-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.3,"Width":0.4,"Height":0.5}}`.

```text
Print(Cuboid(Length=0.3,Width=0.4,Height=0.5))
```

<a id="cuboid-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.4,"Width":0.5,"Height":0.6}}`.

```text
Print(Cuboid(Length=0.4,Width=0.5,Height=0.6))
```

<a id="cuboid-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cuboid","dims":{"Length":0.5,"Width":0.6,"Height":0.7}}`.

```text
Print(Cuboid(Length=0.5,Width=0.6,Height=0.7))
```

<a id="cylinder"></a>

## Cylinder

`Cylinder(Radius: Number, Height: Number) → Geometry`

Construct Cylinder geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Radius` | `Number` | Required | Metres. Positive geometry radius (Create/constructors), or nonnegative search radius around Self (Detect/Search). | [1](#cylinder-01), [2](#cylinder-02), [3](#cylinder-03), [4](#cylinder-04), [5](#cylinder-05) |
| `Height` | `Number` | Required | Positive height in metres. | [1](#cylinder-01), [2](#cylinder-02), [3](#cylinder-03), [4](#cylinder-04), [5](#cylinder-05) |

<a id="cylinder-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.1,"Height":1}}`.

```text
Print(Cylinder(Radius=0.1,Height=1))
```

<a id="cylinder-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.2,"Height":2}}`.

```text
Print(Cylinder(Radius=0.2,Height=2))
```

<a id="cylinder-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.3,"Height":3}}`.

```text
Print(Cylinder(Radius=0.3,Height=3))
```

<a id="cylinder-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.4,"Height":4}}`.

```text
Print(Cylinder(Radius=0.4,Height=4))
```

<a id="cylinder-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cylinder","dims":{"Radius":0.5,"Height":5}}`.

```text
Print(Cylinder(Radius=0.5,Height=5))
```

<a id="cone"></a>

## Cone

`Cone(Radius: Number, Height: Number) → Geometry`

Construct Cone geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Radius` | `Number` | Required | Metres. Positive geometry radius (Create/constructors), or nonnegative search radius around Self (Detect/Search). | [1](#cone-01), [2](#cone-02), [3](#cone-03), [4](#cone-04), [5](#cone-05) |
| `Height` | `Number` | Required | Positive height in metres. | [1](#cone-01), [2](#cone-02), [3](#cone-03), [4](#cone-04), [5](#cone-05) |

<a id="cone-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.1,"Height":1}}`.

```text
Print(Cone(Radius=0.1,Height=1))
```

<a id="cone-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.2,"Height":2}}`.

```text
Print(Cone(Radius=0.2,Height=2))
```

<a id="cone-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.3,"Height":3}}`.

```text
Print(Cone(Radius=0.3,Height=3))
```

<a id="cone-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.4,"Height":4}}`.

```text
Print(Cone(Radius=0.4,Height=4))
```

<a id="cone-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Cone","dims":{"Radius":0.5,"Height":5}}`.

```text
Print(Cone(Radius=0.5,Height=5))
```

<a id="plane"></a>

## Plane

`Plane(Length: Number, Width: Number) → Geometry`

Construct Plane geometry in metres.

| Parameter | Type | Required? | Meaning and constraints | Five examples |
|---|---|---|---|---|
| `Length` | `Number` | Required | Positive length in metres. | [1](#plane-01), [2](#plane-02), [3](#plane-03), [4](#plane-04), [5](#plane-05) |
| `Width` | `Number` | Required | Positive width in metres. | [1](#plane-01), [2](#plane-02), [3](#plane-03), [4](#plane-04), [5](#plane-05) |

<a id="plane-01"></a>

**1. Geometry 1** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":1,"Width":0.1}}`.

```text
Print(Plane(Length=1,Width=0.1))
```

<a id="plane-02"></a>

**2. Geometry 2** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":2,"Width":0.2}}`.

```text
Print(Plane(Length=2,Width=0.2))
```

<a id="plane-03"></a>

**3. Geometry 3** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":3,"Width":0.3}}`.

```text
Print(Plane(Length=3,Width=0.3))
```

<a id="plane-04"></a>

**4. Geometry 4** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":4,"Width":0.4}}`.

```text
Print(Plane(Length=4,Width=0.4))
```

<a id="plane-05"></a>

**5. Geometry 5** — Elemental laboratory. Casting cost: 0.000 ME. Expected console: `{"tag":"geometry","shape":"Plane","dims":{"Length":5,"Width":0.5}}`.

```text
Print(Plane(Length=5,Width=0.5))
```

## Bundled module: heat

`import "thermal"` makes `heat(target: Entity, degrees: Number): Number` available. It sets absolute temperature through Modify, at its normal cost, and returns the new temperature.

| Parameter | Type | Meaning | Five examples |
|---|---|---|---|
| target | Entity | Existing body to condition | [1](#heat-1), [2](#heat-2), [3](#heat-3), [4](#heat-4), [5](#heat-5) |
| degrees | Number | Target temperature in °C within the material/profile bounds | [1](#heat-1), [2](#heat-2), [3](#heat-3), [4](#heat-4), [5](#heat-5) |

<a id="heat-1"></a>

**1. Set temperature to 25 °C** — Elemental laboratory. Casting cost: 4.836 ME.

```text
import "thermal"
W=Observe.Detect(Name="Water sample").First
Print(heat(target=W,degrees=25))
```

<a id="heat-2"></a>

**2. Set temperature to 30 °C** — Elemental laboratory. Casting cost: 4.476 ME.

```text
import "thermal"
G=Observe.Detect(Name="Ground sample").First
Print(heat(target=G,degrees=30))
```

<a id="heat-3"></a>

**3. Set temperature to 60 °C** — Elemental laboratory. Casting cost: 5.442 ME.

```text
import "thermal"
X=Create(Water,Mass=0.1)
Print(heat(target=X,degrees=60))
```

<a id="heat-4"></a>

**4. Set temperature to -5 °C** — Elemental laboratory. Casting cost: 4.277 ME.

```text
import "thermal"
X=Create(Water,Mass=0.1)
Print(heat(target=X,degrees=-5))
```

<a id="heat-5"></a>

**5. Set temperature to 40 °C** — Elemental laboratory. Casting cost: 2.232 ME.

```text
import "thermal"
X=Create(Air,Mass=0.05)
Print(heat(target=X,degrees=40))
```


## Programming patterns

Each block uses a fresh Elemental laboratory. The stop example deliberately ends the activation.

**Variables, operators and vectors**

```text
const speed=2
let v=Right*speed
v=v+Up
Print(v)
Print((3+4)*2/7)
Print(!false && true)
```

**Functions and conditional return**

```text
fn limit(n:Number):Number {
  if n>10 { return 10 } else { return n }
}
Print(limit(n=14))
Print(limit(3))
```

**Lists, filters and read-only loop variables**

```text
items=Observe.Detect()
masses=[Observe(e.Mass) for e in items]
heavy=[m for m in masses if m>=1]
for kg in heavy { Print(kg) }
if Count(heavy)>0 { Print(heavy[0]) }
```

**Bounded while loop**

```text
let i=0
while i<5 {
  Print(i)
  i=i+1
}
```

**Catch an absent search result**

```text
try {
  X=Observe.Search(Name="Missing").First
  Print(Observe(X.Identity))
} catch message {
  Print(message)
}
Print("continuing")
```

**Inspect the previous result**

```text
X=Create(Water,Mass=0.1)
const result=LastResult
Print(result.Status)
Print(result.Progress)
Print(result.Value)
Print(Observe(X.Mass))
```

**Voluntary stop**

```text
Print("before stop")
stop
Print("unreachable")
```
