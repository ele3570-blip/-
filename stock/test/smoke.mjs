// 화면 스모크 테스트: node stock/test/smoke.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.resolve(here, '../index.html');
const shots = process.env.SHOTS; // 스크린샷 폴더(선택)
let failed = 0;
const check = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) failed++; };

const browser = await chromium.launch();
try {
  // 데스크톱: 한 판 끝까지
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.click('#newGame');
  await page.fill('.card[data-i="0"] input.qty', '1');
  await page.click('.card[data-i="0"] button.buy');
  check((await page.textContent('#cash')).includes('90,000'), '1주 사면 현금 90,000원');
  if (shots) await page.screenshot({ path: path.join(shots, 'desktop.png') });
  // 넓은 화면: 위 줄 종목 3개 + 순위, 아래 줄 종목 4개
  const boxes = await page.evaluate(() => [...document.querySelectorAll('.card'), document.getElementById('side')]
    .map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top) }; }));
  const top = boxes[0].y, side = boxes[7];
  check([1, 2].every(k => boxes[k].y === top) && side.y === top && side.x > boxes[2].x, '위 줄: 종목 3개 + 순위');
  check([3, 4, 5, 6].every(k => boxes[k].y === boxes[3].y && boxes[k].y > top) && boxes[3].x === boxes[0].x && boxes[6].x === side.x, '아래 줄: 종목 4개');
  await page.fill('.card[data-i="1"] input.qty', '5');
  await page.fill('.card[data-i="0"] input.qty', '1');
  await page.click('.card[data-i="0"] button.buy');
  check((await page.inputValue('.card[data-i="1"] input.qty')) === '5', '다른 종목 매매 후에도 입력한 수량 유지');
  await page.fill('.card[data-i="2"] input.qty', '7');
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.waitForTimeout(100);
  check((await page.inputValue('.card[data-i="2"] input.qty')) === '7', '창 크기가 바뀌어도 입력한 수량 유지');
  await page.click('.card[data-i="3"] button.hint');
  await page.click('#askBtns button[data-k="1"]');
  check((await page.textContent('#cash')).includes('90,000'), '힌트 → 10,000원 교환 (80,000 + 10,000)');
  await page.click('.card[data-i="3"] button.hint');
  await page.click('#askBtns button[data-k="0"]');
  check((await page.textContent('.card[data-i="3"] .badge')).includes('1/3'), '힌트 → 규칙 미리 보기');
  await page.click('.card[data-i="4"] button.secret');
  await page.click('#askBtns button[data-k="0"]');
  check((await page.textContent('#secret')).includes('사용함'), '시크릿 확인창 → 사용');
  await page.click('#endRound');
  check((await page.textContent('#round')).includes('2'), '라운드 마침 → 2라운드');
  // 새로고침 후 이어 하기
  await page.reload();
  check(await page.isVisible('#continueGame'), '저장된 판이 있으면 이어 하기 버튼');
  await page.click('#continueGame');
  check((await page.textContent('#round')).includes('2'), '이어 하기 → 2라운드 유지');
  for (let k = 0; k < 19; k++) await page.click('#endRound');
  check(await page.isVisible('#result'), '20라운드 뒤 결과 화면');
  check((await page.locator('#result .rule-row').count()) === 7, '결과에 규칙 7개');
  check(!(await page.textContent('#result')).includes('▢'), '결과 규칙은 전부 공개');
  check((await page.textContent('#result')).includes('최고 기록'), '첫 판은 최고 기록 표시');
  if (shots) await page.screenshot({ path: path.join(shots, 'result.png'), fullPage: true });
  await page.click('#look');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(100);
  check(!(await page.isVisible('#result')), '판 다시 보기 후 창 크기를 바꿔도 결과 화면이 다시 뜨지 않음');
  check(errors.length === 0, '콘솔 오류 없음 ' + errors.join(' | '));

  // 모바일 폭
  const m = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await m.goto(url);
  await m.click('#newGame');
  const sw = await m.evaluate(() => document.documentElement.scrollWidth);
  check(sw <= 375, '375px 폭에서 가로 스크롤 없음 (' + sw + ')');
  if (shots) await m.screenshot({ path: path.join(shots, 'mobile.png'), fullPage: true });
} finally {
  await browser.close();
}
console.log(failed ? `${failed}개 실패` : '모두 통과');
process.exit(failed ? 1 : 0);
