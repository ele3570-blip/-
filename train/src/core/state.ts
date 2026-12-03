import { CFG } from './config'
import { SEGMENTS } from './data'
import type { GameState } from './types'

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
    if (parsed && typeof parsed === 'object' && parsed.version === 1 && Array.isArray(parsed.trains)) return parsed as GameState
  } catch {
    // 깨진 저장 데이터는 버리고 새로 시작한다
  }
  return newGame(now)
}
