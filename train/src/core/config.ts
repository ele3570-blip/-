import type { CrateTier, FacilityType, TrainType } from './types'

const MIN = 60_000

/** 밸런스 수치는 모두 여기서 조정한다. */
export const CFG = {
  speedKmPerMin: { steam: 34, diesel: 45, electric: 60, highspeed: 90, maglev: 130 } as Record<TrainType, number>,
  maxCars: { steam: 3, diesel: 5, electric: 6, highspeed: 8, maglev: 10 } as Record<TrainType, number>,
  fuelTankKm: { steam: 600, diesel: 900, electric: 1000, highspeed: 1300, maglev: 1600 } as Record<TrainType, number>,
  fuelCarKm: 400,
  locoUpgradeMax: 5,
  locoSpeedPerLevel: 0.1,
  locoEffPerLevel: 0.1,
  locoUpgradeCost: (level: number) => 200 * (level + 1),
  refuelFullMs: 10 * MIN,
  refuelFullMsWithGarage: 5 * MIN,
  instantRefuelTickets: 1,
  fastArriveMsPerTicket: 5 * MIN,
  stationPrice: 500,
  stationMaxLevel: 5,
  stationUpgradeCost: (level: number) => 300 * level,
  facilitySlots: (level: number) => level,
  storageSlots: (level: number) => 4 + 2 * (level - 1),
  warehouseExtraSlots: 3,
  facilityCost: 400,
  facilityEffect: { restaurantPassenger: 1.3, storeOrigin: 1.2, hotelFarWeight: 2, garageRefuel: 2, souvenirCrate: 3 },
  trackMax: 3,
  /** 선로가 없을 때 첫 선로 값은 km만큼, 그 뒤로 늘리는 값은 km×2×지금 선로 수 */
  trackUpgradeCost: (km: number, tracks: number) => Math.ceil(tracks === 0 ? km : km * 2 * tracks),
  carPrice: { passenger: 150, cargo: 150 },
  jobSpawnMs: 3 * MIN,
  passengerShare: 0.5,
  crateJobChance: 0.05,
  reward: { passenger: { base: 20, perKm: 0.25 }, cargo: { base: 30, perKm: 0.3 } },
  crateJobTier: (km: number): CrateTier => (km < 500 ? 'common' : km < 1000 ? 'rare' : 'special'),
  transferJobBonus: 1.5,
  crateOpenCost: { common: 50, rare: 150, special: 400 } as Record<CrateTier, number>,
  crateShopTickets: { common: 2, rare: 5, special: 12 } as Record<CrateTier, number>,
  /** 상자 하나를 열면 나오는 부품 수 */
  partsPerCrate: 1,
  partsForLocomotive: 10,
  partsForFuelCar: 4,
  crateOdds: {
    common: { steam: 50, diesel: 35, electric: 12, highspeed: 3, maglev: 0 },
    rare: { steam: 20, diesel: 35, electric: 30, highspeed: 12, maglev: 3 },
    special: { steam: 0, diesel: 15, electric: 35, highspeed: 35, maglev: 15 },
  } as Record<CrateTier, Record<TrainType, number>>,
  /** 개발용: 켜 두면 코인·티켓을 10만까지 채워 준다. 정식 출시 전에 꼭 false로 바꾼다. */
  dev: { enabled: true, coins: 100_000, tickets: 100_000 },
  /** 노선 색 팔레트. 기차마다 하나를 고른다(기본은 기차 번호 순서) */
  routeColors: [0xe5484d, 0x3e7bfa, 0x30a46c, 0xf76b15, 0x8e4ec6, 0x12a594, 0xd6409f, 0xa07553],
  start: { coins: 1000, tickets: 5, stations: ['seoul', 'daegu', 'busan'], trainAt: 'seoul',
    /** 처음부터 선로가 깔린 구간. 비어 있으면 모든 구간의 선로를 사야 달릴 수 있다 */
    tracks: [] as string[] },
  facilityList: ['restaurant', 'store', 'hotel', 'warehouse', 'garage', 'souvenir'] as FacilityType[],
}
