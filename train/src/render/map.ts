import { Container, Graphics, Text } from 'pixi.js'
import { feature, mesh } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import land from 'world-atlas/land-50m.json'
import countries from 'world-atlas/countries-50m.json'
import { SEGMENTS, STATIONS, type StationId } from '../core/data'
import { MAP_HEIGHT, MAP_WIDTH, project } from '../core/geo'
import { jobsAt } from '../core/jobs'
import { neighborsInRoute, segmentBetween } from '../core/graph'
import { routeColor } from '../core/trains'
import type { GameState } from '../core/types'
import { chooseBends, distToPolyline, segmentPoints, stationXY, type Pt } from './lines'

export type Selection = {
  station?: StationId; segment?: string; train?: number; editRouteOf?: number; draftRoute?: string[]
  /** 목적지 찍기 중 고른 역 순서(맨 앞은 기차가 선 역) */
  pickPath?: StationId[]; pickDestFor?: number
}
export type Pick = { kind: 'station'; id: StationId } | { kind: 'segment'; id: string } | null

const COLORS = {
  sea: 0xcfe3f2, land: 0xf3efe6, coast: 0xc9c2b2, border: 0x8c7f68, track: 0x5b6472, trackSea: 0x4a90c2,
  route: 0xe0703a, draft: 0x1f2a3c, owned: 0x2b3a55, unowned: 0xffffff, select: 0xe0703a, label: 0x2b3a55,
}

/** 육지를 한 번 그린다. 지도 끝(25°W)을 넘는 다각형은 이어 붙인 뒤 양쪽에 한 번씩 그린다. */
function drawLand(g: Graphics): number[][] {
  const rings: number[][] = []
  g.rect(0, 0, MAP_WIDTH, MAP_HEIGHT).fill(COLORS.sea)
  const topo = land as unknown as Topology<{ land: GeometryCollection }>
  const fc = feature(topo, topo.objects.land) as GeoJSON.FeatureCollection | GeoJSON.Feature
  const features = 'features' in fc ? fc.features : [fc]
  for (const f of features) {
    const geom = f.geometry
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : []
    for (const poly of polys) {
      const ring = poly[0]
      const pts: number[] = []
      let prevX: number | null = null
      for (const [lon, lat] of ring) {
        let { x, y } = project(lat, lon)
        if (prevX !== null) {
          while (x - prevX > MAP_WIDTH / 2) x -= MAP_WIDTH
          while (prevX - x > MAP_WIDTH / 2) x += MAP_WIDTH
        }
        pts.push(x, y)
        prevX = x
      }
      const xs = pts.filter((_, i) => i % 2 === 0)
      const minX = Math.min(...xs), maxX = Math.max(...xs)
      if (maxX - minX >= MAP_WIDTH * 0.95 && Math.abs(xs[0] - xs[xs.length - 1]) > MAP_WIDTH / 2) {
        // 남극처럼 지구를 한 바퀴 도는 땅: 아래쪽 끝으로 닫는다
        pts.push(xs[xs.length - 1], MAP_HEIGHT, xs[0], MAP_HEIGHT)
      }
      rings.push(pts)
      for (const shift of [0, -MAP_WIDTH, MAP_WIDTH]) {
        if (shift === 0 || (shift < 0 ? maxX > MAP_WIDTH : minX < 0)) {
          g.poly(pts.map((v, i) => (i % 2 === 0 ? v + shift : v))).fill(COLORS.land).stroke({ width: 0.4, color: COLORS.coast })
        }
      }
    }
  }
  return rings
}

/** 나라와 나라 사이 경계선(해안선 제외)을 지도 좌표의 꺾은선들로 만든다. 지도 끝을 넘는 곳에서는 끊는다. */
function borderLines(): Pt[][] {
  const topo = countries as unknown as Topology<{ countries: GeometryCollection }>
  const m = mesh(topo, topo.objects.countries, (a, b) => a !== b)
  const out: Pt[][] = []
  for (const line of m.coordinates) {
    let cur: Pt[] = []
    for (const [lon, lat] of line) {
      const p = project(lat, lon)
      if (cur.length && Math.abs(p.x - cur[cur.length - 1].x) > MAP_WIDTH / 2) { if (cur.length > 1) out.push(cur); cur = [] }
      cur.push(p)
    }
    if (cur.length > 1) out.push(cur)
  }
  return out
}

