import { T } from './text'
import type { UICtx } from './context'

/** 새 게임 확인 창. 실수로 지우지 않도록 한 번 더 묻는다. */
export function renderNewGame(c: UICtx): string {
  return `<div class="newgame"><h2>${T.newGame.title}</h2><p>${T.newGame.warn}</p>${c.a.btn(T.newGame.confirm, () => c.newGame(), { primary: true })}</div>`
}
