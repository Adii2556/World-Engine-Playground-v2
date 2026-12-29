export interface SpellRecord {
  readonly id: string
  readonly name: string
  readonly source: string
}

export type SpellDraft = Pick<SpellRecord, 'name' | 'source'>
export const SPELL_STORAGE_KEY = 'wep.sandbox.spells.v1'
export const MAX_SAVED_SPELLS = 20
export const MAX_SPELL_NAME = 80
export const QUICK_CAST_SLOTS = 4
const MAX_ID_LENGTH = 96
const DEFAULT_SOURCE_LIMIT = 16_000
const NEW_ID = 'draft-new'
const newDraft: SpellRecord = { id: NEW_ID, name: '', source: '' }
type SpellStorage = Pick<Storage, 'getItem' | 'setItem'>

interface StoredLibrary {
  version: 2
  saved: SpellRecord[]
  equippedId: string | null
  slots: (string | null)[]
}

export interface SpellLibraryOptions {
  storage?: SpellStorage | null
  maxSourceLength?: number
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_ID_LENGTH && /^custom-[\w-]+$/.test(value)
}

function validateDraft(draft: SpellDraft, sourceLimit: number): SpellDraft {
  const name = draft.name.trim()
  if (!name) throw Error('Give the spell a name.')
  if (name.length > MAX_SPELL_NAME) throw Error(`Spell names are limited to ${MAX_SPELL_NAME} characters.`)
  if (draft.source.length > sourceLimit) throw Error(`Spell source is limited to ${sourceLimit} characters.`)
  return { name, source: draft.source }
}

export function isDraftDirty(original: SpellDraft, draft: SpellDraft): boolean {
  return original.name !== draft.name.trim() || original.source !== draft.source
}

/** Bounded, versioned spellbook. Drafts are independent of equipped/slot snapshots. */
export class SpellLibrary {
  private state: StoredLibrary
  private storage: SpellStorage | null = null
  private sequence = 0
  readonly maxSourceLength: number
  private storageWarning = ''
  private readonly examples: readonly SpellRecord[]

  constructor(examples: readonly SpellRecord[], options: SpellLibraryOptions = {}) {
    this.examples = examples.map(spell => ({ ...spell }))
    this.maxSourceLength = options.maxSourceLength ?? DEFAULT_SOURCE_LIMIT
    this.state = {
      version: 2,
      saved: [],
      equippedId: this.examples[0]?.id ?? null,
      slots: Array.from({ length: QUICK_CAST_SLOTS }, () => null),
    }
    try {
      this.storage = options.storage === undefined ? globalThis.localStorage ?? null : options.storage
      if (!this.storage) throw Error('Local storage is unavailable.')
      this.load()
    } catch {
      this.storageWarning = 'Spellbook storage is unavailable. Changes will be kept for this session.'
    }
  }

  get warning() { return this.storageWarning }
  get records(): readonly SpellRecord[] { return [...this.examples, ...this.state.saved] }
  get equipped(): SpellRecord | undefined { return this.find(this.state.equippedId) }
  get slots(): readonly (string | null)[] { return [...this.state.slots] }
  find(id: string | null): SpellRecord | undefined { return this.records.find(spell => spell.id === id) }

  isCustom(id: string): boolean { return this.state.saved.some(spell => spell.id === id) }

  save(id: string, draft: SpellDraft, equip = false): SpellRecord {
    const validated = validateDraft(draft, this.maxSourceLength)
    const index = this.state.saved.findIndex(spell => spell.id === id)
    if (index < 0 && this.state.saved.length >= MAX_SAVED_SPELLS) {
      throw Error(`The spellbook holds ${MAX_SAVED_SPELLS} spells. Edit or delete a saved spell.`)
    }
    const record = { id: index < 0 ? this.nextId() : id, ...validated }
    if (index < 0) this.state.saved.push(record)
    else this.state.saved[index] = record
    if (equip) this.state.equippedId = record.id
    this.persist()
    return record
  }

  equip(id: string) {
    if (!this.find(id)) throw Error('Save the spell before equipping it.')
    this.state.equippedId = id
    this.persist()
  }

  delete(id: string) {
    if (!this.isCustom(id)) throw Error('Only saved spells can be deleted.')
    this.state.saved = this.state.saved.filter(spell => spell.id !== id)
    this.state.slots = this.state.slots.map(slot => slot === id ? null : slot)
    if (this.state.equippedId === id) this.state.equippedId = this.records[0]?.id ?? null
    this.persist()
  }

