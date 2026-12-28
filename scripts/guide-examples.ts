import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { compile } from '../src/language/compiler'
import { bindArguments, signatures } from '../src/language/catalog'
import { Machine } from '../src/engine/runtime'
import { defaultSettings } from '../src/engine/costs'
import { scenario, scenarioNames } from '../src/scenarios/library'
import { add, physical } from '../src/world/model'
import { validateWorld } from '../src/playground/storage'

type Example = { title: string; source: string; scene: number | 'guide'; executor?: string; developerOnly?: boolean }
const examples: Record<string, Example[]> = {}
const quote = JSON.stringify
const lines = (...source: string[]) => source.join('\n')
const find = (name: string) => `Observe.Detect(Name=${quote(name)}).First`
const water = `W=${find('Water sample')}`
const ground = `G=${find('Ground sample')}`
const crystal = `C=${find('Aether crystal')}`
const five = [1, 2, 3, 4, 5]
const p = (i: number) => i / 5
function example(operation: string, title: string, source: string, scene: Example['scene'] = 1, executor?: string, developerOnly = false) {
  (examples[operation] ??= []).push({ title, source, scene, executor, developerOnly })
}
function printed(operation: string, argumentsList: string[]) {
  argumentsList.forEach((args, i) => example(operation, `Calculation ${i + 1}`, `Print(${operation}(${args}))`))
}
const unary: Record<string, number[]> = {
  Abs: [-7, 0, 4, -0.25, -100],
  Ceil: [1.2, -1.2, 0, 4.01, 7],
  Floor: [1.9, -1.2, 0, 4.99, 7],
  Round: [1.4, 1.5, -1.5, 0, 2.75],
  Sqrt: [0, 1, 4, 2, 144],
}
for (const [op, values] of Object.entries(unary)) printed(op, values.map(n => `Value=${n}`))
for (const op of ['Min', 'Max']) printed(op, [[2, 8], [-5, -1], [0, 0], [1.2, 0.9], [9, -3]].map(([a,b]) => `A=${a},B=${b}`))
printed('Pow', [[2, 3], [9, 0.5], [10, -2], [-2, 4], [5, 0]].map(([a,b]) => `Base=${a},Exponent=${b}`))
printed('Clamp', [[-3,0,1], [2,0,1], [0.3,0,1], [20,10,30], [-4,-5,-2]].map(([v,l,h]) => `Value=${v},Low=${l},High=${h}`))
for (const op of ['Len', 'Count', 'First', 'Last']) printed(op,
  ['[3,1,7]', '["Fire","Water"]', '[true,false]', '[0]', '[x*2 for x in [1,2,3]]'].map(list => `Items=${list}`))
for (const i of five) {
  printedGeometry(i)
  example('Create', `Measured quantity, radius and velocity ${i}`,
    `X=Create(Source=Water,Quantity=${i},Radius=0.0${i+2},Name="Droplet ${i}",Position=(0,${i},0),Temperature=${19+i},Velocity=(0,0.${i},0),Acceleration=(0,0,0),Direction=Forward,Pressure=${101000+i*100},Angle=${i*10},Precision=${p(i)},Duration=${i})\nPrint(Observe(X.Mass))`)
  example('Create', `Mass, diameter and speed ${i}`,
    `X=Create(Source=Ground,Mass=0.${i},Diameter=0.${i+1},Speed=0.${i},Direction=Right,Precision=${p(i)})\nPrint(Observe(X.Velocity))`)
  const geometry = ['Cube(0.05)', 'Sphere(0.04)', 'Cuboid(0.04,0.05,0.06)', 'Cylinder(0.03,0.05)', 'Cone(0.03,0.08)'][i-1]
  example('Create', `Reconstruct permanent Water using ${geometry}`,
    lines(water, `X=Create(Source=Water,Geometry=${geometry},Density=1000,RawMaterials=[W],Name="Reconstructed water")`, 'Print(Observe(X.Mass))'))
}
function printedGeometry(i: number) {
  for (const [op, args] of Object.entries({
    Sphere: `Radius=0.${i}`, Cube: `Length=0.${i}`,
    Cuboid: `Length=0.${i},Width=0.${i+1},Height=0.${i+2}`,
    Cylinder: `Radius=0.${i},Height=${i}`, Cone: `Radius=0.${i},Height=${i}`,
    Plane: `Length=${i},Width=0.${i}`,
  })) example(op, `Geometry ${i}`, `Print(${op}(${args}))`)
}
example('Create', 'A small fire projection', 'X=Create(Source=Fire,Radius=0.1,Temperature=600)\nPrint(Observe(X.Geometry))')
example('Create', 'Air', 'X=Create(Source=Air,Mass=0.05)\nPrint(Observe(X.Mass))')
example('Create', 'Energy projection on a plane', 'X=Create(Source=Energy,Geometry=Plane(0.1,0.2))\nPrint(Observe(X.Geometry))')
example('Create', 'Copy a scanned physical blueprint', lines(water, 'B=Observe.Scan(W)', 'X=Create(Source=B,Mass=0.1)', 'Print(Observe(X.Identity))'))
example('Create', 'Material discovered from a sample', lines(`B=${find('Guide Basalt')}`, 'Observe.Identify(B)', 'X=Create(Source=Observe.Material("Basalt"),Mass=0.1)', 'Print(Observe(X.Material))'), 'guide')

