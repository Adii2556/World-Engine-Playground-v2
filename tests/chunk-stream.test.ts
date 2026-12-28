import { afterEach, beforeAll, expect, it } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import { CHUNK_SIZE, ROCKS_PER_CHUNK, ChunkStream, chunkAt, retainedMachineIds, rockSlots, type ChunkStreamOptions } from '../sandbox/src/chunk-stream'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { scenario } from '../src/scenarios/library'
import { defaultBody } from '../src/world/geometry'
import { defaults, physical, removeEntity, type Vec, type World } from '../src/world/model'
import { advance } from '../src/world/simulation'

beforeAll(async () => { await RAPIER.init() })

const fixtures: { physics: RAPIER.World; stream: ChunkStream }[] = []
afterEach(() => {
  for (const { physics, stream } of fixtures.splice(0)) {
    stream.dispose()
    physics.free()
  }
})

function fixture(options: ChunkStreamOptions = {}) {
  const world = scenario(0), player = world.entities[world.executor]
  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const stream = new ChunkStream(world, physics, { radius: 0, ...options })
  fixtures.push({ physics, stream })
  function visit(x: number, y: number, retainIds: Iterable<string> = []) {
    player.Position = [(x + 0.5) * CHUNK_SIZE, (y + 0.5) * CHUNK_SIZE, 0.9]
    stream.update(player.Position, retainIds)
  }
  visit(0, 0)
  return { world, physics, stream, player, visit }
}

function cast(world: World, source: string) {
  const machine = new Machine(compile(source), world).run()
  expect(machine.state, machine.reason).toBe('finished')
  return machine
}

it('generates seeded slots independently of visit order, including signed chunk boundaries', () => {
  expect(chunkAt([-0.01, -32, 100])).toEqual({ x: -1, y: -1 })
  expect(chunkAt([-32.01, 32, -100])).toEqual({ x: -2, y: 1 })
  expect(chunkAt([0, 0, 0])).toEqual({ x: 0, y: 0 })
  const coord = { x: -3, y: 2 }
  const slots = rockSlots(48271, coord)
  expect(slots).toEqual(rockSlots(48271, coord))
  expect(slots).not.toEqual(rockSlots(48272, coord))
  expect(slots.every(slot => JSON.stringify(chunkAt(slot.position)) === JSON.stringify(coord))).toBe(true)

  const a = fixture(), b = fixture()
  a.visit(-3, 2)
  b.visit(5, -7)
  b.visit(-3, 2)
  const ids = slots.map(slot => a.stream.identityForSlot(slot.key)!)
  expect(new Set(ids).size).toBe(ROCKS_PER_CHUNK)
  const initial = ids.map(id => physical(a.world.entities[id]))
  expect(initial).toEqual(slots.map(slot => physical(b.world.entities[b.stream.identityForSlot(slot.key)!])))
  a.visit(5, -7)
  a.visit(-3, 2)
  expect(slots.map(slot => a.stream.identityForSlot(slot.key))).toEqual(ids)
  expect(ids.map(id => physical(a.world.entities[id]))).toEqual(initial)
  expect(a.stream.update(a.player.Position)).toBe(false)
})

it('retains full modified state and destroyed slot tombstones through repeated eviction', () => {
  const { world, stream, visit } = fixture()
  const id = stream.identityForSlot('0,0:0')!, destroyed = stream.identityForSlot('0,0:1')!
  const rock = world.entities[id]
  expect(rock.Name).toBe('Ground sample')
  expect(rock.Mass).toBeCloseTo(defaults.Ground.Density * 4 * Math.PI * 0.21 ** 3 / 3)
  Object.assign(rock, defaultBody(defaults.Ground, { Geometry: { tag: 'geometry', shape: 'Cuboid', dims: { Length: 0.4, Width: 0.3, Height: 0.2 } } }), {
    Name: 'Edited specimen', Position: [4, 7, 2], Velocity: [1, -2, 3], Angle: 37, Temperature: 31, Condition: 0.7,
  })
  const saved = structuredClone(rock), beforeTravel = world.next
  removeEntity(world, destroyed)
  world.collisionContacts = [[id, world.executor]]
  for (let i = 1; i <= 3; i++) {
    visit(i * -5, i * 2)
    expect(world.entities[id]).toBeUndefined()
    expect(world.collisionContacts).toBeUndefined()
    visit(0, 0)
    expect(world.entities[id]).toEqual(saved)
    expect(world.entities[destroyed]).toBeUndefined()
    expect(stream.identityForSlot('0,0:1')).toBe(destroyed)
  }
  expect(world.next).toBe(beforeTravel + 3 * ROCKS_PER_CHUNK)
  expect(Object.values(world.entities).filter(e => e.Name === saved.Name)).toHaveLength(1)
})

