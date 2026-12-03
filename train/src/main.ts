import { Application, Container } from 'pixi.js'
import { newGame } from './core/state'
import { advance } from './core/advance'
import { createMap, type Selection } from './render/map'
import { createTrainLayer } from './render/trains'
import { attachCamera } from './render/camera'

const app = new Application()
await app.init({ resizeTo: window, background: '#cfe3f2', antialias: true, resolution: window.devicePixelRatio, autoDensity: true })
document.getElementById('app')!.appendChild(app.canvas)

const state = newGame(Date.now())
const world = new Container()
app.stage.addChild(world)
const map = createMap(world)
const trains = createTrainLayer(world)
const selection: Selection = {}
attachCamera(app, world, (x, y) => {
  const p = map.pick(x, y)
  selection.station = p?.kind === 'station' ? p.id : undefined
})

app.ticker.add(() => {
  const now = Date.now()
  advance(state, now)
  map.update(state, selection)
  trains.draw(state, now, selection.train)
})
