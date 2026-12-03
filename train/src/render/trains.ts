import { Container, Graphics } from 'pixi.js'
import { project } from '../core/geo'
import { trainPosition } from '../core/trains'
import type { GameState, TrainType } from '../core/types'

export const TRAIN_COLORS: Record<TrainType, number> = {
  steam: 0x3d3d3d, diesel: 0xd99a1e, electric: 0x2f7bd9, highspeed: 0xd9363e, maglev: 0x8a4fd9,
}

export function createTrainLayer(world: Container) {
  const g = new Graphics()
  world.addChild(g)

  function draw(s: GameState, now: number, selectedTrain?: number) {
    const k = 1 / world.scale.x
    g.clear()
    // 같은 역에 서 있는 기차는 옆으로 조금씩 벌려 그린다
    const parkedIndex = new Map<string, number>()
    for (const t of s.trains) {
      const p = trainPosition(t, now)
      let { x, y } = project(p.lat, p.lon)
      if (!t.trip) {
        const i = parkedIndex.get(t.at) ?? 0
        parkedIndex.set(t.at, i + 1)
        x += (14 + i * 16) * k
        y -= 12 * k
      }
      const w = 14 * k, h = 9 * k
      if (t.id === selectedTrain) g.roundRect(x - w / 2 - 3 * k, y - h / 2 - 3 * k, w + 6 * k, h + 6 * k, 4 * k).fill({ color: 0xe0703a, alpha: 0.5 })
      g.roundRect(x - w / 2, y - h / 2, w, h, 3 * k).fill(TRAIN_COLORS[t.type]).stroke({ width: 1.5 * k, color: 0xffffff })
    }
  }

  function pick(s: GameState, now: number, worldX: number, worldY: number): number | null {
    const k = 1 / world.scale.x
    const parkedIndex = new Map<string, number>()
    let best: number | null = null, bestD = 12 * k
    for (const t of s.trains) {
      const p = trainPosition(t, now)
      let { x, y } = project(p.lat, p.lon)
      if (!t.trip) {
        const i = parkedIndex.get(t.at) ?? 0
        parkedIndex.set(t.at, i + 1)
        x += (14 + i * 16) * k
        y -= 12 * k
      }
      const d = Math.hypot(worldX - x, worldY - y)
      if (d < bestD) { bestD = d; best = t.id }
    }
    return best
  }

  return { draw, pick }
}
