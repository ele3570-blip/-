import { REGIONS } from '../core/data'
import { buyRegion } from '../core/economy'
import { num } from './dom'
import { T } from './text'
import type { UICtx } from './context'

export function renderLicenses(c: UICtx): string {
  const s = c.state()
  let h = `<h2>${T.licenses}</h2><table>`
  for (const r of REGIONS) {
    const owned = s.regions.includes(r.id)
    const right = owned ? `<b>${T.licenseUi.owned}</b>` : r.available ? c.a.btn(`● ${num(r.price)}`, () => c.act(g => buyRegion(g, r.id))) : `<span class="muted">${T.licenseUi.soon}</span>`
    h += `<tr><td>${r.name} 철도 사업권</td><td>${right}</td></tr>`
  }
  return h + '</table>'
}
