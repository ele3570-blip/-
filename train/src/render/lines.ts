import { SEGMENTS, segment, station, type StationId } from '../core/data'
import { project } from '../core/geo'

export interface Pt { x: number; y: number }

/**
 * 두 점을 가로·세로·45도 조각으로만 잇는다(노선도처럼).
 * diagFirst면 45도로 먼저 간 뒤 곧게, 아니면 곧게 먼저 간 뒤 45도로 간다.
 */
export function octiPoints(ax: number, ay: number, bx: number, by: number, diagFirst = true): Pt[] {
  const dx = bx - ax, dy = by - ay
  if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) return [{ x: ax, y: ay }, { x: bx, y: by }]
  const d = Math.min(Math.abs(dx), Math.abs(dy))
  const bend = diagFirst
    ? { x: ax + Math.sign(dx) * d, y: ay + Math.sign(dy) * d }
    : { x: bx - Math.sign(dx) * d, y: by - Math.sign(dy) * d }
  return [{ x: ax, y: ay }, bend, { x: bx, y: by }]
}

export function polylineLength(pts: Pt[]): number {
  let len = 0
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return len
}

export function pointAlong(pts: Pt[], frac: number): Pt {
  let left = Math.min(1, Math.max(0, frac)) * polylineLength(pts)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (left <= len && len > 0) return { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len }
    left -= len
  }
  return { ...pts[pts.length - 1] }
}

/** 꺾인 선에서 frac 위치의 진행 방향(라디안). */
export function angleAlong(pts: Pt[], frac: number): number {
  let left = Math.min(1, Math.max(0, frac)) * polylineLength(pts)
  let last = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len > 0) last = Math.atan2(b.y - a.y, b.x - a.x)
    if (left <= len && len > 0) return last
    left -= len
  }
  return last
}

function distToPiece(px: number, py: number, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy))
}

export function distToPolyline(px: number, py: number, pts: Pt[]): number {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) best = Math.min(best, distToPiece(px, py, pts[i - 1], pts[i]))
  return best
}

export function stationXY(id: StationId): Pt {
  const s = station(id)
  return project(s.lat, s.lon)
}

const diagFirstBySegment = new Map<string, boolean>()

/** 바다 구간이 아닌 구간마다, 두 가지 꺾임 중 땅 위를 더 많이 지나가는 쪽을 고른다. */
export function chooseBends(isLand: (p: Pt) => boolean): void {
  const landShare = (pts: Pt[]) => {
    const n = 40
    let on = 0
    for (let i = 0; i <= n; i++) if (isLand(pointAlong(pts, i / n))) on++
    return on
  }
  for (const seg of SEGMENTS) {
    if (seg.sea) continue
    const a = stationXY(seg.a), b = stationXY(seg.b)
    const diag = landShare(octiPoints(a.x, a.y, b.x, b.y, true))
    const straight = landShare(octiPoints(a.x, a.y, b.x, b.y, false))
    diagFirstBySegment.set(seg.id, diag >= straight)
  }
}

/** 구간의 꺾인 선. from을 주면 그 역에서 시작하는 방향으로 돌려준다. 방향과 상관없이 모양은 같다. */
export function segmentPoints(segId: string, from?: StationId): Pt[] {
  const seg = segment(segId)
  const a = stationXY(seg.a), b = stationXY(seg.b)
  const pts = octiPoints(a.x, a.y, b.x, b.y, diagFirstBySegment.get(segId) ?? true)
  return from === seg.b ? [...pts].reverse() : pts
}
