import { CFG } from './config'
import { deliverAlongTrip } from './jobs'
import { pathInRoute, segmentBetween, validateRoute } from './graph'
import { segmentKm, station, type StationId } from './data'
import { fail, OK, type CarKind, type GameState, type Result, type Train, type TrainType } from './types'

export function findTrain(s: GameState, id: number): Train | undefined {
  return s.trains.find(t => t.id === id)
}

export function maxCars(t: Train): number {
  return CFG.maxCars[t.type] + t.upgrades.pull
}
export function speedKmPerMin(t: Train): number {
  return CFG.speedKmPerMin[t.type] * (1 + CFG.locoSpeedPerLevel * t.upgrades.speed)
}
export function fuelCapacityKm(t: Train): number {
  return CFG.fuelTankKm[t.type] + t.cars.filter(c => c.kind === 'fuel').length * CFG.fuelCarKm
}
export function fuelPerKm(t: Train): number {
  return 1 / (1 + CFG.locoEffPerLevel * t.upgrades.eff)
}

function parkedAtOwned(s: GameState, t: Train): boolean {
  return t.trip === null && t.at in s.stations
}

export function currentFuel(s: GameState, t: Train, now: number): number {
  const cap = fuelCapacityKm(t)
  if (t.trip) {
    const frac = Math.min(1, Math.max(0, (now - t.trip.departAt) / (t.trip.arriveAt - t.trip.departAt || 1)))
    return Math.max(0, Math.min(t.fuelKm, cap) - (t.trip.fuel ?? 0) * frac)
  }
  if (!parkedAtOwned(s, t)) return Math.min(t.fuelKm, cap)
  const fullMs = s.stations[t.at].facilities.includes('garage') ? CFG.refuelFullMsWithGarage : CFG.refuelFullMs
  const elapsed = Math.max(0, now - t.fuelUpdatedAt)
  return Math.min(cap, t.fuelKm + (elapsed / fullMs) * cap)
}

/** 그때까지 충전된 연료를 확정한다. */
export function settleFuel(s: GameState, t: Train, now: number): void {
  t.fuelKm = currentFuel(s, t, now)
  t.fuelUpdatedAt = Math.max(t.fuelUpdatedAt, now)
}

export function setRoute(s: GameState, trainId: number, route: string[], now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  const r = validateRoute(s, trainId, route)
  if (!r.ok) return r
  void now
  t.route = [...route]
  return OK
}

export function sendTrain(s: GameState, trainId: number, to: StationId, now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  if (to === t.at) return fail('alreadyHere')
  const p = pathInRoute(t.route, t.at, to)
  if (!p) return fail('notInRoute')
  return sendAlong(s, trainId, p.path, now)
}

/**
 * 고른 역 순서(path[0]은 지금 역)대로 달리게 한다.
 * 이웃한 역끼리 노선 안의 구간으로 이어져 있어야 하고, 마지막 역은 내 역이어야 한다. 왔던 역으로 되돌아가도 된다.
 */
export function sendAlong(s: GameState, trainId: number, path: StationId[], now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  if (path[0] !== t.at) return fail('pathStart')
  if (path.length < 2) return fail('alreadyHere')
  let km = 0
  for (let i = 1; i < path.length; i++) {
    const seg = segmentBetween(path[i - 1], path[i])
    if (!seg || !t.route.includes(seg.id)) return fail('notInRoute')
    km += segmentKm(seg)
  }
  const to = path[path.length - 1]
  if (!(to in s.stations)) return fail('destNotOwned')
  const fuel = currentFuel(s, t, now)
  const need = km * fuelPerKm(t)
  if (fuel + 1e-9 < need) return fail('notEnoughFuel')
  t.fuelKm = fuel
  t.fuelUpdatedAt = now
  t.trip = { path: [...path], km, departAt: now, arriveAt: now + (km / speedKmPerMin(t)) * 60_000, fuel: need }
  return OK
}

/** 지나간 역의 일감을 배달하고, 도착 시각이 되었으면 도착시킨다. */
export function arriveIfDue(s: GameState, t: Train, now: number): boolean {
  if (!t.trip) return false
  deliverAlongTrip(s, t, now)
  if (now < t.trip.arriveAt) return false
  t.at = t.trip.path[t.trip.path.length - 1]
  t.cameFrom = t.trip.path[t.trip.path.length - 2]
  t.fuelKm = Math.max(0, t.fuelKm - (t.trip.fuel ?? 0))
  t.fuelUpdatedAt = t.trip.arriveAt
  t.trip = null
  return true
}

