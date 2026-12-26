import { writeFile } from 'node:fs/promises'
import {
  signatures,
  units,
  fields,
  energyFields,
  writable,
} from '../src/language/catalog.ts'
const rows = Object.entries(signatures).map(([name, s]) => {
  const args = s.params
    .map((p) => p.name + (p.optional ? '?' : '') + ' ' + p.type)
    .join(', ')
  return '| `' + name + '(' + args + ')` | `' + s.result + '` | ' + s.doc + ' |'
})
const doc = [
  '# Operation and parameter reference',
  '',
  'Arguments use their declared order or case-sensitive names. A question mark marks an optional argument. Source accepts a Material or Blueprint. Property accepts a typed address. Observed and Matched take the underlying property type. Printable accepts ordinary values, including unwrapped spatial and temporal states. Magical operations and constructors record a result envelope. Pure math and list helpers preserve it. Element denotes the inferred list element type.',
  '',
  '| Signature | Unwrapped value | Meaning |',
  '|---|---|---|',
  ...rows,
  '',
  '## Parameters and units',
  '',
  '| Parameter | Default unit |',
  '|---|---|',
  ...Object.entries(units).map(([k, v]) => '| ' + k + ' | ' + v + ' |'),
  '',
  '## Live entity properties',
  '',
  '| Property | Type | Ordinary access |',
  '|---|---|---|',
  ...Object.entries(fields).map(
    ([k, v]) =>
      '| ' +
      k +
      ' | ' +
      v +
      ' | Observe' +
      (writable.has(k) ? ', Modify' : '') +
      ' |',
  ),
  '',
  'Energy fields available through Observe are ' +
    energyFields.map((k) => '`Energy.' + k + '`').join(', ') +
    '. Ordinary assignment cannot replace an energy account.',
  '',
  'Create accepts Mass or Quantity. Shape construction requires positive dimensions. Radius, Diameter and Geometry are alternative shape inputs. Speed uses Direction, or Forward when omitted. Velocity supplies a complete vector. Distance measures distance from the world origin. Detection radius measures distance from Self. Reading a dimension that a shape lacks raises a catchable runtime error.',
  '',
  'Rate must be at least 1 for acceleration and between 0 and 1 for deceleration. Spatial factors must be at least 1. Spatial transformations accept Connect, Compress, Expand or Isolate. Temporal transformations accept Accelerate, Decelerate or Freeze. Use the named Record and Reverse operations for snapshots.',
  '',
  'Lists expose First, Last and Count. First and Last on an empty list raise a catchable runtime error. Integer subscripts start at zero. Named operations and constructors share the signature catalog used by semantic validation, editor completion and hover help.',
  '',
]
await writeFile('docs/operations.md', doc.join('\n'))