it('indexes migration by live position, even when the destination has never been loaded', () => {
  const { world, stream, visit } = fixture({ radius: 1 })
  const id = stream.identityForSlot('0,0:0')!
  const rock = world.entities[id]
  rock.Position = [-4, 5, 1]
  stream.update(world.entities[world.executor].Position)
  expect(world.entities[id]).toBe(rock)
  const destination: Vec = [-7 * CHUNK_SIZE + 2, 4 * CHUNK_SIZE + 9, 1.5]
  rock.Position = destination
  rock.Velocity = [-3, 0, 1]
  const snapshot = structuredClone(rock)
  stream.update(world.entities[world.executor].Position)
  expect(world.entities[id]).toBeUndefined()
  visit(-7, 4)
  expect(world.entities[id]).toEqual(snapshot)
  expect(Object.values(world.entities).filter(e => e.Identity === id)).toHaveLength(1)
  visit(0, 0)
  expect(world.entities[id]).toBeUndefined()
  expect(Object.values(world.entities).some(e => e.Name === 'Ground sample')).toBe(false)
  expect(stream.identityForSlot('0,0:0')).toBe(id)
  visit(-7, 4)
  removeEntity(world, id)
  visit(0, 0)
  visit(-7, 4)
  expect(world.entities[id]).toBeUndefined()
})

it('archives independent player creations and retains supplied matter through world-clock loss', () => {
  const { world, physics, stream, player, visit } = fixture()
  const creation = cast(world, `S=Observe.Detect(Name="Ground sample").First
P=Create(Ground, Name="Permanent", Mass=0.5, RawMaterials=[S])
T=Create(Ground, Name="Temporary", Mass=1, Position=Observe(Self.Position)+Forward+Up)`)
  const permanent = world.entities[creation.variables.get('P').id]
  const temporary = world.entities[creation.variables.get('T').id]
  const snapshot = structuredClone(permanent)
  expect(permanent.provenance?.origin).toBe('reconstructed')
  expect(temporary.provenance?.origin).toBe('temporary')
  visit(8, -3)
  expect(world.entities[permanent.Identity]).toBeUndefined()
  expect(world.entities[temporary.Identity]).toBe(temporary)
  expect(stream.loadedChunks.has('0,0')).toBe(true)
  const pool = player.Energy!
  pool.Replenishment = 0
  const energy = pool.Current
  const external = { step: (elapsed: number) => { physics.timestep = elapsed; physics.step() } }
  expect(advance(world, 1, undefined, undefined, external)).toEqual([])
  expect(pool.Current).toBeLessThan(energy)
  expect(world.stabilizationPaid?.[player.Identity]).toBeGreaterThan(0)
  pool.Current = pool.VitalReserve
  expect(advance(world, 1, undefined, undefined, external)).toEqual(expect.arrayContaining([expect.objectContaining({ target: temporary.Identity })]))
  stream.update(player.Position)
  expect(world.entities[temporary.Identity]).toBeUndefined()
  expect(stream.loadedChunks.has('0,0')).toBe(false)
  visit(0, 0)
  expect(world.entities[permanent.Identity]).toEqual(snapshot)
  expect(world.entities[temporary.Identity]).toBeUndefined()
})

