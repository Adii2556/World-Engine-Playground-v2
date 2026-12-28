export const materials = ['Water', 'Fire', 'Ground', 'Air', 'Energy']
export const directions: Record<string, number[]> = {
  Forward: [0, 1, 0],
  Backward: [0, -1, 0],
  Right: [1, 0, 0],
  Left: [-1, 0, 0],
  Up: [0, 0, 1],
  Down: [0, 0, -1],
}
export const fields: Record<string, string> = {
  Name: 'String',
  Identity: 'String',
  Position: 'Vector',
  Direction: 'Vector',
  Velocity: 'Vector',
  Acceleration: 'Vector',
  Temperature: 'Number',
  Mass: 'Number',
  Material: 'String',
  Condition: 'Number',
  Geometry: 'Geometry',
  Angle: 'Number',
  TimeRate: 'Number',
  Density: 'Number',
  Pressure: 'Number',
  Resistance: 'Number',
  Speed: 'Number',
  Quantity: 'Number',
  Distance: 'Number',
  Radius: 'Number',
  Diameter: 'Number',
  Length: 'Number',
  Width: 'Number',
  Height: 'Number',
  Area: 'Number',
  Volume: 'Number',
}
export const energyFields = [
  'Current',
  'Maximum',
  'Available',
  'Replenishment',
  'Output',
  'VitalReserve',
  'Input',
  'Efficiency',
  'Stability',
]
export const writable = new Set([
  'Name',
  'Mass',
  'Quantity',
  'Position',
  'Direction',
  'Velocity',
  'Acceleration',
  'Temperature',
  'Condition',
  'Geometry',
  'Angle',
  'Pressure',
  'Density',
  'Resistance',
])
export type Param = { name: string; type: string; optional: boolean }
export type Signature = { params: Param[]; result: string; doc: string }
const sig = (spec: string, result: string, doc: string): Signature => ({
  params: spec
    ? spec.split(' ').map((s) => {
        const separator = s.indexOf(':')
        const name = s.slice(0, separator), type = s.slice(separator + 1)
        return {
          name: name.replace('?', ''),
          optional: name.includes('?'),
          type,
        }
      })
    : [],
  result,
  doc,
})
const createArgs =
  'Source:Source Quantity?:Number Mass?:Number Name?:String Position?:Vector Geometry?:Geometry Radius?:Number Diameter?:Number Temperature?:Number Velocity?:Vector Acceleration?:Vector Speed?:Number Direction?:Vector Density?:Number Pressure?:Number Angle?:Number Precision?:Number Duration?:Number RawMaterials?:List:Entity'