  assignSlot(slot: number, id: string | null) {
    if (!Number.isInteger(slot) || slot < 1 || slot > QUICK_CAST_SLOTS) throw Error('Invalid quick-cast slot.')
    if (id !== null && !this.find(id)) throw Error('Save the spell before assigning it.')
    this.state.slots[slot - 1] = id
    this.persist()
  }

  spellInSlot(slot: number): SpellRecord | undefined {
    return this.find(this.state.slots[slot - 1] ?? null)
  }

  private nextId(): string {
    let id: string
    do {
      id = `custom-${Date.now().toString(36)}-${(++this.sequence).toString(36)}`
    } while (this.find(id))
    return id
  }

  private load() {
    const raw = this.storage!.getItem(SPELL_STORAGE_KEY)
    if (raw === null) return
    // JSON can expand every source character into a six-character escape.
    const maxLength = MAX_SAVED_SPELLS * (this.maxSourceLength + MAX_SPELL_NAME + MAX_ID_LENGTH + 100) * 6 + 4096
    let value: (Omit<Partial<StoredLibrary>, 'version'> & { version?: unknown }) | null
    try {
      if (raw.length > maxLength) throw Error('Oversized spellbook.')
      value = JSON.parse(raw)
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid spellbook.')
    } catch {
      this.storageWarning = 'Saved spellbook data is damaged. Loaded an empty spellbook.'
      return
    }
    // The original sandbox stored { saved, equippedId } without a version.
    if (value.version !== undefined && value.version !== 1 && value.version !== 2) {
      this.storage = null
      this.storageWarning = 'This spellbook uses an unknown format. Changes will be kept for this session.'
      return
    }
    let repaired = false
    const ids = new Set(this.examples.map(spell => spell.id))
    if (Array.isArray(value.saved)) {
      for (const entry of value.saved.slice(0, MAX_SAVED_SPELLS)) {
        if (!entry || !validId(entry.id) || ids.has(entry.id) ||
            typeof entry.name !== 'string' || typeof entry.source !== 'string') {
          repaired = true
          continue
        }
        try {
          const draft = validateDraft(entry, this.maxSourceLength)
          this.state.saved.push({ id: entry.id, ...draft })
          ids.add(entry.id)
        } catch { repaired = true }
      }
      repaired ||= value.saved.length > MAX_SAVED_SPELLS
    } else repaired = true
    const equipped = value.equippedId
    if (typeof equipped === 'string' && ids.has(equipped)) this.state.equippedId = equipped
    else if (equipped !== null || this.records.length) {
      this.state.equippedId = this.records[0]?.id ?? null
      repaired = true
    }
    if (Array.isArray(value.slots)) {
      this.state.slots = this.state.slots.map((_, index) => {
        const slot = value.slots![index]
        if (typeof slot === 'string' && ids.has(slot)) return slot
        if (slot !== null) repaired = true
        return null
      })
      repaired ||= value.slots.length !== QUICK_CAST_SLOTS
    } else if (value.version === 2) repaired = true
    if (repaired) this.storageWarning = 'Some saved spellbook data was invalid and could not be restored.'
  }

  private persist() {
    if (!this.storage) return
    try {
      this.storage.setItem(SPELL_STORAGE_KEY, JSON.stringify(this.state))
      this.storageWarning = ''
    } catch {
      this.storageWarning = 'Local storage could not save the spellbook. Changes will be kept for this session.'
    }
  }
}

/** Also usable by the host to suppress movement and other gameplay shortcuts. */
export function isSpellInputFocused(event: KeyboardEvent): boolean {
  const focused = (target: EventTarget | null) => {
    const element = target as Element | null
    return !!element?.closest?.('input, textarea, select, button, [role="textbox"], [contenteditable]:not([contenteditable="false"])')
  }
  const doc = (event.target as Node | null)?.ownerDocument ?? globalThis.document
  return focused(event.target) || focused(doc?.activeElement ?? null)
}

export function quickCastKey(event: KeyboardEvent): 'equipped' | number | undefined {
  if (event.repeat || event.defaultPrevented || event.isComposing ||
      event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || isSpellInputFocused(event)) return undefined
  if (event.code === 'KeyF') return 'equipped'
  const slot = /^Digit([1-4])$/.exec(event.code)
  return slot ? Number(slot[1]) : undefined
}

