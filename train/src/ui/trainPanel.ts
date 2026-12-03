import { station } from '../core/data'
import { segment, segmentKm } from '../core/data'
import { segmentBetween } from '../core/graph'
import { locoUpgradePrice, upgradeLocomotive } from '../core/economy'
import { jobsAt, jobsOn, loadJob, unloadJob } from '../core/jobs'
import {
  attachCar, currentFuel, detachCar, fastArrive, fastArriveCost, findTrain, fuelCapacityKm, fuelPerKm, instantRefuel, maxCars, sendAlong, setRoute, speedKmPerMin, routeColor, setRouteColor,
} from '../core/trains'
import { CFG } from '../core/config'
import type { LocoStat } from '../core/types'
import { esc, num } from './dom'
import { fmtTime, T } from './text'
import { jobLine } from './stationPanel'
import type { UICtx } from './context'

export function renderTrain(c: UICtx, id: number): string {
  const s = c.state()
  const t = findTrain(s, id)
  if (!t) return ''
  const now = c.now()
  const fuel = currentFuel(s, t, now), cap = fuelCapacityKm(t)
  let h = `<h2><span class="dot" style="background:${hex(routeColor(t))}"></span>${T.trainType[t.type]} #${t.id}</h2>`
  h += `<div class="bar"><div style="width:${Math.round((fuel / cap) * 100)}%"></div></div><p class="muted">${T.train.fuel} ${num(fuel)} / ${num(cap)} km</p>`

  if (c.sel.editRouteOf === id) {
    const draft = c.sel.draftRoute ?? []
    h += `<p class="hint">${T.train.editingRoute}</p><p>${draft.map(r => routeName(r)).join(', ') || T.station.none}</p>`
    h += c.a.btn(T.train.saveRoute, () => c.act((g, n) => {
      const r = setRoute(g, id, draft, n)
      if (r.ok) { c.sel.editRouteOf = undefined; c.sel.draftRoute = undefined }
      return r
    }), { primary: true })
    h += c.a.btn(T.train.cancel, () => { c.sel.editRouteOf = undefined; c.sel.draftRoute = undefined; c.act(() => {}) })
    return h
  }

  if (t.trip) {
    const dest = t.trip.path[t.trip.path.length - 1]
    h += `<p>${T.train.moving} ${T.train.to} <b>${esc(station(dest).name)}</b> · ${T.train.remaining} ${fmtTime(t.trip.arriveAt - now)}</p>`
    h += c.a.btn(`${T.train.fastArrive} (🎫 ${fastArriveCost(t, now)})`, () => c.act((g, n) => fastArrive(g, id, n)))
  } else {
    h += `<p>${T.train.parkedAt}: <b>${esc(station(t.at).name)}</b></p>`
    h += `<p class="muted">${T.train.route}: ${t.route.length ? t.route.map(routeName).join(', ') : T.train.noRoute}</p>`
    h += `<div class="swatches"><span class="muted">${T.train.routeColor}</span>${CFG.routeColors.map(col => c.a.btn('', () => c.act(g => setRouteColor(g, id, col)), { cls: `swatch${col === routeColor(t) ? ' on' : ''}`, style: `background:${hex(col)}`, title: T.train.routeColor })).join('')}</div>`
    if (c.sel.pickDestFor === id) {
      const pp = c.sel.pickPath ?? [t.at]
      let km = 0
      for (let i = 1; i < pp.length; i++) km += segmentKm(segmentBetween(pp[i - 1], pp[i])!)
      const need = km * fuelPerKm(t)
      h += `<p class="hint">${T.train.pickingDest}</p>`
      h += `<p><b>${pp.map(st => esc(station(st).name)).join(' → ')}</b></p>`
      if (pp.length > 1) h += `<p class="muted">${num(km)} km · ${T.train.fuel} ${num(need)} km · ${fmtTime((km / speedKmPerMin(t)) * 60_000)}</p>`
      const last = pp[pp.length - 1]
      const lastOwned = last in s.stations
      if (pp.length > 1 && !lastOwned) h += `<p class="muted">${T.train.passOnly}</p>`
      const stop = () => { c.sel.pickDestFor = undefined; c.sel.pickPath = undefined }
      h += c.a.btn(T.train.depart, () => c.act((g, n) => { const r = sendAlong(g, id, pp, n); if (r.ok) stop(); return r }), { primary: true, disabled: pp.length < 2 || !lastOwned })
      h += c.a.btn(T.train.undoStop, () => { c.sel.pickPath = pp.slice(0, -1); c.act(() => {}) }, { disabled: pp.length < 2 })
      h += c.a.btn(T.train.cancel, () => { stop(); c.act(() => {}) })
    } else {
      h += c.a.btn(T.train.editRoute, () => { c.sel.editRouteOf = id; c.sel.draftRoute = [...t.route]; c.sel.pickDestFor = undefined; c.sel.pickPath = undefined; c.act(() => {}) })
      h += c.a.btn(T.train.pickDest, () => { c.sel.pickDestFor = id; c.sel.pickPath = [t.at]; c.act(() => {}) }, { primary: true, disabled: !t.route.length })
    }
    if (t.at in s.stations) h += c.a.btn(`${T.train.refuel} (🎫 ${CFG.instantRefuelTickets})`, () => c.act((g, n) => instantRefuel(g, id, n)), { disabled: fuel >= cap })
  }

  h += `<h3>${T.train.cars} ${t.cars.length}/${maxCars(t)}</h3><p class="muted">${T.train.carsHelp}</p><div class="cars">`
  t.cars.forEach((car, i) => {
    h += `<span class="car ${car.kind}">${T.car[car.kind]}${t.trip ? '' : c.a.btn('×', () => c.act((g, n) => detachCar(g, id, i, n)))}</span>`
  })
  h += '</div>'
  if (!t.trip) {
    const inv = s.inventory
    const add: string[] = []
    if (inv.passengerCars) add.push(c.a.btn(`+${T.car.passenger} (${inv.passengerCars})`, () => c.act((g, n) => attachCar(g, id, 'passenger', undefined, n))))
    if (inv.cargoCars) add.push(c.a.btn(`+${T.car.cargo} (${inv.cargoCars})`, () => c.act((g, n) => attachCar(g, id, 'cargo', undefined, n))))
    const fuelCars = inv.fuelCars.filter(f => f === t.type).length
    if (fuelCars) add.push(c.a.btn(`+${T.car.fuel} (${fuelCars})`, () => c.act((g, n) => attachCar(g, id, 'fuel', t.type, n))))
    h += add.join('')
  }

  const onboard = jobsOn(s, id)
  h += `<h3>${T.train.onboard}</h3>`
  h += onboard.length
    ? `<ul>${onboard.map(j => `<li>${jobLine(c, j.id)} ${t.trip ? '' : c.a.btn(T.train.unload, () => c.act((g, n) => unloadJob(g, id, j.id, n)), { primary: j.to === t.at })}</li>`).join('')}</ul>`
    : `<p class="muted">${T.station.none}</p>`
  if (!t.trip && t.at in s.stations) {
    const here = jobsAt(s, t.at)
    h += `<h3>${T.train.here}</h3>`
    h += here.length
      ? `<ul>${here.map(j => `<li>${jobLine(c, j.id)} ${c.a.btn(T.train.load, () => c.act((g, n) => loadJob(g, id, j.id, n)))}</li>`).join('')}</ul>`
      : `<p class="muted">${T.station.none}</p>`
  }

  h += `<h3>${T.train.upgrades}</h3>`
  for (const stat of ['speed', 'pull', 'eff'] as LocoStat[]) {
    const lv = t.upgrades[stat]
    h += `<div class="row">${T.stat[stat]} ${lv}/${CFG.locoUpgradeMax} ${lv < CFG.locoUpgradeMax ? c.a.btn(`● ${num(locoUpgradePrice(lv))}`, () => c.act(g => upgradeLocomotive(g, id, stat))) : ''}</div>`
  }
  return h
}

export function routeName(segId: string): string {
  const seg = segment(segId)
  return `${station(seg.a).name}–${station(seg.b).name}`
}

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
