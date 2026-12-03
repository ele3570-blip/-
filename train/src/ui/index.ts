import type { GameState, Result } from '../core/types'
import { checkAchievements } from '../core/missions'
import { Actions } from './dom'
import { reasonText, T } from './text'
import type { Modal, UICtx, UISelection } from './context'
import { renderHud } from './hud'
import { renderStation } from './stationPanel'
import { renderTrain } from './trainPanel'
import { renderSegment } from './segmentPanel'
import { renderGarage } from './garage'
import { renderTrainList } from './trainList'
import { renderNewGame } from './newGame'
import { renderShop } from './shop'
import { renderMissions } from './missionsPanel'
import { renderLicenses } from './licensePanel'

export function mountUI(
  root: HTMLElement,
  getState: () => GameState,
  sel: UISelection,
  onChange: (s: GameState, now: number) => void,
  focusTrain: (id: number) => void = () => {},
  onNewGame: () => void = () => {},
) {
  root.innerHTML = `<div id="hud"></div><div id="panel" hidden></div><div id="modal" hidden><div class="box"></div></div><div id="toast"></div>`
  const hud = root.querySelector<HTMLElement>('#hud')!
  const panel = root.querySelector<HTMLElement>('#panel')!
  const modal = root.querySelector<HTMLElement>('#modal')!
  const modalBox = modal.querySelector<HTMLElement>('.box')!
  const toastEl = root.querySelector<HTMLElement>('#toast')!
  const a = new Actions()
  a.bind(root)
  let current: Modal = null
  let lastHtml = ''
  let toastTimer = 0

  const toast = (msg: string) => {
    toastEl.textContent = msg
    toastEl.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2000)
  }

  const act = (fn: (s: GameState, now: number) => Result | void) => {
    const s = getState(), now = Date.now()
    onChange(s, now) // 먼저 시간 흐름을 처리한다
    const r = fn(s, now)
    if (r && !r.ok) toast(reasonText(r.reason))
    for (const id of checkAchievements(s)) toast(`${T.achieved}: ${T.achievement[id]}`)
    onChange(s, now)
    refresh(true)
  }

  const ctx: UICtx = {
    state: getState, now: () => Date.now(), act, sel, a, toast,
    setModal: m => { current = m; refresh(true) }, focusTrain,
    newGame: () => { current = null; clearSelection(); onNewGame(); refresh(true) },
  }

  function refresh(force = false) {
    a.reset()
    const hudHtml = renderHud(ctx)
    let panelHtml = ''
    if (sel.train !== undefined || sel.editRouteOf !== undefined) panelHtml = renderTrain(ctx, sel.editRouteOf ?? sel.train!)
    else if (sel.station) panelHtml = renderStation(ctx, sel.station)
    else if (sel.segment) panelHtml = renderSegment(ctx, sel.segment)
    if (panelHtml) panelHtml = a.btn('×', () => { clearSelection(); refresh(true) }) + panelHtml
    let modalHtml = ''
    if (current) {
      const body = current === 'newGame' ? renderNewGame(ctx) : current === 'trains' ? renderTrainList(ctx) : current === 'garage' ? renderGarage(ctx) : current === 'shop' ? renderShop(ctx) : current === 'missions' ? renderMissions(ctx) : renderLicenses(ctx)
      modalHtml = a.btn(T.close, () => ctx.setModal(null)) + body
    }
    const all = hudHtml + '|' + panelHtml + '|' + modalHtml
    if (!force && all === lastHtml) return
    lastHtml = all
    hud.innerHTML = hudHtml
    panel.innerHTML = panelHtml
    panel.hidden = !panelHtml
    modalBox.innerHTML = modalHtml
    modal.hidden = !modalHtml
  }

  function clearSelection() {
    sel.station = undefined; sel.train = undefined; sel.segment = undefined
    sel.editRouteOf = undefined; sel.draftRoute = undefined; sel.pickDestFor = undefined; sel.pickPath = undefined
  }

  return { refresh, act, clearSelection, toast }
}
