import { korea } from './helpers'
import { newGame } from '../src/core/state'
import { advance } from '../src/core/advance'
import { setRoute, sendTrain, currentFuel } from '../src/core/trains'
import { jobsAt, storageCapacity } from '../src/core/jobs'
import { localDay } from '../src/core/missions'

const MIN = 60_000
const T0 = new Date(2026, 11, 3, 12).getTime()

test('3일 꺼 두었다 켜기: 각 역 일감 = 적재 칸 수, 기차는 도착해 있음, 50ms 안에 끝남', () => {
  const s = korea(T0, 1)
  setRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], T0)
  sendTrain(s, 1, 'busan', T0)
  const start = performance.now()
  advance(s, T0 + 3 * 24 * 60 * MIN)
  expect(performance.now() - start).toBeLessThan(50)
  for (const st of ['seoul', 'daegu', 'busan']) expect(jobsAt(s, st)).toHaveLength(storageCapacity(s, st))
  expect(s.trains[0].at).toBe('busan')
  expect(s.trains[0].trip).toBeNull()
  expect(s.missions.daily).toHaveLength(3)
})
test('3분마다 일감이 하나씩 생긴다', () => {
  const s = korea(T0, 1)
  advance(s, T0)
  expect(jobsAt(s, 'seoul')).toHaveLength(1)
  advance(s, T0 + 3 * MIN)
  expect(jobsAt(s, 'seoul')).toHaveLength(2)
  advance(s, T0 + 5 * MIN)
  expect(jobsAt(s, 'seoul')).toHaveLength(2)
})
test('적재 칸이 차 있다가 비면 그때부터 3분 뒤에 생긴다', () => {
  const s = korea(T0, 1)
  advance(s, T0 + 60 * MIN)
  expect(jobsAt(s, 'seoul')).toHaveLength(4)
  s.jobs = s.jobs.filter(j => !('station' in j.at && j.at.station === 'seoul'))
  advance(s, T0 + 61 * MIN)
  expect(jobsAt(s, 'seoul')).toHaveLength(0)
  advance(s, T0 + 63 * MIN)
  expect(jobsAt(s, 'seoul')).toHaveLength(1)
})
test('시계를 조금 거꾸로(now < lastTick): 일감·보상이 두 번 생기지 않는다', () => {
  const s = korea(T0, 1)
  advance(s, T0 + 10 * MIN)
  const jobs = s.jobs.length, coins = s.coins, tickets = s.tickets
  advance(s, T0 + 5 * MIN)
  expect(s.jobs.length).toBe(jobs)
  expect(s.coins).toBe(coins)
  expect(s.tickets).toBe(tickets)
})
test('시계가 1년 앞섰다가 돌아와도 게임이 멈추지 않는다', () => {
  const s = korea(T0, 1)
  const YEAR = 365 * 24 * 60 * MIN
  advance(s, T0 + YEAR)
  s.jobs = []
  setRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], T0 + 10 * MIN)
  advance(s, T0 + 10 * MIN)
  expect(s.lastTick).toBe(T0 + 10 * MIN)
  expect(jobsAt(s, 'seoul').length).toBeGreaterThan(0)
  expect(sendTrain(s, 1, 'busan', T0 + 10 * MIN)).toEqual({ ok: true })
  advance(s, T0 + 25 * MIN)
  expect(s.trains[0].at).toBe('busan')
  expect(s.missions.day).toBe(localDay(T0 + YEAR))
})
test('advance를 같은 now로 두 번: 두 번째는 변화 없음', () => {
  const s = korea(T0, 1)
  advance(s, T0 + 10 * MIN)
  const before = structuredClone(s)
  advance(s, T0 + 10 * MIN)
  expect(s).toEqual(before)
})
test('도착 후 내 역에 서 있으면 연료가 시간만큼 찬다', () => {
  const s = korea(T0, 1)
  setRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], T0)
  sendTrain(s, 1, 'busan', T0)
  const t = s.trains[0]
  const arrive = t.trip!.arriveAt
  const left = 600 - t.trip!.km
  advance(s, arrive + 5 * MIN)
  expect(currentFuel(s, t, arrive + 5 * MIN)).toBeCloseTo(Math.min(600, left + 300), 5)
})
test('업적은 advance에서도 확인된다', () => {
  const s = korea(T0, 1)
  s.stations.daejeon = { level: 1, facilities: [] }
  s.nextSpawnAt.daejeon = T0
  advance(s, T0 + 1)
  expect(s.missions.achievements).toContain('firstStation')
})
