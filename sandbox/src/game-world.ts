import { ChunkStream, chunkAt, retainedMachineIds } from './chunk-stream'
import type { ChunkArchive } from './chunk-stream'
import type { World } from '../../src/world/model'
export type SandboxSnapshot = { version: 1 | 2; world: World; archive: ChunkArchive; playerCoasting?: boolean }
import RAPIER from '@dimforge/rapier3d-compat'
import { compile } from '../../src/language/compiler'
import { Machine } from '../../src/engine/runtime'
import type { Action, Args } from '../../src/engine/native'
import { defaultSettings } from '../../src/engine/costs'
import { scenario } from '../../src/scenarios/library'
import { entity, type Entity, type Geometry, type Vec } from '../../src/world/model'
import { advance, portalDestination } from '../../src/world/simulation'
import type { SupplyLoss } from '../../src/world/stabilization'
import { contactSeconds } from '../../src/world/collision'
import { prepareStructuralDamage, section, solidMatter, structuralLoad, structuralStrength } from '../../src/world/structure'
import { reinforcementFactor } from '../../src/world/reinforcement'
import type { MagicFxKind, MagicFxPosition } from './magic-fx'

export const FIELD_HALF = 32
export const PLAYER_RADIUS = 0.32
export const PLAYER_HALF_HEIGHT = 0.55
export const PLAYER_BOTTOM = PLAYER_HALF_HEIGHT + PLAYER_RADIUS
export const MAX_ENTITIES = 128
export const MAX_SOURCE_LENGTH = 16_000
export const CAST_BUDGET = 20_000
const MAX_SPELL_SPEED = 120
const MAX_SPELL_HEIGHT = 256
const MAX_BODY_MASS = 10_000
const MAX_BODY_DIMENSION = 6
// Keep single-precision position resolution below 1 cm for the smallest
// supported colliders, as well as keeping terrain chunk indices representable.
const MAX_STREAM_SPELL_COORDINATE = 2 ** 16
const MAX_PENDING_FX = 32

// WEP is Z-up; Three and Rapier are Y-up with forward along -Z.
export const to3 = ([x, y, z]: Vec) => ({ x, y: z, z: -y })
export const from3 = ({ x, y, z }: RAPIER.Vector): Vec => [x, -z, y]
const same = (a: Vec, b: Vec) => a.every((v, i) => v === b[i])
const yawRotation = (degrees: number) => {
  const half = (degrees % 360) * Math.PI / 360
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }
}
const bodyYaw = (body: RAPIER.RigidBody) => {
  const q = body.rotation()
  return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)) * 180 / Math.PI
}

export type Controls = { x: number; z: number; sprint: boolean; jump: boolean }
export const idleControls: Controls = { x: 0, z: 0, sprint: false, jump: false }

