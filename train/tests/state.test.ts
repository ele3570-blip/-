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
test('새 게임: 모든 구간 tracks=1, 동아시아 사업권만', () => {
  const s = newGame(0, 1)
  for (const seg of SEGMENTS) expect(s.tracks[seg.id]).toBe(1)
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