export const helpers: Record<string, Signature> = {
  Abs: sig('Value:Number', 'Number', 'Absolute value.'),
  Min: sig('A:Number B:Number', 'Number', 'Smaller of two numbers.'),
  Max: sig('A:Number B:Number', 'Number', 'Larger of two numbers.'),
  Ceil: sig('Value:Number', 'Number', 'Round toward positive infinity.'),
  Floor: sig('Value:Number', 'Number', 'Round toward negative infinity.'),
  Round: sig('Value:Number', 'Number', 'Round to nearest integer, ties toward positive infinity.'),
  Sqrt: sig('Value:Number', 'Number', 'Square root of a nonnegative number.'),
  Pow: sig('Base:Number Exponent:Number', 'Number', 'Finite real power.'),
  Clamp: sig('Value:Number Low:Number High:Number', 'Number', 'Limit a number to an inclusive interval.'),
  Len: sig('Items:List', 'Number', 'Number of items in a list.'),
  Count: sig('Items:List', 'Number', 'Number of items in a list.'),
  First: sig('Items:List', 'Element', 'First item of a nonempty list.'),
  Last: sig('Items:List', 'Element', 'Last item of a nonempty list.'),
}
export const signatures: Record<string, Signature> = {
  ...helpers,
  Spatial: sig(
    'Region:Entity Transformation:String Factor?:Number Destination?:Entity Precision?:Number',
    'SpatialState',
    'Apply a supplied spatial transformation to an anchor. Connect uses Destination; Compress and Expand use Factor.',
  ),
  Temporal: sig(
    'Target:Entity Transformation:String Rate?:Number Precision?:Number',
    'TemporalState',
    'Apply a supplied local time transformation. Accelerate and Decelerate use Rate; Freeze uses zero.',
  ),
  Observe: sig(
    'Property:Property Precision?:Number',
    'Observed',
    'Read a live property and pay observation cost.',
  ),
  Create: sig(
    createArgs,
    'Entity',
    'Create from a material or blueprint. Supply RawMaterials to reconstruct permanent matter from compatible stock.',
  ),
  Destroy: sig('Target:Entity Precision?:Number', 'Void', 'Remove an entity from the world.'),
  Modify: sig(
    'Property:Property Value:Matched Precision?:Number',
    'Matched',
    'Write a compatible value to a property address.',
  ),
  'Observe.Detect': sig(
    'Name?:String Radius?:Number Identity?:String Precision?:Number',
    'List:Entity',
    'Find matching entities within a radius around Self.',
  ),
  'Observe.Blueprint': sig(
    'Name:String',
    'Blueprint',
    'Retrieve an imported, named physical blueprint.',
  ),
  'Observe.Scan': sig(
    'Target:Entity Precision?:Number',
    'Blueprint',
    'Capture copyable physical properties.',
  ),
  'Observe.Identify': sig(
    'Target:Entity Precision?:Number',
    'String',
    'Identify an existing entity.',
  ),
  'Modify.ApplyForce': sig(
    'Target:Entity Force:Vector Duration:Number Precision?:Number',
    'Entity',
    'Apply an impulse in N·s to a positive mass. Velocity changes by force × seconds / kg.',
  ),
  'Modify.ApplyLoad': sig(
    'Target:Entity Force:Number Mode:String Axis?:String LeverArm?:Number ContactArea?:Number Precision?:Number',
    'Number', 'Apply one supported load in newtons to a solid specimen and return its remaining condition.',
  ),
  'Modify.Incorporate': sig(
    'Target:Entity Source:Entity Mode:String Mass?:Number Precision?:Number',
    'Number', 'Cross a biological boundary with raw matter and return the permanently retained kilograms.',
  ),
  'Observe.Material': sig('Name:String', 'Material', 'Look up a known material definition by name.'),
  'Modify.ReleaseStabilization': sig('Target:Entity', 'Void', 'Withdraw your stabilization from a temporary object or your addition to world matter.'),
  'Modify.Move': sig(
    'Target:Entity Offset:Vector Precision?:Number',
    'Entity',
    'Translate an entity by a world-space offset.',
  ),
  'Modify.Rotate': sig(
    'Target:Entity Angle:Number Precision?:Number',
    'Entity',
    'Rotate around the vertical axis in degrees.',
  ),
  'Modify.Transform': sig(
    'Target:Entity Geometry:Geometry Precision?:Number',
    'Entity',
    'Replace geometry while preserving identity.',
  ),
  'Modify.ReassignExecutor': sig(
    'Target:Entity',
    'Entity',
    'Hand this activation to another compatible executor. Existing supply obligations retain their suppliers.',
  ),
  'Modify.Bind': sig(
    'Target:Entity',
    'Entity',
    'Prevent the target executor from voluntarily withdrawing.',
  ),
  'Modify.Unbind': sig(
    'Target:Entity',
    'Entity',
    'Remove the withdrawal binding.',
  ),
  'Modify.TransferEnergy': sig(
    'Target:Entity Amount:Number Precision?:Number',
    'Number',
    'Transfer from Self with storage and rate limits.',
  ),
  'Spatial.Connect': sig(
    'Target:Entity Destination:Entity Precision?:Number',
    'SpatialState',
    'Connect two distinct anchors. Setup depends on span at casting; the supplier sustains the portal on the world clock.',
  ),
  'Spatial.Compress': sig(
    'Target:Entity Factor:Number Precision?:Number',
    'SpatialState',
    'Compress the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply.',
  ),
  'Spatial.Expand': sig(
    'Target:Entity Factor:Number Precision?:Number',
    'SpatialState',
    'Expand the anchor’s travel by Factor (at least 1). A factor of 1 ends its scale supply.',
  ),
  'Spatial.Isolate': sig(
    'Target:Entity Precision?:Number',
    'SpatialState',
    'Isolate an anchor from portal travel and supported classical contacts while supplied.',
  ),
  'Temporal.Record': sig(
    'Target:Entity Precision?:Number',
    'Record',
    'Record the entity’s physical state for paid local restoration.',
  ),
  'Temporal.Reverse': sig(
    'State:Record Precision?:Number',
    'Entity',
    'Restore the original existing entity’s recorded physical state. Pay for elapsed time, displacement and physical changes.',
  ),
  'Temporal.Freeze': sig(
    'Target:Entity Precision?:Number',
    'TemporalState',
    'Set local time rate to zero while supplied. World-clock upkeep continues.',
  ),
  'Temporal.Accelerate': sig(
    'Target:Entity Rate:Number Precision?:Number',
    'TemporalState',
    'Set supplied local time rate to at least 1. Rate 1 ends time supply; recovery is capped at normal time.',
  ),
  'Temporal.Decelerate': sig(
    'Target:Entity Rate:Number Precision?:Number',
    'TemporalState',
    'Set supplied local time rate between 0 and 1. Rate 1 ends time supply.',
  ),
  Print: sig(
    'Value:Printable',
    'Void',
    'Print an ordinary value in the console.',
  ),
}
signatures['Observe.Search'] = {
  ...signatures['Observe.Detect'],
  doc: 'Search the world by name and optional distance.',
}
for (const [name, params] of Object.entries({
  Sphere: 'Radius:Number',
  Cube: 'Length:Number',
  Cuboid: 'Length:Number Width:Number Height:Number',
  Cylinder: 'Radius:Number Height:Number',
  Cone: 'Radius:Number Height:Number',
  Plane: 'Length:Number Width:Number',
}))
  signatures[name] = sig(
    params,
    'Geometry',
    'Construct ' + name + ' geometry in metres.',
  )
