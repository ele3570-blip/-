// 화면 확인: vite preview가 4173 포트에서 떠 있어야 한다.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
const require = createRequire(import.meta.url)
let playwright
try { playwright = require('playwright') } catch {
  playwright = require(execSync('npm root -g').toString().trim() + '/playwright')
}
const URL = process.env.URL ?? 'http://localhost:4173/'
const shot = process.argv[2] ?? 'smoke.png'

const fail = msg => { console.error('smoke FAIL:', msg); process.exit(1) }
const browser = await playwright.chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push(String(e)))

await page.goto(URL)
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.waitForFunction(() => window.__train !== undefined, null, { timeout: 10000 })

const hud = await page.textContent('#hud')
// 개발 모드면 10만으로 채워져 있다
if (!/(^|[^0-9])(1,000|100,000)([^0-9]|$)/.test(hud ?? '')) fail(`HUD: ${hud}`)

const at = async (fn, arg) => page.evaluate(([f, a]) => window.__train[f](a), [fn, arg])
const click = async p => { await page.mouse.click(p.x, p.y); await page.waitForTimeout(150) }

await click(await at('stationScreen', 'seoul'))
if (!(await page.textContent('#panel'))?.includes('서울')) fail('station panel')

// 처음엔 선로가 없으니 서울–대전, 대전–대구 선로부터 산다
for (const seg of ['seoul-daejeon', 'daejeon-daegu']) {
  await click(await at('segmentScreen', seg))
  await page.click('button:has-text("선로 구입")')
  await page.waitForTimeout(150)
  if (!(await page.textContent('#panel'))?.includes('선로 0/1')) fail('track buy ' + seg + ': ' + (await page.textContent('#panel')))
}
await click(await at('trainScreen', 1))
await page.click('text=노선 편집')
await click(await at('segmentScreen', 'seoul-daejeon'))
await click(await at('segmentScreen', 'daejeon-daegu'))
await page.click('text=노선 저장')
await page.click('text=목적지 찍기')
// 가까운 역부터 차례로: 대구를 바로 누르면 안 되고, 대전 다음 대구
await click(await at('stationScreen', 'daegu'))
if ((await page.innerHTML('#panel')).includes('<b>서울 → 대구</b>')) fail('skipped a stop')
await click(await at('stationScreen', 'daejeon'))
await click(await at('stationScreen', 'daegu'))
if (!(await page.innerHTML('#panel')).includes('<b>서울 → 대전 → 대구</b>')) fail('path: ' + (await page.textContent('#panel')))
await page.click('button:text-is("출발")')
if (!(await page.textContent('#panel'))?.includes('남은 시간')) fail('train not moving: ' + (await page.textContent('#panel')))

await page.waitForTimeout(5500) // 자동 저장
await page.reload()
await page.waitForFunction(() => window.__train !== undefined)
const moving = await page.evaluate(() => window.__train.state().trains[0].trip !== null)
if (!moving) fail('save/load')

await click(await at('trainScreen', 1))
await page.screenshot({ path: shot })
if (errors.length) fail('console errors: ' + errors.join(' | '))
await browser.close()
console.log('smoke ok')
