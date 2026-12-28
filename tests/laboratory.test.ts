import { expect, it } from 'vitest'
import { compile } from '../src/language/compiler'
import { Machine } from '../src/engine/runtime'
import { scenario } from '../src/scenarios/library'
import { classify } from '../src/engine/classification'
import { validateWorld } from '../src/playground/storage'
import { validateSettings, defaultSettings } from '../src/engine/costs'
import { add, defaults } from '../src/world/model'

it('charges an impulse once, preserves position and rejects zero mass before debit', () => {
  const w = scenario()
  const m = new Machine(compile('W=Create(Water,Mass=2,Position=(1,1,0))\nModify.ApplyForce(W,(4,0,0),3)'), w).run()
  const e = w.entities[m.variables.get('W').id]
  expect(e.Velocity).toEqual([6,0,0])
  expect(e.Position).toEqual([1,1,0])
  e.Mass = 0
  const bad = new Machine(compile('Modify.ApplyForce(Observe.Detect(Name="Water").Last,(1,0,0),3)'), w).run()
  expect(bad.reason).toContain('positive mass')
  expect(bad.logs.filter(l => l.details?.operation === 'Modify.ApplyForce')).toHaveLength(0)
})

it('commits discovery only after payment and uses configured material defaults', () => {
  const w = scenario()
  w.rules = structuredClone(defaultSettings)
  w.rules.materials.Slate = { ...defaults.Ground, Mass: 8 }
  add(w, 'chip', 'Slate', [1,0,0], w.rules.materials.Slate)
  const run = (s: string) => new Machine(compile(s), w).run()
  expect(run('Observe.Material("Slate")').reason).toContain('Undiscovered')
  const pool = w.entities[w.executor].Energy!
  const detect = new Machine(compile('Observe.Detect(Name="chip")'), structuredClone(w)).run()
  pool.Current = pool.VitalReserve + detect.spent + 0.01
  expect(run('Observe.Scan(Observe.Detect(Name="chip").First)').result.Status).toBe('Partial')
  expect(w.discoveries).toBeUndefined()
  pool.Current = pool.Maximum
  const m = run('Observe.Identify(Observe.Detect(Name="chip").First)\nX=Create(Observe.Material("Slate"))')
  expect(m.state).toBe('finished')
  expect(w.entities[m.variables.get('X').id].Mass).toBe(8)
  expect(w.discoveries).toEqual(['Slate'])
})

it('reconciles component fees, transfer principal and delivery loss with account balances', () => {
  const w = scenario()
  const recipient = w.entities['ENT-002']
  recipient.Energy!.Efficiency = 0.75
  const m = new Machine(compile('Modify.TransferEnergy(Observe.Detect(Identity="ENT-002").First,8)'), w).run()
  expect(m.consumption).toMatchObject({sent:8, received:6, loss:2})
  expect(Object.values(m.consumption.components).reduce((a,b)=>a+b,0)).toBeCloseTo(m.spent)
  expect(w.entities[w.executor].Energy!.Maximum - w.entities[w.executor].Energy!.Current).toBeCloseTo(8+m.spent)
})

it('migrates version 2 rules and validates custom definitions and thresholds', () => {
  const old = structuredClone(defaultSettings)
  Reflect.deleteProperty(old, 'tiers')
  expect(validateSettings(old).tiers).toEqual(defaultSettings.tiers)
  old.materials.Basalt.Mass = -1
  expect(() => validateSettings(old)).toThrow('Mass')
  const bad = structuredClone(defaultSettings)
  bad.tiers.advanced = bad.tiers.intermediate
  expect(() => validateSettings(bad)).toThrow('threshold')
  const w = scenario()
  w.discoveries = ['Slate', 'Slate']
  expect(() => validateWorld(w)).toThrow('registry')
})

it('uses inclusive descriptive thresholds and leaves fees independent of tiers', () => {
  const p = compile('Create(Water)'), w = scenario(), m = new Machine(p,w).run()
  const metrics = classify(p, m, defaultSettings.classification)
  const tiers = { intermediate: metrics.score, advanced: metrics.score+1 }
  expect(classify(p,m,defaultSettings.classification,tiers).tier).toBe('II')
  expect(classify(p,m,defaultSettings.classification,{intermediate:0,advanced:metrics.score}).tier).toBe('III')
  expect(classify(p,m,defaultSettings.classification,tiers).estimatedCost).toBe(m.spent)
})

it('retains fee totals and classification scale after detailed logs are evicted', () => {
  const w = scenario()
  const p = compile('Create(Water, Mass=25)\ni=0\nwhile i<1700 { Print(i); i=i+1 }')
  const m = new Machine(p, w).run()
  expect(m.state).toBe('finished')
  expect(m.logs.some(e => e.details?.operation === 'Create')).toBe(false)
  expect(classify(p,m,defaultSettings.classification).scale).toBe(25)
  expect(Object.values(m.consumption.components).reduce((a,b) => a+b,0)).toBeCloseTo(m.spent)
})

it('dispatches generic spatial and temporal operations in the captured executor context', () => {
  const w = scenario()
  const m = new Machine(compile('Temporal(Self,"Freeze")'), w, 'ENT-002')
  delete w.entities[w.executor]
  m.run()
  expect(m.state).toBe('finished')
  expect(w.entities['ENT-002'].TimeRate).toBe(0)
})
