import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { compile } from '../../src/language/compiler'
import { Machine } from '../../src/engine/runtime'
import { scenario } from '../../src/scenarios/library'
import './style.css'

const status = document.querySelector<HTMLElement>('#status')!
const details = document.querySelector<HTMLElement>('#details')!

async function diagnose() {
  await RAPIER.init()
  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  physics.timestep = 1 / 60
  try {
    physics.createCollider(RAPIER.ColliderDesc.cuboid(4, 0.2, 4).setTranslation(0, -0.2, 0))
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0))
    physics.createCollider(RAPIER.ColliderDesc.ball(0.5), body)
    for (let i = 0; i < 180; i++) physics.step()
    const height = body.translation().y
    const speed = body.linvel().y
    if (Math.abs(height - 0.5) > 0.03 || Math.abs(speed) > 0.05) throw Error('Rigid body did not settle on the ground.')

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(640, 400)
    renderer.setPixelRatio(1)
    document.querySelector('#scene')!.append(renderer.domElement)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#b5d5e8')
    const camera = new THREE.PerspectiveCamera(45, 640 / 400, 0.1, 100)
    camera.position.set(4, 3, 5)
    camera.lookAt(0, 0.4, 0)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a705d, 2))
    const light = new THREE.DirectionalLight(0xffffff, 2)
    light.position.set(4, 6, 3)
    scene.add(light)
    const ground = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x536b49 }))
    ground.position.y = -0.2
    scene.add(ground)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), new THREE.MeshStandardMaterial({ color: 0xd78a48 }))
    ball.position.set(0, height, 0)
    scene.add(ball)
    renderer.render(scene, camera)
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const graphics = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    const pixel = new Uint8Array(4)
    gl.readPixels(320, 200, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    if (gl.getError() !== gl.NO_ERROR || renderer.info.render.calls < 2 || pixel[3] !== 255 || pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 0) {
      throw Error('Rendered scene failed the WebGL pixel/draw check.')
    }

    const world = scenario(0)
    const before = world.entities[world.executor].Energy!.Current
    const cast = new Machine(compile('W = Create(Water, Quantity=1)\nPrint(Observe(W.Mass))'), world).run()
    const after = world.entities[world.executor].Energy!.Current
    if (cast.state !== 'finished' || !(after < before) || Object.keys(world.entities).length !== 2) {
      throw Error('WEP runtime diagnostic failed.')
    }
    details.textContent = JSON.stringify({
      webgl: gl.getParameter(gl.VERSION), graphics, drawCalls: renderer.info.render.calls,
      centerPixel: Array.from(pixel), rapier: RAPIER.version(), settledHeight: height,
      verticalSpeed: speed, wep: cast.state, magicEnergySpent: before - after,
    }, null, 2)
    status.textContent = 'PASS — 3D rendering, rigid-body collision and WEP runtime'
    status.dataset.result = 'pass'
  } finally {
    physics.free()
  }
}

diagnose().catch(error => {
  console.error(error)
  status.textContent = `FAIL — ${String(error)}`
  status.dataset.result = 'fail'
})
