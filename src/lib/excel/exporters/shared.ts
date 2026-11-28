export function round2(n: number): number {
  const val = Math.round((n + Number.EPSILON) * 100) / 100
  return Object.is(val, -0) ? 0 : val
}

export function round3(n: number): number {
  const val = Math.round((n + Number.EPSILON) * 1000) / 1000
  return Object.is(val, -0) ? 0 : val
}
