import {
  defaultSettings,
  validateSettings,
  type Settings,
} from '../engine/costs'
import { finite, newWorld, add, physical, type EffectSupply, type Entity, type World } from '../world/model'
import { restoreBody, type Body } from '../world/geometry'
import { validateProvenance, type MatterProvenance } from '../world/provenance'
import { scenario, scenarioNames, type Spell } from '../scenarios/library'
import { dialog, el, esc, ic } from './ui'
import { localEffects } from '../world/spacetime'
type Tab = { id: string; name: string; source: string }
type Workspace = {
  tabs: Tab[]
  active: string
  library: Spell[]
  scenarios: World[]
  world: World
  baseline: World
  settings: Settings
  font: number
}
export function validateWorld(w: World) {
  if (
    !w ||
    w.version !== 2 ||
    typeof w.name !== 'string' ||
    !Array.isArray(w.links) ||
    !Array.isArray(w.transfers) ||
    !w.entities ||
    typeof w.executor !== 'string' ||
    (w.executor !== '' && !w.entities[w.executor]?.Energy)
  )
    throw Error('Invalid version 2 scenario or missing executor.')
  const rules = w.rules && validateSettings(structuredClone(w.rules))
  if (w.geometryVersion !== undefined && w.geometryVersion !== 1)
    throw Error('Unsupported world geometry version.')
  const legacy = w.geometryVersion === undefined
  if (w.provenanceVersion !== undefined && w.provenanceVersion !== 1)
    throw Error('Unsupported material provenance version.')
  if (w.discoveries !== undefined && (!Array.isArray(w.discoveries) ||
      !w.discoveries.every(n => typeof n === 'string' && n.trim()) ||
      new Set(w.discoveries).size !== w.discoveries.length))
    throw Error('Invalid material discovery registry.')
  finite(w.time, 'World time', 0)
  if (w.clockRemainder !== undefined) {
    const tolerance = 10 * Number.EPSILON * w.time
    finite(w.clockRemainder, 'Clock remainder', -tolerance, tolerance)
  }
  finite(w.next, 'Identity sequence', 1)
  if (!Number.isSafeInteger(w.next)) throw Error('Invalid identity sequence.')
  const validSupply = (supply: EffectSupply) => {
    if (!supply || typeof supply.supplier !== 'string' || !/^ENT-\d+$/.test(supply.supplier) ||
        Number(supply.supplier.slice(4)) >= w.next) throw Error('Invalid spacetime supplier.')
    finite(supply.powerW, 'Spacetime power (W)', 0)
  }
  const bodies = new Map<Entity, Body & { provenance?: MatterProvenance }>()
  for (const [id, e] of Object.entries(w.entities)) {
    if (
      !/^ENT-\d+$/.test(id) ||
      Number(id.slice(4)) >= w.next ||
      e.Identity !== id ||
      typeof e.Name !== 'string' ||
      typeof e.Material !== 'string' ||
      typeof e.kind !== 'string'
    )
      throw Error('Invalid entity identity.')
    for (const v of [e.Position, e.Velocity, e.Direction, e.Acceleration])
      if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite))
        throw Error('Invalid XYZ vector.')
    for (const n of [
      'Mass',
      'TimeRate',
      'Density',
      'Pressure',
      'Resistance',
      'scale',
    ] as const)
      finite(e[n], n, 0)
    finite(e.Condition, 'Condition', 0, 1)
    finite(e.Temperature, 'Temperature', -273.15)
    finite(e.Angle, 'Angle')
    const body = restoreBody(e, legacy)
    bodies.set(e, { ...body, provenance: validateProvenance(w, e, body.Mass) })
    const p = e.Energy
    if (e.discipline !== undefined) {
      if (!e.discipline || !p || e.kind !== 'living') throw Error('Invalid caster discipline.')
      finite(e.discipline.mastery, 'Mastery', 0, 1)
      finite(e.discipline.control, 'Control', 0, 1)
    }
    if (e.reinforcement !== undefined) {
      if (!e.reinforcement || e.kind !== 'matter' || p || e.provenance?.origin !== 'temporary' ||
          e.reinforcement.supplier !== e.provenance.supplier) throw Error('Invalid additional supply assignment.')
      finite(e.reinforcement.powerMEPerSecond, 'Additional supply rate', Number.MIN_VALUE)
    }
    if (e.spacetime !== undefined) {
      if (!e.spacetime || typeof e.spacetime !== 'object' || Array.isArray(e.spacetime) ||
          Object.keys(e.spacetime).some(key => !localEffects.some(effect => effect === key)))
        throw Error('Invalid local spacetime assignment.')
      for (const supply of Object.values(e.spacetime)) validSupply(supply)
      if ((e.spacetime.scale && (e.scale <= 0 || e.scale === 1)) ||
          (e.spacetime.isolation && e.isolated !== true) || (e.spacetime.time && e.TimeRate === 1))
        throw Error('Spacetime assignment has no active effect.')
    }
    if (e.stabilizationCarry !== undefined) {
      if (!p || !e.stabilizationCarry) throw Error('Invalid stabilization balance remainder.')
      const balance = finite(e.stabilizationCarry.balance, 'Rounded stabilization balance', 0)
      const ulp = Math.max(Number.MIN_VALUE, Number.EPSILON * balance)
      finite(e.stabilizationCarry.remainder, 'Stabilization balance remainder', -ulp, ulp)
    }
    if (p) {
      for (const k of [
        'Current',
        'Maximum',
        'VitalReserve',
        'Replenishment',
        'Output',
        'Input',
        'Efficiency',
        'Stability',
      ] as const)
        finite(p[k], k, 0)
      if (
        p.Current > p.Maximum ||
        p.VitalReserve > p.Maximum ||
        p.Efficiency > 1 ||
        p.Stability > 1
      )
        throw Error('Invalid energy storage.')
    }
  }
  const blueprints = w.blueprints && Object.fromEntries(
      Object.entries(w.blueprints).map(([key, bp]) => [
        key,
        sanitizeBlueprint(bp, w.geometryVersion),
      ]),
    )
  const portals = new Set<string>()
  for (const l of w.links) {
    if (!l || !Object.hasOwn(w.entities, l.a) || !Object.hasOwn(w.entities, l.b) || l.a === l.b)
      throw Error('Invalid portal endpoints.')
    const key = [l.a, l.b].sort().join('/')
    if (portals.has(key)) throw Error('Duplicate portal endpoints.')
    portals.add(key)
    if (l.supply !== undefined) validSupply(l.supply)
  }
  if (w.collisionContacts !== undefined) {
    if (!Array.isArray(w.collisionContacts)) throw Error('Invalid collision contacts.')
    const seen = new Set<string>()
    for (const pair of w.collisionContacts) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some(id => typeof id !== 'string' || !Object.hasOwn(w.entities, id)) ||
          pair[0] >= pair[1] || seen.has(pair.join('/'))) throw Error('Invalid collision contact pair.')
      seen.add(pair.join('/'))
    }
  }
  for (const m of Object.values(w.meters ?? {})) {
    for (const k of ['time', 'input', 'output'] as const) finite(m[k], k, 0)
    if (m.outputRemainder !== undefined) {
      const ulp = Math.max(Number.MIN_VALUE, Number.EPSILON * m.output)
      finite(m.outputRemainder, 'Output meter remainder', -ulp, ulp)
    }
  }
  for (const ledger of [w.stabilizationPaid, w.reinforcementPaid, w.spacetimePaid]) {
    if (ledger === undefined) continue
    if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger))
      throw Error('Invalid maintenance ledger.')
    for (const [id, amount] of Object.entries(ledger)) {
      if (!/^ENT-\d+$/.test(id) || Number(id.slice(4)) >= w.next) throw Error('Invalid maintenance supplier.')
      finite(amount, 'Maintenance paid', 0)
    }
  }
  for (const [e, body] of bodies) Object.assign(e, body)
  if (rules) w.rules = rules
  if (blueprints) w.blueprints = blueprints
  w.geometryVersion = 1
  w.provenanceVersion = 1
  return w
}
function sanitizeBlueprint(data: ReturnType<typeof physical>, geometryVersion: World['geometryVersion']) {
  if (!data || typeof data !== 'object')
    throw Error('Invalid blueprint payload.')
  const test = newWorld('Validation')
  test.geometryVersion = geometryVersion
  const sample = add(test, 'Sample', 'Ground', [0, 0, 0])
  const keys = Object.keys(physical(sample))
  for (const key of keys) {
    if (!Object.hasOwn(data, key)) throw Error('Missing blueprint field ' + key)
    Object.assign(sample, { [key]: data[key as keyof typeof data] })
  }
  const kind = sample.kind
  // Projection blueprints contain only physical dimensions, never a supply assignment.
  if (kind === 'projection') sample.kind = 'matter'
  sample.provenance = sample.kind === 'matter' || sample.kind === 'living' ? { origin: 'world' } : undefined
  validateWorld(test)
  sample.kind = kind
  return physical(sample)
}
export async function importBlueprint(world: World) {
  const f = await pick()
  if (!f) return
  if (
    f.version !== 2 ||
    f.kind !== 'blueprint' ||
    typeof f.name !== 'string' ||
    !f.name.trim() ||
    ['__proto__', 'prototype', 'constructor'].includes(f.name)
  )
    throw Error('Choose a named version 2 blueprint file.')
  const data = sanitizeBlueprint(f.data, f.geometryVersion)
  world.blueprints = { ...world.blueprints, [f.name]: data }
  return f.name
}
const key = 'world-engine.workspace.v2'
export function loadWorkspace(): Workspace | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return
    const s = JSON.parse(raw)
    if (
      s.version !== 2 ||
      !Array.isArray(s.tabs) ||
      !s.tabs.some((t: Tab) => t.id === s.active) ||
      !s.tabs.every(validTab) ||
      !s.library.every(validTab)
    )
      return
    validateWorld(s.world)
    validateWorld(s.baseline)
    s.scenarios.forEach(validateWorld)
    validateSettings(s.settings)
    return s
  } catch {
    return
  }
}
const validTab = (t: Tab) =>
  t &&
  typeof t.id === 'string' &&
  /^[a-zA-Z0-9_-]+$/.test(t.id) &&
  typeof t.name === 'string' &&
  typeof t.source === 'string'
