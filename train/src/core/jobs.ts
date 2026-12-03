import { CFG } from './config'
import { SEGMENTS, station, type StationId } from './data'
import { distanceKm } from './geo'
import { nextRandom } from './rng'
import { findTrain } from './trains'
import { pathInRoute } from './graph'
import { fail, OK, type GameState, type Job, type Result } from './types'

export function storageCapacity(s: GameState, st: StationId): number {
  const own = s.stations[st]
  if (!own) return 0
  return CFG.storageSlots(own.level) + (own.facilities.includes('warehouse') ? CFG.warehouseExtraSlots : 0)
}

export function jobsAt(s: GameState, st: StationId): Job[] {
  return s.jobs.filter(j => 'station' in j.at && j.at.station === st)
}
export function jobsOn(s: GameState, trainId: number): Job[] {
  return s.jobs.filter(j => 'train' in j.at && j.at.train === trainId)
}

/** 전체 철도망에서 두 역 사이 구간 수(호텔 효과용). */
function hops(from: StationId, to: StationId): number {
  const dist = new Map([[from, 0]])
  const queue = [from]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === to) return dist.get(cur)!
    for (const seg of SEGMENTS) {
      const next = seg.a === cur ? seg.b : seg.b === cur ? seg.a : null
      if (next && !dist.has(next)) { dist.set(next, dist.get(cur)! + 1); queue.push(next) }
    }
  }
  return Infinity
}

export function jobKm(from: StationId, to: StationId): number {
  return distanceKm(station(from), station(to))
}

export function spawnJob(s: GameState, st: StationId): Job | null {
  const own = s.stations[st]
  if (!own || jobsAt(s, st).length >= storageCapacity(s, st)) return null
  const dests = Object.keys(s.stations).filter(id => id !== st)
  if (dests.length === 0) return null
  const hotel = own.facilities.includes('hotel')
  const weights = dests.map(d => (hotel && hops(st, d) >= 2 ? CFG.facilityEffect.hotelFarWeight : 1))
  let r = nextRandom(s) * weights.reduce((a, b) => a + b, 0)
  let to = dests[dests.length - 1]
  for (let i = 0; i < dests.length; i++) { r -= weights[i]; if (r < 0) { to = dests[i]; break } }

  const km = jobKm(st, to)
  const crateChance = CFG.crateJobChance * (own.facilities.includes('souvenir') ? CFG.facilityEffect.souvenirCrate : 1)
  const roll = nextRandom(s)
  let job: Job
  // 생기는 순간의 노선으로, 기차 하나가 출발역에서 목적지까지 갈 수 있는지 본다
  const transfer = !s.trains.some(t => pathInRoute(t.route, st, to) !== null)
  const base = { id: s.nextJobId++, from: st, to, transfer, at: { station: st } }
  if (roll < crateChance) {
    job = { ...base, kind: 'crate', baseReward: 0, crateTier: CFG.crateJobTier(km) }
  } else {
    const kind = nextRandom(s) < CFG.passengerShare ? 'passenger' : 'cargo'
    const rw = CFG.reward[kind]
    job = { ...base, kind, baseReward: Math.round(rw.base + rw.perKm * km) }
  }
  s.jobs.push(job)
  return job
}

export function jobReward(s: GameState, job: Job): number {
  let r = job.baseReward
  if (job.kind === 'passenger' && s.stations[job.to]?.facilities.includes('restaurant')) r *= CFG.facilityEffect.restaurantPassenger
  if (s.stations[job.from]?.facilities.includes('store')) r *= CFG.facilityEffect.storeOrigin
  if (job.transfer) r *= CFG.transferJobBonus
  return Math.round(r)
}

function freeCars(s: GameState, trainId: number, passenger: boolean): number {
  const t = findTrain(s, trainId)!
  const cars = t.cars.filter(c => c.kind === (passenger ? 'passenger' : 'cargo')).length
  const used = jobsOn(s, trainId).filter(j => (j.kind === 'passenger') === passenger).length
  return cars - used
}

export function loadJob(s: GameState, trainId: number, jobId: number, now: number): Result {
  void now
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  const job = s.jobs.find(j => j.id === jobId)
  if (!job || !('station' in job.at) || job.at.station !== t.at) return fail('jobNotHere')
  if (freeCars(s, trainId, job.kind === 'passenger') <= 0) return fail('noFreeCar')
  job.at = { train: trainId }
  return OK
}

export function unloadJob(s: GameState, trainId: number, jobId: number, now: number): Result {
  void now
  const t = findTrain(s, trainId)
  if (!t) return fail('noTrain')
  if (t.trip) return fail('trainMoving')
  const job = s.jobs.find(j => j.id === jobId)
  if (!job || !('train' in job.at) || job.at.train !== trainId) return fail('jobNotOnTrain')
  if (!(t.at in s.stations)) return fail('stationNotOwned')
  if (t.at === job.to) {
    const stats = s.missions.stats
    if (job.kind === 'crate') {
      s.inventory.crates[job.crateTier!]++
    } else {
      const reward = jobReward(s, job)
      s.coins += reward
      stats.coinsEarned += reward
    }
    stats.delivered++
    stats.deliveredTo[job.to] = (stats.deliveredTo[job.to] ?? 0) + 1
    if (job.transfer) stats.transfersDelivered++
    s.jobs = s.jobs.filter(j => j !== job)
    return OK
  }
  if (jobsAt(s, t.at).length >= storageCapacity(s, t.at)) return fail('storageFull')
  job.at = { station: t.at }
  return OK
}
