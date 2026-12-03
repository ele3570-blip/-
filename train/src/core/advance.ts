import { CFG } from './config'
import { spawnJob } from './jobs'
import { checkAchievements, rollDailyMissions } from './missions'
import { arriveIfDue } from './trains'
import type { GameState } from './types'

/** 마지막 처리 시각부터 now까지 일어난 일을 처리한다. 꺼 두었다 켰을 때도 같은 함수로 따라잡는다. */
export function advance(s: GameState, now: number): void {
  if (now < s.lastTick) return // 기기 시계가 거꾸로 가면 아무것도 하지 않는다
  for (const t of s.trains) arriveIfDue(s, t, now)
  for (const st of Object.keys(s.stations)) {
    if (s.nextSpawnAt[st] === undefined) s.nextSpawnAt[st] = now
    while (s.nextSpawnAt[st] <= now) {
      if (!spawnJob(s, st)) { s.nextSpawnAt[st] = now + CFG.jobSpawnMs; break }
      s.nextSpawnAt[st] += CFG.jobSpawnMs
    }
  }
  rollDailyMissions(s, now)
  checkAchievements(s)
  s.lastTick = now
}
