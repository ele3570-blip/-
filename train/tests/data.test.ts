import { STATIONS, SEGMENTS, REGIONS, station } from '../src/core/data'

test('역 28개, 구간 28개, 사업권 10개', () => {
  expect(STATIONS).toHaveLength(28)
  expect(SEGMENTS).toHaveLength(28)
  expect(REGIONS).toHaveLength(10)
})
test('모든 구간의 양 끝이 있는 역이다', () => {
  for (const s of SEGMENTS) {
    expect(station(s.a)).toBeDefined()
    expect(station(s.b)).toBeDefined()
    expect(s.id).toBe(`${s.a}-${s.b}`)
  }
})
test('모든 역이 서로 이어져 있다(하나의 연결 그래프)', () => {
  const seen = new Set(['seoul'])
  const queue = ['seoul']
  while (queue.length) {
    const cur = queue.shift()!
    for (const s of SEGMENTS) {
      const other = s.a === cur ? s.b : s.b === cur ? s.a : null
      if (other && !seen.has(other)) { seen.add(other); queue.push(other) }
    }
  }
  expect(seen.size).toBe(28)
})
test('점선으로 그리는 바다 구간은 광주-제주뿐(부산-후쿠오카는 해저터널로 실선)', () => {
  expect(SEGMENTS.filter(s => s.sea).map(s => s.id).sort()).toEqual(['gwangju-jeju'])
})
test('동아시아만 available=true', () => {
  expect(REGIONS.filter(r => r.available).map(r => r.id)).toEqual(['eastasia'])
})
test('역 id는 모두 다르다', () => {
  expect(new Set(STATIONS.map(s => s.id)).size).toBe(STATIONS.length)
})
