import { newGame } from '../src/core/state'
import { nextRandom, randInt } from '../src/core/rng'

test('같은 seed면 같은 난수열', () => {
  const a = newGame(0, 42), b = newGame(0, 42)
  const xs = Array.from({ length: 5 }, () => nextRandom(a))
  const ys = Array.from({ length: 5 }, () => nextRandom(b))
  expect(xs).toEqual(ys)
  for (const x of xs) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1) }
})
test('randInt는 0 이상 n 미만', () => {
  const s = newGame(0, 3)
  for (let i = 0; i < 200; i++) { const v = randInt(s, 4); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(4) }
})
