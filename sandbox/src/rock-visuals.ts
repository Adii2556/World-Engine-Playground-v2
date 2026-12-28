import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
/** Load local models once; their shared resources live for the game session. */
export async function loadRockVisuals(): Promise<THREE.Object3D[]> {
  const loader = new GLTFLoader()
  return Promise.all([1, 2, 3].map(async variant => {
    const url = new URL(`assets/rock-${variant}.glb`, document.baseURI).href
    const model = (await loader.loadAsync(url)).scene
    model.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(model)
    const size = bounds.getSize(new THREE.Vector3())
    if ([size.x, size.y, size.z].some(v => !Number.isFinite(v) || v <= 0)) {
      throw new Error(`Invalid rock model bounds: ${url}`)
    }
    model.position.sub(bounds.getCenter(new THREE.Vector3()))
    model.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true
        child.receiveShadow = true
      }
    })
    const normalized = new THREE.Group()
    normalized.add(model)
    normalized.scale.set(1 / size.x, 1 / size.y, 1 / size.z)
    return normalized
  }))
}
/** Dimensions are width, height and depth in Three axes; Rapier remains authoritative. */
export function makeRockVisual(templates: readonly THREE.Object3D[], variant: number, size: THREE.Vector3): THREE.Group {
  if (!templates.length || [size.x, size.y, size.z].some(v => !Number.isFinite(v) || v <= 0)) {
    throw new Error('Rock visual requires templates and positive finite dimensions')
  }
  const index = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % templates.length : 0
  const root = new THREE.Group()
  root.add(templates[index].clone(true))
  root.scale.copy(size)
  return root
}