export function trainPosition(t: Train, now: number): { lat: number; lon: number } {
  if (!t.trip) { const st = station(t.at); return { lat: st.lat, lon: st.lon } }
  const { path, departAt, arriveAt, km } = t.trip
  const frac = Math.min(1, Math.max(0, (now - departAt) / (arriveAt - departAt || 1)))
  let left = frac * km
  for (let i = 0; i < path.length - 1; i++) {
    const a = station(path[i]), b = station(path[i + 1])
    const segLen = segmentKm(segmentBetween(path[i], path[i + 1])!)
    if (left <= segLen || i === path.length - 2) {
      const f = segLen === 0 ? 1 : Math.min(1, left / segLen)
      if (f === 0) return { lat: a.lat, lon: a.lon }
      if (f === 1) return { lat: b.lat, lon: b.lon }
      return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }
    }
    left -= segLen
  }
  const last = station(path[path.length - 1])
  return { lat: last.lat, lon: last.lon }
}

function carsOfKind(t: Train, kind: CarKind): number {
  return t.cars.filter(c => c.kind === kind).length
}
function jobsNeedingKind(s: GameState, t: Train, kind: CarKind): number {
  return s.jobs.filter(j => 'train' in j.at && j.at.train === t.id && (kind === 'passenger' ? j.kind === 'passenger' : kind === 'cargo' && j.kind !== 'passenger')).length
}

export function attachCar(s: GameState, trainId: number, kind: CarKind, fuelType: TrainType | undefined, now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  if (kind === 'fuel') {
    if (fuelType !== t.type) return fail('fuelTypeMismatch')
    if (!s.inventory.fuelCars.includes(fuelType)) return fail('noCarInInventory')
  } else if ((kind === 'passenger' ? s.inventory.passengerCars : s.inventory.cargoCars) <= 0) {
    return fail('noCarInInventory')
  }
  if (t.cars.length >= maxCars(t)) return fail('tooManyCars')
  if (kind === 'fuel') {
    settleFuel(s, t, now)
    s.inventory.fuelCars.splice(s.inventory.fuelCars.indexOf(fuelType!), 1)
    t.cars.push({ kind: 'fuel', fuelType })
  } else {
    if (kind === 'passenger') s.inventory.passengerCars--
    else s.inventory.cargoCars--
    t.cars.push({ kind })
  }
  return OK
}

export function detachCar(s: GameState, trainId: number, index: number, now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  const car = t.cars[index]
  if (!car) return fail('noCar')
  if (car.kind !== 'fuel' && jobsNeedingKind(s, t, car.kind) > carsOfKind(t, car.kind) - 1) return fail('carNotEmpty')
  settleFuel(s, t, now)
  t.cars.splice(index, 1)
  if (car.kind === 'fuel') { s.inventory.fuelCars.push(car.fuelType!); t.fuelKm = Math.min(t.fuelKm, fuelCapacityKm(t)) }
  else if (car.kind === 'passenger') s.inventory.passengerCars++
  else s.inventory.cargoCars++
  return OK
}

export function assembleTrain(s: GameState, type: TrainType, at: StationId, now: number): Result {
  const i = s.inventory.locomotives.indexOf(type)
  if (i < 0) return fail('noLocomotive')
  if (!(at in s.stations)) return fail('stationNotOwned')
  s.inventory.locomotives.splice(i, 1)
  s.trains.push({
    id: s.nextTrainId++, type, upgrades: { speed: 0, pull: 0, eff: 0 }, cars: [], route: [], at,
    trip: null, fuelKm: CFG.fuelTankKm[type], fuelUpdatedAt: now,
  })
  return OK
}

export function instantRefuel(s: GameState, trainId: number, now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (!parkedAtOwned(s, t)) return fail('notAtOwnedStation')
  if (currentFuel(s, t, now) >= fuelCapacityKm(t)) return fail('fuelFull')
  if (s.tickets < CFG.instantRefuelTickets) return fail('notEnoughTickets')
  s.tickets -= CFG.instantRefuelTickets
  t.fuelKm = fuelCapacityKm(t)
  t.fuelUpdatedAt = now
  return OK
}

export function fastArriveCost(t: Train, now: number): number {
  if (!t.trip) return 0
  return Math.ceil(Math.max(0, t.trip.arriveAt - now) / CFG.fastArriveMsPerTicket)
}

export function fastArrive(s: GameState, trainId: number, now: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (!t.trip) return fail('trainNotMoving')
  const cost = fastArriveCost(t, now)
  if (s.tickets < cost) return fail('notEnoughTickets')
  s.tickets -= cost
  t.trip.arriveAt = Math.min(t.trip.arriveAt, now)
  arriveIfDue(s, t, now)
  return OK
}

/** 기차 노선의 색. 따로 고르지 않았으면 기차 번호 순서대로 팔레트에서 고른다. */
export function routeColor(t: Train): number {
  return t.color ?? CFG.routeColors[(t.id - 1) % CFG.routeColors.length]
}

export function setRouteColor(s: GameState, trainId: number, color: number): Result {
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (!CFG.routeColors.includes(color)) return fail('badColor')
  t.color = color
  return OK
}
