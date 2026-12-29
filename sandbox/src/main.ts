import RAPIER from '@dimforge/rapier3d-compat'
import { Fault } from '../../src/language/ast'
import { Machine } from '../../src/engine/runtime'
import { SpellEditor } from '../../src/playground/editor'
import { upkeepRequests } from '../../src/playground/energy-view'
import { defaultSettings } from '../../src/engine/costs'
import { spells } from '../../src/scenarios/library'
import { MAX_SOURCE_LENGTH, SandboxWorld, type Controls } from './game-world'
import { GameScene } from './game-scene'
import { SoundBank } from './sound-bank'
import { isSpellInputFocused, mountSpellLibrary, type MountedSpellLibrary, type SpellRecord } from './spell-library'
import './spell-library.css'
import './style.css'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const status = el('status')
const panel = el('spell-panel')
const prompt = el('enter-prompt')
const enter = el<HTMLButtonElement>('enter')
const editorButton = el<HTMLButtonElement>('open-editor')
const spellSelect = el<HTMLSelectElement>('spell-select')
const spellName = el<HTMLInputElement>('spell-name')
const castButton = el<HTMLButtonElement>('cast')
const interruptButton = el<HTMLButtonElement>('interrupt')
const compileButton = el<HTMLButtonElement>('compile')
const log = el('log')
const message = el('editor-message')
const castStatus = el('cast-status')

