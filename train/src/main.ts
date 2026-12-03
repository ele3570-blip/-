import { Application, Container } from 'pixi.js'
import { deserialize, newGame, serialize } from './core/state'
import { advance } from './core/advance'
import { neighborsInRoute } from './core/graph'
import { devTopUp } from './core/economy'
import { CFG } from './core/config'
import { createMap } from './render/map'
import { createTrainLayer } from './render/trains'
import { attachCamera } from './render/camera'
import { segmentPoints, pointAlong, stationXY } from './render/lines'
import { mountUI } from './ui/index'
import { T } from './ui/text'
import { num } from './ui/dom'
import type { UISelection } from './ui/context'
import type { StationId } from './core/data'

const SAVE_KEY = 'train-save'
let state = deserialize(localStorage.getItem(SAVE_KEY), Date.now())
try {
  advance(state, Date.now())
} catch {
  // 검사를 통과했는데도 처리 중 오류가 나는 저장은 버리고 새로 시작한다
  state = newGame(Date.now())
  advance(state, Date.now())
}
if (CFG.dev.enabled) devTopUp(state)
const save = () => localStorage.setItem(SAVE_KEY, serialize(state))

const app = new Application()
await app.init({ resizeTo: window, background: '#cfe3f2', antialias: true, resolution: window.devicePixelRatio, autoDensity: true })
document.getElementById('app')!.appendChild(app.canvas)
const world = new Container()
app.stage.addChild(world)
const map = createMap(world)
const trainLayer = createTrainLayer(world)
world.addChild(map.labels) // 역 이름·일감 수는 기차에 가리지 않게 맨 위로
const sel: UISelection = {}

const ui = mountUI(document.getElementById('ui')!, () => state, sel, (s, now) => { advance(s, now); save() }, id => {
  const p = trainLayer.position(state, Date.now(), id)
  if (p) camera.centerOn(p.x, p.y)
}, () => {
  state = newGame(Date.now())
  if (CFG.dev.enabled) devTopUp(state)
  advance(state, Date.now())
  seenDelivered = state.missions.stats.delivered
  save()
})

const camera = attachCamera(app, world, (x, y) => {
  const now = Date.now()
  const picked = map.pick(x, y)
  // 노선 편집 중: 구간을 눌러 넣고 뺀다
  if (sel.editRouteOf !== undefined) {
    if (picked?.kind === 'segment') {
      const d = sel.draftRoute ?? []
      sel.draftRoute = d.includes(picked.id) ? d.filter(r => r !== picked.id) : [...d, picked.id]
      ui.refresh(true)
    }
    return
  }
  // 목적지 찍기 중: 이어진 역을 하나씩 눌러 길을 만든다(왔던 역으로 되돌아가도 됨).
  // 마지막으로 고른 역을 다시 누르면 그 선택을 취소한다
  if (sel.pickDestFor !== undefined) {
    const t = state.trains.find(tr => tr.id === sel.pickDestFor)
    if (t && picked?.kind === 'station') {
      const pp = sel.pickPath ?? [t.at]
      const last = pp[pp.length - 1]
      if (pp.length > 1 && picked.id === last) sel.pickPath = pp.slice(0, -1)
      else if (neighborsInRoute(t.route, last).includes(picked.id)) sel.pickPath = [...pp, picked.id]
      else ui.toast(T.train.notNextStop)
      ui.refresh(true)
    }
    return
  }
  const trainId = trainLayer.pick(state, now, x, y)
  ui.clearSelection()
  if (trainId !== null) sel.train = trainId
  else if (picked?.kind === 'station') sel.station = picked.id
  else if (picked?.kind === 'segment') sel.segment = picked.id
  ui.refresh(true)
})

let seenDelivered = state.missions.stats.delivered
app.ticker.add(() => {
  const now = Date.now()
  const coinsBefore = state.coins
  advance(state, now)
  // 달리는 중 역을 지나거나 도착하며 배달하면 알려 준다
  const delivered = state.missions.stats.delivered
  if (delivered > seenDelivered) {
    const gain = state.coins - coinsBefore
    ui.toast(gain > 0 ? `${T.delivered} +${num(gain)}` : T.delivered)
    ui.refresh(true)
  }
  seenDelivered = delivered
  map.update(state, sel)
  trainLayer.draw(state, now, sel.editRouteOf ?? sel.train)
})
setInterval(() => ui.refresh(), 1000)
setInterval(save, 5000)
document.addEventListener('visibilitychange', save)
window.addEventListener('pagehide', save)
ui.refresh(true)

// 화면 확인 스크립트(scripts/smoke.mjs)용: 지도 좌표를 화면 좌표로 바꿔 준다
const toScreen = (p: { x: number; y: number }) => world.toGlobal(p)
;(window as unknown as { __train: unknown }).__train = {
  // 테스트용으로 읽기만 하도록 복사본을 준다
  state: () => structuredClone(state),
  stationScreen: (id: StationId) => toScreen(stationXY(id)),
  segmentScreen: (id: string) => toScreen(pointAlong(segmentPoints(id), 0.5)),
  trainScreen: (id: number) => toScreen(trainLayer.position(state, Date.now(), id)!),
}
