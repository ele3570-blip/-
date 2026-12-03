import { SEGMENTS, segment, segmentKm, station, type SegmentDef, type StationId } from './data'
import { fail, OK, type GameState, type Result } from './types'

export function segmentBetween(a: StationId, b: StationId): SegmentDef | undefined {
  return SEGMENTS.find(s => (s.a === a && s.b === b) || (s.a === b && s.b === a))
}

/** 국경 규칙: 구간 양 끝 역의 사업권이 모두 있어야 쓸 수 있다. */
export function segmentUsable(s: GameState, segId: string): boolean {
  const seg = segment(segId)
  return s.regions.includes(station(seg.a).region) && s.regions.includes(station(seg.b).region)
}

export function trackUsage(s: GameState, segId: string, exceptTrainId?: number): number {
  return s.trains.filter(t => t.id !== exceptTrainId && t.route.includes(segId)).length
}

export function routeStations(route: string[]): Set<StationId> {
  const set = new Set<StationId>()
  for (const id of route) { const seg = segment(id); set.add(seg.a); set.add(seg.b) }
  return set
}

function isConnected(route: string[]): boolean {
  const segs = route.map(segment)
  const seen = new Set([segs[0].a])
  let grew = true
  while (grew) {
    grew = false
    for (const seg of segs) {
      if (seen.has(seg.a) !== seen.has(seg.b)) { seen.add(seg.a); seen.add(seg.b); grew = true }
    }
  }
  return segs.every(seg => seen.has(seg.a))
}

export function validateRoute(s: GameState, trainId: number, route: string[]): Result {
  const train = s.trains.find(t => t.id === trainId)
  if (!train) return fail('noTrain')
  if (route.length === 0) return fail('routeEmpty')
  if (new Set(route).size !== route.length) return fail('routeDuplicate')
  if (!isConnected(route)) return fail('routeNotConnected')
  if (!routeStations(route).has(train.at)) return fail('routeMissingCurrentStation')
  for (const id of route) if (!segmentUsable(s, id)) return fail('segmentLocked')
  for (const id of route) if (!(s.tracks[id] > 0)) return fail('noTrack')
  for (const id of route) if (trackUsage(s, id, trainId) >= s.tracks[id]) return fail('trackFull')
  return OK
}

/** 노선 구간만 써서 거리 최단 경로(다익스트라). 사지 않은 역도 지나간다. */
export function pathInRoute(route: string[], from: StationId, to: StationId): { path: StationId[]; km: number } | null {
  const adj = new Map<StationId, { to: StationId; km: number }[]>()
  for (const id of route) {
    const seg = segment(id)
    const km = segmentKm(seg)
    if (!adj.has(seg.a)) adj.set(seg.a, [])
    if (!adj.has(seg.b)) adj.set(seg.b, [])
    adj.get(seg.a)!.push({ to: seg.b, km })
    adj.get(seg.b)!.push({ to: seg.a, km })
  }
  if (!adj.has(from) || !adj.has(to) || from === to) return null
  const dist = new Map<StationId, number>([[from, 0]])
  const prev = new Map<StationId, StationId>()
  const done = new Set<StationId>()
  while (true) {
    let cur: StationId | undefined
    for (const [id, d] of dist) if (!done.has(id) && (cur === undefined || d < dist.get(cur)!)) cur = id
    if (cur === undefined) return null
    if (cur === to) break
    done.add(cur)
    for (const e of adj.get(cur)!) {
      const nd = dist.get(cur)! + e.km
      if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, cur) }
    }
  }
  const path = [to]
  while (path[0] !== from) path.unshift(prev.get(path[0])!)
  return { path, km: dist.get(to)! }
}

/** 노선 안에서 st와 구간 하나로 바로 이어진 역들. */
export function neighborsInRoute(route: string[], st: StationId): StationId[] {
  const out: StationId[] = []
  for (const id of route) {
    const seg = segment(id)
    if (seg.a === st) out.push(seg.b)
    else if (seg.b === st) out.push(seg.a)
  }
  return out
}
