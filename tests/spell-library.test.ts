import { describe, expect, it, vi } from 'vitest'
import { compile } from '../src/language/compiler'
import {
  createSpellCaster, isDraftDirty, isSpellInputFocused, MAX_SAVED_SPELLS,
  quickCastKey, QUICK_CAST_SLOTS, SpellLibrary, SPELL_STORAGE_KEY, type SpellRecord,
} from '../sandbox/src/spell-library'

const example: SpellRecord = { id: 'example-observe', name: 'Observe', source: 'Print(Observe(Self.Position))' }

function memoryStorage(initial?: string) {
  let data = initial ?? null
  return {
    getItem: vi.fn((key: string) => key === SPELL_STORAGE_KEY ? data : null),
    setItem: vi.fn((key: string, value: string) => {
      expect(key).toBe(SPELL_STORAGE_KEY)
      data = value
    }),
  }
}

function key(code: string, overrides: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return { code, ...overrides } as KeyboardEvent
}

describe('sandbox spell library', () => {
  it('saves, updates, equips, assigns, reloads and deletes an exact custom spell', () => {
    const storage = memoryStorage()
    const library = new SpellLibrary([example], { storage })
    const source = '# Player spell\nPrint(Observe(Self.Position))\n'
    const saved = library.save(example.id, { name: '  Readout  ', source }, true)
    expect(saved.id).toMatch(/^custom-/)
    expect(saved.name).toBe('Readout')
    expect(library.find(example.id)).toEqual(example)
    expect(library.equipped).toEqual(saved)
    library.assignSlot(2, saved.id)
    library.assignSlot(4, example.id)

    const revised = library.save(saved.id, { name: 'Renamed', source: source + 'Print(1)' })
    expect(revised.id).toBe(saved.id)
    expect(library.equipped).toEqual(revised)
    expect(library.spellInSlot(2)).toEqual(revised)

    const loaded = new SpellLibrary([example], { storage })
    expect(loaded.warning).toBe('')
    expect(loaded.equipped).toEqual(revised)
    expect(loaded.spellInSlot(2)).toEqual(revised)
    expect(loaded.spellInSlot(4)).toEqual(example)
    expect(loaded.records).toHaveLength(2)
    loaded.delete(saved.id)
    expect(loaded.equipped).toEqual(example)
    expect(loaded.spellInSlot(2)).toBeUndefined()
    expect(loaded.spellInSlot(4)).toEqual(example)

    const final = new SpellLibrary([example], { storage })
    expect(final.records).toEqual([example])
    expect(final.equipped).toEqual(example)
    expect(final.slots).toEqual([null, null, null, example.id])
    expect(() => final.delete(example.id)).toThrow('Only saved spells')
  })

  it('does not equip a separately saved draft and can equip saved source independently', () => {
    const library = new SpellLibrary([example], { storage: memoryStorage() })
    const saved = library.save('draft-new', { name: 'Custom', source: 'Print(2)' })
    expect(library.equipped).toEqual(example)
    library.equip(saved.id)
    expect(library.equipped).toEqual(saved)
    library.assignSlot(1, saved.id)
    library.assignSlot(1, null)
    expect(library.slots).toEqual(Array(QUICK_CAST_SLOTS).fill(null))
    expect(() => library.equip('missing')).toThrow('Save the spell')
    expect(() => library.assignSlot(1, 'missing')).toThrow('Save the spell')
    expect(() => library.assignSlot(0, saved.id)).toThrow('Invalid quick-cast slot')
    expect(() => library.assignSlot(1.5, saved.id)).toThrow('Invalid quick-cast slot')
  })

  it('enforces bounded names, source and saved count while still allowing edits at capacity', () => {
    const storage = memoryStorage()
    const library = new SpellLibrary([example], { storage, maxSourceLength: 16 })
    expect(() => library.save(example.id, { name: '   ', source: '' })).toThrow('name')
    expect(() => library.save(example.id, { name: 'x'.repeat(81), source: '' })).toThrow('80')
    expect(() => library.save(example.id, { name: 'Long', source: 'x'.repeat(17) })).toThrow('16')
    expect(storage.setItem).not.toHaveBeenCalled()
    let first: SpellRecord | undefined
    for (let i = 0; i < MAX_SAVED_SPELLS; i++) {
      const spell = library.save('draft-new', { name: 'Same name', source: 'x'.repeat(16) })
      first ??= spell
    }
    expect(new Set(library.records.map(spell => spell.id)).size).toBe(MAX_SAVED_SPELLS + 1)
    expect(() => library.save('draft-new', { name: 'One too many', source: '' })).toThrow('holds 20')
    expect(library.save(first!.id, { name: 'Edited', source: '' }).id).toBe(first!.id)
    expect(library.records).toHaveLength(MAX_SAVED_SPELLS + 1)
  })

  it('reads the legacy schema and writes a versioned schema on the next change', () => {
    const record = { id: 'custom-previous', name: 'Earlier', source: 'Print(42)' }
    const storage = memoryStorage(JSON.stringify({ saved: [record], equippedId: record.id }))
    const library = new SpellLibrary([example], { storage })
    expect(library.warning).toBe('')
    expect(library.equipped).toEqual(record)
    expect(library.slots).toEqual([null, null, null, null])
    library.assignSlot(3, record.id)
    expect(JSON.parse(storage.getItem(SPELL_STORAGE_KEY)!)).toEqual({
      version: 2, saved: [record], equippedId: record.id, slots: [null, null, record.id, null],
    })
  })

  it('recovers valid records from corrupt data and removes stale references', () => {
    const valid = { id: 'custom-valid', name: 'Good', source: 'Print(1)' }
    const storage = memoryStorage(JSON.stringify({
      version: 2,
      saved: [
        valid, { ...valid, name: 'Duplicate' }, null, { id: 'bad', name: 'Bad', source: '' },
        { id: 'custom-empty', name: '  ', source: '' },
        { id: 'custom-long', name: 'Long', source: 'x'.repeat(16001) },
        { id: 'custom-broken', name: 123, source: '' },
      ],
      equippedId: 'custom-missing',
      slots: [valid.id, 'custom-missing', 123, example.id, valid.id],
    }))
    const library = new SpellLibrary([example], { storage })
    expect(library.records).toEqual([example, valid])
    expect(library.equipped).toEqual(example)
    expect(library.slots).toEqual([valid.id, null, null, example.id])
    expect(library.warning).toContain('invalid')
    library.equip(valid.id)
    expect(library.warning).toBe('')
    expect(new SpellLibrary([example], { storage }).equipped).toEqual(valid)
  })

  it('falls back safely after malformed or inaccessible storage and preserves unknown versions', () => {
    for (const raw of ['{not json', 'null', '[]', '42', ' '.repeat(100_000)]) {
      const library = new SpellLibrary([example], { storage: memoryStorage(raw), maxSourceLength: 16 })
      expect(library.records).toEqual([example])
      expect(library.equipped).toEqual(example)
      expect(library.warning).toContain('damaged')
    }
    const unknown = memoryStorage(JSON.stringify({ version: 99, saved: [] }))
    const future = new SpellLibrary([example], { storage: unknown })
    future.save(example.id, { name: 'Session only', source: 'Print(1)' }, true)
    expect(unknown.setItem).not.toHaveBeenCalled()
    expect(future.warning).toContain('unknown format')
    expect(future.equipped?.name).toBe('Session only')

    const denied = new SpellLibrary([example], { storage: null })
    expect(denied.warning).toContain('unavailable')
    expect(denied.save(example.id, { name: 'Offline', source: '' })).toBeDefined()
  })

  it('handles read and write failures and retries persistence without dropping the session records', () => {
    const storage = memoryStorage()
    storage.getItem.mockImplementationOnce(() => { throw Error('Denied') })
    storage.setItem.mockImplementationOnce(() => { throw Error('Quota exceeded') })
    const library = new SpellLibrary([example], { storage })
    expect(library.warning).toContain('unavailable')
    const record = library.save(example.id, { name: 'Offline', source: 'Print(7)' }, true)
    expect(library.warning).toContain('could not save')
    expect(library.equipped).toEqual(record)
    library.assignSlot(1, record.id)
    expect(library.warning).toBe('')
    expect(new SpellLibrary([example], { storage }).spellInSlot(1)).toEqual(record)
  })

  it('detects unsaved source and name edits while preserving source whitespace', () => {
    expect(isDraftDirty(example, { ...example, name: ' Observe ' })).toBe(false)
    expect(isDraftDirty(example, { ...example, name: 'Renamed' })).toBe(true)
    expect(isDraftDirty(example, { ...example, source: example.source + '\n' })).toBe(true)
    expect(isDraftDirty(example, { ...example })).toBe(false)
  })
})

