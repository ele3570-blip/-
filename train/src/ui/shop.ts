import { CFG } from '../core/config'
import { buyCrate, CRATE_ODDS, openCrate } from '../core/crates'
import { CRATE_TIERS, TRAIN_TYPES } from '../core/types'
import { num } from './dom'
import { T } from './text'
import type { UICtx } from './context'

export function renderShop(c: UICtx): string {
  const s = c.state()
  let h = `<h2>${T.shop}</h2><table>`
  for (const tier of CRATE_TIERS) {
    const have = s.inventory.crates[tier]
    h += `<tr><td><b>${T.crate[tier]}</b></td><td>${T.shopUi.have} ${have}</td><td>${c.a.btn(`${T.shopUi.open} (● ${num(CFG.crateOpenCost[tier])})`, () => c.act(g => {
      const r = openCrate(g, tier)
      if (r.ok) { c.toast(`${T.shopUi.got}: ${T.trainType[r.type]} 부품 ${r.count}개`); return { ok: true } }
      return r
    }), { disabled: !have, primary: true })}${c.a.btn(`${T.shopUi.buy} (🎫 ${CFG.crateShopTickets[tier]})`, () => c.act(g => buyCrate(g, tier)))}</td></tr>`
  }
  h += `</table><h3>${T.shopUi.odds}</h3><table class="odds"><tr><th></th>${TRAIN_TYPES.map(t => `<th>${T.trainType[t]}</th>`).join('')}</tr>`
  for (const tier of CRATE_TIERS) h += `<tr><td>${T.crate[tier]}</td>${TRAIN_TYPES.map(t => `<td>${CRATE_ODDS[tier][t]}</td>`).join('')}</tr>`
  h += `</table><p class="muted">상자 하나에 같은 종류 부품 ${CFG.partsPerCrate.min}~${CFG.partsPerCrate.max}개가 같은 확률로 들어 있습니다.</p>`
  return h
}
