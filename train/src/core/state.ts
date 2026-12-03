import { CFG } from './config'
import { SEGMENTS, STATIONS } from './data'
import { pathInRoute, routeStations } from './graph'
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
    tracks: Object.fromEntries(SEGMENTS.map(s => [s.id, CFG.start.tracks.includes(s.id) ? 1 : 0])),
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
    jobRule: 3,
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
    dropRemoved(parsed)
    if (isValidState(parsed)) {
      fixTransferRule(parsed)
      return parsed
    }
  } catch {
    // 깨진 저장 데이터는 버리고 새로 시작한다
  }
  return newGame(now)
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const stationIds = new Set(STATIONS.map(s => s.id))
const segmentIds = new Set(SEGMENTS.map(s => s.id))

/**
 * 역이나 구간을 지도에서 뺀 뒤에도 예전 저장을 이어 할 수 있게 정리한다.
 * 없어진 역은 값을 돌려주고, 그 역이 든 일감은 지우고, 그 역에 있던 기차는 시작 역으로 옮긴다.
 * 없어진 구간이 든 노선은 비운다(남은 구간이 끊길 수 있어서). 새로 생긴 구간은 선로 0개로 채운다.
 */
function dropRemoved(x: unknown): void {
  if (!isObj(x)) return
  const gone = (id: unknown) => typeof id === 'string' && !stationIds.has(id)
  if (isObj(x.stations)) {
    for (const id of Object.keys(x.stations)) if (gone(id)) {
      delete x.stations[id]
      if (isNum(x.coins)) x.coins += CFG.stationPrice
    }
  }
  if (isObj(x.nextSpawnAt)) for (const id of Object.keys(x.nextSpawnAt)) if (gone(id)) delete x.nextSpawnAt[id]
  if (isObj(x.tracks)) {
    for (const id of Object.keys(x.tracks)) if (!segmentIds.has(id)) delete x.tracks[id]
    // 새로 생긴 구간은 선로 없이 시작
    for (const id of segmentIds) if (x.tracks[id] === undefined) x.tracks[id] = 0
  }
  if (Array.isArray(x.trains)) for (const t of x.trains) {
    if (!isObj(t)) continue
    if (Array.isArray(t.route) && t.route.some(id => !segmentIds.has(id as string))) t.route = []
    if (gone(t.cameFrom)) delete t.cameFrom
    const trip = t.trip
    if (gone(t.at) || (isObj(trip) && Array.isArray(trip.path) && trip.path.some(gone))) {
      t.at = gone(t.at) ? CFG.start.trainAt : t.at
      t.trip = null
    }
  }
  if (Array.isArray(x.jobs)) {
    x.jobs = x.jobs.filter(j => !(isObj(j) && (gone(j.from) || gone(j.to) || (isObj(j.at) && gone(j.at.station)))))
  }
}

/**
 * 예전 규칙에서는 노선이 하나도 없을 때 생긴 일감이 모두 환승 일감이 되었다.
 * 한 번만, 아직 출발역에서 기다리는 환승 일감을 지금 노선으로 다시 판정한다.
 * (규칙 2에서는 출발역을 지나는 노선이 없는 것만 고쳐서, 노선을 만든 뒤에도 잘못된 표시가 남았다)
 */
function fixTransferRule(s: GameState): void {
  if ((s.jobRule ?? 1) >= 3) return
  for (const j of s.jobs) {
    if (!j.transfer || !('station' in j.at) || j.at.station !== j.from) continue
    const fromHere = s.trains.filter(t => routeStations(t.route).has(j.from))
    j.transfer = fromHere.length > 0 && !fromHere.some(t => pathInRoute(t.route, j.from, j.to) !== null)
  }
  s.jobRule = 3
}

/** 저장 데이터의 모양을 검사한다. 하나라도 어긋나면 새 게임으로 시작한다. */
function isValidState(x: unknown): x is GameState {
  if (!isObj(x) || x.version !== 1) return false
  for (const k of ['seed', 'rngState', 'lastTick', 'nextJobId', 'nextTrainId', 'coins', 'tickets']) if (!isNum(x[k])) return false
  if (!Array.isArray(x.regions) || !Array.isArray(x.trains) || !Array.isArray(x.jobs)) return false
  // 역을 하나도 갖고 있지 않으면 이어 할 수 없으니 새 게임으로
  if (!isObj(x.stations) || Object.keys(x.stations).length === 0 || !Object.keys(x.stations).every(id => stationIds.has(id) && isObj((x.stations as Record<string, unknown>)[id]))) return false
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
