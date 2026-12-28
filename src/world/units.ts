export function finite(
  n: number,
  label: string,
  min = -Infinity,
  max = Infinity,
) {
  if (!Number.isFinite(n) || n < min || n > max)
    throw Error(label + ' is outside its permitted range.')
  return n
}

export const JOULES_PER_ME = 5_000

function twoSum(base: number, increment: number) {
  const value = base + increment
  const applied = value - base
  return { value, remainder: (base - (value - applied)) + (increment - applied) }
}

/** Retain the rounding residual without first rounding a large delta against the carry. */
export function addWithRemainder(base: number, delta: number, carry = 0) {
  const sum = twoSum(base, delta)
  return carry ? twoSum(sum.value, sum.remainder + carry) : sum
}

/** ME required to supply physical work at the given executor efficiency. */
export function joulesToME(joules: number, efficiency = 1) {
  finite(joules, 'Physical energy (J)', 0)
  finite(efficiency, 'Executor efficiency', 0, 1)
  if (efficiency === 0) throw Error('Executor efficiency must be positive.')
  const me = finite(joules / (JOULES_PER_ME * efficiency), 'Required energy (ME)', 0)
  if (joules > 0 && me === 0) throw Error('Physical energy is below conversion precision.')
  return me
}

/** Physical equivalent at the fixed exchange rate. */
export function meToJoules(me: number) {
  return finite(finite(me, 'Magical energy (ME)', 0) * JOULES_PER_ME, 'Physical energy (J)', 0)
}
