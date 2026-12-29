import RAPIER from '@dimforge/rapier3d-compat'
import type { Machine } from '../../src/engine/runtime'
import { validateWorld } from '../../src/playground/storage'
import { defaultSettings } from '../../src/engine/costs'
import { defaultBody } from '../../src/world/geometry'
import { add, defaults, distance, proposeEntity, removeEntity, type Entity, type Geometry, type Vec, type World } from '../../src/world/model'
type CompactRock = { slot: string; Position: Vec; Velocity: Vec }
type ArchivedEntity = Entity | CompactRock
export type ChunkArchive = {
  seed: number; visited: string[]; slotIds: [string, string][]; dormant: Entity[]
  // Older snapshots contain only full dormant records. New snapshots can also
  // reconstruct unchanged procedural bodies from the saved seed and rules.
  procedural?: [string, CompactRock][]
}

export const CHUNK_SIZE = 32
export const ROCKS_PER_CHUNK = 4
export type ChunkCoord = { x: number; y: number }
export type RockSlot = { key: string; name: string; position: Vec; geometry: Geometry }
export type TerrainChunk = ChunkCoord & { key: string; center: Vec; collider: RAPIER.Collider }
export type ChunkStreamOptions = {
  seed?: number
  /** Number of extra chunks on each side of the player's chunk. */
  radius?: number
  /** Total live WEP entities, including the player and pinned effects. */
  maxEntities?: number
  reserveEntities?: number
}

export const chunkKey = ({ x, y }: ChunkCoord) => `${x},${y}`

function requiresLiveEntity(e: Entity) {
  const origin = e.provenance
  return !!(e.Energy || e.bound || origin?.origin === 'temporary' || origin?.additions?.length ||
    e.reinforcement || e.spacetime || e.isolated || e.scale !== 1 || e.TimeRate !== 1)
}

/** WEP is Z-up, so only the first two components determine a chunk. */
export function chunkAt([x, y, z]: Vec): ChunkCoord {
  const coord = { x: Math.floor(x / CHUNK_SIZE) || 0, y: Math.floor(y / CHUNK_SIZE) || 0 }
  const valid = (value: number) => Number.isSafeInteger(value * CHUNK_SIZE) &&
    Math.fround(value * CHUNK_SIZE) < Math.fround((value + 1) * CHUNK_SIZE)
  if (![x, y, z].every(Number.isFinite) || !valid(coord.x) || !valid(coord.y))
    throw Error('Position is outside the numeric range of terrain chunks.')
  return coord
}

