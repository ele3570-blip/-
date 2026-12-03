import { CFG } from './config'
import { nextRandom, randInt } from './rng'
import { fail, OK, TRAIN_TYPES, type CrateTier, type GameState, type Result, type TrainType } from './types'

/** 상자 등급별 부품 확률(%). 화면에 그대로 공개한다. */
export const CRATE_ODDS = CFG.crateOdds

export function openCrate(s: GameState, tier: CrateTier):
  { ok: true; type: TrainType; count: number } | { ok: false; reason: string } {
  if (s.inventory.crates[tier] <= 0) return { ok: false, reason: 'noCrate' }
  const cost = CFG.crateOpenCost[tier]
  if (s.coins < cost) return { ok: false, reason: 'notEnoughCoins' }
  s.coins -= cost
  s.inventory.crates[tier]--
  let r = nextRandom(s) * 100
  let type: TrainType = TRAIN_TYPES[0]
  for (const t of TRAIN_TYPES) {
    const w = CRATE_ODDS[tier][t]
    if (w > 0) type = t
    if (r < w) break
    r -= w
  }
  const count = CFG.partsPerCrate.min + randInt(s, CFG.partsPerCrate.max - CFG.partsPerCrate.min + 1)
  s.inventory.parts[type] += count
  s.missions.stats.cratesOpened++
  return { ok: true, type, count }
}

export function buyCrate(s: GameState, tier: CrateTier): Result {
  const price = CFG.crateShopTickets[tier]
  if (s.tickets < price) return fail('notEnoughTickets')
  s.tickets -= price
  s.inventory.crates[tier]++
  return OK
}

export function exchangeParts(s: GameState, type: TrainType, into: 'locomotive' | 'fuelCar'): Result {
  const need = into === 'locomotive' ? CFG.partsForLocomotive : CFG.partsForFuelCar
  if (s.inventory.parts[type] < need) return fail('notEnoughParts')
  s.inventory.parts[type] -= need
  if (into === 'locomotive') { s.inventory.locomotives.push(type); s.missions.stats.locomotivesBuilt++ }
  else s.inventory.fuelCars.push(type)
  return OK
}
