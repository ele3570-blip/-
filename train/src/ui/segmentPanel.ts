import { CFG } from '../core/config'
import { segment, segmentKm } from '../core/data'
import { trackUpgradePrice, upgradeTrack } from '../core/economy'
import { trackUsage } from '../core/graph'
import { num } from './dom'
import { T } from './text'
import { routeName } from './trainPanel'
import type { UICtx } from './context'

export function renderSegment(c: UICtx, id: string): string {
  const s = c.state()
  const n = s.tracks[id]
  let h = `<h2>${T.segment.title} ${routeName(id)}</h2>`
  const info = n === 0 ? T.segment.none : `${T.segment.tracks} ${trackUsage(s, id)}/${n} (최대 ${CFG.trackMax})`
  h += `<p>${num(segmentKm(segment(id)))} ${T.segment.km} · ${info}</p>`
  if (n < CFG.trackMax) h += c.a.btn(`${n === 0 ? T.segment.buy : T.segment.upgrade} (● ${num(trackUpgradePrice(id, n))})`, () => c.act(g => upgradeTrack(g, id)), { primary: true })
  return h
}