function randomFor(seed: number, key: string) {
  // Hash the complete signed coordinates independently of visitation order.
  let state = 2166136261
  for (const character of `${seed}:${key}`) state = Math.imul(state ^ character.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable logical slots; numeric WEP identities are allocated on first visit. */
export function rockSlots(seed: number, coord: ChunkCoord): RockSlot[] {
  const key = chunkKey(coord)
  return Array.from({ length: ROCKS_PER_CHUNK }, (_, index) => {
    const slot = `${key}:${index}`
    if (coord.x === 0 && coord.y === 0 && index === 0) {
      return { key: slot, name: 'Ground sample', position: [0, 3, 0.24],
        geometry: { tag: 'geometry', shape: 'Sphere', dims: { Radius: 0.21 } } }
    }
    const random = randomFor(seed, slot)
    const x = coord.x * CHUNK_SIZE + 8 + (index % 2) * 16 + (random() - 0.5) * 10
    const y = coord.y * CHUNK_SIZE + 8 + Math.floor(index / 2) * 16 + (random() - 0.5) * 10
    const geometry: Geometry = random() < 0.58
      ? { tag: 'geometry', shape: 'Sphere', dims: { Radius: 0.12 + random() * 0.26 } }
      : { tag: 'geometry', shape: 'Cuboid', dims: { Length: 0.22 + random() * 0.46, Width: 0.2 + random() * 0.36, Height: 0.18 + random() * 0.37 } }
    const halfHeight = geometry.shape === 'Sphere' ? geometry.dims.Radius : geometry.dims.Height / 2
    return { key: slot, name: `Rock ${slot}`, position: [x, y, halfHeight + 0.03], geometry }
  })
}

/** Find live entity/property/record references, including nested function scopes. */
export function retainedMachineIds(...machines: Machine[]): Set<string> {
  const ids = new Set<string>(), seen = new Set<object>(), pending: unknown[] = []
  for (const machine of machines) {
    if (!machine.active) continue
    ids.add(machine.executor)
    pending.push(machine.stack, machine.variables, machine.result)
    for (const frame of machine.frames) pending.push(...frame.scopes)
  }
  while (pending.length) {
    const value = pending.pop()
    if (!value || typeof value !== 'object' || seen.has(value)) continue
    seen.add(value)
    if (Array.isArray(value)) pending.push(...value)
    else if (value instanceof Map) {
      for (const item of value.values()) pending.push(item)
    } else {
      const ref = value as { tag?: string; id?: string; Value?: unknown }
      if (ref.tag === 'envelope') pending.push(ref.Value)
      else if (ref.id && ['entity', 'property', 'energyRef', 'record'].includes(ref.tag ?? '')) ids.add(ref.id)
    }
  }
  return ids
}

/** Flat Rapier terrain and an in-memory archive of complete WEP entity records.
 * Call update only after mirroring physics and committing any native operation,
 * then let the host reconcile its body/mesh registries before the next step.
 */
export class ChunkStream {
  readonly seed: number
  readonly radius: number
  readonly maxEntities: number
  readonly reserveEntities: number
  private readonly visited = new Set<string>()
  private readonly slotIds = new Map<string, string>()
  private readonly idSlots = new Map<string, string>()
  private readonly terrain = new Map<string, TerrainChunk>()
  private readonly dormant = new Map<string, ArchivedEntity>()
  private readonly byChunk = new Map<string, Set<string>>()
  private disposed = false
  private detectionLimit: number | undefined

  constructor(readonly world: World, readonly physics: RAPIER.World, options: ChunkStreamOptions = {}) {
    this.seed = options.seed ?? 48271
    this.radius = options.radius ?? 1
    this.maxEntities = options.maxEntities ?? 80
    this.reserveEntities = options.reserveEntities ?? 0
    if (!Number.isSafeInteger(this.seed) || !Number.isInteger(this.radius) || this.radius < 0 || this.radius > 4 ||
        !Number.isSafeInteger(this.maxEntities) || this.maxEntities < 1) throw Error('Invalid chunk stream options.')
    if (!Number.isSafeInteger(this.reserveEntities) || this.reserveEntities < 0 || this.reserveEntities >= this.maxEntities) throw Error('Invalid entity reserve.')
  }

  get loadedChunks(): ReadonlyMap<string, TerrainChunk> { return this.terrain }
  get archivedCount() { return this.dormant.size }
  get visitedCount() { return this.visited.size }
  /** Includes tombstones; a destroyed slot's former identity is never reused. */
  identityForSlot(key: string) { return this.slotIds.get(key) }
  /** Explicit detection radii must be strictly below this distance in metres. */
  get detectionRadius() { return this.detectionLimit ?? 0 }
  snapshotArchive(): ChunkArchive {
    const dormant: Entity[] = [], procedural: [string, CompactRock][] = []
    for (const [id, record] of this.dormant) {
      if ('slot' in record) procedural.push([id, record])
      else dormant.push(record)
    }
    return structuredClone({ seed: this.seed, visited: [...this.visited], slotIds: [...this.slotIds], dormant, procedural })
  }

  private proceduralRock(id: string, key: string): Entity {
    const [x, y, index] = key.split(/[:,]/).map(Number)
    const slot = rockSlots(this.seed, { x, y })[index]
    const ground = this.world.rules?.materials.Ground ?? defaults.Ground
    const body = defaultBody(ground, { Geometry: slot.geometry })
    // Recreate this already allocated identity without changing the live sequence.
    return proposeEntity({ ...this.world, entities: {}, next: Number(id.slice(4)) }, slot.name, 'Ground', slot.position, ground, body)
  }

  private compact(e: Entity): ArchivedEntity {
    const slot = this.idSlots.get(e.Identity)
    if (slot) {
      const original = this.proceduralRock(e.Identity, slot)
      // Preserve all magical and physical changes. Motion alone is the common
      // case and is stored at full precision without copying fixed metadata.
      const keys = new Set([...Object.keys(original), ...Object.keys(e)]) as Set<keyof Entity>
      keys.delete('Position'); keys.delete('Velocity')
      if ([...keys].every(key => JSON.stringify(e[key]) === JSON.stringify(original[key]))) {
        return { slot, Position: [...e.Position], Velocity: [...e.Velocity] }
      }
    }
    return structuredClone(e)
  }

  private materialize(id: string, record: ArchivedEntity): Entity {
    return 'slot' in record
      ? { ...this.proceduralRock(id, record.slot), Position: record.Position, Velocity: record.Velocity }
      : record
  }

  restoreArchive(a: ChunkArchive, validatePhysical?: (e: Entity) => void) {
    if (!a || a.seed !== this.seed || this.visited.size || this.dormant.size ||
        !Array.isArray(a.visited) || !Array.isArray(a.slotIds) || !Array.isArray(a.dormant)) throw Error('Invalid chunk archive state.')
    const visited = new Set(a.visited)
    if (visited.size !== a.visited.length || [...visited].some(key => {
      if (typeof key !== 'string' || !/^-?\d+,-?\d+$/.test(key)) return true
      const [x, y] = key.split(',').map(Number)
      return chunkKey({ x, y }) !== key || !Number.isSafeInteger(x * CHUNK_SIZE) || !Number.isSafeInteger(y * CHUNK_SIZE)
    })) throw Error('Invalid visited chunk coordinates.')
    const validId = (id: string) => {
      const n = typeof id === 'string' ? Number(id.slice(4)) : NaN
      return Number.isSafeInteger(n) && n >= 1 && n < this.world.next && id === `ENT-${String(n).padStart(3, '0')}`
    }
    if (Object.keys(this.world.entities).some(id => !validId(id))) throw Error('Invalid active entity identity.')
    const slots = new Map<string, string>(), generatedIds = new Set<string>()
    for (const pair of a.slotIds) {
      if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string') throw Error('Invalid chunk slot.')
      const [key, id] = pair, match = /^(.+):([0-3])$/.exec(key)
      if (!match || !visited.has(match[1]) || !validId(id) || slots.has(key) || generatedIds.has(id) || id === this.world.executor)
        throw Error('Invalid or duplicate chunk slot identity.')
      slots.set(key, id)
      generatedIds.add(id)
    }
    if (slots.size !== visited.size * ROCKS_PER_CHUNK) throw Error('Incomplete chunk slot history.')
    const entities = { ...this.world.entities }, archived: Entity[] = []
    for (const e of structuredClone(a.dormant)) {
      if (!e || !validId(e.Identity) || Object.hasOwn(entities, e.Identity) || requiresLiveEntity(e) ||
          this.world.links.some(link => link.a === e.Identity || link.b === e.Identity))
        throw Error('Invalid or duplicate archived entity.')
      chunkAt(e.Position)
      entities[e.Identity] = e
      archived.push(e)
    }
    if (a.procedural !== undefined && !Array.isArray(a.procedural)) throw Error('Invalid procedural archive.')
    for (const pair of a.procedural ?? []) {
      if (!Array.isArray(pair) || pair.length !== 2) throw Error('Invalid procedural archive record.')
      const [id, record] = pair
      if (!record || !validId(id) || slots.get(record.slot) !== id || Object.hasOwn(entities, id)) {
        throw Error('Invalid or duplicate procedural entity.')
      }
      const e = this.materialize(id, structuredClone(record))
      chunkAt(e.Position)
      entities[id] = e
      archived.push(e)
    }
    // Validate the complete saved WEP state using its own version-2 validator.
    const checked = validateWorld({ ...this.world, entities }, defaultSettings)
    for (const e of Object.values(checked.entities)) validatePhysical?.(e)
    Object.assign(this.world, { ...checked, entities: this.world.entities })
    for (const key of visited) this.visited.add(key)
    for (const [key, id] of slots) { this.slotIds.set(key, id); this.idSlots.set(id, key) }
    for (const e of archived) {
      const key = chunkKey(chunkAt(e.Position)), ids = this.byChunk.get(key) ?? new Set<string>()
      ids.add(e.Identity)
      this.byChunk.set(key, ids)
      this.dormant.set(e.Identity, this.compact(e))
    }
  }
  private archive(e: Entity) {
    const key = chunkKey(chunkAt(e.Position))
    const ids = this.byChunk.get(key) ?? new Set<string>()
    ids.add(e.Identity)
    this.byChunk.set(key, ids)
    this.dormant.set(e.Identity, this.compact(e))
    removeEntity(this.world, e.Identity)
  }

  private restore(id: string) {
    const record = this.dormant.get(id)!
    const e = this.materialize(id, record)
    if (Object.hasOwn(this.world.entities, id)) throw Error(`Archived entity identity ${id} is already in use.`)
    const key = chunkKey(chunkAt(e.Position)), ids = this.byChunk.get(key)!
    ids.delete(id)
    if (!ids.size) this.byChunk.delete(key)
    this.dormant.delete(id)
    // This ID was allocated by WEP previously. Restoring it must not advance or rewind next.
    this.world.entities[id] = e
  }

  private generate(coord: ChunkCoord) {
    const key = chunkKey(coord)
    if (this.visited.has(key)) return
    const ground = this.world.rules?.materials.Ground ?? defaults.Ground
    for (const slot of rockSlots(this.seed, coord)) {
      if (this.slotIds.has(slot.key)) continue
      const body = defaultBody(ground, { Geometry: slot.geometry })
      const e = add(this.world, slot.name, 'Ground', slot.position, ground, body)
      this.slotIds.set(slot.key, e.Identity)
      this.idSlots.set(e.Identity, slot.key)
      this.archive(e)
    }
    // Never regenerate a visited chunk, including deleted or migrated slots.
    this.visited.add(key)
  }

  /** Keep all entities with clock obligations and explicit live spell references. */
  private pinned(ids: Iterable<string>) {
    const pinned = new Set(ids)
    pinned.add(this.world.executor)
    for (const e of Object.values(this.world.entities)) {
      const origin = e.provenance
      if (requiresLiveEntity(e)) pinned.add(e.Identity)
      if (origin?.origin === 'temporary') pinned.add(origin.supplier)
      for (const share of origin?.additions ?? []) pinned.add(share.supplier)
      if (e.reinforcement) pinned.add(e.reinforcement.supplier)
      for (const supply of Object.values(e.spacetime ?? {})) pinned.add(supply.supplier)
    }
    for (const link of this.world.links) {
      pinned.add(link.a)
      pinned.add(link.b)
      if (link.supply) pinned.add(link.supply.supplier)
    }
    for (const id of pinned) if (!this.world.entities[id] && !this.dormant.has(id)) pinned.delete(id)
    return pinned
  }

  /** Apply residency changes, without stepping physics or changing WEP's clock.
   * Unloaded independent entities pause at their last synchronized state.
   * Pass the IDs stored in live Machine references as retainIds.
   * Returns true when terrain or WEP membership changed.
   */
  update(position: Vec, retainIds: Iterable<string> = []): boolean {
    if (this.disposed) throw Error('Chunk stream has been disposed.')
    const center = chunkAt(position)
    const pinned = this.pinned(retainIds)
    if (pinned.size > this.maxEntities) throw Error('Too many pinned entities for the chunk stream. Limit creation before committing spells.')

    const neighborhood = new Map<string, ChunkCoord>()
    for (let x = center.x - this.radius; x <= center.x + this.radius; x++) {
      for (let y = center.y - this.radius; y <= center.y + this.radius; y++) {
        const coord = { x, y }
        neighborhood.set(chunkKey(coord), coord)
        this.generate(coord)
      }
    }

    // Rank live and archived independent entities together. Migration follows the
    // actual Position, never the original procedural slot. If a player concentrates
    // too many rocks in one area, the nearest stay resident and the rest stay saved.
    const candidates: { id: string; distance: number }[] = []
    for (const e of Object.values(this.world.entities)) {
      if (!pinned.has(e.Identity) && neighborhood.has(chunkKey(chunkAt(e.Position)))) candidates.push({ id: e.Identity, distance: distance(position, e.Position) })
    }
    for (const key of neighborhood.keys()) {
      for (const id of this.byChunk.get(key) ?? []) if (!pinned.has(id)) candidates.push({ id, distance: distance(position, this.dormant.get(id)!.Position) })
    }
    const ranked = candidates.sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id))
    const room = Math.max(0, this.maxEntities - this.reserveEntities - pinned.size)
    const keep = new Set([...pinned, ...ranked.slice(0, room).map(e => e.id)])

    let changed = false
    // Evict before restoring so the live population never grows during reconciliation.
    for (const e of Object.values(this.world.entities)) {
      if (keep.has(e.Identity)) continue
      this.archive(e)
      changed = true
    }
    for (const id of keep) {
      if (!this.dormant.has(id)) continue
      this.restore(id)
      changed = true
    }

    const ground = new Map(neighborhood)
    // Supplied bodies and live spell targets need real ground even when distant.
    for (const id of pinned) {
      const coord = chunkAt(this.world.entities[id].Position)
      ground.set(chunkKey(coord), coord)
    }
    for (const [key, chunk] of this.terrain) {
      if (ground.has(key)) continue
      this.physics.removeCollider(chunk.collider, true)
      this.terrain.delete(key)
      changed = true
    }
    for (const [key, coord] of ground) {
      if (this.terrain.has(key)) continue
      const [x, y] = [(coord.x + 0.5) * CHUNK_SIZE, (coord.y + 0.5) * CHUNK_SIZE]
      const collider = this.physics.createCollider(RAPIER.ColliderDesc.cuboid(CHUNK_SIZE / 2, 0.25, CHUNK_SIZE / 2)
        .setTranslation(x, -0.25, -y).setFriction(0.8))
      this.terrain.set(key, { ...coord, key, center: [x, y, 0], collider })
      changed = true
    }

    const minX = (center.x - this.radius) * CHUNK_SIZE, maxX = (center.x + this.radius + 1) * CHUNK_SIZE
    const minY = (center.y - this.radius) * CHUNK_SIZE, maxY = (center.y + this.radius + 1) * CHUNK_SIZE
    this.detectionLimit = Math.min(position[0] - minX, maxX - position[0], position[1] - minY, maxY - position[1],
      ranked[room]?.distance ?? Infinity)
    return changed
  }

  /** Use in the host's pre-charge Detect/Search guard. Omitted radius searches
   * the resident WEP registry, an explicit loaded-world gameplay domain. */
  assertDetectionRadius(radius?: number) {
    if (this.detectionLimit === undefined) throw Error('Terrain has not been streamed.')
    if (radius !== undefined && (!Number.isFinite(radius) || radius < 0 || radius >= this.detectionLimit))
      throw Error(`Detection radius must be below ${this.detectionLimit.toFixed(2)} m in the currently loaded terrain.`)
  }

  /** Dispose before freeing Rapier. The host owns dynamic bodies, meshes and World. */
  dispose() {
    if (this.disposed) return
    for (const chunk of this.terrain.values()) this.physics.removeCollider(chunk.collider, true)
    this.terrain.clear()
    this.visited.clear()
    this.slotIds.clear()
    this.idSlots.clear()
    this.dormant.clear()
    this.byChunk.clear()
    this.detectionLimit = undefined
    this.disposed = true
  }
}
