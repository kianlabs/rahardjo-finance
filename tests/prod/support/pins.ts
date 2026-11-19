import { randomInt } from 'node:crypto'

const PIN_LENGTH = 6

function isRun(digits: number[], step: number): boolean {
  return digits.every((digit, index) => index === 0 || digit - digits[index - 1] === step)
}

/** Rejects repeated digits, straight runs, repeated halves (123123) and repeated pairs (121212). */
export function isWeakPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true
  const digits = [...pin].map(Number)
  if (digits.every((digit) => digit === digits[0])) return true
  if (isRun(digits, 1) || isRun(digits, -1)) return true
  if (pin.slice(0, 3) === pin.slice(3)) return true
  const pair = pin.slice(0, 2)
  return pair.repeat(3) === pin
}

export function generatePin(avoid: readonly string[] = []): string {
  for (;;) {
    const pin = Array.from({ length: PIN_LENGTH }, () => randomInt(10)).join('')
    if (!isWeakPin(pin) && !avoid.includes(pin)) return pin
  }
}