const propertyGroups = [
  ['Self.Name','Self.Identity','Self.Material','Self.Condition','Self.Resistance','Self.TimeRate'],
  ['W.Position','W.Direction','W.Velocity','W.Acceleration','W.Speed','W.Distance','W.Angle'],
  ['W.Temperature','W.Mass','W.Quantity','W.Density','W.Pressure','W.Geometry'],
  ['W.Radius','W.Diameter','W.Area','W.Volume','G.Length','G.Width','G.Height'],
  ['Self.Energy.Current','Self.Energy.Maximum','Self.Energy.Available','Self.Energy.Replenishment','Self.Energy.Output','Self.Energy.VitalReserve','Self.Energy.Input','Self.Energy.Efficiency','Self.Energy.Stability'],
]
for (const [i, props] of propertyGroups.entries()) example('Observe', ['Identity and condition','Motion','Matter and thermal state','Geometry measures','Energy pool'][i],
  lines(water,ground,...props.map(prop => `Print(Observe(Property=${prop},Precision=0.2))`)))
const modifications = [
  ['W.Name,"Sample renamed"', 'W.Position,(2,-2,0)', 'W.Direction,Right', 'W.Angle,15'],
  ['W.Velocity,(0,0.5,0)', 'W.Acceleration,(0,0,0)', 'W.Temperature,21'],
  ['W.Mass,0.8', 'W.Quantity,5', 'W.Density,1100'],
  ['W.Geometry,Sphere(0.1)', 'W.Pressure,100000', 'W.Resistance,0.9'],
  ['Self.Condition,0.5', 'G.Condition,0.9'],
]
for (const [i, changes] of modifications.entries()) example('Modify', ['Names and placement','Motion and heat','Mass, quantity and density','Shape and physical metadata','Condition and repair'][i],
  lines(water,ground,...changes.map(change => {
    const comma = change.indexOf(',')
    return `Print(Modify(Property=${change.slice(0,comma)},Value=${change.slice(comma+1)},Precision=0.2))`
  })), i===4 ? 6 : 1)
