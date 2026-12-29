import { ChunkStream, retainedMachineIds } from './chunk-stream'
import type { ChunkArchive } from './chunk-stream'
import type { World } from '../../src/world/model'
export type SandboxSnapshot = { version: 1; world: World; archive: ChunkArchive }
import RAPIER from '@dimforge/rapier3d-compat'
import { compile } from '../../src/language/compiler'
import { Machine } from '../../src/engine/runtime'
import type { Action, Args } from '../../src/engine/native'
import { defaultSettings } from '../../src/engine/costs'
import { scenario } from '../../src/scenarios/library'
import { entity, type Entity, type Geometry, type Vec } from '../../src/world/model'
import { advance } from '../../src/world/simulation'
import type { SupplyLoss } from '../../src/world/stabilization'
import type { MagicFxKind, MagicFxPosition } from './magic-fx'

export const FIELD_HALF = 32
export const PLAYER_RADIUS = 0.32
export const PLAYER_HALF_HEIGHT = 0.55
export const PLAYER_BOTTOM = PLAYER_HALF_HEIGHT + PLAYER_RADIUS
export const MAX_ENTITIES = 80
export const MAX_SOURCE_LENGTH = 16_000
export const CAST_BUDGET = 20_000
const MAX_SPELL_SPEED = 35
const MAX_SPELL_HEIGHT = 20
// Keep single-precision position resolution below 1 cm for the smallest
// supported colliders, as well as keeping terrain chunk indices representable.
const MAX_STREAM_SPELL_COORDINATE = 2 ** 16
const MAX_PENDING_FX = 32

// WEP is Z-up; Three and Rapier are Y-up with forward along -Z.
export const to3 = ([x, y, z]: Vec) => ({ x, y: z, z: -y })
export const from3 = ({ x, y, z }: RAPIER.Vector): Vec => [x, -z, y]
const same = (a: Vec, b: Vec) => a.every((v, i) => v === b[i])
const yawRotation = (degrees: number) => {
  const half = degrees * Math.PI / 360
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }
}

export type Controls = { x: number; z: number; sprint: boolean; jump: boolean }
export const idleControls: Controls = { x: 0, z: 0, sprint: false, jump: false }

type Binding = {
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  position: Vec
  velocity: Vec
  angle: number
  geometryKey: string
  mass: number
}

function dimensions(geometry: Geometry): Vec {
  const d = geometry.dims
  switch (geometry.shape) {
    case 'Sphere': return [2 * d.Radius, 2 * d.Radius, 2 * d.Radius]
    case 'Cube': return [d.Length, d.Length, d.Length]
    case 'Cuboid': return [d.Length, d.Width, d.Height]
    case 'Cylinder':
    case 'Cone': return [2 * d.Radius, 2 * d.Radius, d.Height]
    default: throw Error(`The sandbox cannot represent ${geometry.shape} as a solid body.`)
  }
}

function colliderFor(geometry: Geometry) {
  const d = geometry.dims
  switch (geometry.shape) {
    case 'Sphere': return RAPIER.ColliderDesc.ball(d.Radius)
    case 'Cube': return RAPIER.ColliderDesc.cuboid(d.Length / 2, d.Length / 2, d.Length / 2)
    case 'Cuboid': return RAPIER.ColliderDesc.cuboid(d.Length / 2, d.Height / 2, d.Width / 2)
    case 'Cylinder': return RAPIER.ColliderDesc.cylinder(d.Height / 2, d.Radius)
    case 'Cone': return RAPIER.ColliderDesc.cone(d.Height / 2, d.Radius)
    default: throw Error(`Unsupported solid geometry ${geometry.shape}.`)
  }
}

const supportedOperations = new Set([
  'Print', 'Sphere', 'Cube', 'Cuboid', 'Cylinder', 'Cone', 'Plane',
  'Observe', 'Observe.Detect', 'Observe.Search', 'Observe.Identify', 'Observe.Scan',
  'Observe.Material', 'Observe.Blueprint', 'Modify', 'Modify.Move', 'Modify.Rotate',
  'Modify.ApplyForce', 'Modify.Bind', 'Modify.Unbind', 'Create', 'Destroy',
  'Modify.ReleaseStabilization', 'Modify.Transform', 'Modify.ApplyLoad', 'Modify.TransferEnergy',
])
const editableProperties = new Set(['Position', 'Velocity', 'Angle', 'Direction', 'Name', 'Condition'])

