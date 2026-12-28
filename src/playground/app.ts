import './style.css'
import { classify } from '../engine/classification'
import { compile, defaultModules } from '../language/compiler'
import { Fault, type Program } from '../language/ast'
import { signatures, units } from '../language/catalog'
import { estimateProgram, Machine, show, type Entry } from '../engine/runtime'
import { defaultSettings, type Settings } from '../engine/costs'
import { outputCapacity } from '../engine/energy'
import { add, available, energyRemainder, knowsMaterial, type World, type Entity } from '../world/model'
import { advance } from '../world/simulation'
import { resolveBody } from '../world/geometry'
import { resizeProvenance } from '../world/provenance'
import { checkTemperature } from '../world/materials'
import {
  scenario,
  scenarioNames,
  spells,
  type Spell,
} from '../scenarios/library'
import { SpellEditor, signature } from './editor'
import { btn, dialog, el, esc, format, ic, type Icon } from './ui'
import { undo, redo } from '@codemirror/commands'
import { Viewport } from './viewport'
import { feeLabels, formatEnergy, physicalLabels, upkeepRequests, type CostSummary, type Upkeep } from './energy-view'
import {
  loadWorkspace,
  saveWorkspace,
  manage,
  settingsPanel,
  exportFile,
  readSpell,
  importBlueprint,
} from './storage'
type Tab = { id: string; source: string; name: string }
const saved = loadWorkspace()
let world: World = saved?.world ?? scenario(),
  baseline: World = structuredClone(saved?.baseline ?? world),
  settings: Settings = saved?.settings ?? structuredClone(defaultSettings)
world.rules ??= structuredClone(settings)
baseline.rules ??= structuredClone(settings)
let tabs: Tab[] = saved?.tabs ?? [{ ...spells[0] }],
  active = saved?.active ?? tabs[0].id,
  selected = world.executor
let reportExecution = false
let estimateReady = false
type Cast = { id: number; name: string; machine: Machine; logIndex: number }
const casts: Cast[] = []
let castSerial = 0

let program: Program | undefined,
  vm: Machine | undefined,
  diagnostic: Fault | undefined,
  compileMs = 0,
  speed = 1,
  simRunning = false,
  font = saved?.font ?? 13,
  debugTab = 'Console',
  lastEstimate = 0,
  lastSave = saved ? 'Saved locally' : 'Local session'
let lastPreview: (CostSummary & { caption: string }) | undefined
let library: Spell[] = saved?.library ?? [],
  scenarioBank: World[] = saved?.scenarios ?? [],
  clock = 0,
  searchText = '',
  sandbox = false,
  inspectorView = 'Properties'
const tab = () => tabs.find((t) => t.id === active)!
// Snapshots of the existing workspace save, since library entries can also hold
// session-only drafts (for example, after closing an edited tab).
function savedSpellSnapshot(savedTabs: Tab[], savedLibrary: Spell[]) {
  const entries = new Map(savedLibrary.map(s => [s.id, { ...s }]))
  for (const t of savedTabs) {
    const metadata = entries.get(t.id) ?? spells.find(s => s.id === t.id)
    entries.set(t.id, { group: 'My spells', ...metadata, id: t.id, name: t.name, source: t.source })
  }
  return entries
}
let savedSpells = savedSpellSnapshot(saved?.tabs ?? [], saved?.library ?? [])
function spellCollection(entries = library, savedFirst = false) {
  const examples = spells.filter(s => !entries.some(t => t.id === s.id))
  return savedFirst ? [...entries, ...examples] : [...examples, ...entries]
}
function spellChanged(t: Tab, original = savedSpells.get(t.id) ?? spells.find(s => s.id === t.id)) {
  return !original || t.name !== original.name || t.source !== original.source
}
const events: Entry[] = []
function message(kind: string, text: string, details?: Record<string, any>) {
  events.push({ kind, text, line: 0, time: world.time, details })
  trimEvents()
  renderBottom()
}
function trimEvents() {
  if (events.length > 1200) events.splice(0, events.length - 1000)
}
const b = btn
el('app').innerHTML =
  `<header class="app-head"><div class="brand"><span class="brand-mark">${ic('Box', 26)}</span><strong>World Engine</strong><i>V2</i></div><nav><button class="nav-active" data-act="workspace">${ic('FlaskConical')} Playground</button><button data-act="reference">${ic('BookOpen')} Reference</button></nav><div class="head-right"><span class="local"><em></em> Offline workspace</span><span class="divider"></span>${b('settings', 'Settings2', 'Laboratory settings', '', true)}</div></header>
 <div class="shell"><aside id="sidebar"><div class="side-heading"><span>${ic('Boxes', 18)} Explorer</span>${b('collapse', 'PanelLeftClose', 'Collapse explorer', '', true)}</div><div class="side-scroll"><div class="section-label">SPELL LIBRARY ${b('new', 'Plus', 'New spell', '', true)}</div><label class="filter">${ic('Search', 14)}<input id="filter" placeholder="Filter spells…" aria-label="Filter spells"></label><button class="mobile-library" data-act="spell-library">${ic('Folder', 13)} Spell library</button><div id="library"></div><div class="section-label scenarios-label">SCENARIOS ${b('scenarios', 'SlidersHorizontal', 'Manage scenarios', '', true)}</div><div id="scenario-list"></div></div><button class="side-doc" data-act="reference">${ic('BookOpen')} Language reference ${ic('ArrowUpRight', 13)}</button></aside>
 <main><div class="workspace-heading"><div><div class="breadcrumb">${ic('FlaskConical', 13)} Laboratory <span>/</span> Workspace</div><button class="world-name" data-act="scenarios"><h1 id="world-name"></h1>${ic('ChevronDown', 17)}</button></div><span id="runtime-state" class="state-pill"></span></div>
 <section class="toolbar" aria-label="Execution controls">${b('expand', 'PanelLeftOpen', 'Show explorer', 'reopen', true)}${b('compile', 'Braces', 'Compile', 'compile')}${b('run', 'Play', 'Run', 'run')}<span class="divider"></span>${b('pause', 'Pause', 'Pause')}${b('step', 'StepForward', 'Step')}${b('stop', 'Square', 'Stop')}<span class="divider"></span>${b('reset', 'RotateCcw', 'Reset')}<div class="push"></div>${b('processes', 'Activity', 'Spell processes', '', true)}${b('estimate', 'ScanLine', 'Estimate spell cost', '', true)}<label class="speed">${ic('Activity', 14)} <select id="speed" aria-label="Simulation speed"><option value=".25">0.25×</option><option value="1" selected>1× speed</option><option value="2">2× speed</option><option value="5">5× speed</option></select></label><div class="spell-storage" role="group" aria-label="Spell storage">${b('save', 'Save', 'Save', 'save')}${b('load-spell', 'Folder', 'Load Spell', 'load-spell')}</div></section>
 <div class="work-grid"><section class="panel editor-panel"><div class="panel-heading"><span>${ic('Code2')} Spell editor</span><div>${b('find', 'Search', 'Find and replace', '', true)}${b('editor-options', 'MoreHorizontal', 'Editor options', '', true)}</div></div><div class="tabs" id="tabs"></div><div id="editor"></div><div class="panel-foot"><span class="lang-dot"></span> WE Script <span class="push"></span><span id="line-count"></span></div></section>
 <section class="panel viewport-panel" id="view-panel"><div class="panel-heading"><span>${ic('Orbit')} World viewport</span><div><span class="proj">Isometric</span>${b('fullscreen', 'Maximize2', 'Expand viewport', '', true)}</div></div><div class="canvas-wrap"><canvas id="canvas" aria-label="Interactive isometric world"></canvas><div class="view-badge"><em></em> WORLD SPACE</div><div class="view-clock" id="view-clock"></div><div class="view-tools">${b('zoom-in', 'Plus', 'Zoom in', '', true)}${b('zoom-out', 'Minus', 'Zoom out', '', true)}${b('fit', 'Focus', 'Fit world', '', true)}${b('grid', 'Grid2X2', 'Toggle grid', '', true)}${b('trails', 'Activity', 'Toggle movement trails', '', true)}${b('temperature', 'Activity', 'Temperature labels', '', true)}</div></div><div class="panel-foot"><span>${ic('Boxes', 12)} <b id="entity-count"></b> entities</span><span class="push"></span><button data-act="step-time" title="Advance clock by 0.1 seconds" aria-label="Step clock">${ic('StepForward', 11)}</button><button data-act="time" id="time-toggle"></button></div></section>
 <aside class="panel inspector"><div class="panel-heading"><span>${ic('SlidersHorizontal')} Inspector</span>${b('sandbox', 'Settings2', 'Sandbox property editing', '', true)}</div><div id="inspector"></div></aside>
 <section class="panel console-panel"><div class="console-head"><div id="debug-tabs"></div>${b('clear', 'Trash2', 'Clear console', '', true)}</div><div id="logs"></div><div id="console-foot"></div></section>
 </div></main></div><footer class="app-foot"><span>${ic('CircleDot', 12)} <b id="footer-state">Engine ready</b></span><i></i><span>${ic('GitBranch', 12)} local</span><div class="push"></div><span id="save-state"></span><i></i><span>World Engine v2.0</span></footer>`
