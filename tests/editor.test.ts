import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { CompletionContext } from '@codemirror/autocomplete'
import { complete } from '../src/playground/editor'

function query(doc: string, explicit = false) {
  const state = EditorState.create({ doc })
  return complete(new CompletionContext(state, doc.length, explicit))
}

describe('spell editor completions', () => {
  it('suggests entity properties immediately after a dot on a variable', () => {
    const res = query('pos = Observe(Target.')
    expect(res).not.toBeNull()
    expect(res!.from).toBe('pos = Observe(Target.'.length)
    const labels = res!.options.map((o) => o.label)
    expect(labels).toContain('Position')
    expect(labels).toContain('Temperature')
    expect(labels).toContain('Energy')
    expect(labels).not.toContain('Observe')
  })

  it('keeps property suggestions anchored after the dot while typing', () => {
    const res = query('pos = Observe(Target.Pos')
    expect(res).not.toBeNull()
    expect(res!.from).toBe('pos = Observe(Target.'.length)
    expect(res!.options.map((o) => o.label)).toContain('Position')
  })

  it('suggests energy fields after .Energy.', () => {
    const res = query('e = Observe(Self.Energy.')
    expect(res).not.toBeNull()
    expect(res!.from).toBe('e = Observe(Self.Energy.'.length)
    const labels = res!.options.map((o) => o.label)
    expect(labels).toContain('Current')
    expect(labels).toContain('VitalReserve')
    expect(labels).not.toContain('Position')
  })

  it('suggests list and entity members after indexed or call expressions', () => {
    for (const doc of ['x = found[0].', 'x = Observe.Detect().']) {
      const res = query(doc)
      expect(res).not.toBeNull()
      expect(res!.from).toBe(doc.length)
      const labels = res!.options.map((o) => o.label)
      expect(labels).toContain('Position')
      expect(labels).toContain('First')
    }
  })

  it('suggests native namespace operations after Observe.', () => {
    const res = query('x = Observe.')
    expect(res).not.toBeNull()
    expect(res!.from).toBe('x = '.length)
    const labels = res!.options.map((o) => o.label)
    expect(labels).toContain('Observe.Detect')
    expect(labels).toContain('Observe.Scan')
    expect(labels).not.toContain('Modify.Move')
  })

  it('does not trigger member completions after a numeric literal dot', () => {
    const res = query('x = 3.')
    expect(res).toBeNull()
  })

  it('suggests remaining parameters even after nested calls in arguments', () => {
    const res = query('Create(Observe.Blueprint("Prism"), ')
    expect(res).not.toBeNull()
    const labels = res!.options.map((o) => o.label)
    expect(labels).toContain('Name=')
    expect(labels).toContain('Position=')
  })
})
