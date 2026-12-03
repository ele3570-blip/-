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

/**
 * 두 역 사이를 곧게 이으면 바다로 나가는 구간은 지나갈 점(위도, 경도)을 정해 해안을 따라가게 한다.
 * 점은 구간 id의 앞 역에서 뒤 역 순서로 적는다.
 */
const VIA: Record<string, [number, number][]> = {
  'wonsan-chongjin': [[39.7, 127.3], [40.4, 128.0], [41.1, 129.2]],
}

function anchors(segId: string): Pt[] {
  const seg = segment(segId)
  return [stationXY(seg.a), ...(VIA[segId] ?? []).map(([lat, lon]) => project(lat, lon)), stationXY(seg.b)]
}

/** 점들을 차례로 octiPoints로 잇는다. diagFirst(i)는 i번째 조각의 꺾는 방향. */
function joinPieces(pts: Pt[], diagFirst: (i: number) => boolean): Pt[] {
  const out: Pt[] = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    out.push(...octiPoints(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, diagFirst(i - 1)).slice(1))
  }
  return out
}

const shapeBySegment = new Map<string, Pt[]>()

/** 바다 구간이 아닌 구간마다, 조각별로 두 가지 꺾임 중 땅 위를 더 많이 지나가는 쪽을 고른다. */
export function chooseBends(isLand: (p: Pt) => boolean): void {
  const landShare = (pts: Pt[]) => {
    const n = 40
    let on = 0
    for (let i = 0; i <= n; i++) if (isLand(pointAlong(pts, i / n))) on++
    return on
  }
  for (const seg of SEGMENTS) {
    if (seg.sea) continue
    const pts = anchors(seg.id)
    const pick = pts.slice(1).map((q, i) => {
      const p = pts[i]
      return landShare(octiPoints(p.x, p.y, q.x, q.y, true)) >= landShare(octiPoints(p.x, p.y, q.x, q.y, false))
    })
    shapeBySegment.set(seg.id, joinPieces(pts, i => pick[i]))
  }
}

/** 구간의 꺾인 선. from을 주면 그 역에서 시작하는 방향으로 돌려준다. 방향과 상관없이 모양은 같다. */
export function segmentPoints(segId: string, from?: StationId): Pt[] {
  const seg = segment(segId)
  const pts = shapeBySegment.get(segId) ?? joinPieces(anchors(segId), () => true)
  return from === seg.b ? [...pts].reverse() : pts
}