const editor = new SpellEditor(el('editor'), active, tab().source, (value) => {
  tab().source = value
  program = undefined
  const hadPreview = lastPreview !== undefined
  estimateReady = false
  lastPreview = undefined
  reportExecution = !!vm?.active
  diagnostic = undefined
  lastSave = 'Unsaved changes'
  renderTabs()
  renderStatus()
  if (hadPreview) {
    renderInspector()
    renderBottom()
  }
})
editor.font(font)
const viewport = new Viewport(
  el<HTMLCanvasElement>('canvas'),
  () => world,
  () => selected,
  (id) => {
    selected = id
    renderInspector()
    viewport.draw()
  },
)
function renderLibrary() {
  const collection = spellCollection()
  const groups = [...new Set(collection.map((s) => s.group))]
  el('library').innerHTML =
    groups
      .map((g, i) => {
        const entries = collection.filter(
          (s) =>
            s.group === g &&
            s.name.toLowerCase().includes(searchText.toLowerCase()),
        )
        if (!entries.length) return ''
        const expanded =
          i === 0 || entries.some((s) => s.id === active) || searchText
        return (
          '<details ' +
          (expanded ? 'open' : '') +
          '><summary>' +
          ic('ChevronRight', 12) +
          ic('Folder', 15) +
          esc(g) +
          '</summary>' +
          entries
            .map(
              (s) =>
                '<button data-spell="' +
                esc(s.id) +
                '" class="spell-row ' +
                (s.id === active ? 'selected' : '') +
                '">' +
                ic('FileCode2', 13) +
                esc(s.name) +
                '</button>',
            )
            .join('') +
          '</details>'
        )
      })
      .join('') || '<div class="muted pad">No matching spells</div>'
  el('scenario-list').innerHTML =
    [1, 4, 7]
      .map(
        (i) =>
          '<button class="scenario-row ' +
          (world.name === scenarioNames[i] ? 'current' : '') +
          '" data-scenario="' +
          i +
          '">' +
          ic(i === 1 ? 'FlaskConical' : i === 4 ? 'Zap' : 'Orbit', 14) +
          esc(scenarioNames[i]) +
          '</button>',
      )
      .join('') +
    '<button class="all-scenes" data-act="scenarios">All scenarios ' +
    ic('ChevronRight', 12) +
    '</button>'
}
function renderTabs() {
  el('tabs').innerHTML =
    tabs
      .map(
        (t) =>
          '<span class="file-tab ' +
          (t.id === active ? 'active' : '') +
          '"><button data-tab="' +
          esc(t.id) +
          '">' +
          ic('FileCode2', 13) +
          esc(t.id) +
          '.we</button>' +
          (tabs.length > 1
            ? '<button aria-label="Close ' +
              esc(t.name) +
              '" data-close="' +
              esc(t.id) +
              '">' +
              ic('X', 11) +
              '</button>'
            : '') +
          '</span>',
      )
      .join('') + b('new', 'Plus', 'New spell', '', true)
  el('line-count').textContent = tab().source.split('\n').length + ' lines'
}
function activate(id: string) {
  const next = tabs.find((t) => t.id === id)
  if (!next) return
  active = id
  reportExecution = !!vm?.active
  editor.open(id, next.source)
  editor.font(font)
  diagnostic = undefined
  program = undefined
  estimateReady = false
  lastPreview = undefined
  renderAll()
}
function openSpell(id: string, savedVersion?: Spell) {
  const s = savedVersion ?? [...library, ...spells].find((s) => s.id === id)
  if (!s) return
  if (!savedVersion && s.scenario !== undefined) {
    world = scenario(s.scenario)
    if (s.executor) world.executor = s.executor
    resetTo(world)
  }
  const existing = tabs.find(t => t.id === id)
  if (!existing)
    tabs.push({ id, name: s.name, source: s.source })
  else if (savedVersion) Object.assign(existing, { name: s.name, source: s.source })
  if (savedVersion) {
    const index = library.findIndex(t => t.id === id)
    if (index >= 0) library[index] = { ...s }
    else if (!spells.some(t => t.id === id)) library.push({ ...s })
  }
  activate(id)
}
function renderStatus() {
  el('world-name').textContent = world.name
  const state = diagnostic
    ? 'Compiler error'
    : !reportExecution
      ? program
        ? 'Compiled'
        : 'Ready'
      : vm?.state === 'running'
        ? 'Running'
        : vm?.state === 'paused'
          ? 'Paused'
          : vm?.state === 'failed'
            ? vm.result.Status === 'Partial' ? 'Partial' : 'Terminated'
            : vm?.state === 'interrupted'
              ? 'Interrupted'
              : vm?.state === 'finished'
                ? 'Completed'
                : program
                  ? 'Compiled'
                  : 'Ready'
  el('runtime-state').innerHTML = '<em></em>' + esc(state)
  el('runtime-state').classList.toggle(
    'warn',
    state === 'Partial' || state === 'Terminated' || !!diagnostic,
  )
  el('footer-state').textContent = 'Engine ' + state.toLowerCase()
  el('save-state').textContent = lastSave
  el('entity-count').textContent = String(Object.keys(world.entities).length)
  el('view-clock').textContent = 'T + ' + world.time.toFixed(2) + 's'
  el('time-toggle').innerHTML =
    ic(simRunning ? 'Pause' : 'Play', 11) +
    (simRunning ? 'Pause clock' : 'Play clock')
  for (const [act, disabled] of Object.entries({
    pause: !casts.some(c => c.machine.state === 'running') && !simRunning,
    stop: !vm?.active,
  }))
    document.querySelector<HTMLButtonElement>(
      '[data-act="' + act + '"]',
    )!.disabled = disabled
}
const iconOf = (e: Entity): Icon =>
  e.kind === 'living'
    ? 'UserRound'
    : e.kind === 'crystal'
      ? 'Diamond'
      : e.Material === 'Water'
        ? 'Droplet'
        : e.Material === 'Fire'
          ? 'Flame'
          : e.Material === 'Ground'
            ? 'Mountain'
            : 'Box'