const targets = [
  { name: 'Magician', id: 'ENT-001', scene: 1 },
  { name: 'Aether crystal', id: 'ENT-002', scene: 1 },
  { name: 'Water sample', id: 'ENT-003', scene: 1 },
  { name: 'Ground sample', id: 'ENT-004', scene: 1 },
  { name: 'Relay', id: 'ENT-005', scene: 4 },
]
for (const op of ['Observe.Detect','Observe.Search']) for (const [i, target] of targets.entries()) {
  example(op, `Locate ${target.name}`, `Print(${op}(Name=${quote(target.name)},Radius=10,Identity="${target.id}",Precision=${p(i+1)}))`, target.scene)
}
for (const op of ['Observe.Scan','Observe.Identify','Temporal.Record']) for (const [i,t] of targets.entries()) {
  example(op, `${op.split('.')[1]} ${t.name}`, `Print(${op}(Target=${find(t.name)},Precision=${p(i+1)}))`, t.scene)
}
for (const mat of ['Water','Fire','Ground','Air','Energy']) {
  example('Observe.Material', `Known material ${mat}`, `M=Observe.Material(Name="${mat}")\nPrint(M)`)
}
example('Observe.Material', 'Discover basalt, then retrieve its definition', lines(`B=${find('Guide Basalt')}`, 'Print(Observe.Identify(B))', 'Print(Observe.Material(Name="Basalt"))'), 'guide')
for (const mat of ['Water','Ground','Crystal','Magician','Fire']) {
  example('Observe.Blueprint', `Imported ${mat} blueprint`, `B=Observe.Blueprint(Name="Guide ${mat}")\nPrint(B)`, 'guide')
}
for (const [i,mat] of ['Water','Ground','Air','Fire','Energy'].entries()) {
  const setup = mat==='Fire' || mat==='Energy' ? `X=Create(${mat},Radius=0.1)` : `X=Create(${mat},Mass=0.1)`
  example('Destroy', `Remove temporary ${mat}`, lines(setup, `Destroy(Target=X,Precision=${p(i+1)})`, 'Print(LastResult.Status)'))
  if (i < 3) example('Modify.ReleaseStabilization', `Withdraw stabilization from ${mat}`, lines(setup, 'Modify.ReleaseStabilization(Target=X)', 'Print(LastResult.Status)'))
}
example('Modify.ReleaseStabilization','Remove added mass from permanent water',lines(water,'Modify(W.Mass,1.1)','Modify.ReleaseStabilization(Target=W)','Print(Observe(W.Mass))'))
example('Modify.ReleaseStabilization','Remove added mass from permanent ground',lines(ground,'Modify(G.Mass,2.1)','Modify.ReleaseStabilization(Target=G)','Print(Observe(G.Mass))'))
for (const i of five) {
  example('Modify.ApplyForce', `Impulse ${i}`, lines(water,
    `Modify.ApplyForce(Target=W,Force=${['Right','Forward','Left','Up','Down'][i-1]}*${i},Duration=0.${i},Precision=${p(i)})`, 'Print(Observe(W.Velocity))'))
  example('Modify.Move', `Displacement ${i}`, lines(water,`Modify.Move(Target=W,Offset=(0.${i},0,0),Precision=${p(i)})`,'Print(Observe(W.Position))'))
  example('Modify.Rotate', `Turn ${i*15} degrees`, lines(ground,`Modify.Rotate(Target=G,Angle=${i*15},Precision=${p(i)})`,'Print(Observe(G.Angle))'))
  example('Modify.Transform', `Reshape solid ${i}`, lines(ground,`Modify.Transform(Target=G,Geometry=${['Sphere(0.1)','Cube(0.1)','Cuboid(0.1,0.2,0.1)','Cylinder(0.1,0.1)','Cone(0.1,0.2)'][i-1]},Precision=${p(i)})`,'Print(Observe(G.Geometry))'))
  const mode = ['Tension','Compression','Shear','Compression','Tension'][i-1]
  example('Modify.ApplyLoad', `${mode} over contact area ${i}`, lines('S=Create(Ground,Geometry=Cube(0.2))',
    `Print(Modify.ApplyLoad(Target=S,Force=${i*10},Mode="${mode}",Axis="${['X','Y','Z','X','Y'][i-1]}",ContactArea=0.01,Precision=${p(i)}))`))
  example('Modify.ApplyLoad', `Bending with lever arm ${i}`, lines('S=Create(Ground,Geometry=Cuboid(0.2,0.1,0.1))',
    `Print(Modify.ApplyLoad(Target=S,Force=${i*5},Mode="Bending",Axis="X",LeverArm=0.0${i},Precision=${p(i)}))`))
  const modes = ['Ingestion','Absorption','Injection','Incorporation','Ingestion']
  example('Modify.Incorporate', `${modes[i-1]} ${i===5?'of temporary':'of permanent'} water`,
    lines(i===5?'W=Create(Water,Mass=0.2)':water,`Print(Modify.Incorporate(Target=Self,Source=W,Mode="${modes[i-1]}",Mass=0.0${i},Precision=${p(i)}))`))
}
const casters = [
  ['Magician',1],['Aether crystal',1],['Relay',4],['Storage spell',4],['Contributor',5],
] as const
for (const [name,scene] of casters) {
  const t = name==='Magician' ? 'Self' : find(name)
  example('Modify.Bind', `Bind ${name}`, lines(`T=${t}`,'Modify.Bind(Target=T)','Print(LastResult.Status)'),scene)
  example('Modify.Unbind', `Unbind ${name}`, lines(`T=${t}`,'Modify.Bind(T)','Modify.Unbind(Target=T)','Print(LastResult.Status)'),scene)
}
example('Modify.ReassignExecutor','Mage to aether crystal',lines(crystal,'Modify.ReassignExecutor(Target=C)','Print(Observe(Self.Identity))'))
example('Modify.ReassignExecutor','Crystal to mage',lines('M=Observe.Detect(Name="Magician").First','Modify.ReassignExecutor(Target=M)','Print(Observe(Self.Identity))'),1,'ENT-002')
example('Modify.ReassignExecutor','Fund and hand off to relay',lines(`R=${find('Relay')}`,'Modify.TransferEnergy(R,10)','Modify.ReassignExecutor(Target=R)','Print(Observe(Self.Identity))'),4)
example('Modify.ReassignExecutor','Mage to storage spell',lines(`T=${find('Storage spell')}`,'Modify.ReassignExecutor(Target=T)','Print(Observe(Self.Identity))'),4)
example('Modify.ReassignExecutor','Mage to contributor',lines(`T=${find('Contributor')}`,'Modify.ReassignExecutor(Target=T)','Print(Observe(Self.Identity))'),5)
for (const [i, [name,scene]] of [['Aether crystal',1],['Relay',4],['Storage spell',4],['Relay',5],['Aether crystal',2]].entries()) {
  example('Modify.TransferEnergy', `Send ME to ${name}`, lines(`T=${find(String(name))}`,`Print(Modify.TransferEnergy(Target=T,Amount=${i+2},Precision=${p(i+1)}))`),Number(scene))
}
for (const i of five) example('Modify.TransferEnergy', `Mastery-gated reinforcement ${i}`,
  lines('S=Create(Ground,Geometry=Cube(0.1))',`Print(Modify.TransferEnergy(Target=S,Amount=${p(i)},Precision=0.2))`, ...(i===5?['Modify.TransferEnergy(Target=S,Amount=0,Precision=0.2)']:[])),3,undefined,true)