it('keeps active machine references and effect-linked rocks alive until they can safely unload', () => {
  const { world, stream, player, visit } = fixture()
  const machine = new Machine(compile('R=Observe.Search(Name="Ground sample").First\nwhile true { n=1 }'), world)
  while (machine.active && !machine.variables.has('R')) machine.step()
  const target = machine.variables.get('R').id, other = stream.identityForSlot('0,0:1')!
  expect(retainedMachineIds(machine)).toEqual(new Set([player.Identity, target]))
  world.links.push({ a: target, b: other, supply: { supplier: player.Identity, powerW: 5 } })
  visit(4, 5, retainedMachineIds(machine))
  expect(world.entities[target]).toBeDefined()
  expect(world.entities[other]).toBeDefined()
  expect(world.links).toHaveLength(1)
  world.links = []
  stream.update(player.Position, retainedMachineIds(machine))
  expect(world.entities[other]).toBeUndefined()
  expect(world.entities[target]).toBeDefined()
  machine.withdraw()
  stream.update(player.Position, retainedMachineIds(machine))
  expect(world.entities[target]).toBeUndefined()
  expect(stream.loadedChunks.size).toBe(1)
})

it('bounds crowded chunks and rejects incomplete detection radii while retaining overflow', () => {
  const { world, stream, player, visit } = fixture({ maxEntities: 3 })
  expect(Object.keys(world.entities)).toHaveLength(3)
  expect(stream.archivedCount).toBe(2)
  const resident = Object.values(world.entities).find(e => e.Identity !== player.Identity)!
  const id = resident.Identity
  expect(stream.detectionRadius).toBeGreaterThan(0)
  expect(() => stream.assertDetectionRadius(stream.detectionRadius)).toThrow(/Detection radius/)
  expect(() => stream.assertDetectionRadius(stream.detectionRadius / 2)).not.toThrow()
  expect(() => stream.assertDetectionRadius()).not.toThrow()
  visit(2, 2, [id])
  expect(world.entities[id]).toBe(resident)
  expect(Object.keys(world.entities)).toHaveLength(3)
  expect(stream.loadedChunks.size).toBe(2)
  stream.update(player.Position)
  expect(world.entities[id]).toBeUndefined()
  expect(stream.loadedChunks.size).toBe(1)
  const overflowId = Array.from({ length: ROCKS_PER_CHUNK }, (_, i) => stream.identityForSlot(`2,2:${i}`)!)
    .find(candidate => !world.entities[candidate])!
  stream.update(player.Position, [overflowId])
  expect(world.entities[overflowId]).toBeDefined()
  expect(Object.keys(world.entities)).toHaveLength(3)
  expect(new Set(Object.keys(world.entities)).size).toBe(3)
  expect(() => stream.update(player.Position, Array.from({ length: ROCKS_PER_CHUNK }, (_, i) => stream.identityForSlot(`2,2:${i}`)!))).toThrow(/pinned entities/)
  expect(Object.keys(world.entities)).toHaveLength(3)
})

it('recycles actual Rapier ground colliders and clears stream-owned resources on disposal', () => {
  const { world, physics, stream, visit } = fixture({ radius: 1 })
  const expected = 9
  expect(physics.colliders.len()).toBe(expected)
  const retained = stream.loadedChunks.get('0,0')!.collider
  visit(1, 0)
  expect(stream.loadedChunks.get('0,0')!.collider).toBe(retained)
  expect(physics.colliders.len()).toBe(expected)
  for (let i = 1; i <= 25; i++) {
    visit(-i * 2, i * 3)
    expect(stream.loadedChunks.size).toBe(expected)
    expect(physics.colliders.len()).toBe(expected)
    expect(Object.keys(world.entities).length).toBeLessThanOrEqual(expected * ROCKS_PER_CHUNK + 1)
  }
  visit(0, 0)
  physics.step()
  for (const x of [-0.01, 0, 0.01]) {
    for (const z of [-0.01, 0, 0.01]) {
      const hit = physics.castRay(new RAPIER.Ray({ x, y: 3, z }, { x: 0, y: -1, z: 0 }), 5, true)
      expect(hit?.timeOfImpact).toBeCloseTo(3)
    }
  }
  expect(stream.archivedCount).toBeGreaterThan(0)
  stream.dispose()
  stream.dispose()
  expect(physics.colliders.len()).toBe(0)
  expect(stream.loadedChunks.size).toBe(0)
  expect(stream.archivedCount).toBe(0)
  expect(stream.visitedCount).toBe(0)
  expect(() => stream.update([0, 0, 0])).toThrow(/disposed/)
})
