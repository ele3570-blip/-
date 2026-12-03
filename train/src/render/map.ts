import { Container, Graphics, Text } from 'pixi.js'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import land from 'world-atlas/land-50m.json'
import { SEGMENTS, STATIONS, station, type StationId } from '../core/data'
import { MAP_HEIGHT, MAP_WIDTH, project } from '../core/geo'
import { jobsAt } from '../core/jobs'
import type { GameState } from '../core/types'

export type Selection = { station?: StationId; train?: number; editRouteOf?: number; draftRoute?: string[] }
export type Pick = { kind: 'station'; id: StationId } | { kind: 'segment'; id: string } | null

const COLORS = {
  sea: 0xcfe3f2, land: 0xf3efe6, coast: 0xc9c2b2, track: 0x5b6472, trackSea: 0x4a90c2,
  route: 0xe0703a, draft: 0x2f9e5b, owned: 0x2b3a55, unowned: 0xffffff, select: 0xe0703a, label: 0x2b3a55,
}

function stationXY(id: StationId) {
  const s = station(id)
  return project(s.lat, s.lon)
}

/** 육지를 한 번 그린다. 지도 끝(25°W)을 넘는 다각형은 이어 붙인 뒤 양쪽에 한 번씩 그린다. */
function drawLand(g: Graphics) {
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
      for (const shift of [0, -MAP_WIDTH, MAP_WIDTH]) {
        if (shift === 0 || (shift < 0 ? maxX > MAP_WIDTH : minX < 0)) {
          g.poly(pts.map((v, i) => (i % 2 === 0 ? v + shift : v))).fill(COLORS.land).stroke({ width: 0.4, color: COLORS.coast })
        }
      }
    }
  }
}

function dashed(g: Graphics, x1: number, y1: number, x2: number, y2: number, dash: number, width: number, color: number) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  const n = Math.max(1, Math.floor(len / (dash * 2)))
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * dash) / len, b = Math.min(1, ((i * 2 + 1) * dash) / len)
    g.moveTo(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a).lineTo(x1 + (x2 - x1) * b, y1 + (y2 - y1) * b)
  }
  g.stroke({ width, color })
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

export function createMap(world: Container) {
  const landLayer = new Graphics()
  drawLand(landLayer)
  landLayer.mask = new Graphics().rect(0, 0, MAP_WIDTH, MAP_HEIGHT).fill(0xffffff)
  world.addChild(landLayer.mask, landLayer)
  const tracks = new Graphics()
  const stations = new Graphics()
  const labels = new Container()
  world.addChild(tracks, stations, labels)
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
    const editing = sel.editRouteOf !== undefined
    const selectedTrain = s.trains.find(t => t.id === (sel.editRouteOf ?? sel.train))
    const highlight = new Set(editing ? sel.draftRoute ?? [] : selectedTrain?.route ?? [])
    tracks.clear()
    for (const seg of SEGMENTS) {
      const a = stationXY(seg.a), b = stationXY(seg.b)
      const n = s.tracks[seg.id] ?? 1
      const width = (1 + n) * k
      const color = highlight.has(seg.id) ? (editing ? COLORS.draft : COLORS.route) : seg.sea ? COLORS.trackSea : COLORS.track
      const w = highlight.has(seg.id) ? width + 2 * k : width
      if (seg.sea) dashed(tracks, a.x, a.y, b.x, b.y, 6 * k, w, color)
      else tracks.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: w, color })
    }
    stations.clear()
    for (const st of STATIONS) {
      const { x, y } = stationXY(st.id)
      const owned = st.id in s.stations
      const r = (owned ? 8 : 6) * k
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
      const a = stationXY(seg.a), b = stationXY(seg.b)
      const d = distToSegment(worldX, worldY, a.x, a.y, b.x, b.y)
      if (d < bestD) { bestD = d; best = { kind: 'segment', id: seg.id } }
    }
    return best
  }

  return { update, pick }
}
