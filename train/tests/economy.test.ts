import { korea } from './helpers'
import { segment, segmentKm } from '../src/core/data'
import { newGame } from '../src/core/state'
import { currentFuel } from '../src/core/trains'
import {
  buyStation, buyRegion, upgradeStation, buildFacility, upgradeTrack, upgradeLocomotive, buyCar,
  devTopUp, stationPrice, stationUpgradePrice, trackUpgradePrice, locoUpgradePrice,
} from '../src/core/economy'
import { storageCapacity } from '../src/core/jobs'

test('역 사기: 500코인, 3분 뒤 첫 일감 예정', () => {
  const s = korea(0, 1)
  expect(stationPrice('daejeon')).toBe(500)
  expect(buyStation(s, 'daejeon', 1000)).toEqual({ ok: true })
  expect(s.coins).toBe(500)
  expect(s.stations.daejeon).toEqual({ level: 1, facilities: [] })
  expect(s.nextSpawnAt.daejeon).toBe(1000 + 180_000)
})
test('역 사기 실패: 이미 있음, 코인 부족, 사업권 없음', () => {
  const s = korea(0, 1)
  expect(buyStation(s, 'seoul', 0)).toEqual({ ok: false, reason: 'alreadyOwned' })
  s.coins = 10
  expect(buyStation(s, 'daejeon', 0)).toEqual({ ok: false, reason: 'notEnoughCoins' })
  s.coins = 1000; s.regions = []
  expect(buyStation(s, 'daejeon', 0)).toEqual({ ok: false, reason: 'regionLocked' })
  expect(s.coins).toBe(1000)
})
test('동아시아 밖 사업권은 regionUnavailable', () => {
  const s = korea(0, 1)
  s.coins = 1e9
  expect(buyRegion(s, 'russia')).toEqual({ ok: false, reason: 'regionUnavailable' })
  expect(buyRegion(s, 'eastasia')).toEqual({ ok: false, reason: 'alreadyOwned' })
})
test('역 업그레이드: 300×등급, 최대 5등급', () => {
  const s = korea(0, 1)
  s.coins = 1e6
  expect(stationUpgradePrice(1)).toBe(300)
  for (let i = 0; i < 4; i++) expect(upgradeStation(s, 'seoul')).toEqual({ ok: true })
  expect(s.stations.seoul.level).toBe(5)
  expect(s.coins).toBe(1e6 - 300 - 600 - 900 - 1200)
  expect(upgradeStation(s, 'seoul')).toEqual({ ok: false, reason: 'maxLevel' })
})
test('역 3등급: 시설 칸 3, 적재 칸 8, 창고 있으면 11', () => {
  const s = korea(0, 1)
  s.coins = 1e6
  upgradeStation(s, 'seoul'); upgradeStation(s, 'seoul')
  expect(storageCapacity(s, 'seoul')).toBe(8)
  expect(buildFacility(s, 'seoul', 'warehouse', 0)).toEqual({ ok: true })
  expect(storageCapacity(s, 'seoul')).toBe(11)
})
test('시설: 칸이 없으면 noFacilitySlot, 같은 시설은 facilityExists', () => {
  const s = korea(0, 1)
  expect(buildFacility(s, 'seoul', 'restaurant', 0)).toEqual({ ok: true })
  expect(s.coins).toBe(600)
  expect(buildFacility(s, 'seoul', 'store', 0)).toEqual({ ok: false, reason: 'noFacilitySlot' })
  s.stations.seoul.level = 2
  expect(buildFacility(s, 'seoul', 'restaurant', 0)).toEqual({ ok: false, reason: 'facilityExists' })
  expect(buildFacility(s, 'daejeon', 'store', 0)).toEqual({ ok: false, reason: 'stationNotOwned' })
})
test('선로: ceil(km×2×현재선), 최대 3선', () => {
  const s = korea(0, 1)
  s.coins = 1e6
  const p1 = trackUpgradePrice('daegu-busan', 1)
  expect(upgradeTrack(s, 'daegu-busan')).toEqual({ ok: true })
  expect(s.coins).toBe(1e6 - p1)
  expect(upgradeTrack(s, 'daegu-busan')).toEqual({ ok: true })
  expect(s.tracks['daegu-busan']).toBe(3)
  expect(upgradeTrack(s, 'daegu-busan')).toEqual({ ok: false, reason: 'maxLevel' })
})
test('선로 구입: 선로가 없으면 km만큼 내고 1선이 된다', () => {
  const s = korea(0, 1)
  expect(s.tracks['seoul-wonsan']).toBe(0)
  const price = trackUpgradePrice('seoul-wonsan', 0)
  expect(price).toBe(Math.ceil(segmentKm(segment('seoul-wonsan'))))
  expect(upgradeTrack(s, 'seoul-wonsan')).toEqual({ ok: true })
  expect(s.coins).toBe(1000 - price)
  expect(s.tracks['seoul-wonsan']).toBe(1)
})
test('기관차 업그레이드: 200×(단계+1), 최대 5', () => {
  const s = korea(0, 1)
  s.coins = 1e6
  expect(locoUpgradePrice(0)).toBe(200)
  for (let i = 0; i < 5; i++) expect(upgradeLocomotive(s, 1, 'speed')).toEqual({ ok: true })
  expect(s.trains[0].upgrades.speed).toBe(5)
  expect(upgradeLocomotive(s, 1, 'speed')).toEqual({ ok: false, reason: 'maxLevel' })
  expect(s.coins).toBe(1e6 - 200 - 400 - 600 - 800 - 1000)
})
test('차량 사기: 객차·화물차 150', () => {
  const s = korea(0, 1)
  expect(buyCar(s, 'passenger')).toEqual({ ok: true })
  expect(buyCar(s, 'cargo')).toEqual({ ok: true })
  expect(s.inventory.passengerCars).toBe(1)
  expect(s.inventory.cargoCars).toBe(1)
  expect(s.coins).toBe(700)
  s.coins = 0
  expect(buyCar(s, 'cargo')).toEqual({ ok: false, reason: 'notEnoughCoins' })
})

test('차고를 지어도 그 전에 흐른 시간은 원래 속도로 충전된다', () => {
  const s = korea(0, 1)
  const t = s.trains[0]
  t.fuelKm = 0; t.fuelUpdatedAt = 0
  // 5분 동안 보통 속도(10분에 가득)로 절반 충전
  expect(buildFacility(s, 'seoul', 'garage', 5 * 60_000)).toEqual({ ok: true })
  expect(currentFuel(s, t, 5 * 60_000)).toBeCloseTo(300, 5)
  // 그 뒤 차고 속도(5분에 가득)로 남은 절반은 2.5분
  expect(currentFuel(s, t, 7.5 * 60_000)).toBeCloseTo(600, 5)
})

test('개발 충전: 코인·티켓을 10만까지 채운다', () => {
  const s = korea(0, 1)
  expect(devTopUp(s)).toEqual({ ok: true })
  expect(s.coins).toBe(100_000)
  expect(s.tickets).toBe(100_000)
})
