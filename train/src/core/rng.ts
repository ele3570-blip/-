import type { GameState } from './types'

/** mulberry32: 상태에 저장되므로 같은 seed면 같은 결과가 나온다. */
export function nextRandom(s: GameState): number {
  s.rngState = (s.rngState + 0x6d2b79f5) | 0
  let t = s.rngState
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function randInt(s: GameState, n: number): number {
  return Math.floor(nextRandom(s) * n)
}
