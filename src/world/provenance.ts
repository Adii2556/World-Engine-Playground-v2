import type { Entity, World } from './model'
import { finite } from './units'

export type ReconstructionInput = { id: string; material: string; massKg: number }
type Origin = { origin: 'world' | 'legacy' } | { origin: 'temporary'; supplier: string } |
  { origin: 'reconstructed'; inputs: ReconstructionInput[] }
type Addition = { supplier: string; massKg: number }
// The base origin owns the mass left after all additions are accounted for.
export type MatterProvenance = Origin & { additions?: Addition[] }

function checkRemovableShares(mass: number, additions: Addition[]) {
  for (const { massKg } of additions) {
    const removed = mass - Math.max(0, mass - massKg)
    if (Math.abs(removed - massKg) > massKg * 1e-12)
      throw Error('Temporary supplier share is outside mass precision.')
  }
}

export function resizeProvenance(e: Entity, newMass: number, payer?: string): MatterProvenance | undefined {
  if (e.kind === 'living') return e.provenance ?? { origin: 'legacy' }
  if (e.kind !== 'matter' && e.kind !== 'projection') return
  const source: MatterProvenance = e.provenance ?? { origin: 'legacy' }
  const change = newMass - e.Mass
  if (change === 0) return source
  const { additions = [], ...base } = source
  if (change > 0) {
    // Sandbox growth uses the base origin. A spell's new kilograms belong to its payer.
    if (!payer || (base.origin === 'temporary' && base.supplier === payer)) {
      checkRemovableShares(newMass, additions)
      return source
    }
    const shares = additions.map(share => ({ ...share }))
    const existing = shares.find(share => share.supplier === payer)
    if (existing) existing.massKg = finite(existing.massKg + change, 'Supplied mass', 0)
    else shares.push({ supplier: payer, massKg: change })
    checkRemovableShares(newMass, shares)
    // A paid addition must never silently enlarge or erase the existing base.
    const oldBase = Math.max(0, e.Mass - additions.reduce((sum, share) => sum + share.massKg, 0))
    const newBase = Math.max(0, newMass - shares.reduce((sum, share) => sum + share.massKg, 0))
    if (Math.abs(newBase - oldBase) > Math.max(oldBase, newBase) * 1e-12)
      throw Error('Temporary base mass is outside mass precision.')
    return { ...base, additions: shares }
  }
  // Shrinking consumes additions in reverse supplier insertion order, then base mass.
  let remaining = -change
  const shares: Addition[] = []
  for (let i = additions.length - 1; i >= 0 && newMass > 0; i--) {
    const share = additions[i]
    const removed = Math.min(remaining, share.massKg)
    remaining -= removed
    if (share.massKg > removed) shares.push({ ...share, massKg: share.massKg - removed })
  }
  checkRemovableShares(newMass, shares)
  return shares.length ? { ...base, additions: shares.reverse() } : base
}

export function validateProvenance(w: World, e: Entity, mass: number): MatterProvenance | undefined {
  const source = e.provenance
  if (e.kind === 'living') {
    if (source === undefined) return { origin: 'legacy' }
    if (!['world', 'legacy'].includes(source.origin) || source.additions !== undefined || 'supplier' in source)
      throw Error('Living tissue cannot carry temporary material provenance.')
    return source
  }
  if (e.kind !== 'matter' && e.kind !== 'projection') {
    if (source !== undefined) throw Error('Only physical matter has material provenance.')
    return
  }
  if (e.kind === 'projection' && (source?.origin !== 'temporary' || e.Energy || e.discipline))
    throw Error('Projections require a temporary supplier and cannot hold energy storage.')
  if (source === undefined && w.provenanceVersion === undefined) return { origin: 'legacy' }
  if (!source || !['world', 'legacy', 'temporary', 'reconstructed'].includes(source.origin))
    throw Error('Invalid material origin.')
  if (source.origin === 'reconstructed') {
    if (!Array.isArray(source.inputs) || !source.inputs.length) throw Error('Missing reconstruction inputs.')
    const seen = new Set<string>()
    for (const input of source.inputs) {
      if (!input || typeof input.id !== 'string' || !/^ENT-\d+$/.test(input.id) ||
          Number(input.id.slice(4)) >= Number(e.Identity.slice(4)) || seen.has(input.id) ||
          typeof input.material !== 'string' || !input.material.trim()) throw Error('Invalid reconstruction input.')
      finite(input.massKg, 'Reconstructed input mass', Number.MIN_VALUE)
      seen.add(input.id)
    }
  }
  const suppliers = new Set<string>()
  function checkSupplier(id: string) {
    const n = typeof id === 'string' ? Number(id.slice(4)) : NaN
    if (!Number.isSafeInteger(n) || !/^ENT-\d+$/.test(id) || n >= w.next ||
        suppliers.has(id) || (Object.hasOwn(w.entities, id) && !w.entities[id].Energy))
      throw Error('Invalid material supplier.')
    suppliers.add(id)
  }
  if (source.origin === 'temporary') {
    checkSupplier(source.supplier)
    if (source.supplier === e.Identity) throw Error('An entity cannot have created itself.')
  } else if ('supplier' in source) throw Error('Only temporary matter takes a supplier.')
  if (source.additions !== undefined) {
    if (!Array.isArray(source.additions)) throw Error('Invalid temporary mass additions.')
    let added = 0
    for (const share of source.additions) {
      checkSupplier(share.supplier)
      added += finite(share.massKg, 'Temporary mass addition', Number.MIN_VALUE)
    }
    if (!Number.isFinite(added) || added - mass > mass * 1e-12) throw Error('Temporary mass additions exceed entity mass.')
    checkRemovableShares(mass, source.additions)
  }
  return source
}
