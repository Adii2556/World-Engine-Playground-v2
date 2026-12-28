import * as THREE from 'three'

export type MagicFxKind = 'cast' | 'create' | 'release' | 'impact'
export type MagicFxPosition = Readonly<{ x: number; y: number; z: number }>
export const MAGIC_FX_CAPACITY = 128

type Burst = {
  count: number
  color: THREE.Color
  lifetime: number
  radius: number
  speed: number
  lift: number
  verticalSpread: number
  acceleration: number
  size: number
}

// All distances are in Three/Rapier world metres, with Y up. Acceleration
// here is only for the appearance of the individual sparks.
const bursts: Record<MagicFxKind, Burst> = {
  cast: { count: 12, color: new THREE.Color('#35eaff'), lifetime: 0.48, radius: 0.14,
    speed: 1.25, lift: 0.2, verticalSpread: 0.2, acceleration: 0, size: 0.045 },
  create: { count: 20, color: new THREE.Color('#4effa5'), lifetime: 0.8, radius: 0.4,
    speed: 0.55, lift: 1.2, verticalSpread: 0.6, acceleration: 0.4, size: 0.055 },
  release: { count: 16, color: new THREE.Color('#b878ff'), lifetime: 0.65, radius: 0.26,
    speed: 1.45, lift: 0.65, verticalSpread: 0.8, acceleration: 0, size: 0.06 },
  impact: { count: 10, color: new THREE.Color('#ffad45'), lifetime: 0.35, radius: 0.04,
    speed: 2.3, lift: 1.2, verticalSpread: 1.1, acceleration: -5, size: 0.035 },
}

type Particle = {
  burst: Burst
  age: number
  lifetime: number
  size: number
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
}

/** Cosmetic bursts explicitly triggered by committed host events. Attach to
 * the root scene so that emitted positions use world-space Y-up coordinates.
 */
export class MagicFx {
  private readonly mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false }),
    MAGIC_FX_CAPACITY,
  )
  private readonly pool: Particle[] = Array.from({ length: MAGIC_FX_CAPACITY }, () => ({
    burst: bursts.cast, age: 0, lifetime: 0, size: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
  }))
  private readonly matrix = new THREE.Matrix4()
  private disposed = false
  private randomState = 48271

  constructor(scene: THREE.Scene) {
    this.mesh.name = 'Magic FX'
    this.mesh.count = 0
    this.mesh.visible = false
    // Positions can be anywhere in the streamed world. Skip stale bounds and
    // keep this cosmetic object out of scene raycasts.
    this.mesh.frustumCulled = false
    this.mesh.raycast = () => {}
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAGIC_FX_CAPACITY * 3), 3)
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
    scene.add(this.mesh)
  }

  get activeCount() { return this.mesh.count }

  // Private random stream keeps the cosmetic variation independent of the host.
  private random() {
    this.randomState = (Math.imul(1664525, this.randomState) + 1013904223) >>> 0
    return this.randomState / 4294967296
  }

  /** Emit at a captured Three/Rapier position, returning the number of sparks
   * admitted. Excess sparks are dropped when the fixed pool is full.
   */
  emit(kind: MagicFxKind, position: MagicFxPosition): number {
    if (this.disposed || !Number.isFinite(Math.fround(position.x)) ||
      !Number.isFinite(Math.fround(position.y)) || !Number.isFinite(Math.fround(position.z))) return 0

    const burst = bursts[kind]
    const count = Math.min(burst.count, MAGIC_FX_CAPACITY - this.mesh.count)
    if (count === 0) return 0

    const phase = this.random() * Math.PI * 2
    for (let i = 0; i < count; i++) {
      const index = this.mesh.count++
      const particle = this.pool[index]
      const angle = phase + (i + this.random() * 0.5) * Math.PI * 2 / count
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const radius = burst.radius * (0.7 + this.random() * 0.6)
      const speed = burst.speed * (0.65 + this.random() * 0.7)
      particle.burst = burst
      particle.age = 0
      particle.lifetime = burst.lifetime * (0.8 + this.random() * 0.2)
      particle.size = burst.size * (0.7 + this.random() * 0.6)
      particle.x = position.x + dx * radius
      particle.y = position.y + (this.random() - 0.5) * burst.radius
      particle.z = position.z + dz * radius
      particle.vx = dx * speed
      particle.vy = burst.lift + (this.random() - 0.5) * burst.verticalSpread
      particle.vz = dz * speed
      this.writeMatrix(index, particle)
      this.mesh.setColorAt(index, burst.color)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
    this.mesh.visible = true
    return count
  }

  private writeMatrix(index: number, particle: Particle) {
    const age = particle.age
    const size = particle.size * (1 - age / particle.lifetime)
    this.matrix.makeScale(size, size, size).setPosition(
      particle.x + particle.vx * age,
      particle.y + particle.vy * age + 0.5 * particle.burst.acceleration * age * age,
      particle.z + particle.vz * age,
    )
    this.mesh.setMatrixAt(index, this.matrix)
  }

  /** Advance visual lifetimes in seconds. Only the live prefix is drawn and
   * expired slots are recycled in-place by swapping with the last live slot.
   */
  update(deltaSeconds: number) {
    if (this.disposed || this.mesh.count === 0 || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return

    let colorsChanged = false
    let index = 0
    while (index < this.mesh.count) {
      const particle = this.pool[index]
      particle.age += deltaSeconds
      if (particle.age >= particle.lifetime) {
        const last = --this.mesh.count
        if (index !== last) {
          this.pool[index] = this.pool[last]
          this.pool[last] = particle
          this.mesh.setColorAt(index, this.pool[index].burst.color)
          colorsChanged = true
        }
        continue
      }
      this.writeMatrix(index, particle)
      index++
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (colorsChanged) this.mesh.instanceColor!.needsUpdate = true
    this.mesh.visible = this.mesh.count > 0
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.mesh.count = 0
    this.mesh.visible = false
    this.mesh.removeFromParent()
    this.mesh.dispose()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
