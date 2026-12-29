import { beforeAll, expect, it, vi } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { GameScene } from '../sandbox/src/game-scene'
import { SandboxWorld, MAX_ENTITIES, PLAYER_BOTTOM, idleControls } from '../sandbox/src/game-world'
import { CHUNK_SIZE, ROCKS_PER_CHUNK, chunkAt } from '../sandbox/src/chunk-stream'

vi.mock('three', async importOriginal => {
  const three = await importOriginal<typeof import('three')>()
  return {
    ...three,
    WebGLRenderer: class {
      readonly shadowMap = { enabled: false, type: 0 }
      readonly domElement = { setAttribute() {}, remove() {} }
      readonly capabilities = { getMaxAnisotropy: () => 1 }
      setPixelRatio() {}
      setSize() {}
      dispose() {}
    },
    TextureLoader: class { load() { return new three.Texture() } },
  }
})

beforeAll(async () => { await RAPIER.init() })

function cast(game: SandboxWorld, source: string) {
  const machine = game.createMachine(source)
  while (machine.active) game.stepMachine(machine)
  expect(machine.state, machine.reason).toBe('finished')
  return machine
}

function movePlayer(game: SandboxWorld, x: number, z = 0) {
  game.playerBody.setTranslation({ x, y: PLAYER_BOTTOM + 0.03, z }, true)
  game.streamAround()
}

function expectRegistries(game: SandboxWorld) {
  expect(game.bindings.size).toBe(Object.keys(game.world.entities).length)
  expect(game.bindings.size).toBeLessThanOrEqual(MAX_ENTITIES)
  expect(game.physics.bodies.len()).toBe(game.bindings.size)
  expect(game.colliderIds.size).toBe(game.bindings.size)
  expect(game.physics.colliders.len()).toBe(game.bindings.size + game.stream!.loadedChunks.size)
  for (const [id, binding] of game.bindings) expect(game.colliderIds.get(binding.collider.handle)).toBe(id)
}

it('walks through positive and negative chunks on Rapier alone and revisits the same moved identity', () => {
  const game = new SandboxWorld()
  try {
    const initial = game.stream!.identityForSlot('0,0:0')!
    expect(game.bindings.size).toBe(1 + 9 * ROCKS_PER_CHUNK)
    expect(Object.values(game.world.entities).filter(e => e.Name === 'Ground sample').map(e => e.Identity)).toEqual([initial])
    cast(game, `R=Observe.Search(Identity="${initial}",Radius=10).First\nModify.Move(R, Right)\nModify(R.Name,"Moved sample")`)
    const start = game.world.entities[initial].Position[0]
    const tick = (count: number, x: number) => {
      for (let i = 0; i < count; i++) {
        game.step(1 / 60, { ...idleControls, sprint: true, x })
        if (i % 120 === 0) expectRegistries(game)
      }
    }
    tick(930, 1)
    expect(game.player.Position[0]).toBeGreaterThan(2 * CHUNK_SIZE)
    expect(game.player.Position[2]).toBeCloseTo(PLAYER_BOTTOM, 1)
    expect(game.stream!.loadedChunks.size).toBe(9)
    expect(game.world.entities[initial]).toBeUndefined()
    tick(930, -1)
    expect(Math.abs(game.player.Position[0])).toBeLessThan(CHUNK_SIZE)
    expect(game.world.entities[initial]).toMatchObject({ Identity: initial, Name: 'Moved sample' })
    expect(game.world.entities[initial].Position[0]).toBeCloseTo(start, 2)
    tick(700, -1)
    expect(game.player.Position[0]).toBeLessThan(-2 * CHUNK_SIZE)
    expect(game.player.Position[2]).toBeCloseTo(PLAYER_BOTTOM, 1)
    expect(game.stream!.loadedChunks.has(`${chunkAt(game.player.Position).x},0`)).toBe(true)
    expect(game.physicsSteps).toBe(2560)
    expect(game.world.time).toBeCloseTo(2560 / 60, 10)
    expectRegistries(game)
  } finally { game.dispose() }
}, 20_000)

