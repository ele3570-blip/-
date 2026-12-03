import { newGame } from '../src/core/state'
import { localDay, rollDailyMissions, missionProgress, claimMission, checkAchievements, ACHIEVEMENTS } from '../src/core/missions'

const DAY = 24 * 3600_000
const noon = new Date(2026, 11, 3, 12).getTime()

test('localDay는 기기 시간대 기준 YYYY-MM-DD', () => {
  expect(localDay(noon)).toBe('2026-12-03')
})
test('날짜가 바뀌면 새 미션 3개, 같은 날이면 그대로', () => {
  const s = newGame(noon, 1)
  rollDailyMissions(s, noon)
  expect(s.missions.daily).toHaveLength(3)
  expect(new Set(s.missions.daily.map(m => m.kind)).size).toBe(3)
  const first = structuredClone(s.missions.daily)
  rollDailyMissions(s, noon + 3600_000)
  expect(s.missions.daily).toEqual(first)
  rollDailyMissions(s, noon + DAY)
  expect(s.missions.day).toBe('2026-12-04')
})
test('진행도는 미션을 받은 뒤부터 센다', () => {
  const s = newGame(noon, 1)
  s.missions.stats.delivered = 50
  rollDailyMissions(s, noon)
  s.missions.daily = [{ id: 'x', kind: 'deliver', target: 10, startValue: 50, reward: { tickets: 2 }, claimed: false }]
  s.missions.stats.delivered = 55
  expect(missionProgress(s, s.missions.daily[0])).toBe(5)
})
test('달성 전 받기는 notComplete, 받으면 보상, 두 번째는 alreadyClaimed', () => {
  const s = newGame(noon, 1)
  s.missions.daily = [
    { id: 'a', kind: 'deliver', target: 10, startValue: 0, reward: { tickets: 2 }, claimed: false },
    { id: 'b', kind: 'deliverTo', station: 'busan', target: 3, startValue: 0, reward: { crate: 'common' }, claimed: false },
  ]
  expect(claimMission(s, 'a')).toEqual({ ok: false, reason: 'notComplete' })
  s.missions.stats.delivered = 10
  expect(claimMission(s, 'a')).toEqual({ ok: true })
  expect(s.tickets).toBe(7)
  expect(claimMission(s, 'a')).toEqual({ ok: false, reason: 'alreadyClaimed' })
  s.missions.stats.deliveredTo.busan = 3
  expect(claimMission(s, 'b')).toEqual({ ok: true })
  expect(s.inventory.crates.common).toBe(1)
})
test('첫 역 구매 업적은 한 번만 지급', () => {
  const s = newGame(noon, 1)
  expect(checkAchievements(s)).toEqual([])
  s.stations.daejeon = { level: 1, facilities: [] }
  expect(checkAchievements(s)).toEqual(['firstStation'])
  expect(s.tickets).toBe(10)
  expect(checkAchievements(s)).toEqual([])
  expect(s.tickets).toBe(10)
})
test('업적 6개', () => {
  expect(ACHIEVEMENTS.map(a => a.id)).toEqual(['firstStation', 'tenStations', 'firstLocomotive', 'firstTransfer', 'hundredDeliveries', 'farEnds'])
})
