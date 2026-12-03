import type { RegionId, StationId } from './data'
export type { RegionId, StationId }

export type TrainType = 'steam' | 'diesel' | 'electric' | 'highspeed' | 'maglev'
export const TRAIN_TYPES: TrainType[] = ['steam', 'diesel', 'electric', 'highspeed', 'maglev']
export type CarKind = 'passenger' | 'cargo' | 'fuel'
export type JobKind = 'passenger' | 'cargo' | 'crate'
export type CrateTier = 'common' | 'rare' | 'special'
export const CRATE_TIERS: CrateTier[] = ['common', 'rare', 'special']
export type FacilityType = 'restaurant' | 'store' | 'hotel' | 'warehouse' | 'garage' | 'souvenir'
export const FACILITY_TYPES: FacilityType[] = ['restaurant', 'store', 'hotel', 'warehouse', 'garage', 'souvenir']
export type LocoStat = 'speed' | 'pull' | 'eff'

export interface Car { kind: CarKind; fuelType?: TrainType }
export interface Job {
  id: number; kind: JobKind; from: StationId; to: StationId; baseReward: number
  crateTier?: CrateTier
  /** 생길 때 어느 기차 노선 하나로도 갈 수 없던 일감. 보상이 크고, 생길 때 정해져 바뀌지 않는다. */
  transfer: boolean; at: { station: StationId } | { train: number }
}
export interface Trip {
  path: StationId[]; departAt: number; arriveAt: number; km: number
  /** 이번 운행에 쓰는 연료(km). 달리는 동안 서서히 줄고 도착할 때 다 빠진다. 예전 저장에는 없다(출발 때 이미 뺐음). */
  fuel?: number
}
export interface Train {
  id: number; type: TrainType; upgrades: Record<LocoStat, number>
  cars: Car[]; route: string[]; at: StationId; trip: Trip | null; fuelKm: number; fuelUpdatedAt: number
  /** 마지막으로 들어온 직전 역. 서 있을 때 그 방향을 보게 그린다. 한 번도 달리지 않았으면 없다. */
  cameFrom?: StationId
  /** 노선 색(CFG.routeColors 중 하나). 없으면 기차 번호로 정한다 */
  color?: number
}
export interface StationState { level: number; facilities: FacilityType[] }
export interface Stats {
  delivered: number; coinsEarned: number; cratesOpened: number; transfersDelivered: number
  deliveredTo: Record<StationId, number>; locomotivesBuilt: number
}
export interface DailyMission {
  id: string; kind: 'deliver' | 'deliverTo' | 'earn' | 'openCrate'; target: number
  station?: StationId; startValue: number; reward: { tickets?: number; crate?: CrateTier }; claimed: boolean
}
export interface Inventory {
  locomotives: TrainType[]; fuelCars: TrainType[]; passengerCars: number; cargoCars: number
  parts: Record<TrainType, number>; crates: Record<CrateTier, number>
}
export interface GameState {
  version: 1; seed: number; rngState: number; lastTick: number; nextJobId: number; nextTrainId: number
  coins: number; tickets: number; regions: RegionId[]; stations: Record<StationId, StationState>
  tracks: Record<string, number>; trains: Train[]; jobs: Job[]; inventory: Inventory
  nextSpawnAt: Record<StationId, number>
  missions: { day: string; daily: DailyMission[]; achievements: string[]; stats: Stats }
  /** 환승 일감 판정 규칙 버전(지금 3). 예전 저장에는 없다. 낮으면 불러올 때 한 번 다시 판정한다. */
  jobRule?: number
}
export type Result = { ok: true } | { ok: false; reason: string }
export const OK: Result = { ok: true }
export const fail = (reason: string): Result => ({ ok: false, reason })