for (const [i,t] of targets.entries()) {
  const a = find(t.name), b = t.name==='Water sample'?find('Ground sample'):find('Water sample')
  example('Spatial', `Generic connection from ${t.name}`, lines(`A=${a}`,`B=${b}`,`Print(Spatial(Region=A,Transformation="Connect",Destination=B,Precision=${p(i+1)}))`),t.scene)
  example('Spatial.Connect', `Portal from ${t.name}`, lines(`A=${a}`,`B=${b}`,`Print(Spatial.Connect(Target=A,Destination=B,Precision=${p(i+1)}))`),t.scene)
  const factor = 1 + p(i+1)
  example('Spatial', `Generic ${i%2?'expansion':'compression'} ${factor}`, lines(`A=${a}`,`Print(Spatial(Region=A,Transformation="${i%2?'Expand':'Compress'}",Factor=${factor},Precision=${p(i+1)}))`),t.scene)
  for (const op of ['Spatial.Compress','Spatial.Expand']) example(op,`Travel scale for ${t.name}`,lines(`A=${a}`,`Print(${op}(Target=A,Factor=${factor},Precision=${p(i+1)}))`,...(i===4?[`${op}(Target=A,Factor=1,Precision=0.2)`]:[])),t.scene)
  example('Spatial.Isolate',`Isolate ${t.name}`,lines(`A=${a}`,`Print(Spatial.Isolate(Target=A,Precision=${p(i+1)}))`),t.scene)
  const rate = i%2?0.5:factor
  example('Temporal',`Generic local rate ${rate}`,lines(`A=${a}`,`Print(Temporal(Target=A,Transformation="${i%2?'Decelerate':'Accelerate'}",Rate=${rate},Precision=${p(i+1)}))`),t.scene)
  for (const [op,r] of [['Temporal.Accelerate',factor],['Temporal.Decelerate',1-p(i+1)]]) example(String(op),`Local rate for ${t.name}`,lines(`A=${a}`,`Print(${op}(Target=A,Rate=${r},Precision=${p(i+1)}))`,...(i===4?[`${op}(Target=A,Rate=1,Precision=0.2)`]:[])),t.scene)
  example('Temporal.Freeze',`Freeze ${t.name}`,lines(`A=${a}`,`Print(Temporal.Freeze(Target=A,Precision=${p(i+1)}))`),t.scene)
}
example('Spatial','Generic isolation',lines(water,'Print(Spatial(Region=W,Transformation="Isolate",Precision=0.2))'))
example('Temporal','Generic freeze',lines(water,'Print(Temporal(Target=W,Transformation="Freeze",Precision=0.2))'))
for (const [index,change] of ['Modify.Move(W,(0.2,0,0))','Modify(W.Temperature,21)','Modify(W.Velocity,Right*0.5)','Modify(W.Mass,0.9)','Modify(W.Angle,10)'].entries()) {
  example('Temporal.Reverse',`Restore after ${change.split('(')[0]} (${index+1})`,
    lines(water,'R=Temporal.Record(W)',change,`Temporal.Reverse(State=R,Precision=${p(index+1)})`,'Print(LastResult.Status)'))
}
for (const [i,v] of ['42','"Hello, magician"','true','(1,2,3)','[1,3,5]'].entries()) example('Print',`Print value type ${i+1}`,`Print(Value=${v})`)

