import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import type { Entity } from '../../src/world/model'
import { FIELD_HALF, SandboxWorld } from './game-world'
import { CHUNK_SIZE } from './chunk-stream'
import { MagicFx, type MagicFxKind, type MagicFxPosition } from './magic-fx'

type Pulse = { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; age: number }

/** Rendering only. All moving transforms are read from Rapier. */
export class GameScene {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  private readonly fx = new MagicFx(this.scene)
  readonly camera = new THREE.PerspectiveCamera(73, 1, 0.06, 130)
  readonly meshes = new Map<string, THREE.Mesh>()
  readonly terrainMeshes = new Map<string, THREE.Mesh>()
  private readonly terrainGeometry?: THREE.PlaneGeometry
  private readonly terrainMaterial?: THREE.MeshStandardMaterial
  private readonly sun = new THREE.DirectionalLight('#fff5d8', 2.2)
  private readonly rockMaterials: THREE.MeshStandardMaterial[]
  private readonly temporaryMaterial: THREE.MeshStandardMaterial
  private readonly waterMaterial = new THREE.MeshStandardMaterial({ color: 0x3dbedb, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.75 })
  private readonly airMaterial = new THREE.MeshStandardMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.22, wireframe: true })
  private readonly fireMaterial = new THREE.MeshStandardMaterial({ color: 0xffa32c, emissive: 0xff4c00, emissiveIntensity: 2, transparent: true, opacity: 0.8 })
  private readonly energyMaterial = new THREE.MeshStandardMaterial({ color: 0xb1baff, emissive: 0x425aff, emissiveIntensity: 1.8, transparent: true, opacity: 0.72 })
  private readonly materialColors = new Map([
    ['Wood', new THREE.MeshStandardMaterial({ color: 0x8b6440, roughness: 0.95 })],
    ['Iron', new THREE.MeshStandardMaterial({ color: 0x89939b, roughness: 0.45, metalness: 0.8 })],
    ['Basalt', new THREE.MeshStandardMaterial({ color: 0x42484d, roughness: 0.93 })],
  ])
  private readonly textures: THREE.Texture[] = []
  private readonly staticMeshes: THREE.Mesh[] = []
  private readonly pulseGeometry = new THREE.RingGeometry(0.3, 0.34, 32)
  private readonly pulses: Pulse[] = []
  private readonly portalGeometry = new THREE.RingGeometry(0.69, 0.75, 48)
  private readonly portalMaterial = new THREE.MeshBasicMaterial({ color: 0xa592ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  private readonly portalMarkers = new Map<string, THREE.Mesh>()

  constructor(readonly host: HTMLElement, readonly game: SandboxWorld) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.domElement.setAttribute('aria-label', 'First-person magic sandbox')
    host.append(this.renderer.domElement)

    this.scene.background = new THREE.Color('#a5bfd0')
    this.scene.fog = new THREE.FogExp2('#a5bfd0', game.stream ? 0.05 : 0.016)
    this.scene.add(new THREE.HemisphereLight('#f0f6ff', '#526044', 2.5))
    const sun = this.sun
    sun.position.set(-14, 24, -8)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -22, right: 22, bottom: -22, top: 22, near: 0.5, far: 65 })
    sun.shadow.normalBias = 0.025
    this.scene.add(sun, sun.target)

    const load = (name: string, repeat: number) => {
      const texture = new THREE.TextureLoader().load(new URL(`assets/${name}`, document.baseURI).href)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(repeat, repeat)
      texture.anisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4)
      this.textures.push(texture)
      return texture
    }
    const grass = load('grass.png', game.stream ? 16 : 266)
    const stone = load('rock.png', 2)
    this.rockMaterials = ['#a5a69a', '#a19a8d', '#868e89', '#beb4a0'].map(color =>
      new THREE.MeshStandardMaterial({ color, map: stone, roughness: 0.95, flatShading: true }),
    )
    this.temporaryMaterial = new THREE.MeshStandardMaterial({ color: '#a5d5ca', map: stone, roughness: 0.84, flatShading: true, emissive: '#193d35', emissiveIntensity: 0.6 })
    if (game.stream) {
      this.terrainGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE)
      this.terrainMaterial = new THREE.MeshStandardMaterial({ map: grass, roughness: 1 })
    } else {
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(512, 512), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }))
      ground.rotation.x = -Math.PI / 2
      ground.receiveShadow = true
      this.addStatic(ground)
      const wallMaterial = new THREE.MeshStandardMaterial({ color: '#7b8778', roughness: 0.98 })
      for (const sign of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3, FIELD_HALF * 2 + 0.8), wallMaterial)
      side.position.set(sign * FIELD_HALF, 1.5, 0)
      side.castShadow = side.receiveShadow = true
      this.addStatic(side)
      const end = new THREE.Mesh(new THREE.BoxGeometry(FIELD_HALF * 2, 3, 0.8), wallMaterial)
      end.position.set(0, 1.5, sign * FIELD_HALF)
      end.castShadow = end.receiveShadow = true
      this.addStatic(end)
      }
    }
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.49, 48), new THREE.MeshBasicMaterial({ color: '#cce0ae', transparent: true, opacity: 0.6, side: THREE.DoubleSide }))
    mark.rotation.x = -Math.PI / 2
    mark.position.set(0, 0.015, -3)
    this.addStatic(mark)

    this.camera.rotation.order = 'YXZ'
    this.resize()
    this.sync()
  }

  private addStatic(mesh: THREE.Mesh) {
    this.staticMeshes.push(mesh)
    this.scene.add(mesh)
  }

  resize() {
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private geometry(e: Entity) {
    const d = e.Geometry.dims
    switch (e.Geometry.shape) {
      case 'Sphere': return new THREE.IcosahedronGeometry(d.Radius, 1)
      case 'Cube': return new THREE.BoxGeometry(d.Length, d.Length, d.Length)
      case 'Cuboid': return new THREE.BoxGeometry(d.Length, d.Height, d.Width)
      case 'Cylinder': return new THREE.CylinderGeometry(d.Radius, d.Radius, d.Height, 12)
      case 'Cone': return new THREE.ConeGeometry(d.Radius, d.Height, 12)
      default: throw Error(`Cannot render ${e.Geometry.shape}.`)
    }
  }

  sync() {
    const chunks = this.game.stream?.loadedChunks
    if (chunks && this.terrainGeometry && this.terrainMaterial) {
      for (const [key, mesh] of this.terrainMeshes) {
        if (chunks.has(key)) continue
        this.scene.remove(mesh)
        this.terrainMeshes.delete(key)
      }
      for (const [key, chunk] of chunks) {
        if (this.terrainMeshes.has(key)) continue
        const mesh = new THREE.Mesh(this.terrainGeometry, this.terrainMaterial)
        mesh.rotation.x = -Math.PI / 2
        mesh.position.set(chunk.center[0], 0, -chunk.center[1])
        mesh.receiveShadow = true
        this.scene.add(mesh)
        this.terrainMeshes.set(key, mesh)
      }
    }
    for (const [id, mesh] of this.meshes) {
      if (this.game.bindings.has(id)) continue
      this.scene.remove(mesh)
      mesh.geometry.dispose()
      this.meshes.delete(id)
    }
    for (const [id, binding] of this.game.bindings) {
      if (id === this.game.playerId) continue
      let mesh = this.meshes.get(id)
      if (!mesh) {
        const e = this.game.world.entities[id]
        const material = e.Material === 'Water' ? this.waterMaterial : e.Material === 'Air' ? this.airMaterial :
          e.Material === 'Fire' ? this.fireMaterial : e.Material === 'Energy' ? this.energyMaterial :
          this.materialColors.get(e.Material) ?? (e.provenance?.origin === 'temporary' ? this.temporaryMaterial : this.rockMaterials[Number(id.slice(4)) % this.rockMaterials.length])
        mesh = new THREE.Mesh(this.geometry(e), material)
        mesh.castShadow = !binding.collider.isSensor()
        mesh.receiveShadow = true
        mesh.userData.entityId = id
        mesh.userData.geometryKey = binding.geometryKey
        this.scene.add(mesh)
        this.meshes.set(id, mesh)
      }
      if (mesh.userData.geometryKey !== binding.geometryKey) { mesh.geometry.dispose(); mesh.geometry = this.geometry(this.game.world.entities[id]); mesh.userData.geometryKey = binding.geometryKey }
      const p = binding.body.translation(), q = binding.body.rotation()
      mesh.position.set(p.x, p.y, p.z)
      mesh.quaternion.set(q.x, q.y, q.z, q.w)
    }
    const anchors = new Set(this.game.world.links.flatMap(link => [link.a, link.b]))
    for (const [id, marker] of this.portalMarkers) {
      if (anchors.has(id)) continue
      this.scene.remove(marker)
      this.portalMarkers.delete(id)
    }
    for (const id of anchors) {
      const binding = this.game.bindings.get(id)
      if (!binding) continue
      let marker = this.portalMarkers.get(id)
      if (!marker) {
        marker = new THREE.Mesh(this.portalGeometry, this.portalMaterial)
        marker.rotation.x = -Math.PI / 2
        this.portalMarkers.set(id, marker)
        this.scene.add(marker)
      }
      const p = binding.body.translation()
      marker.position.set(p.x, p.y, p.z)
    }
    const player = this.game.playerBody.translation()
    this.camera.position.set(player.x, player.y + 0.59, player.z)
    this.sun.position.set(player.x - 14, 24, player.z - 8)
    this.sun.target.position.set(player.x, 0, player.z)
  }

  look(yaw: number, pitch: number) {
    this.camera.rotation.set(pitch, yaw, 0, 'YXZ')
    this.game.setFacing(this.camera.getWorldDirection(new THREE.Vector3()), yaw)
  }

  aimedEntity() {
    const ray = new RAPIER.Ray(this.camera.position, this.camera.getWorldDirection(new THREE.Vector3()))
    const hit = this.game.physics.castRay(ray, 12, true, undefined, undefined, undefined, this.game.playerBody)
    const id = hit && this.game.colliderIds.get(hit.collider.handle)
    return id ? this.game.world.entities[id] : undefined
  }

  emitMagicFx(kind: MagicFxKind, p: MagicFxPosition) {
    this.fx.emit(kind, p)
    if ((kind !== 'cast' && kind !== 'create') || this.pulses.length >= 16) return
    const mesh = new THREE.Mesh(this.pulseGeometry, new THREE.MeshBasicMaterial({ color: '#b8fff0', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(p.x, p.y, p.z)
    this.scene.add(mesh)
    this.pulses.push({ mesh, age: 0 })
  }

  render(elapsed: number) {
    this.fx.update(elapsed)
    this.sync()
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i]
      pulse.age += elapsed
      pulse.mesh.scale.setScalar(0.8 + pulse.age * 4)
      pulse.mesh.material.opacity = Math.max(0, 0.9 * (1 - pulse.age / 0.65))
      if (pulse.age >= 0.65) {
        this.scene.remove(pulse.mesh)
        pulse.mesh.material.dispose()
        this.pulses.splice(i, 1)
      }
    }
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.fx.dispose()
    for (const mesh of this.terrainMeshes.values()) this.scene.remove(mesh)
    this.terrainMeshes.clear()
    this.terrainGeometry?.dispose()
    this.terrainMaterial?.dispose()
    for (const mesh of this.meshes.values()) mesh.geometry.dispose()
    const materials = new Set<THREE.Material>()
    for (const mesh of this.staticMeshes) {
      mesh.geometry.dispose()
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material)
    }
    for (const material of [...materials, ...this.rockMaterials, this.temporaryMaterial, this.waterMaterial,
      this.airMaterial, this.fireMaterial, this.energyMaterial, ...this.materialColors.values()]) material.dispose()
    for (const pulse of this.pulses) pulse.mesh.material.dispose()
    this.pulseGeometry.dispose()
    this.portalGeometry.dispose()
    this.portalMaterial.dispose()
    for (const marker of this.portalMarkers.values()) this.scene.remove(marker)
    this.portalMarkers.clear()
    for (const texture of this.textures) texture.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
