import { CFG } from './config'
import { REGIONS, segment, segmentKm, station, type RegionId, type StationId } from './data'
import { findTrain, settleFuel } from './trains'
import { fail, OK, type FacilityType, type GameState, type LocoStat, type Result } from './types'


function pay(s: GameState, cost: number): Result {
  if (s.coins < cost) return fail('notEnoughCoins')
  s.coins -= cost
  return OK
}

export function stationPrice(st: StationId): number {
  void st
  return CFG.stationPrice
}
export function stationUpgradePrice(level: number): number {
  return CFG.stationUpgradeCost(level)
}
export function trackUpgradePrice(segId: string, tracks: number): number {
  return CFG.trackUpgradeCost(segmentKm(segment(segId)), tracks)
}
export function locoUpgradePrice(level: number): number {
  return CFG.locoUpgradeCost(level)
}

export function buyStation(s: GameState, st: StationId, now: number): Result {
  if (st in s.stations) return fail('alreadyOwned')
  if (!s.regions.includes(station(st).region)) return fail('regionLocked')
  const r = pay(s, stationPrice(st))
  if (!r.ok) return r
  s.stations[st] = { level: 1, facilities: [] }
  s.nextSpawnAt[st] = now + CFG.jobSpawnMs
  return OK
}

export function buyRegion(s: GameState, region: RegionId): Result {
  if (s.regions.includes(region)) return fail('alreadyOwned')
  const def = REGIONS.find(r => r.id === region)
  if (!def || !def.available) return fail('regionUnavailable')
  const r = pay(s, def.price)
  if (!r.ok) return r
  s.regions.push(region)
  return OK
}

export function upgradeStation(s: GameState, st: StationId): Result {
  const own = s.stations[st]
  if (!own) return fail('stationNotOwned')
  if (own.level >= CFG.stationMaxLevel) return fail('maxLevel')
  const r = pay(s, stationUpgradePrice(own.level))
  if (!r.ok) return r
  own.level++
  return OK
}

export function buildFacility(s: GameState, st: StationId, type: FacilityType, now: number): Result {
  const own = s.stations[st]
  if (!own) return fail('stationNotOwned')
  if (own.facilities.includes(type)) return fail('facilityExists')
  if (own.facilities.length >= CFG.facilitySlots(own.level)) return fail('noFacilitySlot')
  const r = pay(s, CFG.facilityCost)
  if (!r.ok) return r
  // 차고는 충전 속도를 바꾸므로, 그 전까지 찬 연료를 먼저 확정해 둔다
  for (const t of s.trains) if (t.trip === null && t.at === st) settleFuel(s, t, now)
  own.facilities.push(type)
  return OK
}

export function upgradeTrack(s: GameState, segId: string): Result {
  const cur = s.tracks[segId]
  if (cur === undefined) return fail('noSegment')
  if (cur >= CFG.trackMax) return fail('maxLevel')
  const r = pay(s, trackUpgradePrice(segId, cur))
  if (!r.ok) return r
  s.tracks[segId] = cur + 1
  return OK
}

export function upgradeLocomotive(s: GameState, trainId: number, stat: LocoStat): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.upgrades[stat] >= CFG.locoUpgradeMax) return fail('maxLevel')
  const r = pay(s, locoUpgradePrice(t.upgrades[stat]))
  if (!r.ok) return r
  t.upgrades[stat]++
  return OK
}

export function buyCar(s: GameState, kind: 'passenger' | 'cargo'): Result {
  const r = pay(s, CFG.carPrice[kind])
  if (!r.ok) return r
  if (kind === 'passenger') s.inventory.passengerCars++
  else s.inventory.cargoCars++
  return OK
}

/** 개발용 충전: 코인과 티켓을 정해 둔 양까지 채운다(이미 더 많으면 그대로). */
export function devTopUp(s: GameState): Result {
  if (!CFG.dev.enabled) return fail('devOff')
  s.coins = Math.max(s.coins, CFG.dev.coins)
  s.tickets = Math.max(s.tickets, CFG.dev.tickets)
  return OK
}
