import { CFG } from '../src/core/config'
import { korea } from './helpers'
import { newGame } from '../src/core/state'
import {
  sendTrain, sendAlong, setRoute, routeColor, setRouteColor, currentFuel, arriveIfDue, fastArrive, instantRefuel, attachCar, detachCar,
  assembleTrain, trainPosition, fuelCapacityKm, maxCars,
} from '../src/core/trains'

const MIN = 60_000
const KOREA = ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan']
function ready() {
  const s = korea(0, 1)
  expect(setRoute(s, 1, KOREA, 0)).toEqual({ ok: true })
  return s
}

test('증기 기관차 서울→부산(대전·대구 경유) 10분 ±1분', () => {
  const s = ready()
  expect(sendTrain(s, 1, 'busan', 0)).toEqual({ ok: true })
  const min = s.trains[0].trip!.arriveAt / MIN
  expect(min).toBeGreaterThan(9)
  expect(min).toBeLessThan(11)
  expect(s.trains[0].trip!.path).toEqual(['seoul', 'daejeon', 'daegu', 'busan'])
})
test('연료는 달리는 동안 서서히 줄고, 도착하면 거리만큼 줄어 있다', () => {
  const s = ready()
  sendTrain(s, 1, 'busan', 0)
  const t = s.trains[0]
  const { km, arriveAt } = t.trip!
  expect(currentFuel(s, t, 0)).toBeCloseTo(600, 5)
  expect(currentFuel(s, t, arriveAt / 2)).toBeCloseTo(600 - km / 2, 5)
  arriveIfDue(s, t, arriveAt)
  expect(currentFuel(s, t, arriveAt)).toBeCloseTo(600 - km, 5)
})
test('빨리 도착시켜도 연료는 거리만큼 다 쓴다', () => {
  const s = ready()
  s.tickets = 100
  sendTrain(s, 1, 'busan', 0)
  const t = s.trains[0]
  const km = t.trip!.km
  expect(fastArrive(s, 1, MIN)).toEqual({ ok: true })
  expect(currentFuel(s, t, MIN)).toBeCloseTo(600 - km, 5)
})
test('연료 모자라면 notEnoughFuel, 상태 그대로', () => {
  const s = ready()
  s.trains[0].fuelKm = 100
  s.stations = { daegu: s.stations.daegu, busan: s.stations.busan } // 서울을 내 역에서 빼서 충전 안 되게
  const before = structuredClone(s)
  expect(sendTrain(s, 1, 'busan', 0)).toEqual({ ok: false, reason: 'notEnoughFuel' })
  expect(s).toEqual(before)
})
test('노선 밖 목적지면 notInRoute, 사지 않은 역이 목적지면 destNotOwned', () => {
  const s = ready()
  expect(sendTrain(s, 1, 'tokyo', 0)).toEqual({ ok: false, reason: 'notInRoute' })
  expect(sendTrain(s, 1, 'daejeon', 0)).toEqual({ ok: false, reason: 'destNotOwned' })
})
test('달리는 중 다시 보내기·노선 변경은 trainMoving', () => {
  const s = ready()
  sendTrain(s, 1, 'busan', 0)
  expect(sendTrain(s, 1, 'daegu', MIN)).toEqual({ ok: false, reason: 'trainMoving' })
  expect(setRoute(s, 1, ['seoul-daejeon'], MIN)).toEqual({ ok: false, reason: 'trainMoving' })
})
test('도착 시각이 되면 도착역에 선다', () => {
  const s = ready()
  sendTrain(s, 1, 'busan', 0)
  const t = s.trains[0]
  const at = t.trip!.arriveAt
  expect(arriveIfDue(s, t, at - 1)).toBe(false)
  expect(arriveIfDue(s, t, at)).toBe(true)
  expect(t.at).toBe('busan')
  expect(t.trip).toBeNull()
  expect(t.fuelUpdatedAt).toBe(at)
})
test('내 역에서 5분 서 있으면 빈 연료통 절반', () => {
  const s = ready()
  const t = s.trains[0]
  t.fuelKm = 0
  expect(currentFuel(s, t, 5 * MIN)).toBeCloseTo(300, 5)
  expect(currentFuel(s, t, 60 * MIN)).toBe(600)
})
test('정비소가 있으면 두 배 빨리 찬다', () => {
  const s = ready()
  s.stations.seoul.facilities.push('garage')
  s.trains[0].fuelKm = 0
  expect(currentFuel(s, s.trains[0], 5 * MIN)).toBe(600)
})
test('사지 않은 역에서는 충전되지 않는다', () => {
  const s = ready()
  const t = s.trains[0]
  t.at = 'daejeon'; t.fuelKm = 10
  expect(currentFuel(s, t, 60 * MIN)).toBe(10)
})
test('달리는 중에는 충전되지 않고 줄기만 한다', () => {
  const s = ready()
  sendTrain(s, 1, 'busan', 0)
  const t = s.trains[0]
  expect(currentFuel(s, t, 5 * MIN)).toBeLessThan(600)
})
test('연료차를 붙이면 용량 +400, 종류가 다르면 fuelTypeMismatch', () => {
  const s = ready()
  s.trains[0].cars.pop()
  s.inventory.fuelCars.push('steam', 'diesel')
  expect(attachCar(s, 1, 'fuel', 'diesel', 0)).toEqual({ ok: false, reason: 'fuelTypeMismatch' })
  expect(attachCar(s, 1, 'fuel', 'steam', 0)).toEqual({ ok: true })
  expect(fuelCapacityKm(s.trains[0])).toBe(1000)
  expect(s.inventory.fuelCars).toEqual(['diesel'])
})
test('칸이 꽉 차면 tooManyCars, 창고에 없으면 noCarInInventory', () => {
  const s = ready()
  expect(attachCar(s, 1, 'passenger', undefined, 0)).toEqual({ ok: false, reason: 'noCarInInventory' })
  s.inventory.passengerCars = 1
  expect(attachCar(s, 1, 'passenger', undefined, 0)).toEqual({ ok: false, reason: 'tooManyCars' })
  s.trains[0].upgrades.pull = 1
  expect(maxCars(s.trains[0])).toBe(4)
  expect(attachCar(s, 1, 'passenger', undefined, 0)).toEqual({ ok: true })
})
test('짐이 실린 칸은 뗄 수 없다(carNotEmpty), 빈 칸은 창고로', () => {
  const s = ready()
  s.jobs.push({ id: 9, kind: 'cargo', from: 'seoul', to: 'busan', baseReward: 10, transfer: false, at: { train: 1 } })
  expect(detachCar(s, 1, 2, 0)).toEqual({ ok: false, reason: 'carNotEmpty' })
  expect(detachCar(s, 1, 0, 0)).toEqual({ ok: true })
  expect(s.inventory.passengerCars).toBe(1)
})
test('보유 기관차로 내 역에서 새 기차 조립', () => {
  const s = ready()
  expect(assembleTrain(s, 'diesel', 'seoul', 0)).toEqual({ ok: false, reason: 'noLocomotive' })
  s.inventory.locomotives.push('diesel')
  expect(assembleTrain(s, 'diesel', 'daejeon', 0)).toEqual({ ok: false, reason: 'stationNotOwned' })
  expect(assembleTrain(s, 'diesel', 'busan', 0)).toEqual({ ok: true })
  const t = s.trains[1]
  expect(t).toMatchObject({ id: 2, type: 'diesel', at: 'busan', fuelKm: 900, cars: [], route: [] })
  expect(s.inventory.locomotives).toEqual([])
  expect(s.nextTrainId).toBe(3)
})
test('빠른 도착: 남은 12분 → 티켓 3, 즉시 도착', () => {
  const s = ready()
  s.trains[0].upgrades.speed = 0
  sendTrain(s, 1, 'busan', 0)
  s.trains[0].trip!.arriveAt = 12 * MIN
  expect(fastArrive(s, 1, 0)).toEqual({ ok: true })
  expect(s.tickets).toBe(2)
  expect(s.trains[0].at).toBe('busan')
  expect(s.trains[0].trip).toBeNull()
})
test('티켓이 모자라면 빠른 도착 notEnoughTickets', () => {
  const s = ready()
  sendTrain(s, 1, 'busan', 0)
  s.tickets = 0
  expect(fastArrive(s, 1, 0)).toEqual({ ok: false, reason: 'notEnoughTickets' })
})
test('즉시 충전: 내 역에서 티켓 1, 사지 않은 역이면 notAtOwnedStation', () => {
  const s = ready()
  s.trains[0].fuelKm = 0
  expect(instantRefuel(s, 1, 0)).toEqual({ ok: true })
  expect(s.trains[0].fuelKm).toBe(600)
  expect(s.tickets).toBe(4)
  expect(instantRefuel(s, 1, 0)).toEqual({ ok: false, reason: 'fuelFull' })
  s.trains[0].at = 'daejeon'; s.trains[0].fuelKm = 0
  expect(instantRefuel(s, 1, 0)).toEqual({ ok: false, reason: 'notAtOwnedStation' })
})
test('기차 위치는 경로를 거리 비율로 보간한다', () => {
  const s = ready()
  sendTrain(s, 1, 'daegu', 0)
  const t = s.trains[0]
  expect(trainPosition(t, 0)).toEqual({ lat: 37.57, lon: 126.98 })
  expect(trainPosition(t, t.trip!.arriveAt)).toEqual({ lat: 35.87, lon: 128.6 })
  const mid = trainPosition(t, t.trip!.arriveAt / 2)
  expect(mid.lat).toBeLessThan(37.57); expect(mid.lat).toBeGreaterThan(35.87)
})

