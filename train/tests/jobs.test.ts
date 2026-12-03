import { korea } from './helpers'
import { newGame } from '../src/core/state'
import { setRoute, sendTrain, arriveIfDue, fastArrive } from '../src/core/trains'
import { spawnJob, loadJob, unloadJob, storageCapacity, jobsAt, jobReward } from '../src/core/jobs'
import type { GameState, Job } from '../src/core/types'

function ready() {
  const s = korea(0, 1)
  setRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], 0)
  return s
}
function addJob(s: GameState, j: Partial<Job>): Job {
  const job: Job = { id: s.nextJobId++, kind: 'passenger', from: 'seoul', to: 'busan', baseReward: 100, transfer: false, at: { station: 'seoul' }, ...j }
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
test('목적지에 도착하면 따로 내리지 않아도 보상 지급, 일감 삭제, 통계 증가', () => {
  const s = ready()
  const j = addJob(s, {})
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'busan', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(s.coins).toBe(1100)
  expect(s.jobs).toHaveLength(0)
  expect(s.missions.stats.delivered).toBe(1)
  expect(s.missions.stats.coinsEarned).toBe(100)
  expect(s.missions.stats.deliveredTo.busan).toBe(1)
})
test('부산에 음식점이 있으면 부산 도착 승객 ×1.3, 서울에 편의점이 있으면 서울 출발 ×1.2', () => {
  const s = ready()
  s.stations.busan.facilities.push('restaurant')
  expect(jobReward(s, addJob(s, {}))).toBe(130)
  expect(jobReward(s, addJob(s, { kind: 'cargo' }))).toBe(100)
  s.stations.seoul.facilities.push('store')
  expect(jobReward(s, addJob(s, {}))).toBe(156)
})
test('목적지가 아닌 내 역에 내리면 환승으로 남는다', () => {
  const s = ready()
  const j = addJob(s, { to: 'busan' })
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'daegu', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(unloadJob(s, 1, j.id, 20 * 60_000)).toEqual({ ok: true })
  expect(j.at).toEqual({ station: 'daegu' })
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

function spawnTo(s: GameState, from: string, to: string, kind: 'passenger' | 'cargo' = 'passenger'): Job {
  for (;;) {
    const j = spawnJob(s, from)!
    if (j.to === to && j.kind === kind) return j
    s.jobs = s.jobs.filter(x => x !== j)
  }
}
test('한 기차의 노선으로 갈 수 있는 목적지면 환승 일감이 아니다(보상 그대로)', () => {
  const s = ready() // 기차 1의 노선: 서울–대전–대구–부산
  const j = spawnTo(s, 'seoul', 'busan')
  expect(j.transfer).toBe(false)
  expect(jobReward(s, j)).toBe(j.baseReward)
})
test('생길 때 어느 기차 노선 하나로도 갈 수 없는 목적지면 환승 일감이고 보상 ×1.5', () => {
  const s = ready()
  s.stations.gwangju = { level: 1, facilities: [] }
  const j = spawnTo(s, 'busan', 'gwangju')
  expect(j.transfer).toBe(true)
  expect(jobReward(s, j)).toBe(Math.round(j.baseReward * 1.5))
})
test('환승 여부와 보상은 생길 때 정해지고, 나중에 노선을 바꿔도 그대로다', () => {
  const s = ready()
  s.stations.gwangju = { level: 1, facilities: [] }
  const j = spawnTo(s, 'busan', 'gwangju')
  const reward = jobReward(s, j)
  s.trains[0].route = ['daejeon-gwangju', 'seoul-daejeon', 'daejeon-daegu', 'daegu-busan']
  expect(j.transfer).toBe(true)
  expect(jobReward(s, j)).toBe(reward)
})
test('중간 역에 내렸다가 다시 실어 배달해도 보상은 생길 때 정한 그대로', () => {
  const s = ready()
  const j = addJob(s, { baseReward: 100 })
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'daegu', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  unloadJob(s, 1, j.id, 20 * 60_000)
  loadJob(s, 1, j.id, 20 * 60_000)
  sendTrain(s, 1, 'busan', 20 * 60_000)
  arriveIfDue(s, s.trains[0], 40 * 60_000)
  unloadJob(s, 1, j.id, 40 * 60_000)
  expect(s.coins).toBe(1100)
  expect(s.missions.stats.transfersDelivered).toBe(0)
})
test('환승 일감을 배달하면 환승 통계에 들어간다', () => {
  const s = ready()
  const j = addJob(s, { baseReward: 100, transfer: true })
  loadJob(s, 1, j.id, 0)
  s.trains[0].at = 'busan'
  unloadJob(s, 1, j.id, 0)
  expect(s.coins).toBe(1150)
  expect(s.missions.stats.transfersDelivered).toBe(1)
})

test('부산으로 가는 길에 대구를 지나는 순간 대구행 일감 보상을 받는다', () => {
  const s = ready()
  const toDaegu = addJob(s, { to: 'daegu', baseReward: 50 })
  const toBusan = addJob(s, { to: 'busan', baseReward: 100 })
  loadJob(s, 1, toDaegu.id, 0)
  loadJob(s, 1, toBusan.id, 0)
  sendTrain(s, 1, 'busan', 0)
  const t = s.trains[0]
  const { departAt, arriveAt, km } = t.trip!
  const daeguAt = departAt + ((km - 88.0) / km) * (arriveAt - departAt) // 대구–부산이 약 88km
  arriveIfDue(s, t, daeguAt - 60_000)
  expect(s.coins).toBe(1000) // 아직 대구 전
  arriveIfDue(s, t, daeguAt + 60_000)
  expect(s.coins).toBe(1050) // 대구를 지나며 배달
  expect(s.jobs.map(j => j.id)).toEqual([toBusan.id])
  expect(t.trip).not.toBeNull() // 기차는 계속 부산으로
  arriveIfDue(s, t, arriveAt)
  expect(s.coins).toBe(1150)
  expect(s.jobs).toHaveLength(0)
})
test('빨리 도착시켜도 지나간 역과 목적지의 일감은 배달된다', () => {
  const s = ready()
  s.tickets = 100
  const toDaegu = addJob(s, { to: 'daegu', baseReward: 50 })
  loadJob(s, 1, toDaegu.id, 0)
  sendTrain(s, 1, 'busan', 0)
  expect(fastArrive(s, 1, 60_000)).toEqual({ ok: true })
  expect(s.coins).toBe(1050)
})
test('지나가지 않는 역으로 가는 일감은 그대로 실려 있다', () => {
  const s = ready()
  s.stations.gwangju = { level: 1, facilities: [] }
  const j = addJob(s, { to: 'gwangju' })
  loadJob(s, 1, j.id, 0)
  sendTrain(s, 1, 'busan', 0)
  arriveIfDue(s, s.trains[0], 20 * 60_000)
  expect(j.at).toEqual({ train: 1 })
})
test('노선이 하나도 없을 때 생긴 일감은 환승 일감이 아니다', () => {
  const s = korea(0, 1) // 기차 1은 노선 없음
  const j = spawnTo(s, 'seoul', 'daegu')
  expect(j.transfer).toBe(false)
})
test('출발역을 지나는 노선이 없으면 환승 일감이 아니다(아직 판단할 노선이 없음)', () => {
  const s = ready() // 노선: 서울–대전–대구–부산
  s.stations.gwangju = { level: 1, facilities: [] }
  const j = spawnTo(s, 'gwangju', 'busan')
  expect(j.transfer).toBe(false)
})
