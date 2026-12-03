import { newGame } from '../src/core/state'
import { setRoute, sendTrain, arriveIfDue } from '../src/core/trains'
import { spawnJob, loadJob, unloadJob, storageCapacity, jobsAt, jobReward } from '../src/core/jobs'
import type { GameState, Job } from '../src/core/types'

function ready() {
  const s = newGame(0, 1)
  setRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], 0)
  return s
}
function addJob(s: GameState, j: Partial<Job>): Job {
  const job: Job = { id: s.nextJobId++, kind: 'passenger', from: 'seoul', to: 'busan', baseReward: 100, carriers: [], at: { station: 'seoul' }, ...j }
  s.jobs.push(job)
  return job
}

test('대전을 사지 않았으면 대전 출발·도착 일감이 생기지 않는다(1000번 생성)', () => {
  const s = ready()
  s.stations.seoul.level = 5
  for (let i = 0; i < 1000; i++) {
    const j = spawnJob(s, 'seoul')
    if (j) expect(['daegu', 'busan']).toContain(j.to)
    s.jobs = []
  }
  expect(spawnJob(s, 'daejeon')).toBeNull()
})
test('적재 칸 4개가 차면 spawnJob은 null', () => {
  const s = ready()
  for (let i = 0; i < 4; i++) expect(spawnJob(s, 'seoul')).not.toBeNull()
  expect(jobsAt(s, 'seoul')).toHaveLength(4)
  expect(spawnJob(s, 'seoul')).toBeNull()
})
test('승객·화물 비율과 상자 일감이 섞여 나온다', () => {
  const s = ready()
  const kinds = { passenger: 0, cargo: 0, crate: 0 }
  for (let i = 0; i < 2000; i++) { kinds[spawnJob(s, 'seoul')!.kind]++; s.jobs = [] }
  expect(kinds.crate).toBeGreaterThan(40); expect(kinds.crate).toBeLessThan(170)
  expect(kinds.passenger).toBeGreaterThan(800); expect(kinds.cargo).toBeGreaterThan(800)
})
test('서울→부산 승객 기본 보상 = round(20 + 0.25 × 직선거리)', () => {
  const s = ready()
  let j: Job | null = null
  while (!j || j.kind !== 'passenger' || j.to !== 'busan') { s.jobs = []; j = spawnJob(s, 'seoul') }
  expect(j.baseReward).toBe(Math.round(20 + 0.25 * 325.3))
})
test('승객 일감을 객차 없는 기차에 실으면 noFreeCar', () => {
  const s = ready()
  s.trains[0].cars = [{ kind: 'cargo' }]
  const j = addJob(s, {})
  expect(loadJob(s, 1, j.id, 0)).toEqual({ ok: false, reason: 'noFreeCar' })
})
test('화물차 1량에 화물 2개는 못 싣는다', () => {
  const s = ready()
  const a = addJob(s, { kind: 'cargo' }), b = addJob(s, { kind: 'crate', crateTier: 'common' })
  expect(loadJob(s, 1, a.id, 0)).toEqual({ ok: true })
  expect(loadJob(s, 1, b.id, 0)).toEqual({ ok: false, reason: 'noFreeCar' })
})
test('다른 역의 일감이나 달리는 기차에는 실을 수 없다', () => {
  const s = ready()
  const j = addJob(s, { at: { station: 'busan' } })
  expect(loadJob(s, 1, j.id, 0)).toEqual({ ok: false, reason: 'jobNotHere' })
  const k = addJob(s, {})
  sendTrain(s, 1, 'busan', 0)
  expect(loadJob(s, 1, k.id, 0)).toEqual({ ok: false, reason: 'trainMoving' })
})
test('목적지에서 내리면 보상 지급, 일감 삭제, 통계 증가', () => {
  const s = ready()
  const j = addJob(s, {})
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'busan', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(unloadJob(s, 1, j.id, 20 * 60_000)).toEqual({ ok: true })
  expect(s.coins).toBe(1100)
  expect(s.jobs).toHaveLength(0)
  expect(s.missions.stats.delivered).toBe(1)
  expect(s.missions.stats.coinsEarned).toBe(100)
  expect(s.missions.stats.deliveredTo.busan).toBe(1)
})
test('기차 2대가 나르면 ×1.25, 4대가 나르면 ×1.5(상한)', () => {
  const s = ready()
  expect(jobReward(s, addJob(s, { carriers: [1, 2] }))).toBe(125)
  expect(jobReward(s, addJob(s, { carriers: [1, 2, 3, 4] }))).toBe(150)
})
test('부산에 음식점이 있으면 부산 도착 승객 ×1.3, 서울에 편의점이 있으면 서울 출발 ×1.2', () => {
  const s = ready()
  s.stations.busan.facilities.push('restaurant')
  expect(jobReward(s, addJob(s, { carriers: [1] }))).toBe(130)
  expect(jobReward(s, addJob(s, { kind: 'cargo', carriers: [1] }))).toBe(100)
  s.stations.seoul.facilities.push('store')
  expect(jobReward(s, addJob(s, { carriers: [1] }))).toBe(156)
})
test('목적지가 아닌 내 역에 내리면 환승으로 남는다', () => {
  const s = ready()
  const j = addJob(s, { to: 'busan' })
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'daegu', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(unloadJob(s, 1, j.id, 20 * 60_000)).toEqual({ ok: true })
  expect(j.at).toEqual({ station: 'daegu' })
  expect(j.carriers).toEqual([1])
})
test('적재 칸이 꽉 찬 역에 환승으로 내리면 storageFull', () => {
  const s = ready()
  for (let i = 0; i < storageCapacity(s, 'daegu'); i++) addJob(s, { from: 'daegu', at: { station: 'daegu' } })
  const j = addJob(s, {})
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'daegu', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(unloadJob(s, 1, j.id, 20 * 60_000)).toEqual({ ok: false, reason: 'storageFull' })
})
test('사지 않은 역에서는 내릴 수 없다(stationNotOwned)', () => {
  const s = ready()
  const j = addJob(s, {})
  loadJob(s, 1, j.id, 0)
  s.trains[0].at = 'daejeon'
  expect(unloadJob(s, 1, j.id, 0)).toEqual({ ok: false, reason: 'stationNotOwned' })
})
test('상자 일감 배달 → inventory.crates에 해당 등급 +1, 코인 변화 없음', () => {
  const s = ready()
  const j = addJob(s, { kind: 'crate', crateTier: 'rare', baseReward: 0 })
  loadJob(s, 1, j.id, 0)
  s.trains[0].at = 'busan'
  expect(unloadJob(s, 1, j.id, 0)).toEqual({ ok: true })
  expect(s.inventory.crates.rare).toBe(1)
  expect(s.coins).toBe(1000)
})
test('여러 기차를 거친 배달은 환승 통계에 들어간다', () => {
  const s = ready()
  const j = addJob(s, { carriers: [2] })
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'busan', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  unloadJob(s, 1, j.id, 20 * 60_000)
  expect(s.missions.stats.transfersDelivered).toBe(1)
  expect(s.coins).toBe(1125)
})
test('제자리에서 싣고 내리기만 해서는 환승 보너스가 붙지 않는다(출발해야 나른 것으로 친다)', () => {
  const s = ready()
  s.trains.push({ ...structuredClone(s.trains[0]), id: 2, route: [] })
  const j = addJob(s, {})
  expect(loadJob(s, 1, j.id, 0)).toEqual({ ok: true })
  expect(unloadJob(s, 1, j.id, 0)).toEqual({ ok: true })
  expect(loadJob(s, 2, j.id, 0)).toEqual({ ok: true })
  expect(j.carriers).toEqual([])
  expect(unloadJob(s, 2, j.id, 0)).toEqual({ ok: true })
  expect(loadJob(s, 1, j.id, 0)).toEqual({ ok: true })
  sendTrain(s, 1, 'busan', 0)
  expect(j.carriers).toEqual([1])
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  unloadJob(s, 1, j.id, 20 * 60_000)
  expect(s.coins).toBe(1100)
  expect(s.missions.stats.transfersDelivered).toBe(0)
})