it('reconciles live machine references, supplied creations, and tombstones without extra bodies', () => {
  const game = new SandboxWorld()
  try {
    const id = game.stream!.identityForSlot('0,0:0')!
    const machine = game.createMachine(`R=Observe.Search(Identity="${id}",Radius=10).First\nwhile true { n=1 }`)
    while (machine.active && !machine.variables.has('R')) game.stepMachine(machine)
    expect(machine.active).toBe(true)
    const temporary = cast(game, 'T=Create(Ground, Mass=1, Name="Travelling supply", Position=(0,4,2))').variables.get('T').id
    game.player.Energy!.Replenishment = 0
    movePlayer(game, 200)
    expect(game.bindings.has(id)).toBe(true)
    expect(game.bindings.has(temporary)).toBe(true)
    expect(game.stream!.loadedChunks.has('0,0')).toBe(true)
    const balance = game.player.Energy!.Current
    game.step(1 / 60)
    expect(game.player.Energy!.Current).toBeLessThan(balance)
    machine.withdraw()
    game.step(1 / 60)
    expect(game.bindings.has(id)).toBe(false)
    cast(game, `T=Observe.Search(Identity="${temporary}").First\nModify.ReleaseStabilization(T)`)
    expect(game.world.entities[temporary]).toBeUndefined()
    expect(game.bindings.has(temporary)).toBe(false)
    expect(game.stream!.loadedChunks.has('0,0')).toBe(false)

    movePlayer(game, 0)
    expect(game.bindings.has(id)).toBe(true)
    cast(game, `R=Observe.Search(Identity="${id}",Radius=10).First\nDestroy(R)`)
    movePlayer(game, 200)
    movePlayer(game, 0)
    expect(game.stream!.identityForSlot('0,0:0')).toBe(id)
    expect(game.world.entities[id]).toBeUndefined()
    expect(game.bindings.has(id)).toBe(false)
    const energy = game.player.Energy!.Current
    const rejected = game.createMachine('Observe.Detect(Radius=1000)')
    while (rejected.active) game.stepMachine(rejected)
    expect(rejected.reason).toContain('Detection radius')
    expect(rejected.spent).toBe(0)
    expect(game.player.Energy!.Current).toBe(energy)
    expectRegistries(game)
  } finally { game.dispose() }
})

it('validates persisted archive identities before creating physical objects', () => {
  const game = new SandboxWorld()
  try {
    movePlayer(game, 200)
    const snapshot = game.snapshot()
    const invalid = structuredClone(snapshot)
    invalid.archive.dormant.push(structuredClone(invalid.world.entities[game.playerId]))
    expect(() => new SandboxWorld(true, invalid)).toThrow(/archived entity/)
    const duplicate = structuredClone(snapshot)
    duplicate.archive.slotIds[1][1] = duplicate.archive.slotIds[0][1]
    expect(() => new SandboxWorld(true, duplicate)).toThrow(/duplicate chunk slot/)
    const loaded = new SandboxWorld(true, snapshot)
    try {
      expect(loaded.world.next).toBe(snapshot.world.next)
      movePlayer(loaded, 0)
      const id = loaded.stream!.identityForSlot('0,0:0')!
      expect(loaded.world.entities[id].Name).toBe('Ground sample')
      expectRegistries(loaded)
    } finally { loaded.dispose() }
  } finally { game.dispose() }
})

it('renders one shared-geometry terrain mesh per collider and recycles tiles on travel', () => {
  const game = new SandboxWorld()
  vi.stubGlobal('window', { devicePixelRatio: 1 })
  vi.stubGlobal('document', { baseURI: 'http://localhost/' })
  const host = { clientWidth: 800, clientHeight: 600, append() {} }
  let scene: GameScene
  try { scene = new GameScene(host as unknown as HTMLElement, game) }
  finally { vi.unstubAllGlobals() }
  try {
    const origin = scene.terrainMeshes.get('0,0')!, geometry = origin.geometry
    expect(scene.terrainMeshes.size).toBe(game.stream!.loadedChunks.size)
    expect(scene.meshes.size).toBe(game.bindings.size - 1)
    const disposed = vi.fn()
    geometry.addEventListener('dispose', disposed)
    movePlayer(game, 200, 100)
    scene.sync()
    expect(origin.parent).toBeNull()
    expect(scene.terrainMeshes.size).toBe(9)
    expect(scene.meshes.size).toBe(game.bindings.size - 1)
    for (const [key, chunk] of game.stream!.loadedChunks) {
      const mesh = scene.terrainMeshes.get(key)!
      expect(mesh.geometry).toBe(geometry)
      expect(mesh.position.toArray()).toEqual([chunk.center[0], 0, -chunk.center[1]])
      expect(chunk.collider.translation()).toMatchObject({ x: mesh.position.x, y: -0.25, z: mesh.position.z })
    }
    expect(disposed).not.toHaveBeenCalled()
    scene.dispose()
    expect(disposed).toHaveBeenCalledTimes(1)
    expect(scene.terrainMeshes.size).toBe(0)
  } finally { game.dispose() }
})