/** 육지 다각형 안에 있는지(홀짝 규칙). 동아시아 근처 다각형만 본다. */
function landTester(rings: number[][]): (p: Pt) => boolean {
  const near = rings.filter(r => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (let i = 0; i < r.length; i += 2) {
      minX = Math.min(minX, r[i]); maxX = Math.max(maxX, r[i]); minY = Math.min(minY, r[i + 1]); maxY = Math.max(maxY, r[i + 1])
    }
    return maxX > 1100 && minX < 1800 && maxY > 300 && minY < 800
  })
  return p => {
    let inside = false
    for (const r of near) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]
        if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    return inside
  }
}

function dashed(g: Graphics, pts: Pt[], dash: number, width: number, color: number, alpha = 1) {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i]
    const len = Math.hypot(q.x - p.x, q.y - p.y)
    const n = Math.max(1, Math.floor(len / (dash * 2)))
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * dash) / len, b = Math.min(1, ((j * 2 + 1) * dash) / len)
      g.moveTo(p.x + (q.x - p.x) * a, p.y + (q.y - p.y) * a).lineTo(p.x + (q.x - p.x) * b, p.y + (q.y - p.y) * b)
    }
  }
  g.stroke({ width, color, alpha })
}

function solid(g: Graphics, pts: Pt[], width: number, color: number, alpha = 1) {
  g.moveTo(pts[0].x, pts[0].y)
  for (const p of pts.slice(1)) g.lineTo(p.x, p.y)
  g.stroke({ width, color, alpha, join: 'round', cap: 'round' })
}

