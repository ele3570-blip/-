import { CFG } from '../core/config'
import { buyCar } from '../core/economy'
import { exchangeParts } from '../core/crates'
import { assembleTrain } from '../core/trains'
import { station } from '../core/data'
import { TRAIN_TYPES } from '../core/types'
import { esc, num } from './dom'
import { T } from './text'
import type { UICtx } from './context'

export function renderGarage(c: UICtx): string {
  const s = c.state()
  const inv = s.inventory
  let h = `<h2>${T.garage}</h2><h3>${T.garageUi.parts}</h3><table>`
  for (const type of TRAIN_TYPES) {
    const p = inv.parts[type]
    h += `<tr><td>${T.trainType[type]}</td><td>${p}</td><td>${c.a.btn(`${T.garageUi.toLoco} (${CFG.partsForLocomotive})`, () => c.act(g => exchangeParts(g, type, 'locomotive')), { disabled: p < CFG.partsForLocomotive })}${c.a.btn(`${T.garageUi.toFuel} (${CFG.partsForFuelCar})`, () => c.act(g => exchangeParts(g, type, 'fuelCar')), { disabled: p < CFG.partsForFuelCar })}</td></tr>`
  }
  h += '</table>'
  const owned = Object.keys(s.stations)
  h += `<h3>${T.garageUi.locos}</h3>`
  if (!inv.locomotives.length) h += `<p class="muted">${T.station.none}</p>`
  inv.locomotives.forEach((type, i) => {
    h += `<div class="row">${T.trainType[type]} · ${T.garageUi.newTrain}: ${owned.map(st => c.a.btn(station(st).name, () => c.act((g, n) => assembleTrain(g, type, st, n)))).join('')}</div>`
    void i
  })
  h += `<h3>${T.garageUi.fuelCars}</h3><p>${inv.fuelCars.length ? inv.fuelCars.map(f => esc(T.trainType[f])).join(', ') : T.station.none}</p>`
  h += `<h3>${T.garageUi.cars}</h3><p>${T.car.passenger} ${inv.passengerCars} · ${T.car.cargo} ${inv.cargoCars}</p>`
  h += c.a.btn(`${T.car.passenger} ${T.garageUi.buy} (● ${num(CFG.carPrice.passenger)})`, () => c.act(g => buyCar(g, 'passenger')))
  h += c.a.btn(`${T.car.cargo} ${T.garageUi.buy} (● ${num(CFG.carPrice.cargo)})`, () => c.act(g => buyCar(g, 'cargo')))
  return h
}
