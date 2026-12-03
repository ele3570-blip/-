import { Container, Graphics } from 'pixi.js'
import { segmentBetween } from '../core/graph'
import { segmentKm } from '../core/data'
import type { GameState, Train, TrainType } from '../core/types'
import { angleAlong, pointAlong, segmentPoints, stationXY, type Pt } from './lines'

export const TRAIN_COLORS: Record<TrainType, number> = {
  steam: 0x3d3d3d, diesel: 0xd99a1e, electric: 0x2f7bd9, highspeed: 0xd9363e, maglev: 0x8a4fd9,
}

/** 달리는 기차는 지도에 그린 꺾인 선을 따라 움직인다. 구간마다 걸리는 시간은 실제 거리(km) 비율이다. */
export function trainScreenPoint(t: Train, now: number): Pt {
  return trainPose(t, now)
}

/** 화면 위치와 진행 방향. 한 번도 달리지 않은 기차는 방향 0(오른쪽). */
export function trainPose(t: Train, now: number): Pt & { angle: number } {
  if (!t.trip) {
    // 서 있는 기차는 마지막으로 들어온 방향을 본다
    const seg = t.cameFrom ? segmentBetween(t.cameFrom, t.at) : undefined
    return { ...stationXY(t.at), angle: seg ? angleAlong(segmentPoints(seg.id, t.cameFrom), 1) : 0 }
  }
  const { path, departAt, arriveAt, km } = t.trip
  let left = Math.min(1, Math.max(0, (now - departAt) / (arriveAt - departAt || 1))) * km
  for (let i = 0; i < path.length - 1; i++) {
    const seg = segmentBetween(path[i], path[i + 1])!
    const len = segmentKm(seg)
    if (left <= len || i === path.length - 2) {
      const pts = segmentPoints(seg.id, path[i]), f = len ? left / len : 1
      return { ...pointAlong(pts, f), angle: angleAlong(pts, f) }
    }
    left -= len
  }
  return { ...stationXY(path[path.length - 1]), angle: 0 }
}

function placed(s: GameState, now: number, k: number) {
  const parkedIndex = new Map<string, number>()
  return s.trains.map(t => {
    const p = trainPose(t, now)
    let { x, y } = p
    const angle = p.angle
    if (!t.trip) {
      const i = parkedIndex.get(t.at) ?? 0
      parkedIndex.set(t.at, i + 1)
      // 역 위에 겹쳐 놓는다. 같은 역에 여러 대면 조금씩 비켜 놓는다
      x += i * 10 * k
      y += i * 6 * k
    }
    return { t, x, y, angle }
  })
}

export function createTrainLayer(world: Container) {
  const g = new Graphics()
  world.addChild(g)

  function draw(s: GameState, now: number, selectedTrain?: number) {
    const k = 1 / world.scale.x
    g.clear()
    for (const { t, x, y, angle } of placed(s, now, k)) {
      // 선로 방향으로 돌린 몸통. 앞쪽은 뾰족하게 해서 가는 방향이 보이게 한다
      const c = Math.cos(angle), sn = Math.sin(angle)
      const shape = (pad: number) => {
        const hl = 7 * k + pad, hh = 4.5 * k + pad, nose = 4 * k
        return [[-hl, -hh], [hl - nose, -hh], [hl, 0], [hl - nose, hh], [-hl, hh]]
          .flatMap(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c])
      }
      if (t.id === selectedTrain) g.poly(shape(3 * k)).fill({ color: 0xe0703a, alpha: 0.5 })
      g.poly(shape(0)).fill(TRAIN_COLORS[t.type]).stroke({ width: 1.5 * k, color: 0xffffff, join: 'round' })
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
