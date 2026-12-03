import { CFG } from '../core/config'
import { station, type StationId } from '../core/data'
import { buildFacility, buyStation, stationPrice, stationUpgradePrice, upgradeStation } from '../core/economy'
import { jobReward, jobsAt, storageCapacity } from '../core/jobs'
import { FACILITY_TYPES } from '../core/types'
import { esc, num } from './dom'
import { T } from './text'
import type { UICtx } from './context'

export function renderStation(c: UICtx, id: StationId): string {
  const s = c.state()
  const st = station(id)
  const own = s.stations[id]
  let h = `<h2>${esc(st.name)}</h2>`
  if (!own) {
    h += `<p class="muted">${T.station.notOwned}. ${T.station.passThrough}</p>`
    h += c.a.btn(`${T.station.buy} (● ${num(stationPrice(id))})`, () => c.act((g, now) => buyStation(g, id, now)), { primary: true })
    return h
  }
  const jobs = jobsAt(s, id)
  h += `<p>${T.station.owned} · ${T.station.level} ${own.level}/${CFG.stationMaxLevel} · ${T.station.storage} ${jobs.length}/${storageCapacity(s, id)}</p>`
  if (own.level < CFG.stationMaxLevel) {
    // 올리면 무엇이 늘어나는지 미리 보여 준다
    const extra = storageCapacity(s, id) - CFG.storageSlots(own.level)
    h += `<p class="muted">${T.station.nextLevel}: ${T.station.storage} ${storageCapacity(s, id)} → ${CFG.storageSlots(own.level + 1) + extra}, ${T.station.facilities} ${CFG.facilitySlots(own.level)} → ${CFG.facilitySlots(own.level + 1)}</p>`
    h += c.a.btn(`${T.station.upgrade} (● ${num(stationUpgradePrice(own.level))})`, () => c.act(g => upgradeStation(g, id)))
  }
  h += `<h3>${T.station.facilities} ${own.facilities.length}/${CFG.facilitySlots(own.level)}</h3><ul>`
  for (const f of own.facilities) h += `<li><b>${T.facility[f]}</b> <span class="muted">${T.facilityDesc[f]}</span></li>`
  h += '</ul>'
  if (own.facilities.length < CFG.facilitySlots(own.level)) {
    h += '<div class="grid">'
    for (const f of FACILITY_TYPES.filter(f => !own.facilities.includes(f))) {
      h += `<div class="item"><b>${T.facility[f]}</b><span class="muted">${T.facilityDesc[f]}</span>${c.a.btn(`${T.station.build} ● ${num(CFG.facilityCost)}`, () => c.act((g, now) => buildFacility(g, id, f, now)))}</div>`
    }
    h += '</div>'
  }
  h += `<h3>${T.station.waiting}</h3>`
  h += jobs.length ? `<ul>${jobs.map(j => `<li>${jobLine(c, j.id)}</li>`).join('')}</ul>` : `<p class="muted">${T.station.none}</p>`
  return h
}

export function jobLine(c: UICtx, jobId: number): string {
  const s = c.state()
  const j = s.jobs.find(x => x.id === jobId)!
  const reward = j.kind === 'crate' ? T.crate[j.crateTier!] : `● ${num(jobReward(s, j))}`
  const transfer = j.transfer ? ` <span class="tag transfer">환승</span>` : ''
  return `<span class="tag ${j.kind}">${T.job[j.kind]}</span> ${esc(station(j.from).name)} ${T.train.to} <b>${esc(station(j.to).name)}</b> · ${reward}${transfer}`
}
