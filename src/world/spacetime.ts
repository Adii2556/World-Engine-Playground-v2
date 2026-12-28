import type { EffectSupply, Entity, LocalEffect, World } from './model'

export const localEffects: LocalEffect[] = ['scale', 'isolation', 'time']

export function endLocalEffect(e: Entity, effect: LocalEffect) {
  if (effect === 'scale') e.scale = 1
  if (effect === 'isolation') e.isolated = false
  if (effect === 'time') e.TimeRate = 1
  if (e.spacetime) {
    delete e.spacetime[effect]
    if (!Object.keys(e.spacetime).length) delete e.spacetime
  }
}

export function setLocalEffect(e: Entity, effect: LocalEffect, supply: EffectSupply) {
  e.spacetime ??= {}
  e.spacetime[effect] = supply
}

export type EffectLoss = { target: string; effect: LocalEffect | 'portal'; destination?: string }

export function endEffect(w: World, loss: EffectLoss) {
  if (loss.effect === 'portal') {
    w.links = w.links.filter(l => l.a !== loss.target || l.b !== loss.destination)
  } else {
    const e = w.entities[loss.target]
    if (e) endLocalEffect(e, loss.effect)
  }
}
