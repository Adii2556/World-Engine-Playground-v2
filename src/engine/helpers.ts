import { field, finite } from '../world/model'
import type { Args } from './native'

export function calculate(name: string, a: Args) {
  switch (name) {
    case 'Len':
    case 'Count': return a.Items.length
    case 'First':
    case 'Last': return field(a.Items, name)
    case 'Abs': return Math.abs(a.Value)
    case 'Min': return Math.min(a.A, a.B)
    case 'Max': return Math.max(a.A, a.B)
    case 'Ceil': return Math.ceil(a.Value)
    case 'Floor': return Math.floor(a.Value)
    case 'Round': return Math.round(a.Value)
    case 'Sqrt':
      if (a.Value < 0) throw Error('Sqrt requires a nonnegative number.')
      return Math.sqrt(a.Value)
    case 'Pow': return finite(Math.pow(a.Base, a.Exponent), 'Pow result')
    case 'Clamp':
      if (a.Low > a.High) throw Error('Clamp requires Low <= High.')
      return Math.max(a.Low, Math.min(a.Value, a.High))
    default: throw Error('Unknown helper ' + name)
  }
}
