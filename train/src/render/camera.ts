import type { Application, Container, FederatedPointerEvent } from 'pixi.js'
import { project } from '../core/geo'

const MIN_SCALE = 0.5, MAX_SCALE = 20

/** 끌어서 이동, 휠·두 손가락으로 확대. 손가락이 거의 안 움직였으면 onTap을 부른다. */
export function attachCamera(app: Application, world: Container, onTap: (worldX: number, worldY: number) => void) {
  const pointers = new Map<number, { x: number; y: number }>()
  let moved = 0
  let pinchDist = 0

  function zoomAt(sx: number, sy: number, factor: number) {
    const before = world.toLocal({ x: sx, y: sy })
    const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, world.scale.x * factor))
    world.scale.set(s)
    const after = world.toGlobal(before)
    world.position.set(world.position.x + sx - after.x, world.position.y + sy - after.y)
  }

  function fitStartView() {
    const a = project(44, 118), b = project(30, 144)
    const w = app.screen.width, h = app.screen.height
    const s = Math.min(w / (b.x - a.x), h / (b.y - a.y))
    world.scale.set(s)
    world.position.set(-a.x * s + (w - (b.x - a.x) * s) / 2, -a.y * s + (h - (b.y - a.y) * s) / 2)
  }
  fitStartView()

  app.stage.eventMode = 'static'
  app.stage.hitArea = app.screen
  app.stage.on('pointerdown', (e: FederatedPointerEvent) => {
    pointers.set(e.pointerId, { x: e.global.x, y: e.global.y })
    moved = 0
    if (pointers.size === 2) {
      const [p, q] = [...pointers.values()]
      pinchDist = Math.hypot(p.x - q.x, p.y - q.y)
    }
  })
  app.stage.on('globalpointermove', (e: FederatedPointerEvent) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    const cur = { x: e.global.x, y: e.global.y }
    if (pointers.size === 1) {
      world.position.set(world.position.x + cur.x - prev.x, world.position.y + cur.y - prev.y)
      moved += Math.hypot(cur.x - prev.x, cur.y - prev.y)
    }
    pointers.set(e.pointerId, cur)
    if (pointers.size === 2) {
      const [p, q] = [...pointers.values()]
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (pinchDist > 0) zoomAt((p.x + q.x) / 2, (p.y + q.y) / 2, d / pinchDist)
      pinchDist = d
      moved += 100
    }
  })
  const up = (e: FederatedPointerEvent) => {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    if (pointers.size === 0 && moved < 6) {
      const p = world.toLocal(e.global)
      onTap(p.x, p.y)
    }
  }
  app.stage.on('pointerup', up)
  app.stage.on('pointerupoutside', up)
  app.canvas.addEventListener('wheel', ev => {
    ev.preventDefault()
    zoomAt(ev.offsetX, ev.offsetY, ev.deltaY < 0 ? 1.15 : 1 / 1.15)
  }, { passive: false })
  app.renderer.on('resize', () => { app.stage.hitArea = app.screen })

  /** 지도 좌표 (x, y)가 화면 가운데에 오게 옮긴다. 확대 배율은 그대로. */
  function centerOn(x: number, y: number) {
    world.position.set(app.screen.width / 2 - x * world.scale.x, app.screen.height / 2 - y * world.scale.y)
  }

  return { fitStartView, centerOn }
}