function guideWorld() {
  const w = scenario()
  w.name = 'Guide laboratory'
  w.rules = structuredClone(defaultSettings)
  add(w, 'Guide Basalt', 'Basalt', [4,0,0])
  add(w, 'Guide Wood', 'Wood', [4,1,0])
  add(w, 'Guide Iron', 'Iron', [4,2,0])
  const fire = add(w, 'Guide Flame', 'Fire', [4,3,0])
  w.blueprints = {
    'Guide Water': physical(w.entities['ENT-003']),
    'Guide Ground': physical(w.entities['ENT-004']),
    'Guide Crystal': physical(w.entities['ENT-002']),
    'Guide Magician': physical(w.entities['ENT-001']),
    'Guide Fire': physical(fire),
  }
  // Use exactly the serialization boundary used by a scenario import.
  return validateWorld(JSON.parse(JSON.stringify(w)), defaultSettings)
}

function calls(node: unknown, operation: string, used: Set<string>) {
  if (!node || typeof node !== 'object') return
  const n = node as { k?: string; name?: string; args?: {name?: string}[] }
  if (n.k === 'call' && n.name === operation) {
    for (const key of bindArguments(signatures[operation].params, n.args!.map(a => a.name))) used.add(key)
  }
  for (const child of Object.values(node)) calls(child, operation, used)
}
const guidance: Record<string, string> = {
  Value: 'Input value; for Modify its type must match Property.',
  A: 'First numeric operand.', B: 'Second numeric operand.',
  Base: 'Base number.', Exponent: 'Exponent; the result must be finite and real.',
  Low: 'Inclusive lower bound, no greater than High.', High: 'Inclusive upper bound, no less than Low.',
  Items: 'Homogeneous list. First and Last require a nonempty list.',
  Source: 'Material constant, discovered Material or Blueprint for Create; source matter entity for Incorporate.',
  Target: 'Live entity reference; requirements depend on the operation.',
  Region: 'Live anchor entity whose spatial transformation is requested.',
  Destination: 'Distinct live destination anchor; required for Connect.',
  Transformation: 'Case-sensitive operation name. Spatial: Connect, Compress, Expand, Isolate. Temporal: Accelerate, Decelerate, Freeze.',
  Factor: 'Travel scale factor ≥ 1, required for Compress/Expand. 1 releases the scale supply.',
  Rate: 'Local time multiplier: Accelerate ≥ 1, Decelerate 0–1; both require Rate. Freeze sets 0 without Rate. 1 releases the time supply.',
  Precision: 'Optional nonnegative requested precision level (default 0); contributes to cost per numeric channel without changing the deterministic result.',
  Property: 'Live property address, e.g. W.Mass; Modify requires a writable property.',
  Name: 'Exact case-sensitive string name; Create assigns a display name, detection filters, blueprint/material lookup requires known name.',
  Identity: 'Stable exact entity ID filter (e.g. ENT-003), distinct from display name.',
  Radius: 'Metres. Positive geometry radius (Create/constructors), or nonnegative search radius around Self (Detect/Search).',
  Diameter: 'Positive diameter in metres; alternative to Radius and Geometry.',
  Length: 'Positive length in metres.', Width: 'Positive width in metres.', Height: 'Positive height in metres.',
  Quantity: 'Number of 100 g units. Alternative to Mass; one unit is 0.1 kg.',
  Mass: 'Kilograms; nonnegative where supported. In Create alternative to Quantity; in Incorporate positive amount up to source mass (omitted = whole source).',
  Position: 'World-space vector (x,y,z) in metres; defaults to Self plus (1,1,0).',
  Geometry: 'Geometry constructor/result; mutually exclusive with Radius/Diameter in Create.',
  Temperature: 'Degrees Celsius; material temperature bounds apply.',
  Velocity: 'Metres per second vector; mutually exclusive with Speed.',
  Acceleration: 'Metres per second squared; creation allows only zero sustained acceleration.',
  Speed: 'Nonnegative metres per second along Direction, alternative to Velocity.',
  Direction: 'Nonzero facing vector; default Forward for a material. Speed uses its normalized direction.',
  Density: 'Kilograms per cubic metre; ordinary positive-mass bodies need positive density. Mass, density and dimensions must be consistent.',
  Pressure: 'Nonnegative pascals; stored physical metadata.',
  Angle: 'Degrees about the vertical axis; Create sets absolute orientation, Rotate adds an angle.',
  Duration: 'Seconds ≥ 0; fee input in Create, impulse integration interval in ApplyForce.',
  RawMaterials: 'List of compatible permanent registered stock entities; consumes stock to reconstruct permanent output.',
  Force: 'Newtons: vector for ApplyForce, nonnegative scalar for ApplyLoad.',
  Mode: 'ApplyLoad: Tension, Compression, Shear, Bending. Incorporate: Ingestion, Absorption, Injection, Incorporation.',
  Axis: 'Local X, Y or Z; default X except cylinders/cones require Z.',
  LeverArm: 'Positive metres within specimen span (default full span); Bending only; exclusive with ContactArea.',
  ContactArea: 'Positive m² bounded by cross section (default whole section), direct loads only; exclusive with LeverArm.',
  Offset: 'World-space displacement vector in metres.',
  Amount: 'Positive ME requested for transfer to a compatible energy store.',
  State: 'A Record returned by Temporal.Record in the current activation; its original entity must still exist.',
}
const specifics: Record<string, string> = {
  'Abs.Value': 'Any finite number.', 'Sqrt.Value': 'Nonnegative number.', 'Print.Value': 'A printable evaluated value, e.g. number, string, vector or list.',
  'Create.Source': 'One of Water, Fire, Ground, Air, Energy; a discovered Material; or a physical Blueprint; required.',
  'Modify.Incorporate.Source': 'A source entity containing compatible Water; temporary matter does not remain in a living body.',
  'Modify.Incorporate.Target': 'Existing living entity.',
  'Observe.Material.Name': 'Exact registered material name; identify/scan a sample first for nonstarter materials.',
  'Observe.Blueprint.Name': 'Exact imported name in the scenario blueprint library.',
  'Create.Name': 'Optional display name; defaults to the material or blueprint name.',
  'Create.Radius': 'Positive sphere radius in metres; exclusive with Geometry and Diameter.',
  'Observe.Detect.Radius': 'Maximum search distance from Self (m); omitted searches all entities.',
  'Observe.Search.Radius': 'Maximum search distance from Self (m); omitted searches all entities.',
  'Modify.ApplyForce.Duration': 'Nonnegative seconds used in the impulse Force × Duration; no world-clock advance.',
  'Modify.ApplyLoad.Mode': 'One of "Tension", "Compression", "Shear", "Bending".',
  'Modify.Incorporate.Mode': 'One of "Ingestion", "Absorption", "Injection", "Incorporation".',
  'Spatial.Transformation': 'One of "Connect", "Compress", "Expand", "Isolate"; supply Destination or Factor as appropriate.',
  'Temporal.Transformation': 'One of "Accelerate", "Decelerate", "Freeze"; supply Rate for acceleration/deceleration.',
}
const slug = (op: string) => op.toLowerCase().replaceAll('.', '-')
const anchor = (op: string, i: number) => slug(op)+'-'+String(i+1).padStart(2,'0')
const guide = guideWorld()
let total = 0, developerTotal = 0, params = 0
const failures: string[] = []
const sections: string[] = []
const developerSections: string[] = []
for (const [op, signature] of Object.entries(signatures)) {
  const items = examples[op] ?? []
  const coverage = new Map(signature.params.map(parameter => [parameter.name, [] as number[]]))
  const rendered: string[] = []
  if (new Set(items.map(item => item.source)).size !== items.length) failures.push(op+' has duplicate example source.')
  if (items.filter(item => !item.developerOnly).length < 5) failures.push(op+' has fewer than five public examples.')
  for (const [i,item] of items.entries()) {
    if (item.developerOnly) developerTotal++
    else total++
    try {
      const program = compile(item.source)
      const used = new Set<string>()
      calls(program.ast, op, used)
      if (!used.size) throw Error('Missing focal operation')
      const world = item.scene === 'guide' ? structuredClone(guide) : scenario(item.scene)
      world.rules ??= structuredClone(defaultSettings)
      const vm = new Machine(program, world, item.executor ?? world.executor).run()
      if (vm.state !== 'finished' || vm.result.Status !== 'Success') throw Error(vm.reason || vm.result.Error || vm.result.Status)
      if (!item.developerOnly) for (const key of used) coverage.get(key)!.push(i)
      const scene = item.scene === 'guide' ? guide.name : scenarioNames[item.scene]
      const output = vm.logs.filter(log => log.kind === 'output').map(log => log.text)
      const conciseOutput = output.length && output.join(' | ').length <= 150 && output.every(value => !/[\x60\r\n]/.test(value))
        ? ' Expected console: '+output.map(value => '\x60'+value+'\x60').join(', ')+'.' : ''
      const section = item.developerOnly ? developerSections : rendered
      section.push(`<a id="${anchor(op,i)}"></a>\n\n**${i+1}. ${item.title}** — ${scene}${item.executor ? ', select '+item.executor+' as executor' : ''}. Casting cost: ${vm.spent.toFixed(3)} ME.${conciseOutput}\n\n\x60\x60\x60text\n${item.source}\n\x60\x60\x60\n`)
    } catch (error) {
      failures.push(`${op} #${i+1}: ${item.title}: ${String(error)}`)
    }
  }
  const rows = signature.params.map(parameter => {
    params++
    const ids = coverage.get(parameter.name)!
    if (ids.length < 5) failures.push(op+'.'+parameter.name+' has only '+ids.length+' successful examples.')
    return `| \`${parameter.name}\` | \`${parameter.type}\` | ${parameter.optional?'Optional':'Required'} | ${specifics[op+'.'+parameter.name] ?? guidance[parameter.name]} | ${ids.slice(0,5).map(i => `[${i+1}](#${anchor(op,i)})`).join(', ')} |`
  })
  const declaration = signature.params.map(parameter => parameter.name+(parameter.optional?'?':'')+': '+parameter.type).join(', ')
  sections.push(`<a id="${slug(op)}"></a>\n\n## ${op}\n\n\`${op}(${declaration}) → ${signature.result}\`\n\n${signature.doc}\n\n| Parameter | Type | Required? | Meaning and constraints | Five examples |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n${rendered.join('\n')}`)
}
for (const op of Object.keys(examples)) if (!signatures[op]) failures.push('Unknown operation: '+op)
// The bundled thermal module is a user-language routine, outside the native catalog.
const thermalExamples = [
  [water,'W',25], [ground,'G',30], ['X=Create(Water,Mass=0.1)','X',60],
  ['X=Create(Water,Mass=0.1)','X',-5], ['X=Create(Air,Mass=0.05)','X',40],
] as const
const thermalSections: string[] = []
for (const [i,[setup,target,degrees]] of thermalExamples.entries()) {
  const source = lines('import "thermal"',setup,`Print(heat(target=${target},degrees=${degrees}))`)
  const vm = new Machine(compile(source),scenario()).run()
  if (vm.state!=='finished'||vm.result.Status!=='Success') failures.push('thermal.heat #'+(i+1)+': '+vm.reason)
  thermalSections.push(`<a id="heat-${i+1}"></a>\n\n**${i+1}. Set temperature to ${degrees} °C** — Elemental laboratory. Casting cost: ${vm.spent.toFixed(3)} ME.\n\n\x60\x60\x60text\n${source}\n\x60\x60\x60\n`)
}
const moduleReference = `## Bundled module: heat

\`import "thermal"\` makes \`heat(target: Entity, degrees: Number): Number\` available. It sets absolute temperature through Modify, at its normal cost, and returns the new temperature.

| Parameter | Type | Meaning | Five examples |
|---|---|---|---|
| target | Entity | Existing body to condition | ${five.map(i=>'['+i+'](#heat-'+i+')').join(', ')} |
| degrees | Number | Target temperature in °C within the material/profile bounds | ${five.map(i=>'['+i+'](#heat-'+i+')').join(', ')} |

${thermalSections.join('\n')}
`
const syntaxExamples = [
  ['Variables, operators and vectors',lines('const speed=2','let v=Right*speed','v=v+Up','Print(v)','Print((3+4)*2/7)','Print(!false && true)')],
  ['Functions and conditional return',lines('fn limit(n:Number):Number {','  if n>10 { return 10 } else { return n }','}','Print(limit(n=14))','Print(limit(3))')],
  ['Lists, filters and read-only loop variables',lines('items=Observe.Detect()','masses=[Observe(e.Mass) for e in items]','heavy=[m for m in masses if m>=1]','for kg in heavy { Print(kg) }','if Count(heavy)>0 { Print(heavy[0]) }')],
  ['Bounded while loop',lines('let i=0','while i<5 {','  Print(i)','  i=i+1','}')],
  ['Catch an absent search result',lines('try {','  X=Observe.Search(Name="Missing").First','  Print(Observe(X.Identity))','} catch message {','  Print(message)','}','Print("continuing")')],
  ['Inspect the previous result',lines('X=Create(Water,Mass=0.1)','const result=LastResult','Print(result.Status)','Print(result.Progress)','Print(result.Value)','Print(Observe(X.Mass))')],
  ['Voluntary stop',lines('Print("before stop")','stop','Print("unreachable")')],
]
const syntaxSections: string[] = []
for (const [title,source] of syntaxExamples) {
  const vm = new Machine(compile(source),scenario()).run()
  if (title==='Voluntary stop' ? vm.state!=='interrupted' : vm.state!=='finished') failures.push(title+': '+vm.reason)
  syntaxSections.push(`**${title}**\n\n\x60\x60\x60text\n${source}\n\x60\x60\x60\n`)
}
const syntaxReference = '## Programming patterns\n\nEach block uses a fresh Elemental laboratory. The stop example deliberately ends the activation.\n\n'+syntaxSections.join('\n')
if (failures.length) throw Error(failures.join('\n'))
const intro = `# Spell programming cheatsheet

World Engine Playground V2, post-overhaul. Companion to the [user guide](USER_GUIDE.md).

This reference covers **${Object.keys(signatures).length} native operations, ${params} native parameter slots and ${total} independently executed native examples**, plus five examples of both parameters of the bundled thermal routine and seven programming patterns. Every operation has at least five distinct successful examples; every parameter is explicitly supplied in at least five of its operation's examples. Multiple parameters can share examples. The last column links to five such examples directly. Costs shown are actual casting charges for the complete snippet, excluding subsequent world-clock upkeep.

## How to use

1. Select the scenario indicated above each snippet and reset it to its initial state before running. Use default laws. For Guide laboratory examples, import [guide-laboratory.json](examples/guide-laboratory.json) through Manage scenarios and select it.
2. Choose Magician as executor unless a specific executor is listed. Copy the whole code block into the editor, then Run. Loading or editing code never executes it.
3. Inspect the console, entity details or visualization; advance simulation separately when an effect requires world time. Search operations only match exact names and identities.
4. All examples are isolated; never run the whole document as one spell. Costs, discoveries and persistent changes otherwise accumulate.

\`?\` marks an optional argument. Positional form follows the signature; named arguments use \`Name=value\`. Parameter rows document required arguments and common constraints. See the user guide for units, syntax, energy and model limits.

## Operation index

${Object.keys(signatures).map(op => '- ['+op+'](#'+slug(op)+')').join('\n')}
- [Bundled module: heat](#bundled-module-heat)
- [Programming patterns](#programming-patterns)

## Examples

`
const files: Record<string,string> = {
  'docs/SPELL_CHEATSHEET.md': (intro+sections.join('\n')+'\n'+moduleReference+'\n'+syntaxReference).trimEnd()+'\n',
  'docs/developer/verified-hidden-examples.md': ('# Developer-only: verified hidden operation examples\n\nThese '+developerTotal+' internal fixtures are executed by the guide checker. They are excluded from the player-facing cheatsheet and its coverage counts.\n\n'+developerSections.join('\n')).trimEnd()+'\n',
  'docs/examples/guide-laboratory.json': JSON.stringify({version:2,kind:'scenario',world:guide},null,2)+'\n',
}
if (process.argv.includes('--check')) {
  for (const [path,content] of Object.entries(files)) {
    if (readFileSync(path,'utf8').replaceAll('\r\n','\n') !== content) throw Error(path+' is out of date.')
  }
} else {
  mkdirSync('docs/examples', {recursive:true})
  mkdirSync('docs/developer', {recursive:true})
  for (const [path,content] of Object.entries(files)) writeFileSync(path,content)
}
console.log(`Verified ${total} public native examples, ${developerTotal} developer-only examples, ${Object.keys(signatures).length} native operations, ${params} native parameters, ${thermalExamples.length} heat examples and ${syntaxExamples.length} programming patterns.`)