/** Rapier owns movement/contact response; WEP owns identity, magic state and its clock. */
export class SandboxWorld {
  readonly world = scenario(0)
  readonly physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  readonly stream?: ChunkStream
  readonly bindings = new Map<string, Binding>()
  readonly colliderIds = new Map<number, string>()
  readonly playerId = this.world.executor
  readonly supplyLosses: SupplyLoss[] = []
  private readonly contactEvents = new RAPIER.EventQueue(true)
  private readonly pendingFx: { kind: MagicFxKind; position: MagicFxPosition }[] = []
  private readonly activeMachines = new Set<Machine>()
  private controls: Controls = idleControls
  grounded = false
  physicsSteps = 0

  constructor(populate = true, snapshot?: SandboxSnapshot) {
    try {
      if (snapshot) {
        if (!populate || snapshot.version !== 1 || snapshot.world.executor !== this.playerId) throw Error('Incompatible sandbox snapshot.')
        this.world = structuredClone(snapshot.world)
      } else {
        this.world.name = 'Groundworks'
        this.world.rules = structuredClone(defaultSettings)
        this.player.Position = [0, 0, PLAYER_BOTTOM + 0.03]
      }
      const self = this.player
      self.discipline ??= { mastery: 0.95, control: 0.95 }
      if (populate) {
        this.stream = new ChunkStream(this.world, this.physics, { reserveEntities: 16, maxEntities: MAX_ENTITIES })
        if (snapshot) this.stream.restoreArchive(snapshot.archive)
        this.stream.update(self.Position)
      } else {
        // Bounded empty laboratory fixture with a single static floor.
        this.physics.createCollider(new RAPIER.ColliderDesc(new RAPIER.HalfSpace({ x: 0, y: 1, z: 0 })).setFriction(0.8))
        for (const sign of [-1, 1]) {
          this.physics.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 1.5, FIELD_HALF + 0.4)
            .setTranslation(sign * FIELD_HALF, 1.5, 0).setFriction(0.7))
          this.physics.createCollider(RAPIER.ColliderDesc.cuboid(FIELD_HALF, 1.5, 0.4)
            .setTranslation(0, 1.5, sign * FIELD_HALF).setFriction(0.7))
        }
      }
      this.reconcile()
    } catch (error) {
      this.dispose()
      throw error
    }
  }

  private refreshStream() {
    if (!this.stream) return
    for (const machine of this.activeMachines) if (!machine.active) this.activeMachines.delete(machine)
    if (this.stream.update(this.player.Position, retainedMachineIds(...this.activeMachines))) this.reconcile()
  }

  streamAround(machine?: Machine) {
    if (!this.stream) return
    if (machine?.active) this.activeMachines.add(machine)
    this.readPhysics()
    this.refreshStream()
  }

  snapshot(): SandboxSnapshot {
    if (!this.stream) throw Error('Streaming world required.')
    this.streamAround()
    return { version: 1, world: structuredClone(this.world), archive: this.stream.snapshotArchive() }
  }

  get player() { return entity(this.world, this.playerId) }
  get playerBody() { return this.bindings.get(this.playerId)!.body }

  private attach(e: Entity) {
    const pos = to3(e.Position), vel = to3(e.Velocity)
    const isPlayer = e.Identity === this.playerId
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z).setLinvel(vel.x, vel.y, vel.z)
      .setRotation(yawRotation(e.Angle)).lockRotations().setCcdEnabled(true)
    const body = this.physics.createRigidBody(desc)
    const collider = this.physics.createCollider(
      (isPlayer ? RAPIER.ColliderDesc.capsule(PLAYER_HALF_HEIGHT, PLAYER_RADIUS) : colliderFor(e.Geometry))
        .setMass(e.Mass).setFriction(isPlayer ? 0.15 : 0.65).setRestitution(0)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body,
    )
    const binding: Binding = { body, collider, position: [...e.Position] as Vec, velocity: [...e.Velocity] as Vec, angle: e.Angle, geometryKey: JSON.stringify(e.Geometry), mass: e.Mass }
    this.bindings.set(e.Identity, binding)
    this.colliderIds.set(collider.handle, e.Identity)
    this.readBody(e, binding)
  }

  private readBody(e: Entity, binding: Binding) {
    e.Position = binding.position = from3(binding.body.translation())
    e.Velocity = binding.velocity = from3(binding.body.linvel())
  }

  private readPhysics() {
    for (const [id, binding] of this.bindings) this.readBody(entity(this.world, id), binding)
  }

  /** Commit a paid WEP change to its corresponding Rapier object before the next instruction. */
  reconcile() {
    let changed = false
    for (const [id, binding] of this.bindings) {
      const e = this.world.entities[id]
      if (!e) {
        this.colliderIds.delete(binding.collider.handle)
        this.physics.removeRigidBody(binding.body)
        this.bindings.delete(id)
        changed = true
        continue
      }
      const geometryKey = JSON.stringify(e.Geometry)
      if (id !== this.playerId && (geometryKey !== binding.geometryKey || e.Mass !== binding.mass)) {
        this.colliderIds.delete(binding.collider.handle)
        this.physics.removeCollider(binding.collider, true)
        binding.collider = this.physics.createCollider(colliderFor(e.Geometry).setMass(e.Mass).setFriction(0.65).setRestitution(0)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), binding.body)
        binding.body.recomputeMassPropertiesFromColliders()
        this.colliderIds.set(binding.collider.handle, id)
        binding.geometryKey = geometryKey
        binding.mass = e.Mass; changed = true
      }
      const moved = !same(e.Position, binding.position)
      const accelerated = !same(e.Velocity, binding.velocity)
      const rotated = e.Angle !== binding.angle && id !== this.playerId
      if (moved) binding.body.setTranslation(to3(e.Position), true)
      if (accelerated) binding.body.setLinvel(to3(e.Velocity), true)
      if (rotated) binding.body.setRotation(yawRotation(e.Angle), true)
      if (moved || accelerated || rotated) {
        this.readBody(e, binding)
        changed = true
      }
      binding.angle = e.Angle
    }
    for (const e of Object.values(this.world.entities)) {
      if (this.bindings.has(e.Identity)) continue
      this.attach(e)
      changed = true
    }
    if (changed) this.physics.propagateModifiedBodyPositionsToColliders()
  }

  setFacing(direction: RAPIER.Vector, yawRadians: number) {
    this.player.Direction = from3(direction)
    this.player.Angle = yawRadians * 180 / Math.PI
    this.bindings.get(this.playerId)!.angle = this.player.Angle
  }

  private onGround() {
    const body = this.playerBody, p = body.translation()
    // Multiple short rays keep jumping usable at the edge of a rock.
    for (const [x, z] of [[0, 0], [0.19, 0], [-0.19, 0], [0, 0.19], [0, -0.19]]) {
      const ray = new RAPIER.Ray({ x: p.x + x, y: p.y, z: p.z + z }, { x: 0, y: -1, z: 0 })
      const hit = this.physics.castRayAndGetNormal(ray, PLAYER_BOTTOM + 0.065, true, undefined, undefined, undefined, body)
      if (hit && hit.normal.y > 0.55) return true
    }
    return false
  }

  private queueMagicFx(kind: MagicFxKind, position: MagicFxPosition | undefined) {
    if (position && this.pendingFx.length < MAX_PENDING_FX) this.pendingFx.push({ kind, position })
  }

  /** Deliver captured cosmetic events outside physics and spell transactions. */
  drainMagicFx(emit: (kind: MagicFxKind, position: MagicFxPosition) => void) {
    try {
      for (let i = 0; i < this.pendingFx.length; i++) {
        const event = this.pendingFx[i]
        emit(event.kind, event.position)
      }
    } finally { this.pendingFx.length = 0 }
  }

  private readonly onCollision = (first: number, second: number, started: boolean) => {
    if (!started || this.pendingFx.length >= MAX_PENDING_FX) return
    const a = this.physics.getCollider(first), b = this.physics.getCollider(second)
    if (!a || !b) return
    let position: MagicFxPosition | undefined
    this.physics.contactPair(a, b, manifold => {
      if (position || manifold.numSolverContacts() === 0) return
      // Only real contact starts with a solver impulse qualify as impacts.
      for (let i = 0; i < manifold.numContacts(); i++) {
        if (manifold.contactImpulse(i) <= 0) continue
        position = manifold.solverContactPoint(0) ?? undefined
        break
      }
    })
    this.queueMagicFx('impact', position)
  }

  private physicalStep(elapsed: number) {
    const player = this.playerBody
    const current = player.linvel()
    this.grounded = current.y <= 0.35 && this.onGround()
    const length = Math.max(1, Math.hypot(this.controls.x, this.controls.z))
    const speed = this.controls.sprint ? 6.5 : 3.7
    const desiredX = this.controls.x / length * speed
    const desiredZ = this.controls.z / length * speed
    const maxChange = (this.grounded ? 35 : 9) * elapsed
    const dx = desiredX - current.x, dz = desiredZ - current.z
    const factor = Math.min(1, maxChange / (Math.hypot(dx, dz) || 1))
    const jump = this.controls.jump && this.grounded
    const velocity = { x: current.x + dx * factor, y: jump ? 5.4 : current.y, z: current.z + dz * factor }
    if (jump) this.grounded = false
    if (velocity.x !== current.x || velocity.y !== current.y || velocity.z !== current.z) player.setLinvel(velocity, true)
    this.controls.jump = false
    this.physics.timestep = elapsed
    this.physics.step(this.contactEvents)
    this.physicsSteps++
    this.readPhysics()
    this.contactEvents.drainCollisionEvents(this.onCollision)
    this.refreshStream()
  }

  step(dt: number, controls: Controls = idleControls) {
    this.controls = { ...controls }
    return advance(this.world, dt, this.world.rules, undefined, {
      step: elapsed => this.physicalStep(elapsed),
      onSupplyLoss: loss => {
        const position = !this.world.entities[loss.target] ? this.bindings.get(loss.target)?.body.translation() : undefined
        this.reconcile()
        this.queueMagicFx('release', position)
        this.refreshStream()
        this.supplyLosses.push(loss)
        if (this.supplyLosses.length > 40) this.supplyLosses.shift()
      },
    })
  }

  private beforeNative(name: string, args: Args) {
    if (this.stream && (name === 'Observe.Search' || name === 'Observe.Detect')) this.stream.assertDetectionRadius(args.Radius)
    if (!supportedOperations.has(name)) throw Error(`${name} is not supported in the 3D sandbox yet.`)
    if (name === 'Modify' && !editableProperties.has(args.Property.field)) {
      throw Error(`Modify(${args.Property.field}) is not supported in the 3D sandbox yet.`)
    }
    const id = args.Target?.id ?? args.Property?.id
    if (id === this.playerId && name === 'Modify.Transform') throw Error('The player capsule cannot be transformed in the sandbox.')
    if (id === this.playerId && (name === 'Destroy' || name === 'Modify.ApplyLoad' || name === 'Modify.ApplyForce' || name === 'Modify.Rotate' ||
      name === 'Modify' && ['Velocity', 'Angle', 'Direction', 'Condition'].includes(args.Property.field))) {
      throw Error(`The player capsule is controlled by movement and mouse look; ${name} cannot change it in this milestone.`)
    }
    if (name === 'Create') {
      if (args.RawMaterials !== undefined || args.Source?.tag !== 'material' || !['Ground', 'Water'].includes(args.Source.name)) {
        throw Error('The 3D sandbox supports temporary Ground and Water creation only; material and reconstruction variants are deferred.')
      }
      if (this.bindings.size >= MAX_ENTITIES) throw Error(`The sandbox supports at most ${MAX_ENTITIES} active bodies.`)
    }
  }

  private validateAction(name: string, args: Args, action: Action) {
    const e = action.proposedEntity
    if (!e) return
    const creating = name === 'Create'
    const field = name === 'Modify' ? args.Property.field : undefined
    if (creating && e.Material === 'Water') {
      const material = (this.world.rules ?? defaultSettings).materials.Water
      if (material.State !== 'liquid' ||
          material.MeltingPointC !== undefined && e.Temperature < material.MeltingPointC ||
          material.BoilingPointC !== undefined && e.Temperature >= material.BoilingPointC) {
        throw Error('The sandbox supports only liquid Water; ice and vapor representations are deferred.')
      }
    }
    if (creating || name === 'Modify.Transform') {
      const size = dimensions(e.Geometry)
      if (e.kind !== 'matter' || e.Mass < 0.001 || e.Mass > 1000 || size.some(v => v < 0.04 || v > 2)) {
        throw Error('A matter body must have positive mass (0.001–1000 kg) and dimensions between 0.04 and 2 m.')
      }
      if (e.Acceleration.some(n => n !== 0)) throw Error('Sustained acceleration on created bodies is unsupported in the 3D sandbox.')
    }
    if (creating || name === 'Modify.Transform' || name === 'Modify.Move' || field === 'Position') {
      const half = e.Identity === this.playerId ? PLAYER_BOTTOM : dimensions(e.Geometry)[2] / 2
      const [x, y, z] = e.Position
      if (this.stream && (Math.abs(x) > MAX_STREAM_SPELL_COORDINATE || Math.abs(y) > MAX_STREAM_SPELL_COORDINATE)) {
        throw Error('Target position is outside the numeric range supported by streamed terrain (±65,536 m).')
      }
      if ((!this.stream && (Math.abs(x) > FIELD_HALF - 1.5 || Math.abs(y) > FIELD_HALF - 1.5)) || z < half - 0.02 || z > MAX_SPELL_HEIGHT) {
        throw Error('Target position is outside the sandbox field or would place the body below ground.')
      }
    }
    if (creating || name === 'Modify.ApplyForce' || field === 'Velocity') {
      if (Math.hypot(...e.Velocity) > MAX_SPELL_SPEED) throw Error(`The 3D sandbox supports spell velocities up to ${MAX_SPELL_SPEED} m/s.`)
    }
    if ((creating || name === 'Modify.Rotate' || field === 'Angle') && Math.abs(e.Angle) > 36000) {
      throw Error('The 3D sandbox supports yaw angles within ±36,000 degrees.')
    }
    if ((creating || field === 'Name') && e.Name.length > 80) throw Error('Entity names may be at most 80 characters.')
  }

  createMachine(source: string) {
    if (source.length > MAX_SOURCE_LENGTH) throw Error(`Spell source is limited to ${MAX_SOURCE_LENGTH} characters.`)
    return new Machine(compile(source), this.world, this.playerId, {
      budget: CAST_BUDGET,
      beforeNative: (name, args) => this.beforeNative(name, args),
      validateAction: (name, args, action) => this.validateAction(name, args, action),
    })
  }

  stepMachine(machine: Machine) {
    if (this.stream && machine.active) this.activeMachines.add(machine)
    this.readPhysics()
    const completed = machine.completed
    machine.step()
    if (machine.completed !== completed) {
      const entry = machine.logs.at(-1)
      const op = entry?.kind === 'operation' ? entry.details?.operation : undefined
      const target = entry?.details?.target
      const removed = typeof target === 'string' && !this.world.entities[target]
      const previous = removed ? this.bindings.get(target)?.body.translation() : undefined
      this.reconcile()
      if (typeof target === 'string' && typeof op === 'string') {
        const position = previous ?? this.bindings.get(target)?.body.translation()
        if (op === 'Create') this.queueMagicFx('create', position)
        else if (removed || op === 'Destroy' || op === 'Modify.ReleaseStabilization') this.queueMagicFx('release', position)
        else if (op === 'Modify' || op.startsWith('Modify.')) this.queueMagicFx('cast', position)
      }
      this.refreshStream()
    }
    else if (!machine.active) this.refreshStream()
  }

  /** A single activation receives at most 160 instructions or about 3 ms per frame. */
  slice(machine: Machine) {
    const deadline = performance.now() + 3
    for (let i = 0; machine.active && i < 160 && performance.now() < deadline; i++) {
      this.stepMachine(machine)
    }
  }

  dispose() {
    this.stream?.dispose()
    this.contactEvents.free()
    this.pendingFx.length = 0
    this.activeMachines.clear()
    this.physics.free()
    this.bindings.clear()
    this.colliderIds.clear()
  }
}