export function createMap(world: Container) {
  const landLayer = new Graphics()
  chooseBends(landTester(drawLand(landLayer)))
  landLayer.mask = new Graphics().rect(0, 0, MAP_WIDTH, MAP_HEIGHT).fill(0xffffff)
  world.addChild(landLayer.mask, landLayer)
  // 국경: 확대해도 화면에서 같은 굵기로 보이도록 배율이 바뀔 때만 다시 그린다
  const borders = new Graphics()
  const borderPts = borderLines()
  let borderK = 0
  world.addChild(borders)
  const tracks = new Graphics()
  const stations = new Graphics()
  const labels = new Container()
  world.addChild(tracks, stations, labels)
  // 독도: 지도 데이터에 없는 작은 섬이라 따로 표시한다(역 아님)
  const DOKDO = project(37.2417, 131.8669)
  const dokdoLabel = new Text({ text: '독도', style: { fontSize: 12, fill: COLORS.label, fontFamily: 'sans-serif', fontWeight: '600' } })
  dokdoLabel.anchor.set(-0.25, 0.5)
  labels.addChild(dokdoLabel)
  const labelById = new Map<StationId, Text>()
  const countById = new Map<StationId, Text>()
  for (const st of STATIONS) {
    const t = new Text({ text: st.name, style: { fontSize: 13, fill: COLORS.label, fontFamily: 'sans-serif', fontWeight: '600' } })
    t.anchor.set(0.5, -0.6)
    const c = new Text({ text: '', style: { fontSize: 11, fill: 0xffffff, fontFamily: 'sans-serif', fontWeight: '700' } })
    c.anchor.set(0.5)
    labels.addChild(t, c)
    labelById.set(st.id, t)
    countById.set(st.id, c)
  }

  /** 확대 비율이 바뀌어도 화면에서 같은 크기로 보이도록 매번 다시 그린다. */
  function update(s: GameState, sel: Selection) {
    const k = 1 / world.scale.x
    if (k !== borderK) {
      borderK = k
      borders.clear()
      for (const line of borderPts) {
        borders.moveTo(line[0].x, line[0].y)
        for (const p of line.slice(1)) borders.lineTo(p.x, p.y)
      }
      borders.stroke({ width: 1.5 * k, color: COLORS.border, alpha: 1, join: 'round' })
    }
    const editing = sel.editRouteOf !== undefined
    const selectedTrain = s.trains.find(t => t.id === (sel.editRouteOf ?? sel.train))
    const highlight = new Set(editing ? sel.draftRoute ?? [] : selectedTrain?.route ?? [])
    // 목적지 찍기: 고른 길은 초록으로, 다음에 고를 수 있는 역은 고리로 보여 준다
    const pathSegs = new Set<string>()
    let nextStops = new Set<StationId>()
    const pickTrain = s.trains.find(t => t.id === sel.pickDestFor)
    if (pickTrain && sel.pickPath?.length) {
      const pp = sel.pickPath
      for (let i = 1; i < pp.length; i++) { const sg = segmentBetween(pp[i - 1], pp[i]); if (sg) pathSegs.add(sg.id) }
      nextStops = new Set(neighborsInRoute(pickTrain.route, pp[pp.length - 1]))
    }
    // 노선 색: 구간마다 그 구간을 쓰는 기차의 색(여럿이면 번호가 작은 기차, 고른 기차가 있으면 그 기차)
    const routeColorOf = new Map<string, number>()
    for (const t of [...s.trains].sort((a, b) => b.id - a.id)) for (const id of t.route) routeColorOf.set(id, routeColor(t))
    if (selectedTrain && !editing) for (const id of selectedTrain.route) routeColorOf.set(id, routeColor(selectedTrain))
    // 달리는 기차가 지나갈 길은 그 노선 색으로 굵게
    const tripColorOf = new Map<string, number>()
    for (const t of s.trains) {
      if (!t.trip) continue
      for (let i = 1; i < t.trip.path.length; i++) {
        const sg = segmentBetween(t.trip.path[i - 1], t.trip.path[i])
        if (sg) tripColorOf.set(sg.id, routeColor(t))
      }
    }
    tracks.clear()
    for (const seg of SEGMENTS) {
      const pts = segmentPoints(seg.id)
      const n = s.tracks[seg.id] ?? 1
      const width = (1 + n) * k
      const picked = sel.segment === seg.id
      const inRoute = routeColorOf.get(seg.id)
      const color = pathSegs.has(seg.id) ? COLORS.draft
        : picked ? COLORS.select
        : editing && highlight.has(seg.id) ? COLORS.draft
        : inRoute ?? (seg.sea ? COLORS.trackSea : COLORS.track)
      const w = pathSegs.has(seg.id) ? width + 4 * k
        : highlight.has(seg.id) || picked ? width + 2 * k
        : inRoute !== undefined ? width + 1 * k
        : width
      const alpha = picked || highlight.has(seg.id) || inRoute !== undefined ? 1 : 0.12
      // 누른 구간은 역을 골랐을 때처럼 둘레를 넓게 칠해 보여 준다
      if (picked) solid(tracks, pts, w + 10 * k, COLORS.select, 0.35)
      const trip = tripColorOf.get(seg.id)
      if (trip !== undefined) solid(tracks, pts, w + 7 * k, trip, 0.45)
      // 선로를 아직 사지 않은 구간은 점선으로
      if (seg.sea || n === 0) dashed(tracks, pts, 6 * k, w, color, n === 0 && !picked && !highlight.has(seg.id) ? 0.15 : alpha)
      else solid(tracks, pts, w, color, alpha)
    }
    stations.clear()
    stations.circle(DOKDO.x, DOKDO.y, 3 * k).fill(COLORS.land).stroke({ width: 1.2 * k, color: COLORS.border })
    dokdoLabel.position.set(DOKDO.x + 2 * k, DOKDO.y)
    dokdoLabel.scale.set(k)
    for (const st of STATIONS) {
      const { x, y } = stationXY(st.id)
      const owned = st.id in s.stations
      const r = (owned ? 8 : 6) * k
      if (nextStops.has(st.id)) stations.circle(x, y, r + 5 * k).stroke({ width: 3 * k, color: COLORS.draft })
      if (sel.station === st.id) stations.circle(x, y, r + 4 * k).fill({ color: COLORS.select, alpha: 0.35 })
      stations.circle(x, y, r).fill(owned ? COLORS.owned : COLORS.unowned).stroke({ width: 2 * k, color: COLORS.owned })
      const label = labelById.get(st.id)!
      label.position.set(x, y + 4 * k)
      label.scale.set(k)
      const count = countById.get(st.id)!
      const n = owned ? jobsAt(s, st.id).length : 0
      count.text = n > 0 ? String(n) : ''
      count.position.set(x, y)
      count.scale.set(k)
    }
  }

  /** 화면 좌표 기준으로 가까운 역(12px), 없으면 가까운 구간(8px)을 찾는다. */
  function pick(worldX: number, worldY: number): Pick {
    const k = 1 / world.scale.x
    let best: Pick = null, bestD = 12 * k
    for (const st of STATIONS) {
      const { x, y } = stationXY(st.id)
      const d = Math.hypot(worldX - x, worldY - y)
      if (d < bestD) { bestD = d; best = { kind: 'station', id: st.id } }
    }
    if (best) return best
    bestD = 8 * k
    for (const seg of SEGMENTS) {
      const d = distToPolyline(worldX, worldY, segmentPoints(seg.id))
      if (d < bestD) { bestD = d; best = { kind: 'segment', id: seg.id } }
    }
    return best
  }

  /** 역 이름과 일감 개수. 기차보다 위에 보이도록 main에서 맨 위로 올린다 */
  return { update, pick, labels }
}