export interface SpellLibraryMountOptions extends SpellLibraryOptions {
  examples: readonly SpellRecord[]
  select: HTMLSelectElement
  name: HTMLInputElement
  saveButton: HTMLButtonElement
  /** Where the additional management controls and persistent warnings should mount. */
  controls: HTMLElement
  equippedName: HTMLElement
  /** Optional HUD container for the four quick-cast assignments. */
  quickCastHUD?: HTMLElement
  editor: {
    getSource(): string
    open(id: string, source: string): void
  }
  /** Host must compile and start this exact WEP source with its normal error reporting. */
  cast(source: string, name: string): void
  isCasting(): boolean
  /** True only when gameplay hotkeys are allowed (pointer locked, editor closed). */
  canQuickCast(): boolean
  message(text: string, error: boolean, field: boolean): void
  confirmDiscard?(message: string): boolean
}

export interface MountedSpellLibrary {
  readonly library: SpellLibrary
  currentDraft(): SpellDraft
  isDirty(): boolean
  draftChanged(): void
  castDraft(): void
  castEquipped(): void
  handleKeyDown(event: KeyboardEvent): boolean
  destroy(): void
}

/** One dispatcher for drafts, the equipped spell and slots, including reentrant callbacks. */
export function createSpellCaster(options: Pick<SpellLibraryMountOptions, 'cast' | 'isCasting' | 'message'>) {
  let dispatching = false
  return (spell: SpellDraft | undefined, field: boolean) => {
    if (!spell) { options.message('No spell assigned.', true, field); return }
    if (dispatching || options.isCasting()) {
      options.message('A spell is already active. Wait or interrupt it.', true, field)
      return
    }
    dispatching = true
    try { options.cast(spell.source, spell.name.trim() || 'Untitled') }
    catch (error) { options.message(error instanceof Error ? error.message : String(error), true, field) }
    finally { dispatching = false }
  }
}