export function saveWorkspace(s: Workspace) {
  localStorage.setItem(key, JSON.stringify({ version: 2, ...s }))
}
export function exportFile(name: string, data: unknown) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
async function pick(): Promise<any> {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  const file = await new Promise<File | undefined>((resolve) => {
    input.onchange = () => resolve(input.files?.[0])
    input.oncancel = () => resolve(undefined)
    input.click()
  })
  if (file) return JSON.parse(await file.text())
}
export async function readSpell(): Promise<Tab | undefined> {
  const f = await pick()
  if (!f) return
  if (f.version !== 2 || f.kind !== 'spell' || !validTab(f))
    throw Error('Choose a version 2 spell JSON file.')
  return { id: f.id, name: f.name, source: f.source }
}
export function manage({
  world,
  settings,
  bank,
  open,
  changed,
}: {
  world: World
  settings: Settings
  bank: World[]
  open: (w: World) => void
  changed: () => void
}) {
  dialog(
    'Scenario library',
    '<div class="scenario-grid">' +
      [...scenarioNames, ...bank.map((w) => w.name)]
        .map(
          (n, i) =>
            '<button data-world="' +
            i +
            '"><i>' +
            ic(i < 9 ? 'FlaskConical' : 'Folder', 17) +
            '</i><span>' +
            esc(n) +
            '<small>' +
            (i < 9 ? 'Built-in scenario' : 'Saved scenario') +
            '</small></span></button>',
        )
        .join('') +
      '</div><h3>Save a scenario</h3><form id="scene-form"><label>Scenario name<input name="name" required value="' +
      esc(world.name + ' copy') +
      '"></label><label>Starting state<select name="from"><option value="current">Duplicate current world</option><option value="empty">New empty laboratory</option></select></label><button class="primary">Save scenario</button></form><div class="modal-actions"><button id="export-scene">' +
      ic('Download') +
      ' Export current</button><button id="import-scene">' +
      ic('Upload') +
      ' Import scenario</button></div><p id="scene-error" role="alert"></p>',
    true,
  )
  document.querySelectorAll<HTMLButtonElement>('[data-world]').forEach(
    (b) =>
      (b.onclick = () => {
        const i = Number(b.dataset.world)
        open(i < 9 ? scenario(i) : bank[i - 9])
        el<HTMLDialogElement>('dialog').close()
      }),
  )
  el<HTMLFormElement>('scene-form').onsubmit = (e) => {
    e.preventDefault()
    const d = new FormData(e.target as HTMLFormElement),
      w = d.get('from') === 'empty' ? scenario(0) : structuredClone(world)
    w.rules = structuredClone(settings)
    w.name = String(d.get('name')).trim()
    if (!w.name) return
    bank.push(w)
    changed()
  }
  el('export-scene').onclick = () =>
    exportFile(world.name + '.json', {
      version: 2,
      kind: 'scenario',
      world: { ...world, rules: settings },
    })
  el('import-scene').onclick = async () => {
    try {
      const f = await pick()
      if (!f) return
      if (f.version !== 2 || f.kind !== 'scenario')
        throw Error('Choose a version 2 scenario file.')
      bank.push(validateWorld(f.world))
      changed()
    } catch (e) {
      el('scene-error').textContent = (e as Error).message
    }
  }
}
export function settingsPanel(
  settings: Settings,
  apply: (s: Settings) => void,
) {
  const numberField = (label: string, path: string, min = 0) =>
    '<label>' + esc(label) + '<input type="number" min="' + min + '" step="any" required data-law="' + path + '"></label>'
  dialog(
    'Magical laws',
    '<form id="laws-form"><h3>Energy and recovery</h3><div class="law-fields">' +
      '<label>Pricing policy<select data-law="cost.mode"><option>additive</option><option>scaled</option></select></label>' +
      numberField('Seconds per recovery cycle', 'recoveryPeriod') + numberField('Growth per cycle', 'growthPerCycle') +
      '</div><details><summary>Operation fees and coefficients</summary><div class="law-fields">' +
      Object.keys(defaultSettings.cost.operation).map(k => numberField(k + ' base fee', 'cost.operation.' + k)).join('') +
      Object.entries(defaultSettings.cost).filter(([,v]) => typeof v === 'number').map(([k]) =>
        numberField(k === 'momentumJPerNs' ? 'Momentum control (J per N·s)' : k + ' coefficient', 'cost.' + k)).join('') +
      '</div></details><h3>Complexity tiers</h3><div class="law-fields">' +
      numberField('Tier II minimum score', 'tiers.intermediate') + numberField('Tier III minimum score', 'tiers.advanced') +
      '</div><details open><summary>Material definitions and advanced JSON</summary><label>Laboratory configuration<textarea spellcheck="false" id="config"></textarea></label></details>' +
      '<p id="config-error" role="alert"></p><div class="modal-actions"><button class="primary">Apply settings</button><button type="button" id="default-settings">Load defaults</button></div></form>',
    true,
  )
  const area = el<HTMLTextAreaElement>('config')
  const controls = Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-law]'))
  function refresh(s: Settings) {
    for (const input of controls) {
      const keys = input.dataset.law!.split('.')
      input.value = String(keys.reduce((v: any, k) => v[k], s))
    }
  }
  function load(s: Settings) {
    area.value = JSON.stringify(s, null, 2)
    refresh(s)
  }
  load(settings)
  // Keep advanced JSON and individual controls on the same draft.
  area.oninput = () => {
    try {
      refresh(validateSettings(JSON.parse(area.value)))
      el('config-error').textContent = ''
    } catch (e) { el('config-error').textContent = (e as Error).message }
  }
  for (const input of controls) input.oninput = () => {
    try {
      const draft = JSON.parse(area.value)
      draft.tiers ??= { ...defaultSettings.tiers }
      const keys = input.dataset.law!.split('.'), key = keys.pop()!
      const target = keys.reduce((v, k) => v[k], draft)
      target[key] = input instanceof HTMLInputElement ? input.valueAsNumber : input.value
      area.value = JSON.stringify(draft, null, 2)
      el('config-error').textContent = ''
    } catch (e) { el('config-error').textContent = (e as Error).message }
  }
  el('default-settings').onclick = () => load(defaultSettings)
  el<HTMLFormElement>('laws-form').onsubmit = event => {
    event.preventDefault()
    try {
      apply(validateSettings(JSON.parse(area.value)))
      el<HTMLDialogElement>('dialog').close()
    } catch (e) {
      el('config-error').textContent = (e as Error).message
    }
  }
}
