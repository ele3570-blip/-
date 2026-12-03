import { station } from '../core/data'
import { jobsOn } from '../core/jobs'
import { currentFuel, fuelCapacityKm } from '../core/trains'
import { TRAIN_COLORS } from '../render/trains'
import { esc } from './dom'
import { fmtTime, T } from './text'
import type { UICtx } from './context'

/** 가진 기차 전부. 달리는 기차를 먼저, 도착이 가까운 순서로 보여 준다. */
export function renderTrainList(c: UICtx): string {
  const s = c.state(), now = c.now()
  const L = T.trainListUi
  let h = `<h2>${L.title}</h2>`
  if (!s.trains.length) return h + `<p class="muted">${L.none}</p>`
  const order = [...s.trains].sort((a, b) =>
    (a.trip ? a.trip.arriveAt : Infinity) - (b.trip ? b.trip.arriveAt : Infinity) || a.id - b.id)
  h += '<table class="trains">'
  for (const t of order) {
    const color = '#' + TRAIN_COLORS[t.type].toString(16).padStart(6, '0')
    const fuel = Math.round((currentFuel(s, t, now) / fuelCapacityKm(t)) * 100)
    const loaded = jobsOn(s, t.id).length
    const where = t.trip
      ? `<b>${L.moving}</b> ${esc(station(t.trip.path[0]).name)} → ${esc(station(t.trip.path[t.trip.path.length - 1]).name)} · ${T.train.remaining} ${fmtTime(t.trip.arriveAt - now)}`
      : `<span class="muted">${L.parked}</span> ${esc(station(t.at).name)}`
    h += `<tr><td><span class="dot" style="background:${color}"></span>${T.trainType[t.type]} #${t.id}</td>`
    h += `<td>${where}<br><span class="muted">${T.train.fuel} ${fuel}% · ${L.jobs} ${loaded}</span></td>`
    h += `<td>${c.a.btn(L.show, () => {
      const sel = c.sel
      sel.station = undefined; sel.segment = undefined; sel.editRouteOf = undefined; sel.draftRoute = undefined; sel.pickDestFor = undefined; sel.pickPath = undefined
      sel.train = t.id
      c.focusTrain(t.id)
      c.setModal(null)
    })}</td></tr>`
  }
  return h + '</table>'
}
