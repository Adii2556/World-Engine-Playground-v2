import { newWorld, add, pool, defaults } from '../world/model'
export const scenarioNames = [
  'Empty laboratory',
  'Elemental laboratory',
  'Experienced magician',
  'Veteran magician',
  'Energy storage',
  'Collective casting',
  'Healing laboratory',
  'Spacetime research',
  'Binding laboratory',
]
export function scenario(i = 1) {
  const w = newWorld(scenarioNames[i])
  const capacity = i === 2 ? 1000 : i === 3 ? 5000 : 200
  const mage = add(w, 'Magician', 'Human', [-2, -1, 0], {
    ...defaults.Ground, kind: 'living', Mass: 70, Temperature: 37,
  })
  mage.Energy = pool(capacity)
  if (i === 3) mage.discipline = { mastery: 0.95, control: 0.95 }
  mage.Energy.Replenishment = i > 1 && i < 4 ? 20 : 7
  w.executor = mage.Identity
  if (i === 0) return w
  const crystal = add(w, 'Aether crystal', 'Crystal', [2, 2, 0], { ...defaults.Ground, kind: 'crystal' })
  crystal.Energy = pool(120, 0)
  crystal.Energy.Current = 40
  crystal.Energy.Replenishment = 0
  add(w, 'Water sample', 'Water', [2, -2.4, 0])
  add(w, 'Ground sample', 'Ground', [-2.4, 2.4, 0])
  if (i === 4 || i === 5) {
    const b = add(w, 'Relay', 'Instrument', [0, 4, 0], { ...defaults.Ground, kind: 'instrument' })
    b.Energy = pool(400, 0)
    b.Energy.Current = 0
    b.Energy.Replenishment = 0
  }
  if (i === 4) {
    const stored = add(w, 'Storage spell', 'Energy', [-3, 3, 0])
    stored.kind = 'storage spell'
    stored.Energy = pool(65, 0)
    stored.Energy.Current = 25
    stored.Energy.Replenishment = 0
  }
  if (i === 5) {
    const ally = add(w, 'Contributor', 'Human', [-4, 1, 0], { ...defaults.Ground, kind: 'living' })
    ally.Energy = pool(180)
  }
  if (i === 6) {
    mage.Condition = 0.45
    mage.Energy.Current = 42
  }
  if (i === 7) w.links.push({ a: crystal.Identity, b: 'ENT-004' })
  if (i === 8) mage.bound = true
  return w
}
export type Spell = {
  id: string
  name: string
  group: string
  source: string
  scenario?: number
  executor?: string
  expected?: 'compile error' | 'runtime failure'
}
export const spells: Spell[] = [
  {
    id: 'thermal_exchange',
    name: 'Thermal exchange',
    group: 'Fundamentals',
    source: `# Thermal exchange
# Create a sample and raise its temperature.

sample = Create(Water, Quantity=1)

Modify(sample.Temperature, 100)

temperature = Observe(sample.Temperature)
Print(temperature)`,
  },
  {
    id: 'water_creation',
    name: 'Water creation',
    group: 'Fundamentals',
    source: 'W = Create(Water, Quantity=20)',
  },
  {
    id: 'fire_impulse',
    name: 'Fire impulse',
    group: 'Fundamentals',
    source: 'F = Create(Fire, Radius=0.2)\nModify(F.Velocity, Forward * 20)',
  },
  {
    id: 'object_detection',
    name: 'Object detection',
    group: 'Observation',
    source:
      'Objects = Observe.Detect(Radius=10)\nPrint(Objects.Count)\nPrint(Observe.Identify(Objects.First))',
  },
  {
    id: 'blueprint_copy',
    name: 'Blueprint copy',
    group: 'Observation',
    source:
      'S = Observe.Search(Name="Ground sample").First\nB = Observe.Scan(S)\nCopy = Create(B, Position=(0,3,0))',
  },
  {
    id: 'levitation',
    name: 'Levitation',
    group: 'Manipulation',
    source:
      'W = Observe.Search(Name="Water sample").First\nModify.Move(W, Up * 1.5)\nModify(W.Velocity, Up * 0.2)',
  },
  {
    id: 'energy_transfer',
    name: 'Energy transfer',
    group: 'Manipulation',
    source:
      'C = Observe.Search(Name="Aether crystal").First\nPrint(Modify.TransferEnergy(C, 20))',
  },
  {
    id: 'cooling',
    name: 'Cooling cycle',
    group: 'Manipulation',
    source:
      'import "thermal"\nW = Create(Water)\nheat(W,80)\nheat(W,5)\nPrint(Observe(W.Temperature))',
  },
  {
    id: 'binding',
    name: 'Binding cycle',
    group: 'Manipulation',
    source: 'Modify.Bind(Self)\nModify.Unbind(Self)',
  },
  {
    id: 'crystal_cast',
    name: 'Crystal casting',
    group: 'Experiments',
    executor: 'ENT-002',
    scenario: 4,
    source:
      'Print(Observe.Identify(Self))\nCreate(Air, Geometry=Sphere(Radius=0.4))',
  },
  {
    id: 'healing',
    name: 'Progressive healing',
    group: 'Experiments',
    scenario: 6,
    source:
      'level = Observe(Self.Condition)\nwhile level < 0.95 {\n  level = level + 0.05\n  Modify(Self.Condition, level)\n}',
  },
  {
    id: 'exhaustion',
    name: 'Resource exhaustion',
    group: 'Experiments',
    scenario: 6,
    expected: 'runtime failure',
    source: 'W = Create(Water)\nwhile true {\n  Modify(W.Temperature, 50)\n}',
  },
  {
    id: 'withdrawal',
    name: 'Bound withdrawal',
    group: 'Experiments',
    scenario: 8,
    source: 'stop\nPrint("Binding held")\nModify.Unbind(Self)\nstop',
  },
  {
    id: 'collective',
    name: 'Collective transfer',
    group: 'Experiments',
    scenario: 5,
    source:
      '# Run once as Magician, then as Contributor.\nC = Observe.Search(Name="Aether crystal").First\nModify.TransferEnergy(C, 15)',
  },
  {
    id: 'portal',
    name: 'Spatial portals',
    group: 'Experiments',
    source:
      'A = Observe.Search(Name="Ground sample").First\nB = Observe.Search(Name="Aether crystal").First\nSpatial.Connect(A, B)',
  },
  {
    id: 'local_time',
    name: 'Local acceleration',
    group: 'Experiments',
    source: 'W = Create(Water, Velocity=Right)\nTemporal.Accelerate(W, 2)',
  },
  {
    id: 'conflict',
    name: 'Conflicting effects',
    group: 'Experiments',
    source:
      'W = Create(Water)\nModify(W.Temperature, 85)\nModify(W.Temperature, 10)\nPrint(Observe(W.Temperature))',
  },
  {
    id: 'identity_check',
    name: 'Executor identity check',
    group: 'Experiments',
    expected: 'compile error',
    source: '# Expected compiler diagnostic\nSelf = Observe.Detect().First',
  },
  {
    id: 'survey_masses',
    name: 'Mass survey',
    group: 'Observation',
    source: `# Filter a snapshot and print each qualifying mass.
all = Observe.Detect()
masses = [Observe(e.Mass) for e in all]
heavy = [kg for kg in masses if kg >= 1]
Print(Count(heavy))
for kg in heavy { Print(Round(kg)) }`,
  },
  {
    id: 'impulse_trial',
    name: 'Impulse trial',
    group: 'Fundamentals',
    source: `# Step the world clock after casting to see the trail.
sample = Create(Water, Mass=2, Position=(0,0,0))
Modify.ApplyForce(sample, (4,0,0), Duration=1)
Print(Observe(sample.Velocity))`,
  },
]
