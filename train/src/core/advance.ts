import { CFG } from './config'
import { spawnJob } from './jobs'
import { checkAchievements, localDay, rollDailyMissions } from './missions'
import { arriveIfDue } from './trains'
import type { GameState } from './types'

/** 마지막 처리 시각부터 now까지 일어난 일을 처리한다. 꺼 두었다 켰을 때도 같은 함수로 따라잡는다. */
export function advance(s: GameState, now: number): void {
  if (now < s.lastTick) rewindClock(s, now)
  for (const t of s.trains) arriveIfDue(s, t, now)
  for (const st of Object.keys(s.stations)) {
    if (s.nextSpawnAt[st] === undefined) s.nextSpawnAt[st] = now
    while (s.nextSpawnAt[st] <= now) {
      if (!spawnJob(s, st)) { s.nextSpawnAt[st] = now + CFG.jobSpawnMs; break }
      s.nextSpawnAt[st] += CFG.jobSpawnMs
    }
  }
  if (localDay(now) > s.missions.day) rollDailyMissions(s, now)
  checkAchievements(s)
  s.lastTick = now
}

/**
 * 기기 시계가 거꾸로 갔을 때: 미래로 잡혀 있는 시각을 지금으로 당긴다.
 * 보상은 모두 배달·미션 받기에서만 생기므로 다시 처리해도 두 번 지급되지 않는다.
 */
function rewindClock(s: GameState, now: number): void {
  for (const st of Object.keys(s.nextSpawnAt)) if (s.nextSpawnAt[st] > now) s.nextSpawnAt[st] = now
  for (const t of s.trains) {
    if (t.fuelUpdatedAt > now) t.fuelUpdatedAt = now
    if (t.trip && t.trip.departAt > now) {
      const shift = t.trip.departAt - now
      t.trip.departAt -= shift
      t.trip.arriveAt -= shift
    }
  }
}
