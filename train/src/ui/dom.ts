/** 패널을 HTML 문자열로 그리고, 버튼은 data-act 번호로 동작을 연결한다. */
export class Actions {
  private fns = new Map<string, () => void>()
  private n = 0
  reset() { this.fns.clear(); this.n = 0 }
  btn(label: string, fn: () => void, opts: { disabled?: boolean; primary?: boolean; cls?: string; style?: string; title?: string } = {}): string {
    const id = String(this.n++)
    this.fns.set(id, fn)
    const cls = [opts.primary ? 'primary' : '', opts.cls ?? ''].filter(Boolean).join(' ')
    return `<button data-act="${id}"${opts.disabled ? ' disabled' : ''}${cls ? ` class="${esc(cls)}"` : ''}${opts.style ? ` style="${esc(opts.style)}"` : ''}${opts.title ? ` title="${esc(opts.title)}"` : ''}>${esc(label)}</button>`
  }
  bind(root: HTMLElement) {
    root.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button[data-act]') as HTMLButtonElement | null
      if (!b || b.disabled) return
      this.fns.get(b.dataset.act!)?.()
    })
  }
}

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

export const num = (n: number) => Math.floor(n).toLocaleString('ko-KR')