/** Attach to the existing sandbox editor and HUD. The host owns the compiler and runtime. */
export function mountSpellLibrary(options: SpellLibraryMountOptions): MountedSpellLibrary {
  const { select, name, saveButton, controls, equippedName, editor } = options
  const doc = select.ownerDocument
  const win = doc.defaultView!
  const events = new AbortController()
  const { signal } = events
  const library = new SpellLibrary(options.examples, options)
  const confirm = options.confirmDiscard ?? ((message: string) => win.confirm(message))
  let selected = library.equipped ?? library.records[0] ?? newDraft
  const cast = createSpellCaster(options)

  const wrapper = doc.createElement('section')
  wrapper.className = 'spell-library'
  wrapper.setAttribute('aria-label', 'Spell management')
  const actions = doc.createElement('div')
  actions.className = 'spell-library-actions'
  function button(label: string, action: () => void) {
    const control = doc.createElement('button')
    control.type = 'button'
    control.textContent = label
    control.addEventListener('click', action, { signal })
    actions.append(control)
    return control
  }
  function report(text: string, error = false, field = false) {
    options.message(text, error, field)
  }
  function currentDraft(): SpellDraft { return { name: name.value, source: editor.getSource() } }
  function isDirty() { return isDraftDirty(selected, currentDraft()) }

  function open(spell: SpellRecord) {
    selected = spell
    name.value = spell.name
    editor.open(spell.id, spell.source)
  }
  function switchTo(spell: SpellRecord) {
    if (spell.id === selected.id) return
    if (isDirty() && !confirm('Discard unsaved changes to the current spell?')) {
      select.value = selected.id
      return
    }
    open(spell)
    refresh()
    report('')
  }
  function change(action: () => void) {
    try { action(); refresh() }
    catch (error) { report(error instanceof Error ? error.message : String(error), true); refresh() }
  }
  function save(equip: boolean) {
    change(() => {
      open(library.save(selected.id, currentDraft(), equip))
      report(equip ? 'Saved and equipped. Press F in the field to cast.' : 'Spell saved.')
    })
  }
  button('New spell', () => switchTo(newDraft))
  button('Save', () => save(false))
  const importInput = doc.createElement('input')
  importInput.type = 'file'
  importInput.accept = '.json,application/json'
  importInput.hidden = true
  button('Import spell', () => importInput.click())
  button('Export spell', () => change(() => {
    const draft = validateDraft(currentDraft(), library.maxSourceLength)
    const data = { version: 2, kind: 'spell', id: selected.id, ...draft }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = doc.createElement('a')
    link.href = url
    link.download = `${draft.name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'spell'}.json`
    link.click()
    win.setTimeout(() => URL.revokeObjectURL(url), 1000)
    report('Spell exported.')
  }))
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0]
    importInput.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!data || data.version !== 2 || data.kind !== 'spell' || typeof data.name !== 'string' || typeof data.source !== 'string') {
        throw Error('Choose a version 2 WEP spell file.')
      }
      if (isDirty() && !confirm('Discard unsaved changes to import this spell?')) return
      open(library.save(NEW_ID, { name: data.name, source: data.source }))
      refresh()
      report('Imported spell saved. Compile to check sandbox support.')
    } catch (error) { report(error instanceof Error ? error.message : String(error), true) }
  }, { signal })
  const equip = button('Equip saved spell', () => change(() => {
    if (isDirty()) throw Error('Save your changes before equipping the spell.')
    library.equip(selected.id)
    report('Equipped. Press F in the field to cast.')
  }))
  const remove = button('Delete', () => {
    if (!library.isCustom(selected.id)) return
    if (!confirm(`Delete "${selected.name}"?${isDirty() ? ' Unsaved changes will also be discarded.' : ''}`)) return
    change(() => {
      library.delete(selected.id)
      open(library.equipped ?? newDraft)
      report('Spell deleted.')
    })
  })
  const slots = doc.createElement('div')
  slots.className = 'spell-library-slots'
  const slotSelects = Array.from({ length: QUICK_CAST_SLOTS }, (_, index) => {
    const label = doc.createElement('label')
    label.textContent = `Quick cast ${index + 1}`
    const choice = doc.createElement('select')
    choice.setAttribute('aria-label', `Quick cast slot ${index + 1}`)
    choice.addEventListener('change', () => change(() => {
      library.assignSlot(index + 1, choice.value || null)
      report(choice.value ? `Assigned quick cast ${index + 1}.` : `Cleared quick cast ${index + 1}.`)
    }), { signal })
    label.append(choice)
    slots.append(label)
    return choice
  })
  const warning = doc.createElement('p')
  warning.className = 'spell-library-warning'
  warning.setAttribute('role', 'status')
  const dirty = doc.createElement('p')
  dirty.className = 'spell-library-dirty'
  dirty.setAttribute('role', 'status')
  wrapper.append(actions, importInput, dirty, slots, warning)
  controls.append(wrapper)
  const hud = options.quickCastHUD ? doc.createElement('div') : undefined
  if (hud) {
    hud.className = 'spell-library-hud'
    hud.setAttribute('aria-label', 'Quick cast assignments')
    options.quickCastHUD!.append(hud)
  }

  function addOption(target: HTMLSelectElement, id: string, text: string) {
    const option = doc.createElement('option')
    option.value = id
    option.textContent = text
    target.append(option)
  }
  function refresh() {
    select.replaceChildren()
    addOption(select, NEW_ID, 'New unsaved spell')
    for (const spell of library.records) addOption(select, spell.id, spell.name)
    select.value = selected.id
    equippedName.textContent = library.equipped?.name ?? 'None'
    equip.disabled = selected.id === NEW_ID
    remove.disabled = !library.isCustom(selected.id)
    for (const [index, choice] of slotSelects.entries()) {
      choice.replaceChildren()
      addOption(choice, '', 'Empty')
      for (const spell of library.records) addOption(choice, spell.id, spell.name)
      choice.value = library.slots[index] ?? ''
    }
    warning.textContent = library.warning
    warning.hidden = !library.warning
    draftChanged()
    if (hud) {
      hud.textContent = slotSelects.map((_, i) => `${i + 1} · ${library.spellInSlot(i + 1)?.name ?? 'Empty'}`).join(' / ')
    }
  }
  function draftChanged() {
    dirty.hidden = !isDirty()
    dirty.textContent = 'Unsaved changes'
  }
  function castEquipped() { cast(library.equipped, true) }
  function handleKeyDown(event: KeyboardEvent): boolean {
    if (!options.canQuickCast()) return false
    const key = quickCastKey(event)
    if (key === undefined) return false
    event.preventDefault()
    if (key === 'equipped') castEquipped()
    else cast(library.spellInSlot(key), true)
    return true
  }

  name.maxLength = MAX_SPELL_NAME
  name.addEventListener('input', draftChanged, { signal })
  select.addEventListener('change', () => switchTo(library.find(select.value) ?? newDraft), { signal })
  saveButton.addEventListener('click', () => save(true), { signal })
  win.addEventListener('beforeunload', event => {
    if (isDirty()) {
      event.preventDefault()
      event.returnValue = ''
    }
  }, { signal })
  open(selected)
  refresh()
  return {
    library, currentDraft, isDirty, draftChanged, castDraft: () => cast(currentDraft(), false), castEquipped, handleKeyDown,
    destroy() { events.abort(); wrapper.remove(); hud?.remove() },
  }
}
