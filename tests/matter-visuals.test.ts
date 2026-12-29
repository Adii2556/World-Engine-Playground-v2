import { beforeAll, expect, it, vi } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { GameScene } from '../sandbox/src/game-scene'
import { SandboxWorld, to3 } from '../sandbox/src/game-world'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'
import { spells } from '../src/scenarios/library'
import { measure } from '../src/world/geometry'

// Keep the real Three scene, meshes, geometry and materials. Only the
// browser-dependent renderer and image loading are replaced in this Node test.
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
    TextureLoader: class {
      load() { return new three.Texture() }
    },
  }
})

beforeAll(async () => { await RAPIER.init() })

function sceneFor(game: SandboxWorld) {
  vi.stubGlobal('window', { devicePixelRatio: 1 })
  vi.stubGlobal('document', { baseURI: 'http://localhost/' })
  const host = { clientWidth: 800, clientHeight: 600, append() {} }
  try {
    return new GameScene(host as unknown as HTMLElement, game)
  } finally {
    // Rapier must continue to see the actual Node environment.
    vi.unstubAllGlobals()
  }
}

function cast(game: SandboxWorld, source: string) {
  const machine = game.createMachine(source)
  while (machine.active) game.stepMachine(machine)
  return machine
}

const waterSpell = spells.find(spell => spell.id === 'water_creation')!.source

it('renders committed non-solid effects and removes persistent portal rings with their link', () => {
  const game = new SandboxWorld(false), scene = sceneFor(game)
  try {
    const machine = cast(game, 'A=Create(Air,Mass=0.05,Position=(3,3,2))\nF=Create(Fire,Position=(4,3,2))\nE=Create(Energy,Position=(6,3,2))\nSpatial(Region=A,Transformation="Connect",Destination=E)')
    expect(machine.state, machine.reason).toBe('finished')
    scene.sync()
    const ids = ['A', 'F', 'E'].map(variable => machine.variables.get(variable).id)
    const materials = ids.map(id => {
      const mesh = scene.meshes.get(id)!
      expect(game.bindings.get(id)!.collider.isSensor()).toBe(true)
      expect(mesh.position.toArray()).toEqual(Object.values(to3(game.world.entities[id].Position)))
      expect(mesh.castShadow).toBe(false)
      return mesh.material
    })
    expect(new Set(materials).size).toBe(3)
    const rings = () => scene.scene.children.filter(child => child instanceof THREE.Mesh &&
      child.geometry instanceof THREE.RingGeometry && child.geometry.parameters.outerRadius === 0.75)
    expect(rings()).toHaveLength(2)
    const release = cast(game, `A=Observe.Search(Identity="${ids[0]}").First\nModify.ReleaseStabilization(A)`)
    expect(release.state, release.reason).toBe('finished')
    scene.sync()
    expect(game.world.links).toHaveLength(0)
    expect(rings()).toHaveLength(0)
    expect(scene.meshes.has(ids[0])).toBe(false)
    expect(scene.meshes.has(ids[1])).toBe(true)
    expect(scene.meshes.has(ids[2])).toBe(true)
  } finally { scene.dispose(); game.dispose() }
})

