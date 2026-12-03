import { octiPoints, pointAlong, angleAlong, distToPolyline, polylineLength } from '../src/render/lines'

const slopes = (pts: { x: number; y: number }[]) =>
  pts.slice(1).map((p, i) => {
    const dx = p.x - pts[i].x, dy = p.y - pts[i].y
    return dx === 0 ? 'v' : Math.abs(dy / dx)
  })

test('꺾인 선의 모든 조각은 기울기 절댓값 0, 1 또는 세로', () => {
  for (const [bx, by] of [[100, 30], [30, 100], [-80, 20], [50, -50], [0, 70], [90, 0], [-40, -130]]) {
    const pts = octiPoints(0, 0, bx, by)
    expect(pts[0]).toEqual({ x: 0, y: 0 })
    expect(pts[pts.length - 1]).toEqual({ x: bx, y: by })
    for (const s of slopes(pts)) expect([0, 1, 'v']).toContain(s)
  }
})
test('이미 가로·세로·45도면 꺾지 않는다', () => {
  expect(octiPoints(0, 0, 50, 50)).toHaveLength(2)
  expect(octiPoints(0, 0, 50, 0)).toHaveLength(2)
  expect(octiPoints(0, 0, 0, -50)).toHaveLength(2)
  expect(octiPoints(0, 0, 100, 30)).toHaveLength(3)
})
test('pointAlong: 시작, 끝, 길이 비율', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  expect(polylineLength(pts)).toBe(20)
  expect(pointAlong(pts, 0)).toEqual({ x: 0, y: 0 })
  expect(pointAlong(pts, 1)).toEqual({ x: 10, y: 10 })
  expect(pointAlong(pts, 0.75)).toEqual({ x: 10, y: 5 })
})
test('distToPolyline은 가장 가까운 조각까지 거리', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  expect(distToPolyline(12, 5, pts)).toBe(2)
  expect(distToPolyline(5, 3, pts)).toBe(3)
})

import { octiPoints as octi2, chooseBends, segmentPoints, stationXY } from '../src/render/lines'

test('octiPoints: 곧게 먼저 가는 방식도 기울기 0·1·세로만', () => {
  const pts = octi2(0, 0, 100, 30, false)
  expect(pts).toEqual([{ x: 0, y: 0 }, { x: 70, y: 0 }, { x: 100, y: 30 }])
})
test('chooseBends: 땅 위를 더 많이 지나가는 꺾임을 고른다', () => {
  const a = stationXY('pyongyang'), b = stationXY('sinuiju')
  const diag = octi2(a.x, a.y, b.x, b.y, true)
  const bend = diag[1]
  // 45도 먼저 가는 쪽의 꺾임점 근처만 바다라고 가정
  chooseBends(p => Math.hypot(p.x - bend.x, p.y - bend.y) > 3)
  expect(segmentPoints('pyongyang-sinuiju')).toEqual(octi2(a.x, a.y, b.x, b.y, false))
  chooseBends(() => true)
  expect(segmentPoints('pyongyang-sinuiju')).toEqual(diag)
})

test('angleAlong: 꺾인 선의 각 부분에서 진행 방향', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  expect(angleAlong(pts, 0.25)).toBeCloseTo(0)
  expect(angleAlong(pts, 0.75)).toBeCloseTo(Math.PI / 2)
})

test('원산–청진은 지나갈 점을 따라 해안 쪽으로 돌아간다', () => {
  const pts = segmentPoints('wonsan-chongjin')
  expect(pts.length).toBeGreaterThan(3)
  expect(pts[0]).toEqual(stationXY('wonsan'))
  expect(pts[pts.length - 1]).toEqual(stationXY('chongjin'))
  expect(segmentPoints('wonsan-chongjin', 'chongjin')[0]).toEqual(stationXY('chongjin'))
})