const examples: SpellRecord[] = [
  {
    id: 'example-lift', name: 'Lift & push',
    source: '# Find a nearby natural rock and lift it before applying a paid impulse.\nR = Observe.Search(Name="Ground sample", Radius=10).First\nkg = Observe(R.Mass)\nModify.Move(R, Up * 1.5)\nModify.ApplyForce(R, Right * kg * 2, Duration=1)\nPrint(Observe(R.Velocity))',
  },
  {
    id: 'example-detect', name: 'Detect nearby',
    source: spells.find(spell => spell.id === 'object_detection')!.source,
  },
  {
    id: 'example-create', name: 'Conjure a stone',
    source: '# Temporary Ground draws stabilization ME on the world clock.\nP = Observe(Self.Position) + Forward * 2 + Up\nT = Create(Ground, Mass=2, Position=P, Name="Conjured stone")\nPrint(Observe.Identify(T))',
  },
  {
    id: 'example-release', name: 'Release conjured stone',
    source: 'T = Observe.Search(Name="Conjured stone", Radius=10).First\nModify.ReleaseStabilization(T)',
  },
  { id: 'example-water', name: 'Conjure water parcel', source: '# Water is a rigid parcel proxy and draws upkeep.\nW = Create(Water, Quantity=20, Name="Water parcel", Position=Observe(Self.Position)+Forward*3+Up*2)\nPrint(Observe(W.Mass))' },
  { id: 'example-release-water', name: 'Release water parcel', source: 'W = Observe.Search(Name="Water parcel", Radius=10).First\nModify.ReleaseStabilization(W)' },
  { id: 'example-transform', name: 'Shape a rock', source: '# Bounded shape change; the WEP engine charges ME.\nR = Observe.Search(Name="Ground sample", Radius=10).First\nModify.Transform(R, Cube(0.3))' },
  { id: 'example-load', name: 'Test structural load', source: '# WEP removes failed temporary matter; load is not a physical throw.\nT = Create(Ground, Name="Load sample", Geometry=Cube(0.04), Position=Observe(Self.Position)+Forward*3+Up*2)\nPrint(Modify.ApplyLoad(T, 1400, "Tension"))' },
  {
    id: 'example-new', name: 'New spell', source: '# Write a WEP spell here.\n',
  },
]
async function initialize() {
  await RAPIER.init()
  const worldKey = 'wep-sandbox-world-v1'
  let saveEnabled = true, changingWorld = false
  let previousSave: string | null = null
  let game: SandboxWorld
  try {
    previousSave = localStorage.getItem(worldKey)
    game = previousSave ? new SandboxWorld(true, JSON.parse(previousSave)) : new SandboxWorld()
    previousSave = null
  } catch (error) {
    console.warn('World restore failed', error)
    saveEnabled = false
    game = new SandboxWorld()
  }
  el('world-save-state').textContent = saveEnabled ? 'Auto-save on' : 'Previous save unavailable'
  el('export-recovery').hidden = previousSave === null
  const scene = new GameScene(el('scene'), game)
  const emitMagicFx = scene.emitMagicFx.bind(scene)
  const sound = new SoundBank()
  let lastSound = -Infinity
  const canvas = scene.renderer.domElement
  const events = new AbortController()
  const { signal } = events
  const keys = new Set<string>()
  let jump = false
  let yaw = 0, pitch = -0.15
  let sensitivity = 1
  const sensitivityInput = el<HTMLInputElement>('look-sensitivity')
  try {
    const saved = Number(localStorage.getItem('wep-sandbox-look-sensitivity') ?? 1)
    if (Number.isFinite(saved)) sensitivity = Math.max(0.5, Math.min(2, saved))
  } catch { /* Control settings are optional when browser storage is unavailable. */ }
  sensitivityInput.value = String(sensitivity)
  let activation: Machine | undefined
  const saveWorld = (manual = false) => {
    if (changingWorld || !saveEnabled && !manual) return false
    if (manual && previousSave !== null && !window.confirm('Replace the unreadable previous world save? Download it first if you need a copy.')) return false
    try {
      localStorage.setItem(worldKey, JSON.stringify(game.snapshot()))
      saveEnabled = true
      previousSave = null
      el('export-recovery').hidden = true
      el('world-save-state').textContent = 'Saved locally'
      return true
    } catch (error) {
      saveEnabled = false
      el('world-save-state').textContent = 'Save failed · download world'
      console.warn('World save failed', error)
      return false
    }
  }
  const saveTimer = window.setInterval(() => saveWorld(), 10000)
  let seenLog = 0
  let displayedState = ''
  let castSource = ''
  let disposed = false
  let frameId = 0
  let accumulator = 0
  let previous = performance.now()
  let lastHUD = 0
  let spellbook: MountedSpellLibrary | undefined
  const editor = new SpellEditor(el('editor'), examples[0].id, examples[0].source, () => {
    if (!activation?.active) setMessage('')
    spellbook?.draftChanged()
  })
  const currentSource = () => editor.view.state.doc.toString()

  function setMessage(text: string, error = false) {
    message.textContent = text
    message.classList.toggle('error', error)
  }
  function setStatus(text: string, state: string) {
    castStatus.textContent = text
    castStatus.dataset.state = state
  }

  function downloadWorld(data: string, filename: string) {
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function clearInput() { keys.clear(); jump = false }
  function locked() { return document.pointerLockElement === canvas }
  function syncPointer() {
    clearInput()
    prompt.hidden = locked() || !panel.hidden
    if (!locked() && status.dataset.result !== 'fail') status.textContent = 'Click to explore the field'
  }
  async function requestLook() {
    if (!panel.hidden || disposed || locked()) return
    try { await canvas.requestPointerLock() }
    catch { status.textContent = 'Mouse capture is unavailable. Click Enter field to retry.' }
  }
  function openEditor() {
    clearInput()
    panel.hidden = false
    prompt.hidden = true
    if (locked()) document.exitPointerLock()
    editor.view.requestMeasure()
    editor.view.focus()
  }
  function closeEditor() {
    panel.hidden = true
    clearInput()
    syncPointer()
  }

  function compileError(error: unknown, source: string) {
    const text = error instanceof Error ? error.message : String(error)
    const location = error instanceof Fault ? `Line ${error.at.line}, column ${error.at.column}: ` : ''
    if (error instanceof Fault && source === currentSource()) editor.diagnostic(error)
    setMessage(location + text, true)
    setStatus(location + text, 'compile-error')
    log.textContent = 'Compile error · ' + location + text
    el('runtime-details').textContent = 'No operation executed'
  }
  function compileDraft() {
    const source = currentSource()
    editor.diagnostic()
    try {
      const program = game.createMachine(source).program
      setMessage(`Compiled successfully · ${program.code.length} top-level instructions`)
    } catch (error) { compileError(error, source) }
  }
  function startCast(source: string, name: string) {
    if (activation?.active) {
      setMessage('A spell is already active. Wait or interrupt it.', true)
      return
    }
    if (source === currentSource()) editor.diagnostic()
    try {
      activation = game.createMachine(source)
      castSource = source
      seenLog = 0
      displayedState = ''
      log.textContent = `Casting ${name}…`
      setMessage('')
      setStatus(`Casting ${name}…`, 'running')
      el('cast-fee').textContent = 'Current cast · 0.000 ME'
      updateButtons()
    } catch (error) { compileError(error, source) }
  }
  function updateButtons() {
    const active = !!activation?.active
    castButton.disabled = compileButton.disabled = active
    interruptButton.disabled = !active
  }
  function interrupt() {
    if (!activation?.active) return
    if (!activation.withdraw()) setMessage('Binding prevents voluntary withdrawal.', true)
    displayCast()
  }
  function displayCast() {
    const machine = activation
    if (!machine) return
    const newest = machine.logs.at(-1)?.seq ?? 0
    if (newest !== seenLog) {
      for (const entry of machine.logs) {
        if ((entry.seq ?? 0) <= seenLog) continue
        const op = entry.details?.operation
        if (entry.kind === 'operation' && typeof op === 'string' && (op === 'Create' || op === 'Destroy' || op.startsWith('Modify')) && performance.now() - lastSound > 180) {
          const target = typeof entry.details?.target === 'string' ? game.world.entities[entry.details.target] : undefined
          sound.play(op === 'Create' ? target?.Material === 'Fire' ? 'fire' : target?.Material === 'Energy' ? 'energy' : 'create' :
            op === 'Destroy' || op === 'Modify.ReleaseStabilization' ? 'destroy' : 'cast', 0.25)
          lastSound = performance.now()
        }
      }
      seenLog = newest
      const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 20
      log.textContent = machine.logs.slice(-35).map(entry => {
        const fee = entry.details?.actual
        return `[${entry.line}] ${entry.kind}: ${entry.text}${typeof fee === 'number' ? ` (${fee.toFixed(3)} ME)` : ''}`
      }).join('\n')
      if (atBottom) log.scrollTop = log.scrollHeight
    }
    el('cast-fee').textContent = `${machine.active ? 'Current' : 'Last'} cast · ${machine.spent.toFixed(3)} ME`
    el('runtime-details').textContent = `${machine.steps} instructions · ${machine.completed} operations`
    if (machine.state !== displayedState) {
      displayedState = machine.state
      if (machine.state === 'finished') {
        setStatus('Cast complete', 'finished')
        setMessage(`Completed · ${machine.spent.toFixed(3)} ME spent`)
      } else if (machine.state === 'failed') {
        const reason = `Line ${machine.line}: ${machine.result.Error}`
        setStatus(reason, 'failed')
        setMessage(`${machine.result.Status} · ${reason}`, true)
        if (machine.lastLocation && castSource === currentSource()) editor.diagnostic(new Fault(machine.lastLocation, machine.result.Error))
      } else if (machine.state === 'interrupted') {
        setStatus('Cast interrupted', 'interrupted')
        setMessage(machine.reason)
      }
      updateButtons()
    }
  }
  function renderHUD(now: number) {
    if (now - lastHUD < 90) return
    lastHUD = now
    const energy = game.player.Energy!
    el('energy-value').textContent = `${energy.Current.toFixed(2)} / ${energy.Maximum.toFixed(0)} ME`
    const meter = el<HTMLProgressElement>('energy-meter')
    meter.max = energy.Maximum
    meter.value = energy.Current
    el('reserve-marker').style.left = `${energy.VitalReserve / energy.Maximum * 100}%`
    el('reserve-value').textContent = `Reserve ${energy.VitalReserve.toFixed(0)} ME`
    const upkeep = upkeepRequests(game.world, game.world.rules ?? defaultSettings).filter(request => request.supplier === game.playerId)
    const rate = upkeep.reduce((sum, request) => sum + (request.rate ?? 0), 0)
    el('upkeep-value').textContent = `Upkeep ${upkeep.some(request => request.rate === undefined) ? 'unavailable' : `${rate.toFixed(3)} ME/s`}`
    el('upkeep-paid').textContent = `Paid ${((game.world.stabilizationPaid?.[game.playerId] ?? 0) + (game.world.reinforcementPaid?.[game.playerId] ?? 0) + (game.world.spacetimePaid?.[game.playerId] ?? 0)).toFixed(2)} ME`
    el('recovery-value').textContent = `Base recovery ${energy.Replenishment.toFixed(2)} ME/cycle`
    el('world-time').textContent = `${game.world.time.toFixed(1)} s`
    el('body-count').textContent = `${game.bindings.size - 1} objects`
    if (game.stream) el('detection-limit').textContent = `Radius limit < ${Math.floor(game.stream.detectionRadius * 10) / 10} m. With Radius omitted, only resident entities are searched.`
    const target = scene.aimedEntity()
    el('reticle').classList.toggle('target', !!target)
    el('aim-label').textContent = target ? `${target.Name} · ${target.Identity}` : ''
  }

  function controls(): Controls {
    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
    const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
    return {
      x: right * Math.cos(yaw) - forward * Math.sin(yaw),
      z: -right * Math.sin(yaw) - forward * Math.cos(yaw),
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), jump,
    }
  }

  function frame(now: number) {
    if (disposed) return
    try {
      const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000))
      previous = now
      accumulator = Math.min(accumulator + dt, 5 / 60)
      while (accumulator >= 1 / 60) {
        game.step(1 / 60, controls())
        jump = false
        accumulator -= 1 / 60
      }
      if (activation?.active) {
        game.slice(activation)
        displayCast()
      }
      game.drainMagicFx((kind, position) => {
        emitMagicFx(kind, position)
        if (kind !== 'impact' || performance.now() - lastSound < 180) return
        const distance = Math.hypot(position.x - scene.camera.position.x, position.y - scene.camera.position.y, position.z - scene.camera.position.z)
        if (distance < 16) {
          sound.play('impact', 0.3 * (1 - distance / 16))
          lastSound = performance.now()
        }
      })
      scene.render(dt)
      renderHUD(now)
      frameId = requestAnimationFrame(frame)
    } catch (error) {
      console.error(error)
      saveEnabled = false
      setStatus(`Simulation stopped: ${error instanceof Error ? error.message : String(error)}`, 'failed')
      setMessage(castStatus.textContent ?? 'Simulation stopped.', true)
      status.textContent = 'Simulation stopped. Reload to reset the field.'
      status.dataset.result = 'fail'
      enter.disabled = true
      prompt.hidden = false
      if (locked()) document.exitPointerLock()
      clearInput()
    }
  }

  const libraryControls = document.createElement('div')
  el('world-settings').before(libraryControls)
  spellbook = mountSpellLibrary({
    examples, select: spellSelect, name: spellName, saveButton: el<HTMLButtonElement>('save'),
    controls: libraryControls, equippedName: el('equipped-name'), maxSourceLength: MAX_SOURCE_LENGTH,
    quickCastHUD: castStatus.parentElement!,
    editor: { getSource: currentSource, open: (id, source) => { editor.open(id, source); editor.diagnostic(); setMessage('') } },
    cast: startCast, isCasting: () => !!activation?.active,
    canQuickCast: () => !!locked() && !!panel.hidden,
    message: (text, error, field) => {
      setMessage(text, error)
      if (field) setStatus(text, activation?.active ? 'running' : error ? 'failed' : 'idle')
    },
  })
  enter.addEventListener('click', () => void requestLook(), { signal })
  canvas.addEventListener('click', () => void requestLook(), { signal })
  editorButton.addEventListener('click', openEditor, { signal })
  el('close-editor').addEventListener('click', closeEditor, { signal })
  el('resume').addEventListener('click', () => { closeEditor(); void requestLook() }, { signal })
  compileButton.addEventListener('click', compileDraft, { signal })
  castButton.addEventListener('click', () => spellbook?.castDraft(), { signal })
  interruptButton.addEventListener('click', interrupt, { signal })
  sensitivityInput.addEventListener('input', () => {
    sensitivity = Number(sensitivityInput.value)
    try { localStorage.setItem('wep-sandbox-look-sensitivity', String(sensitivity)) } catch { /* Session setting still applies. */ }
  }, { signal })
  el('save-world').addEventListener('click', () => {
    if (saveWorld(true)) setMessage('World saved. Committed spell effects will be restored.')
  }, { signal })
  el('export-world').addEventListener('click', () => {
    try { downloadWorld(JSON.stringify(game.snapshot()), 'wep-world.json') }
    catch (error) { setMessage(`World export failed: ${error}`, true) }
  }, { signal })
  el('export-recovery').addEventListener('click', () => {
    if (previousSave !== null) downloadWorld(previousSave, 'wep-world-recovery.json')
  }, { signal })
  const worldFile = el<HTMLInputElement>('world-file')
  el('import-world').addEventListener('click', () => worldFile.click(), { signal })
  worldFile.addEventListener('change', async () => {
    const file = worldFile.files?.[0]
    worldFile.value = ''
    if (!file) return
    try {
      const candidate = new SandboxWorld(true, JSON.parse(await file.text()))
      let payload: string
      try { payload = JSON.stringify(candidate.snapshot()) } finally { candidate.dispose() }
      if (!window.confirm(`Replace the current world with this file?${spellbook?.isDirty() ? ' The unsaved spell draft will be lost.' : ''}`)) return
      localStorage.setItem(worldKey, payload)
      changingWorld = true
      spellbook?.destroy()
      window.location.reload()
    } catch (error) { setMessage(`World load failed: ${error}`, true) }
  }, { signal })
  el('reset-world').addEventListener('click', () => {
    if (!window.confirm(`Reset this world, including position, ME and all changed objects? Saved spells will be kept.${spellbook?.isDirty() ? ' The unsaved spell draft will be lost.' : ''}`)) return
    try {
      localStorage.removeItem(worldKey)
      changingWorld = true
      spellbook?.destroy()
      window.location.reload()
    } catch (error) { setMessage(`World reset failed: ${error}`, true) }
  }, { signal })
  document.addEventListener('pointerlockchange', syncPointer, { signal })
  document.addEventListener('pointerlockerror', () => { status.textContent = 'Mouse capture is unavailable. Click Enter field to retry.' }, { signal })
  document.addEventListener('mousemove', event => {
    if (!locked() || !panel.hidden) return
    yaw = (yaw - event.movementX * 0.0023 * sensitivity) % (2 * Math.PI)
    pitch = Math.max(-1.52, Math.min(1.52, pitch - event.movementY * 0.0023 * sensitivity))
    scene.look(yaw, pitch)
  }, { signal })
  window.addEventListener('keydown', event => {
    if (!panel.hidden) {
      if (event.code === 'Escape') { event.preventDefault(); closeEditor() }
      return
    }
    if (isSpellInputFocused(event)) return
    if (event.code === 'KeyE' && !event.repeat) { event.preventDefault(); openEditor(); return }
    if (!locked()) return
    if (event.code === 'KeyM' && !event.repeat) { sound.muted = !sound.muted; status.textContent = sound.muted ? 'Sound muted' : 'Sound on'; return }
    if (spellbook?.handleKeyDown(event)) return
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space'].includes(event.code)) {
      event.preventDefault()
      keys.add(event.code)
      if (event.code === 'Space' && !event.repeat) jump = true
    }
  }, { signal })
  window.addEventListener('keyup', event => keys.delete(event.code), { signal })
  window.addEventListener('blur', clearInput, { signal })
  document.addEventListener('visibilitychange', clearInput, { signal })
  window.addEventListener('resize', () => scene.resize(), { signal })
  window.addEventListener('pageshow', event => {
    if (event.persisted) { previous = performance.now(); accumulator = 0; clearInput() }
  }, { signal })
  window.addEventListener('pagehide', event => {
    saveWorld()
    if (event.persisted) return
    window.clearInterval(saveTimer)
    disposed = true
    events.abort()
    cancelAnimationFrame(frameId)
    spellbook?.destroy()
    editor.view.destroy()
    sound.dispose()
    scene.dispose()
    game.dispose()
  }, { signal })

  scene.look(yaw, pitch)
  scene.render(0)
  renderHUD(performance.now() + 100)
  enter.disabled = editorButton.disabled = false
  status.textContent = 'Click to explore the field'
  status.dataset.result = 'pass'
  frameId = requestAnimationFrame(frame)
}

initialize().catch(error => {
  console.error(error)
  status.textContent = `Unable to start: ${error instanceof Error ? error.message : String(error)}`
  status.dataset.result = 'fail'
})
