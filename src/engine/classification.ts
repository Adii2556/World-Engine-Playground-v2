import type { Expr, Program, Stmt } from '../language/ast'
import type { Machine } from './runtime'
import { defaultSettings, type Settings } from './costs'
import { signatures } from '../language/catalog'
export function classify(
  program: Program,
  preview: Machine | undefined,
  weights: Settings['classification'],
  tiers = defaultSettings.tiers,
) {
  let structure = 0,
    precision = 0,
    scale = 0,
    knowledge = 0
  const operations = new Set<string>()
  function visit(e: Expr) {
    if (e.k === 'call') {
      operations.add(e.name)
      for (const [index, arg] of e.args.entries()) {
        if (
          (arg.name ?? signatures[e.name]?.params[index]?.name) === 'Precision' &&
          arg.expr.k === 'literal' &&
          typeof arg.expr.value === 'number'
        )
          precision = Math.max(precision, arg.expr.value)
        visit(arg.expr)
      }
    } else if (e.k === 'comprehension') {
      visit(e.list)
      visit(e.value)
      if (e.condition) visit(e.condition)
    } else if (e.k === 'index') {
      visit(e.base)
      visit(e.index)
    } else if (e.k === 'binary') {
      visit(e.left)
      visit(e.right)
    } else if (e.k === 'unary') visit(e.expr)
    else if (e.k === 'field') visit(e.base)
    else if (e.k === 'list' || e.k === 'vector') e.items.forEach(visit)
  }
  function walk(stmts: Stmt[], depth: number) {
    for (const s of stmts) {
      structure += depth
      if ('value' in s && s.value) visit(s.value)
      if (s.k === 'for') visit(s.list)
      if ('condition' in s) visit(s.condition)
      if ('body' in s) walk(s.body, depth + 1)
      if ('other' in s) walk(s.other, depth + 1)
    }
  }
  walk(program.ast, 1)
  scale = preview?.maxScale ?? 0
  for (const name of operations)
    knowledge +=
      name.startsWith('Spatial') || name.startsWith('Temporal')
        ? 4
        : name.includes('.')
          ? 2
          : 1
  const taskComplexity = preview?.taskMetrics.complexity ?? 0
  const informationDemand = preview?.taskMetrics.information ?? 0
  if (preview) {
    precision = preview.taskMetrics.precision
    knowledge += Math.log2(1 + informationDemand)
  }
  const cost = preview?.spent ?? 0
  const difficulty =
    Math.log2(1 + structure) + Math.log2(1 + taskComplexity) + Math.log2(1 + scale) + precision + knowledge / 4
  const metrics = {
    structuralComplexity: structure * weights.structure,
    precision: precision * weights.precision,
    scale: scale * weights.scale,
    requiredKnowledge: knowledge * weights.knowledge,
    executionDifficulty: difficulty * weights.difficulty,
  }
  const score = Object.values(metrics).reduce((sum, n) => sum + n, cost * weights.cost)
  const tier = score >= tiers.advanced ? 'III' : score >= tiers.intermediate ? 'II' : 'I'
  return { classes: program.classes, ...metrics, taskComplexity, informationDemand, estimatedCost: cost, score, tier }

}
