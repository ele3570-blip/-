import { newGame } from '../src/core/state'

/** 새 게임에 서울–대전–대구–부산 선로를 1개씩 깔아 둔 상태(게임 규칙 테스트용). */
export function korea(now: number, seed?: number) {
  const s = newGame(now, seed)
  for (const id of ['seoul-daejeon', 'daejeon-daegu', 'daegu-busan']) s.tracks[id] = 1
  return s
}
