import { randInt } from './rng'
import { fail, OK, type DailyMission, type GameState, type Result } from './types'

export function localDay(now: number): string {
  const d = new Date(now)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function statValue(s: GameState, m: Pick<DailyMission, 'kind' | 'station'>): number {
  const st = s.missions.stats
  switch (m.kind) {
    case 'deliver': return st.delivered
    case 'deliverTo': return st.deliveredTo[m.station!] ?? 0
    case 'earn': return st.coinsEarned
    case 'openCrate': return st.cratesOpened
  }
}

export function rollDailyMissions(s: GameState, now: number): void {
  const day = localDay(now)
  if (s.missions.day === day) return
  s.missions.day = day
  const owned = Object.keys(s.stations)
  const templates: Omit<DailyMission, 'startValue'>[] = [
    { id: `${day}-deliver`, kind: 'deliver', target: 10, reward: { tickets: 2 }, claimed: false },
    { id: `${day}-deliverTo`, kind: 'deliverTo', station: owned[randInt(s, owned.length)], target: 3, reward: { crate: 'common' }, claimed: false },
    { id: `${day}-earn`, kind: 'earn', target: 1500, reward: { tickets: 2 }, claimed: false },
    { id: `${day}-openCrate`, kind: 'openCrate', target: 1, reward: { tickets: 1 }, claimed: false },
  ]
  templates.splice(randInt(s, templates.length), 1)
  s.missions.daily = templates.map(m => ({ ...m, startValue: statValue(s, m) }))
}

export function missionProgress(s: GameState, m: DailyMission): number {
  return Math.min(m.target, statValue(s, m) - m.startValue)
}

export function claimMission(s: GameState, id: string): Result {
  const m = s.missions.daily.find(x => x.id === id)
  if (!m) return fail('noMission')
  if (m.claimed) return fail('alreadyClaimed')
  if (missionProgress(s, m) < m.target) return fail('notComplete')
  m.claimed = true
  if (m.reward.tickets) s.tickets += m.reward.tickets
  if (m.reward.crate) s.inventory.crates[m.reward.crate]++
  return OK
}

export const ACHIEVEMENTS: { id: string; check: (s: GameState) => boolean; reward: { tickets: number } }[] = [
  { id: 'firstStation', check: s => Object.keys(s.stations).length >= 4, reward: { tickets: 5 } },
  { id: 'tenStations', check: s => Object.keys(s.stations).length >= 10, reward: { tickets: 10 } },
  { id: 'firstLocomotive', check: s => s.missions.stats.locomotivesBuilt >= 1, reward: { tickets: 5 } },
  { id: 'firstTransfer', check: s => s.missions.stats.transfersDelivered >= 1, reward: { tickets: 3 } },
  { id: 'hundredDeliveries', check: s => s.missions.stats.delivered >= 100, reward: { tickets: 10 } },
  { id: 'farEnds', check: s => (s.missions.stats.deliveredTo.sapporo ?? 0) > 0 && (s.missions.stats.deliveredTo.kunming ?? 0) > 0, reward: { tickets: 5 } },
]

export function checkAchievements(s: GameState): string[] {
  const got: string[] = []
  for (const a of ACHIEVEMENTS) {
    if (s.missions.achievements.includes(a.id) || !a.check(s)) continue
    s.missions.achievements.push(a.id)
    s.tickets += a.reward.tickets
    got.push(a.id)
  }
  return got
}
