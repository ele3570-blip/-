import { CFG } from './config'
import { SEGMENTS, STATIONS } from './data'
import { CRATE_TIERS, TRAIN_TYPES, type GameState } from './types'

export function newGame(now: number, seed = Math.floor(Math.random() * 2 ** 31)): GameState {
  const stations: GameState['stations'] = {}
  const nextSpawnAt: GameState['nextSpawnAt'] = {}
  for (const id of CFG.start.stations) {
    stations[id] = { level: 1, facilities: [] }
    nextSpawnAt[id] = now
  }
  return {
    version: 1, seed, rngState: seed, lastTick: now, nextJobId: 1, nextTrainId: 2,
    coins: CFG.start.coins, tickets: CFG.start.tickets, regions: ['eastasia'], stations,
    tracks: Object.fromEntries(SEGMENTS.map(s => [s.id, 1])),
    trains: [{
      id: 1, type: 'steam', upgrades: { speed: 0, pull: 0, eff: 0 },
      cars: [{ kind: 'passenger' }, { kind: 'passenger' }, { kind: 'cargo' }],
      route: [], at: CFG.start.trainAt, trip: null, fuelKm: CFG.fuelTankKm.steam, fuelUpdatedAt: now,
    }],
    jobs: [],
    inventory: {
      locomotives: [], fuelCars: [], passengerCars: 0, cargoCars: 0,
      parts: { steam: 0, diesel: 0, electric: 0, highspeed: 0, maglev: 0 },
      crates: { common: 0, rare: 0, special: 0 },
    },
    nextSpawnAt,
    missions: {
      day: '', daily: [], achievements: [],
      stats: { delivered: 0, coinsEarned: 0, cratesOpened: 0, transfersDelivered: 0, deliveredTo: {}, locomotivesBuilt: 0 },
    },
  }
}

export function serialize(s: GameState): string {
  return JSON.stringify(s)
}

export function deserialize(str: string | null, now: number): GameState {
  if (!str) return newGame(now)
  try {
    const parsed = JSON.parse(str)
    if (isValidState(parsed)) return parsed
  } catch {
    // 깨진 저장 데이터는 버리고 새로 시작한다
  }
  return newGame(now)
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const stationIds = new Set(STATIONS.map(s => s.id))

/** 저장 데이터의 모양을 검사한다. 하나라도 어긋나면 새 게임으로 시작한다. */
function isValidState(x: unknown): x is GameState {
  if (!isObj(x) || x.version !== 1) return false
  for (const k of ['seed', 'rngState', 'lastTick', 'nextJobId', 'nextTrainId', 'coins', 'tickets']) if (!isNum(x[k])) return false
  if (!Array.isArray(x.regions) || !Array.isArray(x.trains) || !Array.isArray(x.jobs)) return false
  if (!isObj(x.stations) || !Object.keys(x.stations).every(id => stationIds.has(id) && isObj((x.stations as Record<string, unknown>)[id]))) return false
  if (!isObj(x.nextSpawnAt) || !isObj(x.tracks) || !SEGMENTS.every(seg => isNum((x.tracks as Record<string, unknown>)[seg.id]))) return false
  for (const t of x.trains) {
    if (!isObj(t) || !isNum(t.id) || !TRAIN_TYPES.includes(t.type as never) || !stationIds.has(t.at as string)) return false
    if (!Array.isArray(t.cars) || !Array.isArray(t.route) || !isObj(t.upgrades) || !isNum(t.fuelKm) || !isNum(t.fuelUpdatedAt)) return false
    if (isObj(t.trip) && t.trip.fuel !== undefined && !isNum(t.trip.fuel)) return false
  }
  for (const j of x.jobs) if (!isObj(j) || !isObj(j.at) || typeof j.transfer !== 'boolean' || !stationIds.has(j.to as string)) return false
  const inv = x.inventory
  if (!isObj(inv) || !Array.isArray(inv.locomotives) || !Array.isArray(inv.fuelCars) || !isNum(inv.passengerCars) || !isNum(inv.cargoCars)) return false
  if (!isObj(inv.parts) || !TRAIN_TYPES.every(t => isNum((inv.parts as Record<string, unknown>)[t]))) return false
  if (!isObj(inv.crates) || !CRATE_TIERS.every(t => isNum((inv.crates as Record<string, unknown>)[t]))) return false
  const m = x.missions
  if (!isObj(m) || typeof m.day !== 'string' || !Array.isArray(m.daily) || !Array.isArray(m.achievements) || !isObj(m.stats)) return false
  if (!isObj(m.stats.deliveredTo)) return false
  return true
}
