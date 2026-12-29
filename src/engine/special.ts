import { distance, entity, finite, ref, physical } from '../world/model'
import type { Extension } from './native'
import { physicalChange } from './physical'
import { resizeProvenance } from '../world/provenance'
import { checkLivingGrowth } from '../world/biology'
import { accessUnits, blueprintInformation } from './information'
import { controlTask, geometryChannels } from './task'
import { basePolicy, spacetimeCost, spacetimeDefaults } from './costs'
import { endLocalEffect, setLocalEffect } from '../world/spacetime'

export const special: Extension = (name, a, ctx) => {
  const w = ctx.world
  if (!['Spatial', 'Temporal'].includes(name.split('.')[0])) return
  const policy = ctx.policy ?? w.rules?.cost ?? basePolicy
  const work = (key: keyof typeof spacetimeDefaults, units: number) => {
    const coefficient = spacetimeCost(policy, key)
    return finite(coefficient * finite(units, key, 0), key, units && coefficient ? Number.MIN_VALUE : 0)
  }
  const supply = (joules: number) => ({ supplier: ctx.self.Identity,
    powerW: work('spacetimeUpkeepPerSecond', joules) })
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
    const change = physicalChange(e, restored, ctx.materials)
    const age = finite(w.time - a.State.time, 'Temporal record age', 0)
    const reversal = finite(work('temporalReverseJPerSecond', age) +
      work('temporalReverseJPerMeter', distance(e.Position, restored.Position)), 'Temporal reversal work', 0)
    return {
      target: e.Identity,
      proposedEntity: { ...e, ...restored, provenance },
      ...controlTask(geometryChannels(restored.Geometry) + Number(e.Mass !== restored.Mass) +
        Number(e.Temperature !== restored.Temperature) + Number(e.Condition !== restored.Condition) +
        restored.Velocity.filter((v, i) => v !== e.Velocity[i]).length +
        restored.Position.filter((v, i) => v !== e.Position[i]).length),
      quantity: e.kind === 'matter' || e.kind === 'projection' ? Math.max(0, restored.Mass - e.Mass) : 0,
      ...change,
      workJ: { ...change.workJ, temporal: reversal },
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
    const separation = distance(e.Position, other.Position)
    const joules = work('portalJPerMeter', Math.max(1, separation))
    const spacetimeSupply = supply(joules)
    const link = { a: target, b: other.Identity, supply: spacetimeSupply }
    const existing = w.links.findIndex(l => (l.a === link.a && l.b === link.b) || (l.b === link.a && l.a === link.b))
    return {
      target,
      ...controlTask(2),
      magnitude: separation,
      workJ: { spatial: joules },
      spacetimeSupply,
      apply: () => {
        if (existing < 0) w.links.push(link)
        else w.links[existing] = { ...w.links[existing], supply: spacetimeSupply }
        return { tag: 'spatial', a: link.a, b: link.b }
      },
    }
  }
  if (name === 'Spatial.Isolate') {
    const joules = work('spatialIsolationJ', 1), spacetimeSupply = supply(joules)
    return {
      target,
      workJ: { spatial: joules },
      spacetimeSupply,
      apply: () => {
        e.isolated = true
        setLocalEffect(e, 'isolation', spacetimeSupply)
        return { tag: 'spatial', target, isolated: true }
      },
    }
  }
  if (name === 'Spatial.Compress' || name === 'Spatial.Expand') {
    const f = finite(a.Factor, 'Factor', 1),
      scale = name.endsWith('Compress') ? 1 / f : f
    const joules = work('spatialScaleJPerDoubling', Math.log2(f))
    const spacetimeSupply = scale !== 1 ? supply(joules) : undefined
    return {
      target,
      magnitude: f,
      workJ: { spatial: joules },
      spacetimeSupply,
      apply: () => {
        if (spacetimeSupply) {
          e.scale = scale
          setLocalEffect(e, 'scale', spacetimeSupply)
        } else endLocalEffect(e, 'scale')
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
  const joules = work('temporalRateJPerUnit', Math.abs(rate - 1))
  const spacetimeSupply = rate !== 1 ? supply(joules) : undefined
  return {
    target,
    magnitude: rate,
    workJ: { temporal: joules },
    spacetimeSupply,
    apply: () => {
      if (spacetimeSupply) {
        e.TimeRate = rate
        setLocalEffect(e, 'time', spacetimeSupply)
      } else endLocalEffect(e, 'time')
      return { tag: 'temporal', target, rate }
    },
  }
}
