import { T } from './text'
import { CFG } from '../core/config'
import { devTopUp } from '../core/economy'
import { num } from './dom'
import type { UICtx } from './context'

export function renderHud(c: UICtx): string {
  const s = c.state()
  const unclaimed = s.missions.daily.filter(m => !m.claimed).length
  return `<div class="money"><span class="coin">● ${num(s.coins)}</span> <span class="ticket">🎫 ${num(s.tickets)}</span></div>
  <div class="menu">${CFG.dev.enabled ? c.a.btn(T.devTopUp, () => c.act(g => devTopUp(g))) : ''}${c.a.btn(`${T.trainList} (${s.trains.filter(t => t.trip).length}/${s.trains.length})`, () => c.setModal('trains'))}${c.a.btn(T.garage, () => c.setModal('garage'))}${c.a.btn(T.shop, () => c.setModal('shop'))}${c.a.btn(`${T.missions}${unclaimed ? ` (${unclaimed})` : ''}`, () => c.setModal('missions'))}${c.a.btn(T.licenses, () => c.setModal('licenses'))}${c.a.btn(T.newGame.button, () => c.setModal('newGame'))}</div>`
}
