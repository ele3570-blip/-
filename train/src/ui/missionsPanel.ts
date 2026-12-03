import { station } from '../core/data'
import { ACHIEVEMENTS, claimMission, missionProgress } from '../core/missions'
import type { DailyMission } from '../core/types'
import { esc } from './dom'
import { T } from './text'
import type { UICtx } from './context'

function name(m: DailyMission): string {
  switch (m.kind) {
    case 'deliver': return T.missionName.deliver(m.target)
    case 'deliverTo': return T.missionName.deliverTo(m.target, station(m.station!).name)
    case 'earn': return T.missionName.earn(m.target)
    case 'openCrate': return T.missionName.openCrate(m.target)
  }
}
function reward(m: DailyMission): string {
  return m.reward.tickets ? `🎫 ${m.reward.tickets}` : T.crate[m.reward.crate!]
}

export function renderMissions(c: UICtx): string {
  const s = c.state()
  let h = `<h2>${T.missions}</h2><h3>${T.missionUi.daily}</h3><ul>`
  for (const m of s.missions.daily) {
    const p = missionProgress(s, m)
    h += `<li>${esc(name(m))} — ${p}/${m.target} · ${reward(m)} ${m.claimed ? `<span class="muted">${T.missionUi.claimed}</span>` : c.a.btn(T.missionUi.claim, () => c.act(g => claimMission(g, m.id)), { disabled: p < m.target, primary: true })}</li>`
  }
  h += `</ul><h3>${T.missionUi.achievements}</h3><ul>`
  for (const a of ACHIEVEMENTS) {
    const done = s.missions.achievements.includes(a.id)
    h += `<li>${done ? '✅' : '⬜'} ${T.achievement[a.id]} · 🎫 ${a.reward.tickets}</li>`
  }
  return h + '</ul>'
}
