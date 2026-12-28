import type { Settings } from '../engine/costs'
import type { Machine } from '../engine/runtime'
import type { World } from '../world/model'
import { controlSupply } from '../world/reinforcement'
import { localEffects } from '../world/spacetime'
import { stabilizationPower, supplyGroups } from '../world/stabilization'
import { joulesToME, meToJoules } from '../world/units'

export type Upkeep = {
  label: string
  targets: string[]
  supplier: string
  massKg?: number
  powerW?: number
  rate?: number
  issue?: string
}

const effectLabels = { scale: 'Spatial scale', isolation: 'Spatial isolation', time: 'Local time' }

/** Requested rates at current settings and efficiency, ahead of clock budget allocation. */
export function upkeepRequests(w: World, settings: Settings): Upkeep[] {
  const entries: Upkeep[] = []
  function record(request: Upkeep, power: () => number, issue?: string) {
    const owner = w.entities[request.supplier], p = owner?.Energy
    try {
      request.powerW = power()
      if (request.powerW === 0) request.rate = 0
      else if (p?.Efficiency) request.rate = joulesToME(request.powerW, p.Efficiency)
    } catch {
      request.issue = 'Rate outside numeric range'
    }
    if (!p) request.issue = 'Supplier unavailable'
    else if (request.powerW !== 0 && p.Efficiency === 0) request.issue = 'Supplier has zero efficiency'
    else if (request.powerW !== 0 && p.Current < p.VitalReserve) request.issue = 'Supplier below reserve'
    else if (issue) request.issue = issue
    entries.push(request)
  }
  for (const e of Object.values(w.entities)) {
    for (const { supplier, massKg } of supplyGroups(e).flat()) {
      record({ label: 'Matter stabilization', targets: [e.Identity], supplier, massKg },
        () => stabilizationPower(e, massKg, settings), e.Condition === 0 ? 'Target condition exhausted' : undefined)
    }
    if (e.reinforcement) {
      const assignment = e.reinforcement
      const viable = controlSupply(w, e, settings.materials, settings.advancedControl)
      record({ label: 'Additional supply', targets: [e.Identity], supplier: assignment.supplier },
        () => meToJoules(assignment.powerMEPerSecond), viable ? undefined : 'Additional supply unavailable')
    }
    for (const effect of localEffects) {
      const assignment = e.spacetime?.[effect]
      if (assignment) record({ label: effectLabels[effect], targets: [e.Identity], supplier: assignment.supplier }, () => assignment.powerW)
    }
  }
  for (const { a, b, supply } of w.links) {
    if (supply) record({ label: 'Portal', targets: [a, b], supplier: supply.supplier }, () => supply.powerW)
  }
  return entries
}

export function formatEnergy(value: number) {
  if (value !== 0 && (Math.abs(value) < 0.001 || Math.abs(value) >= 1e9)) return value.toExponential(3)
  return value.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

export const physicalLabels: Record<string, string> = {
  materialization: 'Materialization', thermal: 'Heating or cooling', phaseChange: 'Phase change',
  phenomenon: 'Phenomenon', kinetic: 'Kinetic work', momentumControl: 'Momentum control', potential: 'Potential work',
  structural: 'Structural work', reconstruction: 'Reconstruction', spatial: 'Spatial work', temporal: 'Temporal work',
}
export const feeLabels: Record<string, string> = {
  operation: 'Base operation fee', magnitude: 'Legacy magnitude fee', quantity: 'Legacy quantity fee',
  complexity: 'Task complexity', precision: 'Precision', information: 'Information', duration: 'Duration',
  resistance: 'Resistance', maintenance: 'Duration-based maintenance fee', physical: 'Physical work equivalent',
  efficiencyLoss: 'Efficiency loss',
}

export type CostSummary = Pick<Machine, 'spent' | 'consumption'>
