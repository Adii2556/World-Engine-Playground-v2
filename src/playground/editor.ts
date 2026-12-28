import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  hoverTooltip,
  drawSelection,
} from '@codemirror/view'
import {
  history,
  historyKeymap,
  defaultKeymap,
  indentWithTab,
} from '@codemirror/commands'
import { searchKeymap, openSearchPanel, search } from '@codemirror/search'
import {
  autocompletion,
  completionKeymap,
  type CompletionContext,
} from '@codemirror/autocomplete'
import {
  StreamLanguage,
  HighlightStyle,
  syntaxHighlighting,
  bracketMatching,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { setDiagnostics } from '@codemirror/lint'
import {
  signatures,
  helpers,
  materials,
  fields,
  energyFields,
  units,
  directions,
} from '../language/catalog'
import type { Fault } from '../language/ast'
const procedure = new RegExp('^(Observe|Create|Modify|Destroy|Spatial|Temporal|Print|' + Object.keys(helpers).join('|') + ')\\b')
const language = StreamLanguage.define({
  tokenTable: { procedure: tags.function(tags.variableName) },
  token(stream) {
    if (stream.eatSpace()) return null
    if (stream.match(/^(#|\/\/).*/)) return 'comment'
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return 'string'
    if (stream.match(/^\d+(\.\d+)?/)) return 'number'
    if (
      stream.match(
        /^(if|else|for|in|while|fn|return|const|let|try|catch|stop|import|true|false)\b/,
      )
    )
      return 'keyword'
    if (
      stream.match(procedure)
    )
      return 'procedure'
    if (
      stream.match(
        /^(Water|Fire|Ground|Air|Energy|Self|Forward|Backward|Left|Right|Down|Up)\b/,
      )
    )
      return 'typeName'
    if (stream.match(/^[A-Z]\w*/)) return 'propertyName'
    if (stream.match(/^[a-z_]\w*/)) return 'variableName'
    stream.next()
    return null
  },
})
export const signature = (name: string) => {
  const s = signatures[name]
  return s
    ? name +
        '(' +
        s.params
          .map((p) => p.name + (p.optional ? '?' : '') + ': ' + p.type)
          .join(', ') +
        ') → ' +
        s.result
    : name
}
const namespaces = new Set(
  Object.keys(signatures)
    .filter((k) => k.includes('.'))
    .map((k) => k.split('.')[0]),
)
const memberOptions = [
  ...Object.keys(fields).map((label) => ({
    label,
    type: 'property',
    detail: fields[label] + (units[label] ? ' · ' + units[label] : ''),
    boost: 2,
  })),
  { label: 'Energy', type: 'property', detail: 'EnergyRef', boost: 2 },
  ...['First', 'Last', 'Count'].map((label) => ({
    label,
    type: 'property',
    detail: label === 'Count' ? 'Number' : 'Element',
    boost: 1,
  })),
  ...['Status', 'Value', 'Error', 'Progress'].map((label) => ({
    label,
    type: 'property',
    detail: 'Envelope',
  })),
]
const energyMemberOptions = energyFields.map((label) => ({
  label,
  type: 'property',
  detail: 'Number',
}))
function enclosingCall(prefix: string) {
  let depth = 0
  let inString = false
  let lastComma = -1
  for (let i = prefix.length - 1; i >= 0; i--) {
    const ch = prefix[i]
    if (ch === '"' && prefix[i - 1] !== '\\') {
      inString = !inString
      continue
    }
    if (inString) continue
    if (ch === ')') depth++
    else if (ch === '(') {
      if (depth > 0) depth--
      else {
        const before = prefix.slice(0, i).match(/([A-Za-z][\w.]*)$/)
        if (!before) return null
        const tail = prefix.slice(lastComma === -1 ? i + 1 : lastComma + 1)
        if (!/^\s*\w*$/.test(tail)) return null
        return { name: before[1], args: prefix.slice(i + 1) }
      }
    } else if (ch === ',' && depth === 0 && lastComma === -1) {
      lastComma = i
    } else if ((ch === '{' || ch === '}') && depth === 0) {
      return null
    }
  }
  return null
}
const options = Object.keys(signatures).map((label) => ({
  label,
  type: 'function',
  detail: signatures[label].result,
  info: signature(label) + '\n' + signatures[label].doc,
}))
const names = [
  ...new Set([
    ...Object.keys(fields),
    ...Object.keys(units),
    ...materials,
    ...Object.keys(directions),
    'Self',
    'LastResult', 'for', 'in', 'if',
    ...Object.values(signatures).flatMap((s) => s.params.map((p) => p.name)),
  ]),
].map((label) => ({ label, type: 'variable', detail: units[label] ?? '' }))
export function complete(ctx: CompletionContext) {
  const dot = ctx.matchBefore(
    /(?:[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|[)\]])\.(\w*)$/,
  )
  if (dot) {
    const lastDot = dot.text.lastIndexOf('.')
    const base = dot.text.slice(0, lastDot)
    const partial = dot.text.slice(lastDot + 1)
    if (namespaces.has(base)) {
      return {
        from: dot.from,
        options: options.filter((o) => o.label.startsWith(base + '.')),
        validFor: /^[A-Za-z_][\w.]*$/,
      }
    }
    const isEnergy = base === 'Energy' || base.endsWith('.Energy')
    return {
      from: ctx.pos - partial.length,
      options: isEnergy ? energyMemberOptions : memberOptions,
      validFor: /^\w*$/,
    }
  }
  const word = ctx.matchBefore(/[A-Za-z_]\w*$/)
  const prefix = ctx.state.sliceDoc(Math.max(0, ctx.pos - 500), ctx.pos)
  const open = enclosingCall(prefix)
  const native =
    open && Object.hasOwn(signatures, open.name)
      ? signatures[open.name]
      : undefined
  const params = native
    ? native.params
        .filter((p) => !open!.args.includes(p.name + '='))
        .map((p) => ({
          label: p.name + '=',
          type: 'property',
          detail: p.type + (units[p.name] ? ' · ' + units[p.name] : ''),
          boost: 5,
        }))
    : []
  if (!word && !ctx.explicit && !params.length) return null
  return {
    from: word?.from ?? ctx.pos,
    options: [...params, ...options, ...names],
    validFor: /^\w*$/,
  }
}
const palette = HighlightStyle.define([
  { tag: tags.comment, color: '#778692', fontStyle: 'italic' },
  { tag: tags.function(tags.variableName), color: '#86d8c7' },
  { tag: tags.typeName, color: '#d9b686' },
  { tag: tags.number, color: '#dfab79' },
  { tag: tags.keyword, color: '#c5a5eb' },
  { tag: tags.propertyName, color: '#a9bfee' },
  { tag: tags.string, color: '#a2c78e' },
])
export class SpellEditor {
  view: EditorView
  size = new Compartment()
  private states = new Map<string, EditorState>()
  private id: string
  constructor(
    parent: HTMLElement,
    id: string,
    source: string,
    private change: (value: string) => void,
  ) {
    this.id = id
    this.view = new EditorView({ parent, state: this.state(source) })
  }
  private state(doc: string) {
    return EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        bracketMatching(),
        language,
        syntaxHighlighting(palette),
        autocompletion({ override: [complete] }),
        search({ top: true }),
        keymap.of([
          ...completionKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...defaultKeymap,
          indentWithTab,
        ]),
        this.size.of(EditorView.theme({})),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          'aria-label': 'Spell source',
          spellcheck: 'false',
        }),
        EditorView.theme({}, { dark: true }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) this.change(u.state.doc.toString())
        }),
        hoverTooltip((view, pos) => {
          const line = view.state.doc.lineAt(pos)
          for (const match of line.text.matchAll(/[A-Za-z_][\w.]*/g)) {
            const start = line.from + match.index!
            if (
              pos >= start &&
              pos <= start + match[0].length &&
              Object.hasOwn(signatures, match[0])
            )
              return {
                pos: start,
                end: start + match[0].length,
                create: () => {
                  const dom = document.createElement('div')
                  dom.className = 'hover-doc'
                  dom.textContent =
                    signature(match[0]) + ' — ' + signatures[match[0]].doc
                  return { dom }
                },
              }
          }
          return null
        }),
      ],
    })
  }
  open(id: string, source: string) {
    this.states.set(this.id, this.view.state)
    this.id = id
    const saved = this.states.get(id)
    this.view.setState(
      saved?.doc.toString() === source ? saved : this.state(source),
    )
  }
  font(px: number) {
    this.view.dispatch({
      effects: this.size.reconfigure(
        EditorView.theme({ '&': { fontSize: px + 'px' } }),
      ),
    })
  }
  diagnostic(f?: Fault) {
    const length = this.view.state.doc.length
    this.view.dispatch(
      setDiagnostics(
        this.view.state,
        f
          ? [
              {
                from: Math.min(f.at.offset, length),
                to: Math.min(f.at.offset + 1, length),
                severity: 'error',
                message: f.message,
              },
            ]
          : [],
      ),
    )
  }
  find() {
    openSearchPanel(this.view)
  }
}
