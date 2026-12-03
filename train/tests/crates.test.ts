import { newGame } from '../src/core/state'
import { CRATE_ODDS, openCrate, buyCrate, exchangeParts } from '../src/core/crates'
import { CRATE_TIERS } from '../src/core/types'

test('각 등급 확률 합이 100', () => {
  for (const tier of CRATE_TIERS) expect(Object.values(CRATE_ODDS[tier]).reduce((a, b) => a + b, 0)).toBe(100)
})
test('일반 상자 10000번: 자기부상 0번, 증기 비율 45~55%', () => {
  const s = newGame(0, 5)
  s.coins = 1e9; s.inventory.crates.common = 10000
  const counts: Record<string, number> = {}
  for (let i = 0; i < 10000; i++) {
    const r = openCrate(s, 'common')
    if (!r.ok) throw new Error(r.reason)
    counts[r.type] = (counts[r.type] ?? 0) + 1
  }
  expect(counts.maglev ?? 0).toBe(0)
  expect(counts.steam / 10000).toBeGreaterThan(0.45)
  expect(counts.steam / 10000).toBeLessThan(0.55)
})
test('상자를 열면 같은 종류 부품 2~4개, 상자와 코인 차감, 통계 증가', () => {
  const s = newGame(0, 5)
  s.inventory.crates.rare = 1
  const r = openCrate(s, 'rare')
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.count).toBeGreaterThanOrEqual(2); expect(r.count).toBeLessThanOrEqual(4)
  expect(s.inventory.parts[r.type]).toBe(r.count)
  expect(s.inventory.crates.rare).toBe(0)
  expect(s.coins).toBe(850)
  expect(s.missions.stats.cratesOpened).toBe(1)
})
test('상자가 없으면 noCrate, 코인이 모자라면 notEnoughCoins', () => {
  const s = newGame(0, 5)
  expect(openCrate(s, 'common')).toEqual({ ok: false, reason: 'noCrate' })
  s.inventory.crates.special = 1; s.coins = 100
  expect(openCrate(s, 'special')).toEqual({ ok: false, reason: 'notEnoughCoins' })
  expect(s.inventory.crates.special).toBe(1)
})
test('상점에서 티켓으로 상자 사기', () => {
  const s = newGame(0, 5)
  expect(buyCrate(s, 'rare')).toEqual({ ok: true })
  expect(s.tickets).toBe(0)
  expect(s.inventory.crates.rare).toBe(1)
  expect(buyCrate(s, 'common')).toEqual({ ok: false, reason: 'notEnoughTickets' })
})
test('디젤 부품 10개 → 기관차, 남은 부품 0', () => {
  const s = newGame(0, 5)
  s.inventory.parts.diesel = 10
  expect(exchangeParts(s, 'diesel', 'locomotive')).toEqual({ ok: true })
  expect(s.inventory.parts.diesel).toBe(0)
  expect(s.inventory.locomotives).toEqual(['diesel'])
  expect(s.missions.stats.locomotivesBuilt).toBe(1)
})
test('부품 3개로 연료차 교환 → notEnoughParts, 4개면 연료차', () => {
  const s = newGame(0, 5)
  s.inventory.parts.steam = 3
  expect(exchangeParts(s, 'steam', 'fuelCar')).toEqual({ ok: false, reason: 'notEnoughParts' })
  s.inventory.parts.steam = 4
  expect(exchangeParts(s, 'steam', 'fuelCar')).toEqual({ ok: true })
  expect(s.inventory.fuelCars).toEqual(['steam'])
})
