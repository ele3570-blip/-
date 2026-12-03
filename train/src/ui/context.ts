import type { Selection } from '../render/map'
import type { GameState, Result } from '../core/types'
import type { Actions } from './dom'

export type Modal = 'trains' | 'garage' | 'shop' | 'missions' | 'licenses' | 'newGame' | null

export interface UISelection extends Selection {
}

export interface UICtx {
  state: () => GameState
  now: () => number
  act: (fn: (s: GameState, now: number) => Result | void) => void
  sel: UISelection
  a: Actions
  setModal: (m: Modal) => void
  toast: (msg: string) => void
  /** 지도를 이 기차 쪽으로 옮긴다 */
  focusTrain: (id: number) => void
  /** 지금 게임을 버리고 새로 시작한다 */
  newGame: () => void
}