it('renders the exact Water creation library spell and reconciles its paid resize and release', () => {
  const game = new SandboxWorld()
  const scene = sceneFor(game)
  const materialDisposal = vi.fn()
  try {
    game.player.Energy!.Replenishment = 0
    const oracle = new Machine(compile(waterSpell), structuredClone(game.world), game.playerId).run()
    const created = cast(game, waterSpell)
    expect(created.state, created.reason).toBe('finished')
    expect(created.spent).toBeCloseTo(oracle.spent, 12)
    const id = created.variables.get('W').id
    const water = game.world.entities[id]
    expect(water).toMatchObject({ Identity: id, Material: 'Water', Mass: 2, Density: 1000,
      provenance: { origin: 'temporary', supplier: game.playerId } })
    expect(measure(water.Geometry).Volume).toBeCloseTo(0.002, 12)

    scene.sync()
    const mesh = scene.meshes.get(id)!
    expect(mesh.parent).toBe(scene.scene)
    expect(mesh.userData.entityId).toBe(id)
    expect(mesh.position.toArray()).toEqual(Object.values(to3(water.Position)))
    expect(mesh.geometry).toBeInstanceOf(THREE.IcosahedronGeometry)
    expect((mesh.geometry as THREE.IcosahedronGeometry).parameters.radius).toBe(water.Geometry.dims.Radius)
    const material = mesh.material as THREE.MeshStandardMaterial
    expect(material.transparent).toBe(true)
    expect(material.opacity).toBeGreaterThan(0)
    expect(material.opacity).toBeLessThan(1)

    game.step(1 / 60)

    const oldGeometry = mesh.geometry
    const oldDisposal = vi.fn()
    oldGeometry.addEventListener('dispose', oldDisposal)
    const resized = cast(game, 'W=Observe.Search(Name="Water", Radius=10).First\nModify.Transform(W,Cube(0.1))')
    expect(resized.state, resized.reason).toBe('finished')
    scene.sync()
    expect(scene.meshes.get(id)).toBe(mesh)
    expect(game.world.entities[id].Mass).toBeCloseTo(1, 12)
    expect(mesh.geometry).toBeInstanceOf(THREE.BoxGeometry)
    expect((mesh.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 0.1, height: 0.1, depth: 0.1 })
    expect(oldDisposal).toHaveBeenCalledTimes(1)
    expect(mesh.material).toBe(material)

    const currentDisposal = vi.fn()
    mesh.geometry.addEventListener('dispose', currentDisposal)
    material.addEventListener('dispose', materialDisposal)
    const energy = game.player.Energy!.Current
    for (let i = 0; i < 15; i++) game.step(1 / 60)
    expect(game.player.Energy!.Current).toBeLessThan(energy)
    scene.sync()
    expect(mesh.position.toArray()).toEqual(Object.values(to3(water.Position)))

    const released = cast(game, 'W=Observe.Search(Name="Water", Radius=10).First\nModify.ReleaseStabilization(W)')
    expect(released.state, released.reason).toBe('finished')
    scene.sync()
    scene.sync()
    expect(game.world.entities[id]).toBeUndefined()
    expect(game.bindings.has(id)).toBe(false)
    expect(scene.meshes.has(id)).toBe(false)
    expect(mesh.parent).toBeNull()
    expect(currentDisposal).toHaveBeenCalledTimes(1)
    expect(materialDisposal).not.toHaveBeenCalled()
    const afterRelease = game.player.Energy!.Current
    for (let i = 0; i < 15; i++) game.step(1 / 60)
    expect(game.player.Energy!.Current).toBe(afterRelease)
  } finally {
    scene.dispose()
    game.dispose()
  }
  expect(materialDisposal).toHaveBeenCalledTimes(1)
})

it.each([
  'Create(Air, Acceleration=Up)',
  'Create(Fire, Temperature=10)',
  'Create(Water, Geometry=Plane(1,1))',
  'Create(Water, Mass=0.05, Temperature=-1)',
  'Create(Water, Mass=0.05, Temperature=100)',
])('rejects unsupported representation before allocating an ID or paying: %s', source => {
  const game = new SandboxWorld(false)
  try {
    const before = structuredClone(game.world)
    const machine = cast(game, source)
    expect(machine.state).toBe('failed')
    expect(machine.spent).toBe(0)
    expect(game.world).toEqual(before)
    expect(game.bindings.size).toBe(1)
  } finally {
    game.dispose()
  }
})

it('uses configured Water phase boundaries and includes the warmer melting boundary', () => {
  const game = new SandboxWorld(false)
  try {
    const water = game.world.rules!.materials.Water
    water.MeltingPointC = 10
    water.BoilingPointC = 40
    for (const temperature of [9, 40]) {
      const before = structuredClone(game.world)
      const rejected = cast(game, `Create(Water, Mass=0.05, Temperature=${temperature})`)
      expect(rejected.reason).toContain('only liquid Water')
      expect(rejected.spent).toBe(0)
      expect(game.world).toEqual(before)
    }
    const accepted = cast(game, 'W=Create(Water, Mass=0.05, Temperature=10)')
    expect(accepted.state, accepted.reason).toBe('finished')
    expect(game.world.entities[accepted.variables.get('W').id].Temperature).toBe(10)
  } finally {
    game.dispose()
  }
})
