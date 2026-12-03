import type { Selection } from '../render/map'
import type { GameState, Result } from '../core/types'
import type { Actions } from './dom'

export type Modal = 'garage' | 'shop' | 'missions' | 'licenses' | null

export interface UISelection extends Selection {
  segment?: string
  pickDestFor?: number
}

export interface UICtx {
  state: () => GameState
  now: () => number
  act: (fn: (s: GameState, now: number) => Result | void) => void
  sel: UISelection
  a: Actions
  setModal: (m: Modal) => void
  toast: (msg: string) => void
}
