import { newGame, serialize, deserialize } from '../src/core/state'
import { SEGMENTS } from '../src/core/data'

test('새 게임: 서울·대구·부산, 코인 1000, 티켓 5, 증기 1대(객차2 화물1)', () => {
  const s = newGame(0, 1)
  expect(Object.keys(s.stations).sort()).toEqual(['busan', 'daegu', 'seoul'])
  expect(s.coins).toBe(1000)
  expect(s.tickets).toBe(5)
  expect(s.trains).toHaveLength(1)
  const t = s.trains[0]
  expect(t.type).toBe('steam')
  expect(t.at).toBe('seoul')
  expect(t.cars.map(c => c.kind)).toEqual(['passenger', 'passenger', 'cargo'])
  expect(t.trip).toBeNull()
})
test('새 게임: 서울–대전–대구–부산만 선로 1, 나머지는 0, 동아시아 사업권만', () => {
  const s = newGame(0, 1)
  const start = ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan']
  for (const seg of SEGMENTS) expect(s.tracks[seg.id]).toBe(start.includes(seg.id) ? 1 : 0)
  expect(s.regions).toEqual(['eastasia'])
})
test('serialize → deserialize 하면 같은 상태', () => {
  const s = newGame(1234, 7)
  expect(deserialize(serialize(s), 9999)).toEqual(s)
})
test('deserialize(null) / 깨진 JSON / version 2 → 새 게임, 예외 없음', () => {
  for (const bad of [null, '{oops', JSON.stringify({ version: 2 }), '42', 'null']) {
    const s = deserialize(bad, 500)
    expect(s.version).toBe(1)
    expect(s.coins).toBe(1000)
    expect(s.lastTick).toBe(500)
  }
})

import { advance } from '../src/core/advance'
test('겉모양만 맞고 속이 깨진 저장(역·미션 없음)도 새 게임으로, advance가 멈추지 않는다', () => {
  const broken = [
    JSON.stringify({ version: 1, trains: [] }),
    JSON.stringify({ ...newGame(0, 1), missions: undefined }),
    JSON.stringify({ ...newGame(0, 1), stations: { nowhere: { level: 1, facilities: [] } } }),
    JSON.stringify({ ...newGame(0, 1), inventory: { parts: {} } }),
  ]
  for (const str of broken) {
    const s = deserialize(str, 1000)
    expect(s.coins).toBe(1000)
    expect(() => advance(s, 2000)).not.toThrow()
  }
})

test('없어진 역·구간이 든 예전 저장도 이어서 할 수 있다', () => {
  const s = newGame(0, 1) as unknown as Record<string, any>
  s.coins = 100
  s.stations.gangneung = { level: 1, facilities: [] }
  s.tracks['seoul-gangneung'] = 2
  delete s.tracks['seoul-wonsan']
  s.trains[0].route = ['seoul-gangneung', 'seoul-daejeon']
  s.trains.push({ ...s.trains[0], id: 2, at: 'gangneung', route: [] })
  s.jobs.push({ id: 99, kind: 'passenger', from: 'gangneung', to: 'seoul', baseReward: 10, transfer: false, at: { station: 'gangneung' } })
  s.jobs.push({ id: 98, kind: 'passenger', from: 'seoul', to: 'busan', baseReward: 10, transfer: false, at: { station: 'seoul' } })
  const g = deserialize(JSON.stringify(s), 0)
  expect(g.coins).toBe(600) // 없어진 역 값 500을 돌려준다
  expect('gangneung' in g.stations).toBe(false)
  expect('seoul-gangneung' in g.tracks).toBe(false)
  expect(g.tracks['seoul-wonsan']).toBe(0) // 새로 생긴 구간은 선로 없이 시작
  expect(g.trains[0].route).toEqual([])
  expect(g.trains[1].at).toBe('seoul')
  expect(g.jobs.map(j => j.id)).toEqual([98])
})

test('예전 저장: 노선 없이 생겨 환승으로 잘못 붙은 일감은 한 번 고쳐진다', () => {
  const s = newGame(0, 1) as unknown as Record<string, any>
  delete s.jobRule
  s.jobs.push({ id: 1, kind: 'passenger', from: 'seoul', to: 'daegu', baseReward: 10, transfer: true, at: { station: 'seoul' } })
  const g = deserialize(JSON.stringify(s), 0)
  expect(g.jobs[0].transfer).toBe(false)
  expect(g.jobRule).toBe(3)
})
test('규칙 2 저장: 지금 노선으로 한 번에 갈 수 있는 환승 표시 일감은 고쳐지고, 정말 환승인 것은 남는다', () => {
  const s = newGame(0, 1) as unknown as Record<string, any>
  s.jobRule = 2
  s.trains[0].route = ['seoul-daejeon', 'daejeon-daegu']
  s.stations.gwangju = { level: 1, facilities: [] }
  s.jobs.push({ id: 1, kind: 'passenger', from: 'daegu', to: 'seoul', baseReward: 10, transfer: true, at: { station: 'daegu' } })
  s.jobs.push({ id: 2, kind: 'passenger', from: 'daegu', to: 'gwangju', baseReward: 10, transfer: true, at: { station: 'daegu' } })
  const g = deserialize(JSON.stringify(s), 0)
  expect(g.jobs.map(j => j.transfer)).toEqual([false, true])
})
