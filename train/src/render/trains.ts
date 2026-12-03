import { Container, Graphics } from 'pixi.js'
import { segmentBetween } from '../core/graph'
import { segmentKm } from '../core/data'
import type { GameState, Train, TrainType } from '../core/types'
import { pointAlong, segmentPoints, stationXY, type Pt } from './lines'

export const TRAIN_COLORS: Record<TrainType, number> = {
  steam: 0x3d3d3d, diesel: 0xd99a1e, electric: 0x2f7bd9, highspeed: 0xd9363e, maglev: 0x8a4fd9,
}

/** 달리는 기차는 지도에 그린 꺾인 선을 따라 움직인다. 구간마다 걸리는 시간은 실제 거리(km) 비율이다. */
export function trainScreenPoint(t: Train, now: number): Pt {
  if (!t.trip) return stationXY(t.at)
  const { path, departAt, arriveAt, km } = t.trip
  let left = Math.min(1, Math.max(0, (now - departAt) / (arriveAt - departAt || 1))) * km
  for (let i = 0; i < path.length - 1; i++) {
    const seg = segmentBetween(path[i], path[i + 1])!
    const len = segmentKm(seg)
    if (left <= len || i === path.length - 2) return pointAlong(segmentPoints(seg.id, path[i]), len ? left / len : 1)
    left -= len
  }
  return stationXY(path[path.length - 1])
}

function placed(s: GameState, now: number, k: number) {
  const parkedIndex = new Map<string, number>()
  return s.trains.map(t => {
    const p = trainScreenPoint(t, now)
    let { x, y } = p
    if (!t.trip) {
      const i = parkedIndex.get(t.at) ?? 0
      parkedIndex.set(t.at, i + 1)
      x += (14 + i * 16) * k
      y -= 12 * k
    }
    return { t, x, y }
  })
}

export function createTrainLayer(world: Container) {
  const g = new Graphics()
  world.addChild(g)

  function draw(s: GameState, now: number, selectedTrain?: number) {
    const k = 1 / world.scale.x
    g.clear()
    for (const { t, x, y } of placed(s, now, k)) {
      const w = 14 * k, h = 9 * k
      if (t.id === selectedTrain) g.roundRect(x - w / 2 - 3 * k, y - h / 2 - 3 * k, w + 6 * k, h + 6 * k, 4 * k).fill({ color: 0xe0703a, alpha: 0.5 })
      g.roundRect(x - w / 2, y - h / 2, w, h, 3 * k).fill(TRAIN_COLORS[t.type]).stroke({ width: 1.5 * k, color: 0xffffff })
    }
  }

  /** 기차 화면 위치(지도 좌표). 같은 역에 선 기차는 옆으로 벌려 놓는다. */
  function position(s: GameState, now: number, id: number): Pt | null {
    const p = placed(s, now, 1 / world.scale.x).find(q => q.t.id === id)
    return p ? { x: p.x, y: p.y } : null
  }

  function pick(s: GameState, now: number, worldX: number, worldY: number): number | null {
    const k = 1 / world.scale.x
    let best: number | null = null, bestD = 12 * k
    for (const { t, x, y } of placed(s, now, k)) {
      const d = Math.hypot(worldX - x, worldY - y)
      if (d < bestD) { bestD = d; best = t.id }
    }
    return best
  }

  return { draw, pick, position }
}