export const units: Record<string, string> = {
  Quantity: '× 100 g',
  Mass: 'kg',
  Position: 'm',
  Distance: 'm',
  Length: 'm',
  Width: 'm',
  Height: 'm',
  Radius: 'm',
  Diameter: 'm',
  Temperature: '°C',
  Speed: 'm/s',
  Force: 'N',
  Velocity: 'm/s',
  Acceleration: 'm/s²',
  Duration: 's',
  Angle: '°',
  Area: 'm²',
  Volume: 'm³',
  Pressure: 'Pa',
  Density: 'kg/m³',
  Energy: 'ME',
  TimeRate: '×',
}
export const nativeTypes = [
  'Number',
  'String',
  'Bool',
  'Vector',
  'Entity',
  'Material',
  'Blueprint',
  'Geometry',
  'Record',
  'Void',
  'SpatialState',
  'TemporalState',
]
export function bindArguments(
  params: Param[],
  names: (string | undefined)[],
): string[] {
  const used = new Set<string>()
  const keys = names.map((name, i) => {
    const key = name ?? params[i]?.name
    if (!key || !params.some((p) => p.name === key))
      throw Error('Unknown or excess argument ' + (key ?? i + 1) + '.')
    if (used.has(key)) throw Error('Argument ' + key + ' was supplied twice.')
    used.add(key)
    return key
  })
  const missing = params.find((p) => !p.optional && !used.has(p.name))
  if (missing) throw Error('Missing required argument ' + missing.name + '.')
  return keys
}