function kv(label: string, val: string) {
  return (
    '<div class="kv"><span>' +
    esc(label) +
    '</span><b>' +
    esc(val) +
    '</b></div>'
  )
}
function entityLabel(id: string) {
  const e = world.entities[id]
  return e ? e.Name + ' · ' + id : id + ' (missing)'
}
function upkeepCard(request: Upkeep, direction: 'received' | 'supplied') {
  return '<div class="upkeep-entry"><strong>' + esc(request.label) + '</strong>' +
    kv(direction === 'received' ? 'Supplier' : 'Target', direction === 'received' ?
      entityLabel(request.supplier) : request.targets.map(entityLabel).join(' / ')) +
    (request.label === 'Portal' && direction === 'received' ? kv('Anchors', request.targets.map(entityLabel).join(' / ')) : '') +
    (request.massKg !== undefined ? kv('Supplied mass', formatEnergy(request.massKg) + ' kg') : '') +
    kv('Delivered power', request.powerW === undefined ? 'Unavailable' : formatEnergy(request.powerW) + ' W') +
    kv('Requested debit', request.rate === undefined ? 'Unavailable' : formatEnergy(request.rate) + ' ME/s') +
    (request.issue ? '<small class="upkeep-warning">' + esc(request.issue) + '</small>' : '') + '</div>'
}
function renderUpkeep(e: Entity, entries: Upkeep[]) {
  const received = entries.filter(x => x.targets.includes(e.Identity))
  const supplied = entries.filter(x => x.supplier === e.Identity)
  return '<p class="inspector-note">Requested world-clock rates at current supplier efficiency. Available balance and output determine actual funding.</p>' +
    '<div class="inspector-subtitle">Received upkeep</div>' +
    (received.length ? received.map(x => upkeepCard(x, 'received')).join('') : '<p class="inspector-note">No supplied spell effects.</p>') +
    (e.Energy || supplied.length ? '<div class="inspector-subtitle">Supplied upkeep</div>' +
      (supplied.length ? supplied.map(x => upkeepCard(x, 'supplied')).join('') : '<p class="inspector-note">No active obligations.</p>') : '')
}
function renderCostSummary(summary: CostSummary) {
  const ledger = summary.consumption
  return kv('Total casting fees', formatEnergy(summary.spent) + ' ME') +
    kv('Physical work', formatEnergy(ledger.physicalJ) + ' J') +
    Object.entries(ledger.componentsJ).filter(([,v]) => v > 0).map(([k,v]) => kv(physicalLabels[k] ?? k, formatEnergy(v) + ' J')).join('') +
    (ledger.heatRemovedJ > 0 ? kv('Heat released to surroundings', formatEnergy(ledger.heatRemovedJ) + ' J') : '') +
    (ledger.kineticRemovedJ > 0 ? kv('Kinetic energy dissipated', formatEnergy(ledger.kineticRemovedJ) + ' J') : '') +
    '<div class="inspector-subtitle">Casting fee components (ME)</div>' +
    Object.entries(ledger.components).map(([k,v]) => kv(feeLabels[k] ?? k, formatEnergy(v) + ' ME')).join('') +
    kv('Principal sent', formatEnergy(ledger.sent) + ' ME') +
    kv('Delivered', formatEnergy(ledger.received) + ' ME') +
    kv('Transfer loss', formatEnergy(ledger.loss) + ' ME')
}
function renderInspector() {
  const e = world.entities[selected] ?? Object.values(world.entities)[0]
  if (!e) {
    el('inspector').innerHTML =
      '<p class="pad">No entities in this scenario.</p>' + (sandbox ? '<button class="panel-action" data-act="add-entity">Add sandbox entity</button>' : '')
    return
  }
  selected = e.Identity
  const p = e.Energy,
    executor = world.entities[vm?.active ? vm.executor : world.executor],
    en = executor?.Energy
  const obligations = upkeepRequests(world, settings)
  const executorObligations = obligations.filter(x => x.supplier === executor?.Identity)
  const requestedME = executorObligations.reduce((sum, entry) => sum + (entry.rate ?? 0), 0)
  const choices = Object.values(world.entities)
    .map(
      (x) =>
        '<option value="' +
        x.Identity +
        '" ' +
        (x === e ? 'selected' : '') +
        '>' +
        esc(x.Name) +
        '</option>',
    )
    .join('')
  const rows =
    kv('Identity', e.Identity) +
    kv('Material', e.Material) +
    (e.provenance ? kv('Material origin', e.provenance.origin) : '') +
    (e.provenance?.origin === 'temporary' ? kv('Responsible supplier', e.provenance.supplier) : '') +
    (e.provenance?.additions ?? []).map(share => kv('Temporary addition', format(share.massKg) + ' kg · ' + share.supplier)).join('') +
    kv('Position', e.Position.map(format).join(', ') + ' m') +
    kv('Temperature', format(e.Temperature) + ' °C') +
    kv('Mass', format(e.Mass) + ' kg') +
    kv('Condition', formatEnergy(e.Condition * 100) + '%') +
    '<div class="condition-meter" role="meter" aria-label="Condition" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    e.Condition * 100 + '"><i style="width:' + e.Condition * 100 + '%"></i></div>' +
    (e.Condition === 0 ? '<small class="upkeep-warning">Condition exhausted</small>' : '')
  const expanded = Array.from(el('inspector').querySelectorAll<HTMLDetailsElement>('details[open]')).map(d => d.className || d.id)
  el('inspector').innerHTML =
    '<div class="inspect-body"><div class="section-label">SELECTED ENTITY</div><div class="entity-title"><i>' +
    ic(iconOf(e), 20) +
    '</i><div><select aria-label="Selected entity" id="entity-select">' +
    choices +
    '</select><small>' +
    esc(e.kind === 'living' ? 'Living entity' : e.kind) +
    '</small></div></div><div class="ins-tabs">' +
    ['Properties', 'Effects', 'Upkeep']
      .map(
        (t) =>
          '<button data-ins="' +
          t +
          '" class="' +
          (inspectorView === t ? 'active' : '') +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div>' +
    (inspectorView === 'Properties'
      ? rows +
        '<details class="more-props"><summary>More properties</summary>' +
        kv('Acceleration', e.Acceleration.map(format).join(', ') + ' m/s²') +
        kv('Geometry', e.Geometry.shape) +
        kv('Dimensions', JSON.stringify(e.Geometry.dims)) +
        kv('Velocity', e.Velocity.map(format).join(', ') + ' m/s') +
        kv('Direction', e.Direction.map(format).join(', ')) +
        kv('Rotation', format(e.Angle) + '°') +
        kv('Density', format(e.Density) + ' kg/m³') +
        kv('Pressure', format(e.Pressure) + ' Pa') +
        (p
          ? kv('Input limit', format(p.Input) + ' / s') +
            kv('Efficiency', format(p.Efficiency * 100) + '%') +
            kv('Stability', format(p.Stability * 100) + '%')
          : '') +
        '</details>'
      : inspectorView === 'Upkeep' ? renderUpkeep(e, obligations) : kv('Withdrawal', e.bound ? 'Bound' : 'Free') +
        kv('Local time', format(e.TimeRate) + '×') +
        kv('Spatial scale', format(e.scale) + '×') +
        kv('Isolation', e.isolated ? 'Active' : 'Inactive') +
        kv(
          'Portals',
          world.links
            .filter((l) => l.a === selected || l.b === selected)
            .map((l) => (l.a === selected ? l.b : l.a))
            .join(', ') || 'None',
        ) +
        kv(
          'Active spell',
          casts.filter(c => c.machine.active && c.machine.executor === selected).map(c => '#' + c.id + ' ' + c.name).join(', ') || 'None',
        )) +
    '<button class="panel-action" data-act="materials">Material registry</button>' +
    (sandbox
      ? '<button class="panel-action" data-act="add-entity">Add sandbox entity</button><button class="panel-action" data-act="edit-entity">Edit sandbox properties</button>'
      : '') +
    '</div><div class="energy-card"><div class="subhead">' +
    ic('Zap', 15) +
    ' Energy monitor</div><div class="section-label">ACTIVE EXECUTOR</div><select id="executor-select" aria-label="Executor" ' +
    (vm?.active ? 'disabled' : '') +
    '>' +
    Object.values(world.entities)
      .filter((x) => x.Energy)
      .map(
        (x) =>
          '<option value="' +
          x.Identity +
          '" ' +
          (x === executor ? 'selected' : '') +
          '>' +
          esc(x.Name) +
          '</option>',
      )
      .join('') +
    '</select>' +
    (en
      ? '<div class="energy-number"><strong>' +
        format(en.Current) +
        '</strong> / ' +
        format(en.Maximum) +
        ' <small>ME</small></div><div class="meter"><i style="width:' +
        Math.min(100, (100 * en.Current) / (en.Maximum || 1)) +
        '%"></i></div>' +
        kv('Available', format(available(en, energyRemainder(executor))) + ' ME') +
        kv('Vital reserve', format(en.VitalReserve) + ' ME') +
        kv('Replenishment', '+' + format(en.Replenishment) + ' / cycle') +
        kv('Output limit', format(en.Output) + ' ME/s') +
        kv('Effective output', formatEnergy(outputCapacity(executor)) + ' ME/s') +
        kv(
          'Output this second',
          format(
            world.meters?.[executor.Identity]?.time === Math.floor(world.time)
              ? world.meters[executor.Identity].output
              : 0,
          ) + ' ME',
        ) +
        kv('Spell consumption', formatEnergy(vm?.spent ?? 0) + ' ME') +
        kv('Requested upkeep', (Number.isFinite(requestedME) ? formatEnergy(requestedME) + ' ME/s' : 'Outside numeric range') +
          (executorObligations.some(x => x.rate === undefined) ? ' + unavailable' : '')) +
        kv('Stabilization supplied', formatEnergy(world.stabilizationPaid?.[executor.Identity] ?? 0) + ' ME') +
        kv('Additional supply paid', formatEnergy(world.reinforcementPaid?.[executor.Identity] ?? 0) + ' ME') +
        kv('Spacetime supply paid', formatEnergy(world.spacetimePaid?.[executor.Identity] ?? 0) + ' ME') +
        (vm ? '<details id="energy-detail"><summary>Consumption breakdown</summary>' +
          kv('Focused cast', '#' + casts.find(c => c.machine === vm)?.id + ' · ' + vm.executor) +
          renderCostSummary(vm) + '</details>' : '') +
        (lastPreview ? '<details id="estimate-detail"><summary>Estimated breakdown</summary><p class="inspector-note">' +
          esc(lastPreview.caption) + '</p>' + renderCostSummary(lastPreview) + '</details>' : '') +
        kv(
          'Transfer sources',
          world.transfers
            .filter((t) => t.b === executor.Identity)
            .map((t) => t.a)
            .join(', ') || 'None',
        )
      : '') +
    (p && e !== executor
      ? kv('Selected storage', format(p.Current) + ' ME')
      : '') +
    '<div class="inspect-actions">' +
    b('withdraw', 'Unplug', 'Withdraw') +
    b('unbind', 'Link2', 'Unbind') +
    '</div></div>'
  for (const d of el('inspector').querySelectorAll<HTMLDetailsElement>('details'))
    d.open = expanded.includes(d.className || d.id)
}
function renderBottom() {
  el('debug-tabs').innerHTML = [
    'Console',
    'Diagnostics',
    'Timeline',
    'Variables',
  ]
    .map(
      (t, i) =>
        '<button data-debug="' +
        t +
        '" class="' +
        (debugTab === t ? 'active' : '') +
        '">' +
        ic(
          (['Terminal', 'TriangleAlert', 'Clock3', 'Braces'] as Icon[])[i],
          14,
        ) +
        t +
        (t === 'Diagnostics' && diagnostic ? '<i>1</i>' : '') +
        '</button>',
    )
    .join('')
  let list = events
  if (debugTab === 'Diagnostics')
    list = events.filter((e) => ['error', 'warning'].includes(e.kind))
  if (debugTab === 'Timeline') {
    const details = new Map(vm?.logs.map((e) => [e.step, e]))
    list = (vm?.trace ?? []).map((t) => ({
      kind: 'step',
      line: t.line,
      time: t.time,
      text:
        '#' +
        t.step +
        ' · line ' +
        t.line +
        ' · ' +
        t.code +
        (details.has(t.step) ? ' · ' + details.get(t.step)!.text : ''),
      details: details.get(t.step)?.details,
    }))
  }
  if (debugTab === 'Variables')
    el('logs').innerHTML = vm?.variables.size
      ? [...vm.variables.entries()].map(([k, v]) => kv(k, show(v))).join('')
      : '<div class="empty">Run or step a spell to inspect its variables.</div>'
  else
    el('logs').innerHTML = list.length
      ? list
          .slice(-100)
          .map(
            (e) =>
              '<div class="log ' +
              esc(e.kind) +
              '"><time>' +
              e.time.toFixed(2).padStart(5, '0') +
              '</time><i>' +
              esc(e.kind) +
              '</i><span>' +
              (e.line ? '<small class="source-line">L' + e.line + '</small> ' : '') +
              esc(e.text) +
              (e.details
                ? '<details><summary>Details</summary><pre>' +
                  esc(JSON.stringify(e.details, null, 2)) +
                  '</pre></details>'
                : '') +
              '</span></div>',
          )
          .join('')
      : '<div class="empty">' +
        (debugTab === 'Diagnostics'
          ? 'No diagnostics.'
          : debugTab === 'Timeline'
            ? 'Execute a spell to inspect its timeline.'
            : 'Console cleared.') +
        '</div>'
  if (debugTab === 'Console') el('logs').scrollTop = el('logs').scrollHeight
  el('console-foot').innerHTML =
    '<span>' +
    ic('CheckCheck', 13) +
    ' ' +
    (program
      ? 'Compiled in ' + compileMs.toFixed(2) + ' ms'
      : 'Local interpreter') +
    '</span><span>' +
    (vm
      ? vm.steps + ' instructions · ' + format(vm.spent) + ' ME consumed'
      : program
        ? estimateReady
          ? 'Estimated ' + format(lastEstimate) + ' ME'
          : 'Ready to execute'
        : 'Awaiting execution') +
    '</span>'
}
function renderAll() {
  renderTabs()
  renderLibrary()
  renderInspector()
  renderStatus()
  renderBottom()
  viewport.draw()
}
function compileCurrent() {
  const t = performance.now()
  const hadPreview = lastPreview !== undefined
  estimateReady = false
  lastPreview = undefined
  try {
    program = compile(tab().source, {
      ...defaultModules,
      ...Object.fromEntries([...library, ...tabs].map((t) => [t.id, t.source])),
    })
    compileMs = performance.now() - t
    diagnostic = undefined
    editor.diagnostic()
    reportExecution = !!vm?.active
    message(
      'compile',
      'Compiled ' + tab().id + '.we in ' + compileMs.toFixed(2) + ' ms.',
      {
        instructions: program.code.length,
        classes: program.classes,
        classification: classify(program, undefined, settings.classification, settings.tiers),
      },
    )
    return true
  } catch (e) {
    diagnostic =
      e instanceof Fault
        ? e
        : new Fault({ line: 1, column: 1, offset: 0 }, (e as Error).message)
    program = undefined
    editor.diagnostic(diagnostic)
    message(
      'error',
      'Line ' +
        diagnostic.at.line +
        ', column ' +
        diagnostic.at.column +
        ' · ' +
        diagnostic.message +
        ' ' +
        diagnostic.hint,
    )
    return false
  } finally {
    renderStatus()
    if (hadPreview) renderInspector()
  }
}
function estimate() {
  if (!program && !compileCurrent()) return
  const preview = estimateProgram(program!, world, world.executor, { materials: settings.materials, policy: settings.cost })
  lastEstimate = preview.spent
  estimateReady = true
  const outcome = preview.rehearsalBlocked ? 'Discovery required at line ' + preview.line :
    preview.state === 'finished' ? 'Completed rehearsal' : 'Rehearsal stopped at line ' + preview.line
  lastPreview = { spent: preview.spent, consumption: structuredClone(preview.consumption),
    caption: outcome + ' · ' + world.executor + ' · T + ' + formatEnergy(world.time) + ' s' }
  message(
    'estimate',
    'Projected consumption: ' +
      format(lastEstimate) +
      ' ME · ' +
      (preview.rehearsalBlocked ? 'Live discovery required at line ' + preview.line :
        preview.state === 'finished' ? 'Completed' : 'Rehearsal stopped at line ' + preview.line),
    {
      classification: classify(program!, preview, settings.classification, settings.tiers),
      physicalJ: preview.consumption.physicalJ,
      componentsJ: preview.consumption.componentsJ,
      components: preview.consumption.components,
      heatRemovedJ: preview.consumption.heatRemovedJ,
      kineticRemovedJ: preview.consumption.kineticRemovedJ,
      operations: preview.logs
        .filter(e => e.details?.operation)
        .map(e => {
          const { value, reconstructionInputs, ...pricing } = e.details!
          return { ...pricing, ...(reconstructionInputs && {
            reconstructionInputs: reconstructionInputs.map((input: { material: string; id: string; massKg: number }) => ({
              id: input.id, massKg: input.massKg, material: knowsMaterial(world, input.material) ? input.material : undefined,
            })),
          }) }
        }),
    },
  )
  renderInspector()
  el<HTMLDetailsElement>('estimate-detail')?.setAttribute('open', '')
}
function sync() {
  if (!world.entities[world.executor])
    world.executor =
      Object.values(world.entities).find((e) => e.Energy)?.Identity ?? ''
  for (const c of casts) {
    if ((c.machine.logs.at(-1)?.seq ?? 0) === c.logIndex) continue
    const newLogs = c.machine.logs.filter(e => (e.seq ?? 0) > c.logIndex)
    events.push(...newLogs.map(e => ({ ...e, text: '#' + c.id + ' ' + e.text })))
    c.logIndex = c.machine.logs.at(-1)?.seq ?? 0
  }
  trimEvents()
  renderProcesses()
  renderInspector()
  renderBottom()
  renderStatus()
  viewport.draw()
}
function createCast(executor: string) {
  if (casts.filter(c => c.machine.active).length >= 8) throw Error('Eight spells are active. Finish or stop one to cast again.')
  if (!program && !compileCurrent()) return false
  vm = new Machine(program!, world, executor, {
    materials: settings.materials,
    policy: settings.cost,
    trace: true,
  })
  if (casts.length >= 24) casts.splice(casts.findIndex(c => !c.machine.active), 1)
  casts.push({ id: ++castSerial, name: tab().name, machine: vm, logIndex: 0 })
  reportExecution = true
  return true
}
function start(step = false) {
  if (vm?.state === 'running' && !step) return
  if (!vm?.active && !createCast(world.executor)) return
  if (!vm) return
  reportExecution = true
  if (step) {
    simRunning = false
    vm.step()
    if (vm.active) vm.state = 'paused'
    sync()
  } else {
    vm.state = 'running'
    renderStatus()
    tick()
  }
}
function stepWorldClock() {
  for (const loss of advance(world, 0.1, settings, impact => {
    if (!impact.repeatedContact)
      message('world', 'Impact ' + impact.a + ' / ' + impact.b + ' (' + format(impact.impulseNs) + ' N·s).', impact)
  }))
    message('world', (loss.spacetime ? 'Spacetime ' + loss.spacetime.effect + ' ended for ' :
      loss.control ? 'Additional supply ended for ' : 'Stabilization ended for ') + loss.target +
      ' (' + loss.supplier + ', ' + loss.reason + ').')
}
function tick() {
  clearTimeout(clock)
  for (const { machine } of casts) {
    if (machine.state !== 'running') continue
    for (let n = 0; n < 80 && machine.active; n++) {
      const before = machine.completed
      machine.step()
      if (machine.completed !== before) break
    }
  }
  if (simRunning) stepWorldClock()
  sync()
  if (casts.some(c => c.machine.state === 'running') || simRunning)
    clock = window.setTimeout(tick, 100 / speed)
}
function resetTo(w: World) {
  clearTimeout(clock)
  world = structuredClone(w)
  settings = structuredClone(w.rules ?? settings)
  world.rules = structuredClone(settings)
  baseline = structuredClone(world)
  selected = w.executor
  casts.length = 0
  vm = undefined
  simRunning = false
  diagnostic = undefined
  program = undefined
  estimateReady = false
  lastPreview = undefined
  viewport.fit()
  message('system', 'Loaded ' + world.name + '.')
  renderAll()
}
function reference() {
  dialog(
    'Language reference',
    '<p>World Engine Script uses typed values, explicit observation and one executor per activation. All positions use world axes (+X right, +Y forward, +Z up).</p><details open><summary>Writing a spell</summary><pre>' +
      esc(spells[0].source) +
      '</pre><p>Use # for comments, const for constants, and braces for if, while, for, fn and try/catch blocks. Loop with for e in samples { ... }. Filter a list with [e for e in samples if Observe(e.Mass) &gt; 1]. Read items with samples[0]. import "thermal" provides heat(target, degrees). Successful calls unwrap their value. Inspect LastResult for status, progress and errors.</p></details><details><summary>Parameters and default units</summary>' +
      Object.entries(units)
        .map(([k, v]) => kv(k, v))
        .join('') +
      '</details><details><summary>Energy, condition and upkeep</summary><p>1 ME = 5,000 J. Physical work is divided by executor efficiency to find the required supply. Casting fees, energy transfer and world-clock upkeep use the same available balance and output window.</p><p>Estimate spell cost rehearses a copy of the world. Open Estimated breakdown or Consumption breakdown in the energy monitor for joules by work component and ME fees. The Properties tab shows condition. Upkeep shows delivered watts, supplier and requested ME/s. A shortage can remove temporary matter or end an individual effect.</p><p>Laboratory settings exposes material energy, strength, casting and spacetime coefficients. Use Step clock or Play clock to advance motion and upkeep.</p></details><details><summary>Simulation laws and limitations</summary><p>Self is the current executor. Energy above its vital reserve pays for completed operations. Binding prevents withdrawal. Local time and spatial anchors use simplified kinematics. Reverse restores recorded physical properties. Storage balances, identity, death and global causality cannot be rewound. Accelerated local time cannot increase normal energy recovery.</p><p>Save retains the world and its supplied effects. Reset restores the scenario snapshot, including its rules. Scenario exports can be imported in another workspace.</p></details><h3>Operations and helpers</h3>' +
      Object.keys(signatures)
        .map(
          (n) =>
            '<details><summary>' +
            esc(n) +
            '</summary><code>' +
            esc(signature(n)) +
            '</code><p>' +
            esc(signatures[n].doc) +
            '</p></details>',
        )
        .join(''),
    true,
  )
}
function save() {
  for (const t of tabs) {
    const existing = library.find((s) => s.id === t.id)
    if (existing) Object.assign(existing, { name: t.name, source: t.source })
    else if (!spells.some((s) => s.id === t.id && s.source === t.source))
      library.push({ ...t, group: 'My spells' })
  }
  saveWorkspace({
    world,
    baseline,
    tabs,
    active,
    settings,
    library,
    scenarios: scenarioBank,
    font,
  })
  savedSpells = savedSpellSnapshot(tabs, library)
  lastSave = 'Saved locally'
  message('system', 'Workspace saved on this device.')
  renderAll()
}
function chooseScenario() {
  manage({
    world,
    settings,
    bank: scenarioBank,
    open: resetTo,
    changed: () => {
      save()
      chooseScenario()
    },
  })
}
function spellPreview(source: string) {
  const text = source.trim()
  const preview = text.split(/\r?\n/).slice(0, 3).join('\n').slice(0, 180)
  return preview ? preview + (preview.length < text.length ? '\n…' : '') : 'Empty spell'
}
function spellLibrary(loadSaved = false) {
  const collection = loadSaved ? spellCollection([...savedSpells.values()], true) : spellCollection()
  dialog(
    loadSaved ? 'Load Spell' : 'Spell library',
    (loadSaved ? '<p>Choose a saved spell or built-in example to load into the editor.</p>' : '') +
      '<label>Search spells<input id="spell-search" type="search" placeholder="Search names or code…" autofocus></label>' +
      '<div id="spell-load-warning" class="spell-load-warning" hidden></div>' +
      '<div id="spell-results" class="scenario-grid spell-results"></div>',
    true,
  )
  const search = el<HTMLInputElement>('spell-search'), results = el('spell-results'), warning = el('spell-load-warning')
  function render() {
    warning.hidden = true
    const query = search.value.trim().toLowerCase()
    const matches = collection.filter(s => [s.name, s.id, s.group, s.source].some(value => value?.toLowerCase().includes(query)))
    results.innerHTML = matches.map(s =>
      '<button type="button" data-library-spell="' + esc(s.id) + '" aria-label="' + esc(s.name + ' ' + (s.group ?? 'My spells')) + '">' +
      ic('FileCode2') + '<span class="spell-result-body"><strong>' + esc(s.name) + '</strong><small>' +
      esc(s.group ?? 'My spells') + (loadSaved && savedSpells.has(s.id) ? ' · Saved' : '') + '</small><code>' +
      esc(spellPreview(s.source)) + '</code></span></button>').join('') || '<p class="muted">No matching spells.</p>'
  }
  function load(entry: Spell) {
    openSpell(entry.id, loadSaved ? entry : undefined)
    el<HTMLDialogElement>('dialog').close()
    editor.view.focus()
  }
  results.onclick = event => {
    const id = (event.target as Element).closest<HTMLButtonElement>('[data-library-spell]')?.dataset.librarySpell
    const entry = collection.find(s => s.id === id)
    if (!entry) return
    const draft = tabs.find(t => t.id === id) ?? library.find(s => s.id === id)
    const discarded = loadSaved && draft && spellChanged(draft, entry)
    const currentDirty = active !== id && spellChanged(tab())
    if (!discarded && !currentDirty) { load(entry); return }
    warning.hidden = false
    warning.innerHTML = '<p role="alert"><strong>Unsaved changes.</strong> ' +
      (currentDirty ? esc(tab().name) + ' will stay open with its unsaved edits. ' : '') +
      (discarded ? 'Loading ' + esc(entry.name) + ' will replace its unsaved draft.' : '') + '</p>' +
      '<div class="modal-actions"><button type="button" id="cancel-spell-load">Cancel</button>' +
      '<button type="button" id="confirm-spell-load" class="primary">Load spell</button></div>'
    el('cancel-spell-load').onclick = () => { warning.hidden = true; search.focus() }
    el('confirm-spell-load').onclick = () => load(entry)
    el('cancel-spell-load').focus()
  }
  search.oninput = render
  render()
  search.focus()
}
function settingsDialog() {
  settingsPanel(settings, (s) => {
    settings = s
    world.rules = structuredClone(s)
    lastSave = 'Unsaved changes'
    program = undefined
    estimateReady = false
    lastPreview = undefined
    message('system', 'Experimental settings applied.')
    renderAll()
  })
}
function registry() {
  const names = new Set([...Object.keys(settings.materials), ...(world.discoveries ?? []),
    ...Object.values(world.entities).map(e => e.Material)])
  dialog('Material registry', '<p>Identify or scan a sample to discover its material in this world.</p>' +
    [...names].sort().map(name => {
      const def = Object.hasOwn(settings.materials, name) ? settings.materials[name] : undefined
      const properties = def ? format(def.Mass) + ' kg · ' + format(def.Temperature) + ' °C' : 'No creation defaults'
      return kv(name, (knowsMaterial(world, name) ? 'Known' : 'Undiscovered') + ' · ' + properties)
    }).join(''))
}
function addEntity() {
  dialog('Add sandbox entity', '<form id="add-form"><label>Material<select aria-label="Material" name="material">' +
    Object.keys(settings.materials).map(n => '<option>' + esc(n) + '</option>').join('') +
    '</select></label><label>Entity name<input name="name" required></label><label>Position in metres (X, Y, Z)<input name="position" required value="0, 0, 0"></label>' +
    '<button class="primary">Add entity</button><p id="add-error" role="alert"></p></form>')
  el<HTMLFormElement>('add-form').onsubmit = event => {
    event.preventDefault()
    const data = new FormData(event.target as HTMLFormElement)
    const parts = String(data.get('position')).split(',').map(s => s.trim())
    const pos = parts.map(Number)
    const name = String(data.get('name')).trim(), mat = String(data.get('material'))
    if (!name || parts.length !== 3 || parts.includes('') || !pos.every(Number.isFinite)) {
      el('add-error').textContent = 'Enter a name and three finite coordinates.'
      return
    }
    try {
      selected = add(world, name, mat, pos as Entity['Position'], settings.materials[mat]).Identity
    } catch (error) {
      el('add-error').textContent = (error as Error).message
      return
    }
    lastSave = 'Unsaved changes'
    el<HTMLDialogElement>('dialog').close()
    message('world', 'Added sandbox entity ' + name + '.')
    renderAll()
  }
}
function processes() {
  dialog('Spell processes', '<div id="process-list"></div><form id="cast-form"><h3>Cast current editor source</h3><label>Cast executor<select name="executor">' +
    Object.values(world.entities).filter(e => e.Energy).map(e => '<option value="' + e.Identity + '"' +
      (e.Identity === world.executor ? ' selected' : '') + '>' + esc(e.Name) + '</option>').join('') +
    '</select></label><button class="primary">Start another cast</button><p id="cast-error" role="alert"></p></form>')
  renderProcesses()
  el('process-list').onclick = event => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-focus]')?.dataset.focus
    const cast = casts.find(c => c.id === Number(id))
    if (!cast) return
    vm = cast.machine
    reportExecution = true
    diagnostic = undefined
    el<HTMLDialogElement>('dialog').close()
    sync()
  }
  el<HTMLFormElement>('cast-form').onsubmit = event => {
    event.preventDefault()
    try {
      const executor = String(new FormData(event.target as HTMLFormElement).get('executor'))
      if (!createCast(executor)) {
        el('cast-error').textContent = diagnostic?.message ?? 'Compilation failed.'
        return
      }
      el<HTMLDialogElement>('dialog').close()
      vm!.state = 'running'
      tick()
    } catch (e) { el('cast-error').textContent = (e as Error).message }
  }
}
function renderProcesses() {
  const list = el('process-list')
  if (!list || !el<HTMLDialogElement>('dialog').open) return
  const buttons = casts.length ? casts.map(c => '<button class="panel-action" data-focus="' + c.id + '">' +
    esc('#' + c.id + ' ' + c.name + ' · ' + c.machine.executor + ' · ' + c.machine.state + (vm === c.machine ? ' · focused' : '')) +
    '</button>').join('') : '<p>No casts in this world session.</p>'
  if (list.innerHTML !== buttons) list.innerHTML = buttons
}
function editEntity() {
  const e = world.entities[selected]
  dialog(
    'Sandbox property editing',
    '<p>Apply direct changes to ' +
      esc(e.Name) +
      ' in this laboratory.</p><form id="edit-form"><label>Name<input name="Name" value="' +
      esc(e.Name) +
      '" required></label>' +
      [
        'Temperature',
        'Mass',
        'Condition',
        ...(e.Energy ? Object.keys(e.Energy) : []),
      ]
        .map(
          (k) =>
            '<label>' +
            k +
            '<input type="number" step="any" required name="' +
            k +
            '" value="' +
            (k in e
              ? e[k as keyof Entity]
              : e.Energy![k as keyof typeof e.Energy]) +
            '"></label>',
        )
        .join('') +
      ['Position', 'Velocity', 'Acceleration']
        .map(
          (k) =>
            '<label>' +
            k +
            ' (X, Y, Z)<input required name="' +
            k +
            '" value="' +
            e[k as 'Position'].join(', ') +
            '"></label>',
        )
        .join('') +
      '<p role="alert" id="edit-error"></p><button class="primary">Apply changes</button></form>',
  )
  el<HTMLFormElement>('edit-form').onsubmit = (event) => {
    event.preventDefault()
    const data = new FormData(event.target as HTMLFormElement)
    const copy = structuredClone(e)
    copy.Name = String(data.get('Name'))
    for (const k of ['Temperature', 'Mass', 'Condition'] as const)
      copy[k] = Number(data.get(k))
    for (const k of ['Position', 'Velocity', 'Acceleration'] as const) {
      const parts = String(data.get(k)).split(',')
      const v = parts.map(Number)
      if (
        parts.some((s) => !s.trim()) ||
        v.length !== 3 ||
        !v.every(Number.isFinite)
      ) {
        el('edit-error').textContent = k + ' requires three finite coordinates.'
        return
      }
      copy[k] = v as [number, number, number]
    }
    if (copy.Energy)
      for (const k of Object.keys(copy.Energy) as (keyof typeof copy.Energy)[])
        copy.Energy[k] = Number(data.get(k))
    if (
      copy.Temperature < -273.15 ||
      copy.Mass < 0 ||
      copy.Condition < 0 ||
      copy.Condition > 1 ||
      (copy.Energy &&
        (Object.values(copy.Energy).some((v) => v < 0) ||
          copy.Energy.Current > copy.Energy.Maximum ||
          copy.Energy.VitalReserve > copy.Energy.Maximum ||
          copy.Energy.Efficiency > 1 ||
          copy.Energy.Stability > 1))
    ) {
      el('edit-error').textContent =
        'Check the temperature, mass, condition and storage ranges.'
      return
    }
    try {
      checkTemperature(copy.Material, copy.kind, copy.Temperature, settings.materials[copy.Material])
      Object.assign(copy, resolveBody(e.kind, e, { Mass: copy.Mass }))
      copy.provenance = resizeProvenance(e, copy.Mass)
    } catch (error) {
      el('edit-error').textContent = (error as Error).message
      return
    }
    Object.assign(e, copy)
    el<HTMLDialogElement>('dialog').close()
    message('system', 'Sandbox updated ' + e.Name + '.')
    renderAll()
  }
}
function newSpell() {
  dialog(
    'New spell',
    '<form id="new-spell"><label>Spell name<input name="name" required autofocus placeholder="Untitled spell"></label><button class="primary">Create spell</button></form>',
  )
  el<HTMLFormElement>('new-spell').onsubmit = (e) => {
    e.preventDefault()
    const name = String(
      new FormData(e.target as HTMLFormElement).get('name'),
    ).trim()
    if (!name) return
    let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'spell'
    while ([...spells, ...library, ...tabs].some((s) => s.id === id)) id += '_2'
    const t = { id, name, source: '# ' + name + '\n' }
    tabs.push(t)
    library.push({ ...t, group: 'My spells' })
    el<HTMLDialogElement>('dialog').close()
    activate(id)
  }
}
async function action(a: string) {
  switch (a) {
    case 'estimate':
      estimate()
      break
    case 'spell-library':
      spellLibrary()
      break
    case 'load-spell':
      spellLibrary(true)
      break
    case 'compile':
      compileCurrent()
      break
    case 'run':
      start()
      break
    case 'step':
      start(true)
      break
    case 'pause':
      for (const c of casts) if (c.machine.active) c.machine.state = 'paused'
      simRunning = false
      clearTimeout(clock)
      sync()
      break
    case 'stop':
    case 'withdraw':
      if (vm?.active) {
        vm.withdraw()
        sync()
      } else message('system', 'No active spell is drawing energy.')
      break
    case 'unbind': {
      const helper = new Machine(
        compile('Modify.Unbind(Self)'),
        world,
        vm?.active ? vm.executor : world.executor,
        { policy: settings.cost },
      ).run()
      events.push(...helper.logs)
      renderAll()
      break
    }
    case 'reset':
      resetTo(baseline)
      break
    case 'save':
      save()
      break
    case 'scenarios':
      chooseScenario()
      break
    case 'reference':
      reference()
      break
    case 'processes':
      processes()
      break
    case 'materials':
      registry()
      break
    case 'add-entity':
      addEntity()
      break
    case 'settings':
      settingsDialog()
      break
    case 'collapse':
      document.body.classList.add('collapsed')
      break
    case 'expand':
      document.body.classList.remove('collapsed')
      break
    case 'new':
      newSpell()
      break
    case 'find':
      editor.find()
      break
    case 'clear':
      events.length = 0
      renderBottom()
      break
    case 'zoom-in':
      viewport.zoomBy(1.2)
      break
    case 'zoom-out':
      viewport.zoomBy(1 / 1.2)
      break
    case 'fit':
      viewport.fit()
      break
    case 'temperature':
      viewport.temperatures = !viewport.temperatures
      viewport.draw()
      break
    case 'trails':
      viewport.showTrails = !viewport.showTrails
      viewport.draw()
      break
    case 'grid':
      viewport.grid = !viewport.grid
      viewport.draw()
      break
    case 'fullscreen':
      el('view-panel').classList.toggle('expanded')
      break
    case 'step-time':
      stepWorldClock()
      sync()
      break
    case 'time':
      simRunning = !simRunning
      tick()
      break
    case 'sandbox':
      sandbox = !sandbox
      renderInspector()
      message(
        'system',
        'Sandbox property editing ' + (sandbox ? 'enabled.' : 'disabled.'),
      )
      break
    case 'edit-entity':
      editEntity()
      break
    case 'close-dialog':
      el<HTMLDialogElement>('dialog').close()
      break
    case 'workspace':
      el<HTMLDialogElement>('dialog').close()
      break
    case 'editor-options':
      dialog(
        'Editor options',
        '<label>Editor font size <input type="number" id="font" min="10" max="24" value="' +
          font +
          '"></label><div class="modal-actions">' +
          b('undo', 'Undo2', 'Undo') +
          b('redo', 'Redo2', 'Redo') +
          b('spell-export', 'Download', 'Export spell') +
          b('spell-import', 'Upload', 'Import spell') +
          b('blueprint-export', 'Download', 'Scan selected blueprint') +
          b('blueprint-import', 'Upload', 'Import blueprint') +
          '</div>',
      )
      break
    case 'blueprint-export': {
      const script =
        'B=Observe.Scan(Observe.Detect(Identity=' +
        JSON.stringify(selected) +
        ').First)'
      const scan = new Machine(compile(script), world, world.executor, {
        materials: settings.materials,
        policy: settings.cost,
      }).run()
      events.push(...scan.logs)
      if (scan.state === 'finished') {
        const bp = scan.variables.get('B')
        exportFile(bp.data.Name + '.blueprint.json', {
          version: 2,
          kind: 'blueprint',
          geometryVersion: world.geometryVersion,
          name: bp.data.Name,
          data: bp.data,
        })
      }
      sync()
      break
    }
    case 'blueprint-import': {
      const name = await importBlueprint(world)
      if (name) {
        message(
          'world',
          'Blueprint loaded. Use Observe.Blueprint(' +
            JSON.stringify(name) +
            ').',
        )
        el<HTMLDialogElement>('dialog').close()
      }
      break
    }
    case 'undo':
      undo(editor.view)
      break
    case 'redo':
      redo(editor.view)
      break
    case 'spell-export':
      exportFile(tab().id + '.json', { version: 2, kind: 'spell', ...tab() })
      break
    case 'spell-import': {
      const t = await readSpell()
      if (!t) break
      while (
        tabs.some((x) => x.id === t.id) ||
        spells.some((x) => x.id === t.id) ||
        library.some((x) => x.id === t.id)
      )
        t.id += '_copy'
      tabs.push(t)
      library.push({ ...t, group: 'My spells' })
      el<HTMLDialogElement>('dialog').close()
      activate(t.id)
      break
    }
  }
}
document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('button')
  if (!t) return
  try {
    if (t.dataset.act)
      void action(t.dataset.act).catch((err) => message('error', err.message))
    if (t.dataset.spell) {
      openSpell(t.dataset.spell)
      el<HTMLDialogElement>('dialog').close()
    }
    if (t.dataset.scenario) resetTo(scenario(Number(t.dataset.scenario)))
    if (t.dataset.tab) activate(t.dataset.tab)
    if (t.dataset.close) {
      if (tabs.length > 1) {
        const closing = tabs.find((x) => x.id === t.dataset.close)!
        if (
          !spells.some(
            (s) => s.id === closing.id && s.source === closing.source,
          )
        ) {
          library = library.filter((s) => s.id !== closing.id)
          library.push({ ...closing, group: 'My spells' })
        }
        tabs = tabs.filter((x) => x.id !== t.dataset.close)
        activate(active === t.dataset.close ? tabs.at(-1)!.id : active)
      }
    }
    if (t.dataset.ins) {
      inspectorView = t.dataset.ins
      renderInspector()
    }
    if (t.dataset.debug) {
      debugTab = t.dataset.debug
      renderBottom()
    }
  } catch (err) {
    message('error', (err as Error).message)
  }
})
document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement
  if (t.id === 'speed') speed = Number(t.value)
  if (t.id === 'font') {
    font = Math.max(10, Math.min(24, Number(t.value)))
    editor.font(font)
  }
  if (t.id === 'executor-select') {
    world.executor = t.value
    selected = t.value
    renderAll()
  }
  if (t.id === 'entity-select') {
    selected = t.value
    renderInspector()
    viewport.draw()
  }
})
el<HTMLInputElement>('filter').oninput = (e) => {
  searchText = (e.target as HTMLInputElement).value
  renderLibrary()
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') el('view-panel').classList.remove('expanded')
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    save()
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    void action('run').catch(err => message('error', err.message))
  }
})
renderAll()
message('system', 'World Engine v2.0 initialized.')
message(
  'world',
  'Loaded ' +
    world.name +
    ' · ' +
    Object.keys(world.entities).length +
    ' entities.',
)
message(
  'ready',
  'Executor connected: ' +
    (world.entities[world.executor]?.Name ?? 'None') +
    '.',
)