test('지금 서 있는 역을 목적지로 고르면 alreadyHere', () => {
  const s = ready()
  expect(sendTrain(s, 1, 'seoul', 0)).toEqual({ ok: false, reason: 'alreadyHere' })
})

test('sendAlong: 고른 역 순서대로 달린다', () => {
  const s = ready()
  expect(sendAlong(s, 1, ['seoul', 'daejeon', 'daegu'], 0)).toEqual({ ok: true })
  expect(s.trains[0].trip!.path).toEqual(['seoul', 'daejeon', 'daegu'])
})
test('sendAlong: 시작은 지금 역, 이웃끼리만, 노선 안, 끝은 내 역', () => {
  const s = ready()
  expect(sendAlong(s, 1, ['daejeon', 'daegu'], 0)).toEqual({ ok: false, reason: 'pathStart' })
  expect(sendAlong(s, 1, ['seoul'], 0)).toEqual({ ok: false, reason: 'alreadyHere' })
  expect(sendAlong(s, 1, ['seoul', 'daegu'], 0)).toEqual({ ok: false, reason: 'notInRoute' })
  expect(sendAlong(s, 1, ['seoul', 'daejeon'], 0)).toEqual({ ok: false, reason: 'destNotOwned' })
  expect(sendAlong(s, 1, ['seoul', 'pyongyang'], 0)).toEqual({ ok: false, reason: 'notInRoute' })
})
test('도착하면 들어온 방향(직전 역)을 기억한다', () => {
  const s = ready()
  sendAlong(s, 1, ['seoul', 'daejeon', 'daegu'], 0)
  const t = s.trains[0]
  arriveIfDue(s, t, t.trip!.arriveAt)
  expect(t.at).toBe('daegu')
  expect(t.cameFrom).toBe('daejeon')
})

test('sendAlong: 왔던 역으로 되돌아가는 길도 된다(서울→대전→대구→대전)', () => {
  const s = ready()
  s.stations.daejeon = { level: 1, facilities: [] }
  expect(sendAlong(s, 1, ['seoul', 'daejeon', 'daegu', 'daejeon'], 0)).toEqual({ ok: true })
  const t = s.trains[0]
  arriveIfDue(s, t, t.trip!.arriveAt)
  expect(t.at).toBe('daejeon')
  expect(t.cameFrom).toBe('daegu')
})

test('노선 색: 기본은 기차 번호 순서대로 팔레트, 팔레트 안의 색으로 바꿀 수 있다', () => {
  const s = ready()
  const t = s.trains[0]
  expect(routeColor(t)).toBe(CFG.routeColors[0])
  expect(setRouteColor(s, 1, CFG.routeColors[3])).toEqual({ ok: true })
  expect(routeColor(t)).toBe(CFG.routeColors[3])
  expect(setRouteColor(s, 1, 0x123456)).toEqual({ ok: false, reason: 'badColor' })
})