describe('sandbox spell shortcuts and dispatch', () => {
  it('routes F and number slots, suppressing repeats, modifiers and focused editing controls', () => {
    expect(quickCastKey(key('KeyF'))).toBe('equipped')
    expect(quickCastKey(key('Digit1'))).toBe(1)
    expect(quickCastKey(key('Digit4'))).toBe(4)
    expect(quickCastKey(key('Digit5'))).toBeUndefined()
    expect(quickCastKey(key('KeyE'))).toBeUndefined()
    for (const flag of ['repeat', 'defaultPrevented', 'isComposing', 'ctrlKey', 'altKey', 'metaKey', 'shiftKey'] as const) {
      expect(quickCastKey(key('Digit1', { [flag]: true }))).toBeUndefined()
    }
    const input = { closest: () => ({}) } as unknown as EventTarget
    expect(quickCastKey(key('KeyF', { target: input }))).toBeUndefined()
    expect(isSpellInputFocused(key('KeyW', { target: input }))).toBe(true)
    const game = { closest: () => null, ownerDocument: { activeElement: input } } as unknown as EventTarget
    expect(quickCastKey(key('Digit2', { target: game }))).toBeUndefined()
    expect(isSpellInputFocused(key('ShiftLeft', { shiftKey: true }))).toBe(false)
  })

  it('passes exact saved or draft source to the real compiler and surfaces invalid code', () => {
    const library = new SpellLibrary([example], { storage: memoryStorage() })
    const invalid = library.save(example.id, { name: 'Broken', source: 'Self = Observe.Detect().First' }, true)
    library.assignSlot(1, invalid.id)
    const message = vi.fn()
    const hostCast = vi.fn((source: string, _name: string) => { compile(source) })
    const cast = createSpellCaster({ cast: hostCast, isCasting: () => false, message })
    cast(library.spellInSlot(1), true)
    expect(hostCast).toHaveBeenCalledExactlyOnceWith(invalid.source, invalid.name)
    expect(message).toHaveBeenCalledWith(expect.any(String), true, true)
    expect(() => compile(invalid.source)).toThrow()
    message.mockClear()
    cast(example, false)
    expect(hostCast).toHaveBeenLastCalledWith(example.source, example.name)
    expect(message).not.toHaveBeenCalled()
  })

  it('blocks reentrant, busy and unassigned casts without invoking the host twice', () => {
    let busy = false
    const message = vi.fn()
    const hostCast = vi.fn(() => cast(example, true))
    const cast = createSpellCaster({ cast: hostCast, isCasting: () => busy, message })
    cast(example, false)
    expect(hostCast).toHaveBeenCalledTimes(1)
    expect(message).toHaveBeenCalledWith(expect.stringContaining('already active'), true, true)
    busy = true
    cast(example, false)
    cast(undefined, true)
    expect(hostCast).toHaveBeenCalledTimes(1)
    expect(message).toHaveBeenCalledWith('No spell assigned.', true, true)
    busy = false
    cast(example, true)
    expect(hostCast).toHaveBeenCalledTimes(2)
  })
})
