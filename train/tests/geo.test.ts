import { distanceKm, project } from '../src/core/geo'

test('서울-부산 직선 거리 약 325km', () => {
  expect(distanceKm({ lat: 37.57, lon: 126.98 }, { lat: 35.18, lon: 129.08 })).toBeCloseTo(325, -1)
})
test('투영: 25°W가 왼쪽 끝, 155°E가 가운데', () => {
  expect(project(0, -25).x).toBe(0)
  expect(project(0, 155).x).toBe(1800)
  expect(project(90, 0).y).toBe(0)
})
test('180°를 넘어도 이어진다', () => {
  expect(project(0, -170).x).toBeGreaterThan(project(0, 170).x)
})
