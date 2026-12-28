import { entity, finite, ref, physical } from '../world/model'
import type { Extension } from './native'
import { physicalChange } from './physical'
import { resizeProvenance } from '../world/provenance'
import { checkLivingGrowth } from '../world/biology'
import { accessUnits, blueprintInformation } from './information'
import { controlTask, geometryChannels } from './task'
export const special: Extension = (name, a, ctx) => {
  const w = ctx.world
  if (!['Spatial', 'Temporal'].includes(name.split('.')[0])) return
  if (name === 'Spatial' || name === 'Temporal') {
    const action = name + '.' + a.Transformation
    const allowed =
      name === 'Spatial'
        ? [
            'Spatial.Connect',
            'Spatial.Compress',
            'Spatial.Expand',
            'Spatial.Isolate',
          ]
        : ['Temporal.Freeze', 'Temporal.Decelerate', 'Temporal.Accelerate']
    if (!allowed.includes(action))
      throw Error('Unsupported transformation ' + a.Transformation + '.')
    if (action === 'Spatial.Connect' && !a.Destination)
      throw Error('Connect requires Destination.')
    return special(
      action,
      { ...a, Target: a.Region ?? a.Target },
      ctx,
    )
  }
  if (name === 'Temporal.Reverse') {
    const e = entity(w, a.State.id)
    const restored: ReturnType<typeof physical> = structuredClone(a.State.data)
    if (restored.kind !== e.kind || restored.Material !== e.Material) throw Error('Temporal state category or material conflicts with target.')
    checkLivingGrowth(e, restored.Mass)
    const provenance = resizeProvenance(e, restored.Mass, ctx.self.Identity)
    return {
      target: e.Identity,
      ...controlTask(geometryChannels(restored.Geometry) + Number(e.Mass !== restored.Mass) +
        Number(e.Temperature !== restored.Temperature) + Number(e.Condition !== restored.Condition) +
        restored.Velocity.filter((v, i) => v !== e.Velocity[i]).length +
        restored.Position.filter((v, i) => v !== e.Position[i]).length),
      quantity: e.kind === 'matter' || e.kind === 'projection' ? Math.max(0, restored.Mass - e.Mass) : 0,
      ...physicalChange(e, restored, ctx.materials),
      apply: () => {
        Object.assign(e, restored, { provenance })
        return ref(e.Identity)
      },
    }
  }
  const e = entity(w, a.Target.id),
    target = e.Identity
  if (name === 'Temporal.Record')
    return {
      target,
      ...blueprintInformation(e, accessUnits(ctx.self, e)),
      apply: () => ({
        tag: 'record',
        id: target,
        time: w.time,
        data: physical(e),
      }),
    }
  if (name === 'Spatial.Connect') {
    const other = entity(w, a.Destination.id)
    if (other === e) throw Error('Portals require two distinct anchors.')
    const link = { a: target, b: other.Identity }
    return {
      target,
      ...controlTask(2),
      apply: () => {
        if (
          !w.links.some(
            (l) =>
              (l.a === link.a && l.b === link.b) ||
              (l.b === link.a && l.a === link.b),
          )
        )
          w.links.push(link)
        return { tag: 'spatial', ...link }
      },
    }
  }
  if (name === 'Spatial.Isolate')
    return {
      target,
      apply: () => {
        e.isolated = true
        return { tag: 'spatial', target, isolated: true }
      },
    }
  if (name === 'Spatial.Compress' || name === 'Spatial.Expand') {
    const f = finite(a.Factor, 'Factor', 1),
      scale = name.endsWith('Compress') ? 1 / f : f
    return {
      target,
      magnitude: f,
      apply: () => {
        e.scale = scale
        return { tag: 'spatial', target, scale }
      },
    }
  }
  const rate =
    name === 'Temporal.Freeze'
      ? 0
      : finite(
          a.Rate,
          'Rate',
          name.endsWith('Accelerate') ? 1 : 0,
          name.endsWith('Decelerate') ? 1 : Infinity,
        )
  return {
    target,
    magnitude: rate,
    apply: () => {
      e.TimeRate = rate
      return { tag: 'temporal', target, rate }
    },
  }
}