type Binding = {
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  position: Vec
  velocity: Vec
  angle: number
  physicalYaw: number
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
  'Temporal.Record', 'Temporal.Reverse', 'Spatial.Connect', 'Spatial',
])
const bodyProperties = new Set(['Mass', 'Quantity', 'Density', 'Geometry'])
const editableProperties = new Set(['Position', 'Velocity', 'Angle', 'Direction', 'Name', 'Condition', 'Temperature', 'Pressure', 'Resistance', ...bodyProperties])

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
  private readonly impacts: { ids: string[]; normal: Vec; impulse: number }[] = []
  private readonly activeMachines = new Set<Machine>()
  private controls: Controls = idleControls
  private playerCoasting = false
  grounded = false
  physicsSteps = 0

  constructor(populate = true, snapshot?: SandboxSnapshot) {
    try {
      this.physics.integrationParameters.maxCcdSubsteps = 4
      if (snapshot) {
        if (!populate || ![1, 2].includes(snapshot.version) || snapshot.world.executor !== this.playerId) throw Error('Incompatible sandbox snapshot.')
        if (snapshot.playerCoasting !== undefined && typeof snapshot.playerCoasting !== 'boolean') throw Error('Invalid saved player motion mode.')
        this.world = structuredClone(snapshot.world)
        this.playerCoasting = snapshot.playerCoasting ?? false
      } else {
        this.world.name = 'Groundworks'
        this.world.rules = structuredClone(defaultSettings)
        this.player.Position = [0, 0, PLAYER_BOTTOM + 0.03]
      }
      const self = this.player
      self.discipline ??= { mastery: 0.95, control: 0.95 }
      if (populate) {
        this.stream = new ChunkStream(this.world, this.physics, { reserveEntities: 16, maxEntities: MAX_ENTITIES })
        if (snapshot) {
          this.stream.restoreArchive(snapshot.archive, e => this.validateSavedBody(e))
        }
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
    return { version: 2, world: structuredClone(this.world), archive: this.stream.snapshotArchive(), playerCoasting: this.playerCoasting }
  }

  get player() { return entity(this.world, this.playerId) }
  get playerBody() { return this.bindings.get(this.playerId)!.body }

  private sensorBody(e: Entity) {
    return e.kind === 'phenomenon' || e.kind === 'energy' || e.Material === 'Air'
  }

  private validateMaterialState(e: Entity) {
    const material = (this.world.rules ?? defaultSettings).materials[e.Material]
    if (!material || material.kind !== e.kind) throw Error(`Unsupported material or blueprint category for ${e.Material}.`)
    if (e.kind === 'phenomenon' && e.Material === 'Fire' || e.kind === 'energy' && e.Material === 'Energy') return
    if (e.kind !== 'matter') throw Error(`Unsupported body category ${e.kind}.`)
    if (e.Material === 'Air' && material.State === 'gas') return
    if (e.Material === 'Water') {
      if (material.State === 'liquid' &&
          (material.MeltingPointC === undefined || e.Temperature >= material.MeltingPointC) &&
          (material.BoilingPointC === undefined || e.Temperature < material.BoilingPointC)) return
      throw Error('The sandbox supports only liquid Water; ice and vapor representations are deferred.')
    }
    if (!solidMatter(e, material)) throw Error(`The sandbox cannot represent this physical phase of ${e.Material}.`)
  }

  private validateSavedBody(e: Entity) {
    const isPlayer = e.Identity === this.playerId
    if (!isPlayer) this.validateMaterialState(e)
    if ((isPlayer ? e.kind !== 'living' || !e.Energy : !!e.Energy) ||
        (e.kind === 'living' || e.kind === 'matter') && !(Math.fround(e.Mass) > 0) || !Number.isFinite(Math.fround(e.Mass)) || e.Mass > MAX_BODY_MASS ||
        e.scale !== 1 || e.TimeRate !== 1 || e.isolated || e.spacetime || e.Acceleration.some(n => n !== 0)) {
      throw Error(`Unsupported saved physical state for ${e.Identity}.`)
    }
    if (!isPlayer && dimensions(e.Geometry).some(n => !(Math.fround(n) > 0) || n > MAX_BODY_DIMENSION)) {
      throw Error(`Unrepresentable saved geometry for ${e.Identity}.`)
    }
    if ([...e.Position, ...e.Velocity].some(n => !Number.isFinite(Math.fround(n)))) {
      throw Error(`Unrepresentable saved position or motion for ${e.Identity}.`)
    }
    // Physical traversal can cross the conservative spell-placement boundary.
    // Preserve such saves, provided their terrain coordinates remain representable.
    try { chunkAt(e.Position) } catch { throw Error(`Unrepresentable saved position for ${e.Identity}.`) }
  }

  private attach(e: Entity) {
    const pos = to3(e.Position), vel = to3(e.Velocity)
    const isPlayer = e.Identity === this.playerId
    const sensor = !isPlayer && this.sensorBody(e)
    const desc = (sensor ? RAPIER.RigidBodyDesc.kinematicVelocityBased() : RAPIER.RigidBodyDesc.dynamic())
      .setTranslation(pos.x, pos.y, pos.z).setLinvel(vel.x, vel.y, vel.z)
      .setRotation(yawRotation(e.Angle)).enabledRotations(false, !isPlayer, false).setCcdEnabled(true)
    const body = this.physics.createRigidBody(desc)
    const collider = this.physics.createCollider(
      (isPlayer ? RAPIER.ColliderDesc.capsule(PLAYER_HALF_HEIGHT, PLAYER_RADIUS) : colliderFor(e.Geometry))
        .setMass(e.Mass).setFriction(isPlayer ? 0.15 : 0.65).setRestitution(0).setSensor(sensor)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body,
    )
    const binding: Binding = { body, collider, position: [...e.Position] as Vec, velocity: [...e.Velocity] as Vec, angle: e.Angle, physicalYaw: bodyYaw(body), geometryKey: JSON.stringify(e.Geometry), mass: e.Mass }
    this.bindings.set(e.Identity, binding)
    this.colliderIds.set(collider.handle, e.Identity)
    this.readBody(e, binding)
  }

  private readBody(e: Entity, binding: Binding) {
    e.Position = binding.position = from3(binding.body.translation())
    e.Velocity = binding.velocity = from3(binding.body.linvel())
    if (e.Identity !== this.playerId) {
      const yaw = bodyYaw(binding.body)
      const delta = (yaw - binding.physicalYaw + 540) % 360 - 180
      e.Angle = binding.angle += delta
      binding.physicalYaw = yaw
    }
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
        binding.collider = this.physics.createCollider(colliderFor(e.Geometry).setMass(e.Mass).setFriction(0.65).setRestitution(0).setSensor(this.sensorBody(e))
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
      if (accelerated) {
        binding.body.setLinvel(to3(e.Velocity), true)
        if (id === this.playerId) this.playerCoasting = true
      }
      if (rotated) {
        binding.body.setRotation(yawRotation(e.Angle), true)
        binding.physicalYaw = bodyYaw(binding.body)
        binding.angle = e.Angle
      }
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
      const hit = this.physics.castRayAndGetNormal(ray, PLAYER_BOTTOM + 0.065, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, body)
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
    if (!started) return
    const a = this.physics.getCollider(first), b = this.physics.getCollider(second)
    if (!a || !b) return
    let position: MagicFxPosition | undefined
    let impulse = 0, normal: Vec = [0, 0, 1]
    this.physics.contactPair(a, b, manifold => {
      if (manifold.numSolverContacts() === 0) return
      // Only real contact starts with a solver impulse qualify as impacts.
      for (let i = 0; i < manifold.numContacts(); i++) {
        const value = manifold.contactImpulse(i)
        if (value <= 0) continue
        impulse += value
        if (!position) {
          position = manifold.solverContactPoint(0) ?? undefined
          normal = from3(manifold.normal())
        }
      }
    })
    this.queueMagicFx('impact', position)
    if (Number.isFinite(impulse) && impulse > 0) {
      const ids = [this.colliderIds.get(first), this.colliderIds.get(second)].filter((id): id is string => !!id)
      this.impacts.push({ ids, impulse, normal })
    }
  }

  private applyImpacts() {
    const settings = this.world.rules ?? defaultSettings
    let changed = false
    for (const impact of this.impacts.splice(0)) {
      const sections = impact.ids.flatMap(id => {
        const e = this.world.entities[id], material = e && settings.materials[e.Material]
        if (!e || id === this.playerId || !solidMatter(e, material) || structuralStrength(e, material, 'Compression') === undefined) return []
        const yaw = (e.Angle % 360) * Math.PI / 180
        const [x, y, z] = impact.normal
        const local = [Math.abs(x * Math.cos(yaw) + y * Math.sin(yaw)), Math.abs(-x * Math.sin(yaw) + y * Math.cos(yaw)), Math.abs(z)]
        const axis = ['Cylinder', 'Cone'].includes(e.Geometry.shape) ? 'Z' : ['X', 'Y', 'Z'][local.indexOf(Math.max(...local))]
        return [{ e, material, axis, area: section(e.Geometry, axis).area }]
      })
      if (!sections.length) continue
      // Rapier does not give a contact patch area. Use the smaller representative
      // structural section, and WEP's existing contact-duration calibration.
      const area = Math.min(...sections.map(s => s.area))
      for (const { e, material, axis } of sections) {
        const load = structuralLoad(e, material, impact.impulse / contactSeconds, 'Compression', axis, undefined, area,
          reinforcementFactor(this.world, e, settings.materials))
        if (load.conditionAfter === e.Condition) continue
        const position = this.bindings.get(e.Identity)?.body.translation()
        prepareStructuralDamage(this.world, e, load.conditionAfter)()
        changed = true
        if (!this.world.entities[e.Identity]) this.queueMagicFx('release', position)
      }
    }
    if (changed) this.reconcile()
    this.refreshStream()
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
    if (this.controls.x || this.controls.z) this.playerCoasting = false
    const factor = this.playerCoasting ? 0 : Math.min(1, maxChange / (Math.hypot(dx, dz) || 1))
    const jump = this.controls.jump && this.grounded
    const velocity = { x: current.x + dx * factor, y: jump ? 5.4 : current.y, z: current.z + dz * factor }
    if (jump) this.grounded = false
    if (velocity.x !== current.x || velocity.y !== current.y || velocity.z !== current.z) player.setLinvel(velocity, true)
    this.controls.jump = false
    // CCD alone can still allow excessive penetration for tiny, fast bodies.
    // Split only high-speed intervals; the sum remains exactly the WEP segment.
    let fastest = 0
    for (const binding of this.bindings.values()) {
      if (!binding.body.isDynamic()) continue
      const v = binding.body.linvel()
      fastest = Math.max(fastest, Math.hypot(v.x, v.y, v.z))
    }
    const substeps = fastest > 30 ? Math.min(32, Math.ceil(fastest * elapsed / 0.08)) : 1
    this.physics.timestep = elapsed / substeps
    for (let i = 0; i < substeps; i++) {
      this.physics.step(this.contactEvents)
      this.physicsSteps++
      this.contactEvents.drainCollisionEvents(this.onCollision)
    }
    if (this.world.links.length) {
      let teleported = false
      // Evaluate every crossing using the pre-step WEP positions of the anchors.
      for (const [id, binding] of this.bindings) {
        const position = from3(binding.body.translation())
        const destination = portalDestination(this.world, entity(this.world, id), position)
        if (destination !== position) {
          binding.body.setTranslation(to3(destination), true)
          teleported = true
        }
      }
      if (teleported) this.physics.propagateModifiedBodyPositionsToColliders()
    }
    this.readPhysics()
  }

  step(dt: number, controls: Controls = idleControls) {
    this.controls = { ...controls }
    return advance(this.world, dt, this.world.rules, undefined, {
      step: elapsed => this.physicalStep(elapsed),
      afterSegment: () => this.applyImpacts(),
      onSupplyLoss: loss => {
        const position = !this.world.entities[loss.target] ? this.bindings.get(loss.target)?.body.translation() : undefined
        this.reconcile()
        this.queueMagicFx('release', position)
        this.supplyLosses.push(loss)
        if (this.supplyLosses.length > 40) this.supplyLosses.shift()
      },
    })
  }

  private beforeNative(name: string, args: Args) {
    if (this.stream && (name === 'Observe.Search' || name === 'Observe.Detect')) this.stream.assertDetectionRadius(args.Radius)
    if (!supportedOperations.has(name)) throw Error(`${name} is not supported in the 3D sandbox yet.`)
    if (name === 'Spatial' && args.Transformation !== 'Connect') throw Error(`Spatial.${args.Transformation} is not supported in the 3D sandbox yet.`)
    if (name === 'Modify' && !editableProperties.has(args.Property.field)) {
      throw Error(`Modify(${args.Property.field}) is not supported in the 3D sandbox yet.`)
    }
    const id = args.Target?.id ?? args.Property?.id ?? args.State?.id
    if (id === this.playerId && (name === 'Modify.Transform' || name === 'Modify' && bodyProperties.has(args.Property.field))) throw Error('Transforming the player capsule is not supported in the sandbox.')
    if (id === this.playerId && (name === 'Destroy' || name === 'Modify.ApplyLoad' || name === 'Modify.Rotate' || name === 'Temporal.Reverse' ||
      name === 'Modify' && ['Angle', 'Direction', 'Condition', 'Temperature'].includes(args.Property.field))) {
      throw Error(`The player capsule is controlled by movement and mouse look; ${name} cannot change it in this milestone.`)
    }
    if (name === 'Create') {
      if (args.RawMaterials === undefined && this.bindings.size >= MAX_ENTITIES) throw Error(`The sandbox supports at most ${MAX_ENTITIES} active bodies.`)
    }
  }

  private validateAction(name: string, args: Args, action: Action) {
    const e = action.proposedEntity
    if (!e) return
    const creating = name === 'Create'
    const field = name === 'Modify' ? args.Property.field : undefined
    const reversing = name === 'Temporal.Reverse'
    const resizing = reversing || name === 'Modify.Transform' || field !== undefined && bodyProperties.has(field)
    if (creating || resizing || field === 'Temperature') this.validateMaterialState(e)
    if (creating && action.reconstructionInputs) {
      const survivors = new Set(action.reconstructionRemainders?.map(body => body.Identity))
      const consumed = new Set(action.reconstructionInputs.filter(input => !survivors.has(input.id)).map(input => input.id)).size
      if (this.bindings.size - consumed >= MAX_ENTITIES) throw Error(`The sandbox supports at most ${MAX_ENTITIES} active bodies.`)
      for (const remainder of action.reconstructionRemainders ?? []) {
        this.validateBodySize(remainder)
        const temporary = remainder.provenance?.additions?.reduce((sum, share) => sum + share.massKg, 0) ?? 0
        if (temporary >= remainder.Mass) throw Error('Reconstruction would leave a donor with only temporary material; the sandbox cannot represent its later zero-mass body.')
      }
    }
    if (creating || resizing) {
      this.validateBodySize(e)
      if (e.Acceleration.some(n => n !== 0)) throw Error('Sustained acceleration on created bodies is unsupported in the 3D sandbox.')
    }
    if (creating || resizing || name === 'Modify.Move' || field === 'Position') {
      const half = e.Identity === this.playerId ? PLAYER_BOTTOM : dimensions(e.Geometry)[2] / 2
      const [x, y, z] = e.Position
      if (this.stream && (Math.abs(x) > MAX_STREAM_SPELL_COORDINATE || Math.abs(y) > MAX_STREAM_SPELL_COORDINATE)) {
        throw Error('Target position is outside the numeric range supported by streamed terrain (±65,536 m).')
      }
      if ((!this.stream && (Math.abs(x) > FIELD_HALF - 1.5 || Math.abs(y) > FIELD_HALF - 1.5)) || z < half - 0.02 || z > MAX_SPELL_HEIGHT) {
        throw Error('Target position is outside the sandbox field or would place the body below ground.')
      }
    }
    if (creating || reversing || name === 'Modify.ApplyForce' || field === 'Velocity') {
      if (Math.hypot(...e.Velocity) > MAX_SPELL_SPEED) throw Error(`The 3D sandbox supports spell velocities up to ${MAX_SPELL_SPEED} m/s.`)
    }
    if ((creating || reversing || name === 'Modify.Rotate' || field === 'Angle') && Math.abs(e.Angle) > 36000) {
      throw Error('The 3D sandbox supports yaw angles within ±36,000 degrees.')
    }
    if ((creating || field === 'Name') && e.Name.length > 80) throw Error('Entity names may be at most 80 characters.')
  }

  private validateBodySize(e: Entity) {
    const size = dimensions(e.Geometry)
    if (e.kind === 'matter' && e.Mass < 0.001 || e.Mass > MAX_BODY_MASS || size.some(v => v < 0.04 || v > MAX_BODY_DIMENSION)) {
      throw Error(`Matter mass must be 0.001–${MAX_BODY_MASS} kg, and body dimensions must be between 0.04 and ${MAX_BODY_DIMENSION} m.`)
    }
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
        else if (op === 'Modify' || op.startsWith('Modify.') || op === 'Temporal.Reverse' || op === 'Spatial.Connect' || op === 'Spatial') this.queueMagicFx('cast', position)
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
