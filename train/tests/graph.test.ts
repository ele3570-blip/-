import { korea } from './helpers'
import { newGame } from '../src/core/state'
import { pathInRoute, validateRoute, segmentBetween, trackUsage } from '../src/core/graph'

test('서울→대구 경로는 대전을 지나간다(대전을 사지 않았어도)', () => {
  expect(pathInRoute(['seoul-daejeon', 'daejeon-daegu'], 'seoul', 'daegu')!.path).toEqual(['seoul', 'daejeon', 'daegu'])
})
test('경로 거리는 구간 거리의 합', () => {
  const r = pathInRoute(['seoul-daejeon', 'daejeon-daegu', 'daegu-busan'], 'busan', 'seoul')!
  expect(r.path).toEqual(['busan', 'daegu', 'daejeon', 'seoul'])
  expect(r.km).toBeGreaterThan(330)
  expect(r.km).toBeLessThan(370)
})
test('노선 밖 목적지는 null', () => {
  expect(pathInRoute(['seoul-daejeon'], 'seoul', 'busan')).toBeNull()
})
test('segmentBetween은 방향과 상관없이 찾는다', () => {
  expect(segmentBetween('daejeon', 'seoul')!.id).toBe('seoul-daejeon')
  expect(segmentBetween('seoul', 'busan')).toBeUndefined()
})
test('끊긴 노선은 routeNotConnected', () => {
  const s = korea(0, 1)
  expect(validateRoute(s, 1, ['seoul-daejeon', 'daegu-busan'])).toEqual({ ok: false, reason: 'routeNotConnected' })
})
test('빈 노선은 routeEmpty', () => {
  const s = korea(0, 1)
  expect(validateRoute(s, 1, [])).toEqual({ ok: false, reason: 'routeEmpty' })
})
test('기차가 선 역을 포함하지 않으면 routeMissingCurrentStation', () => {
  const s = korea(0, 1)
  expect(validateRoute(s, 1, ['daegu-busan'])).toEqual({ ok: false, reason: 'routeMissingCurrentStation' })
})
test('단선 구간에 이미 다른 기차가 있으면 trackFull, 복선으로 올리면 통과', () => {
  const s = korea(0, 1)
  s.trains.push({ ...structuredClone(s.trains[0]), id: 2, route: ['seoul-daejeon'] })
  expect(trackUsage(s, 'seoul-daejeon')).toBe(1)
  expect(validateRoute(s, 1, ['seoul-daejeon'])).toEqual({ ok: false, reason: 'trackFull' })
  s.tracks['seoul-daejeon'] = 2
  expect(validateRoute(s, 1, ['seoul-daejeon'])).toEqual({ ok: true })
})
test('자기 자신의 기존 노선은 자리 계산에서 빠진다', () => {
  const s = korea(0, 1)
  s.trains[0].route = ['seoul-daejeon']
  expect(validateRoute(s, 1, ['seoul-daejeon', 'daejeon-daegu'])).toEqual({ ok: true })
})
test('사업권 없는 지역이 끝에 걸린 구간은 segmentLocked', () => {
  const s = korea(0, 1)
  s.regions = []
  expect(validateRoute(s, 1, ['seoul-daejeon'])).toEqual({ ok: false, reason: 'segmentLocked' })
})

test('같은 구간을 두 번 넣으면 routeDuplicate', () => {
  const s = korea(0, 1)
  expect(validateRoute(s, 1, ['seoul-daejeon', 'seoul-daejeon'])).toEqual({ ok: false, reason: 'routeDuplicate' })
})

test('선로가 없는 구간은 노선에 넣을 수 없다(noTrack)', () => {
  const s = korea(0, 1)
  expect(validateRoute(s, 1, ['seoul-wonsan'])).toEqual({ ok: false, reason: 'noTrack' })
  s.tracks['seoul-wonsan'] = 1
  expect(validateRoute(s, 1, ['seoul-wonsan'])).toEqual({ ok: true })
})
