# 숨은 시세 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 브라우저에서 바로 여는 1인용 '숨은 규칙 주식 게임'(나 + 봇 7명, 20라운드).

**Architecture:** `stock/engine.js`는 DOM 없는 순수 로직(규칙, 매매, 정산, 시크릿, 힌트, 봇, 화면용 view). 상태는 JSON 하나이고 난수 상태도 그 안에 있어 localStorage에 그대로 저장된다. `stock/ui.js`가 view를 그리고 입력을 엔진 함수로 넘긴다.

**Tech Stack:** 순수 HTML/CSS/JS(빌드 없음), Node 22 `node:test`로 엔진 테스트, Playwright로 화면 스모크 테스트.

**Spec:** `docs/superpowers/specs/2026-12-13-hidden-market-design.md`

## Global Constraints
- 방송 게임 이름·회사 이름·규칙을 쓰지 않는다. 회사: 노을식품, 파도해운, 별빛게임즈, 단단건설, 바람에너지, 새싹바이오, 은하통신.
- 시작 현금 100,000원, 시작가 10,000원, 최저가 100원, 가격은 10원 단위 반올림.
- 20라운드. 규칙 공개 단계: 1·6·11·16라운드 시작에 단계 0·1·2·3.
- 시크릿: 1인 1회, 쓴 다음 2라운드 가림, 같은 라운드 같은 종목 겹치면 효과 1회·전원 소멸, 사용자 비공개.
- 힌트 토큰 3개, 15라운드까지, 미리보기 1단계 또는 10,000원 교환.
- 화면 문구는 한국어. `engine.js`는 브라우저(`window.HM`)와 Node(`module.exports`) 둘 다에서 로드된다.

## Review Focus
1. 잔액·보유량을 넘는 주문, 0·음수·소수 수량 → 거부하고 상태는 그대로(Task 1 테스트).
2. 가려진 종목을 사고팔 때 화면에 가격이나 현금으로 값이 새지 않기(Task 2 view 테스트).
3. 저장된 판을 새로고침 후 이어 하면 같은 결과(직렬화 왕복 후 같은 시드 진행 결과 동일, Task 2 테스트).
4. 가격이 크게 떨어져도 100원 아래로 내려가지 않고, 정산 결과가 정수 10원 단위(Task 1 테스트).
5. 20라운드 뒤에는 매매·라운드 진행이 막히고 결과 화면만 보임(Task 2 테스트).

---

### Task 1: 엔진 핵심 — 난수, 새 판, 매매, 규칙 12종, 정산, 규칙 문장

**Files:**
- Create: `stock/engine.js`
- Test: `stock/test/engine.test.js`

**Interfaces:**
- Produces:
  - `HM.CFG = {rounds:20, startCash:100000, startPrice:10000, minPrice:100, revealRounds:[1,6,11,16], hintTokens:3, hintLastRound:15, hintCash:10000, secretLen:2}`
  - `HM.COMPANIES: string[7]`
  - `HM.rand(state) -> number in [0,1)` (mulberry32, `state.rng`를 갱신)
  - `HM.newGame(seed:number) -> State`. State: `{seed, rng, round:1, over:false, prices:number[7], prevDir:(-1|0|1)[7], history:number[][] (라운드별 가격), players:Player[8], rules:{kind,params}[7], buys:number[7], sells:number[7], lastBuys, lastSells, secrets:[{stock,from,to}], pendingSecrets:[{pid,stock}], extraStage:number[7], memo:string[7], log:string[]}`. Player: `{id, name, human:bool, style:string|null, cash, shares:number[7], secretUsed:bool, minAsset}`. players[0]이 사람.
  - `HM.buy(state, pid, stock, qty) -> {ok:true}|{ok:false, error:string}`, `HM.sell(...)` 같은 형태. 체결 시 `state.buys/sells[stock]` 누적.
  - `HM.holdings(state) -> number[7]`, `HM.asset(state, pid) -> number`
  - `HM.RULE_KINDS: {[kind]: {hint:string, make(state, stock)->params, tokens(params)->[{t:string, s:1|2|3}], effect(params, ctx)->{pct:number}|{won:number}}}`
  - `HM.settle(state)`: 규칙으로 새 가격 계산, `prevDir`·`history` 갱신, `lastBuys/lastSells`에 이번 매매량 옮기고 `buys/sells` 0으로.
  - `HM.stageFor(state, stock) -> 0..3` (전역 단계와 `extraStage` 중 큰 값), `HM.ruleText(state, stock, stage) -> string` (공개 안 된 조각은 `▢`)

규칙 12종(kind: 문장 요지 / 숫자 범위). "X"는 자기 아닌 다른 종목, 지난 라운드 기준은 `prevDir`:
1. `holdInverse`: 보유 총량이 1주 늘 때마다 −D원, 줄 때마다 +D원 / D 100~300(50 단위)
2. `holdBand`: 보유 총량이 lo~hi주면 +U원, 아니면 −D원 / lo 5~20, hi=lo+10~25, U 600~1500, D 300~900
3. `buyRace`: 이 종목 매수량이 X 매수량보다 많으면 +U원, 아니면 −D원
4. `follow`: 지난 라운드 X가 올랐으면 +p%, 아니면 −q% / p 5~15, q 3~8
5. `contrary`: 지난 라운드 X가 내렸으면 +p%, 아니면 −q%
6. `mood`: 지난 라운드 다른 종목 중 오른 수가 내린 수보다 많으면 +p%, 아니면 −q%
7. `sellPressure`: 이번 라운드 매도량이 매수량보다 많으면 +U원, 아니면 −D원
8. `volume`: 이번 라운드 매수+매도가 T주 이상이면 +p%, 아니면 −q% / T 10~40
9. `pattern`: 길이 3~4의 오름/내림 순서를 반복(오름 +U원, 내림 −D원, 둘 다 1개 이상 포함)
10. `meanRevert`: 가격이 기준가 B원보다 높으면 −D원, 아니면 +U원 / B 8000~12000(500 단위)
11. `leader`: 정산 직전 자산 1위가 이 종목을 1주라도 가지면 −p%, 아니면 +q%
12. `monopoly`: 한 사람이 보유 총량의 절반 이상(총량>0)이면 −p%, 아니면 +U원

`newGame`은 12종 중 7종을 중복 없이 섞어 배정한다. `settle`의 ctx: `{stock, price, buys, sells, holdBefore, holdAfter, prevDir, round, leaderPid, players}`. 새 가격 = `max(minPrice, round10(price*(1+pct/100)) 또는 price+won)`. `holdBefore`는 직전 정산 시점 보유량을 state에 저장해 둔다(`state.lastHold`).

- [ ] **Step 1: 실패하는 테스트 작성** (`node:test` + `assert`)
  - `newGame(1)`: 사람 1 + 봇 7, 현금 100000, 가격 전부 10000, rules 7개이고 kind 중복 없음; `newGame(1)`을 두 번 만들면 `deepEqual`.
  - `buy(s,0,2,3)` → ok, cash 70000, shares[2]=3, buys[2]=3. `buy` 수량 0/−1/1.5/잔액 초과 → `ok:false`, 상태 불변(JSON 비교). `sell` 보유 초과 → `ok:false`.
  - 규칙별 effect 단위 테스트: `holdInverse` D=200, 보유 0→5 ⇒ `{won:-1000}`; `holdBand` lo=10 hi=30, 보유 20 ⇒ +U; `pattern` [+,+,-] 3라운드 ⇒ −D; `meanRevert` B=10000 가격 12000 ⇒ −D; `monopoly` 한 명 6/10 ⇒ −p%.
  - `settle`: 가격 150에서 −50% 규칙 ⇒ 결과 100(바닥), 모든 결과 `% 10 === 0`; `prevDir`가 변동 부호와 같음; `history` 길이 2.
  - `ruleText(s,i,0)`에는 숫자 없음(`/\d/` 없음, 모두 ▢), `ruleText(s,i,3)`에는 ▢ 없음. `stageFor`: round 1→0, 6→1, 11→2, 16→3.
- [ ] **Step 2: `node --test stock/test/` 실행, engine.js가 없어 실패 확인**
- [ ] **Step 3: `stock/engine.js` 구현** (UMD: `(function(root){...; if (typeof module!=='undefined') module.exports=HM; else root.HM=HM;})(this)`)
- [ ] **Step 4: `node --test stock/test/` 통과 확인**
- [ ] **Step 5: 커밋** `git add stock/engine.js stock/test/engine.test.js && git commit -m "숨은 시세: 엔진 핵심(매매·규칙 12종·정산)"`

### Task 2: 라운드 진행 — 봇, 시크릿, 힌트, view, 종료, 밸런스 확인

**Files:**
- Modify: `stock/engine.js`
- Create: `stock/sim.js` (밸런스 확인용 Node 스크립트)
- Test: `stock/test/round.test.js`

**Interfaces:**
- Consumes: Task 1 전부.
- Produces:
  - 봇 성향 `style`: `momentum`(지난 라운드 오른 종목 매수·내린 종목 매도), `contrarian`(반대), `random`(소량 무작위), `detective`(round/20 확률로 실제 규칙을 써서 오를 종목을 예측해 매수, 내릴 종목 매도), `whale`(한 종목에 몰빵, 가끔 갈아탐), `cautious`(현금 60% 이상 유지), `holder`(초반 분산 매수, 거의 안 팖). 7봇에 하나씩.
  - `HM.botTurn(state, pid)`: 봇 한 명의 매매(+ 2~18라운드에 라운드당 6% 확률로 시크릿).
  - `HM.useSecret(state, pid, stock) -> {ok}|{ok:false,error}`: `pendingSecrets`에 넣음. 이미 썼으면 거부.
  - `HM.useHint(state, stock)`: 사람 토큰 1개로 `extraStage[stock] = min(3, stageFor+1)`. `HM.cashHint(state)`: 토큰 1개 → 현금 +10000. 둘 다 토큰 0 또는 round>15 또는 이미 단계 3이면 거부. 사람 토큰은 `players[0].hints`(시작 3).
  - `HM.endRound(state)`: 봇 전원 `botTurn` → 시크릿 확정(같은 종목 여러 개면 하나만 `{stock, from:round+1, to:round+2}`, 모두 `secretUsed=true`) → `settle` → 각자 `minAsset` 갱신 → `round++`, round>20이면 `over=true`. over 상태에서 buy/sell/endRound/힌트/시크릿 모두 거부.
  - `HM.isHidden(state, stock) -> bool` (현재 round가 활성 시크릿 범위 안)
  - `HM.view(state) -> {round, over, stocks:[{name, price|null, lastBuys|null, lastSells|null, hold|null, rule:string, stage, mine:number, history:(number|null)[]}], me:{cash|null, asset|null, hints, secretUsed}, ranking:[{name, asset|null, rank, human}], anyHidden}`. 가려진 종목이 있으면 남의 asset은 null(순위는 실제 값으로 계산). 사람이 가려진 종목을 가졌거나 그 라운드에 거래했으면 내 asset·cash도 null. history는 가려진 라운드 값을 null로.
  - `HM.ranking(state) -> [{pid, asset, rank}]`: 자산 내림차순, 같은 자산이면 `minAsset` 높은 쪽이 위.
  - `HM.finalReport(state) -> {ranking, rules:[{name, text}]}` (전부 단계 3 문장).
- [ ] **Step 1: 실패하는 테스트 작성**
  - `endRound` 20번이면 `over===true`, 이후 `buy`·`endRound`는 `ok:false`(endRound도 `{ok}` 반환).
  - 시크릿: 사람이 2라운드에 종목 3에 사용 → 3·4라운드 `view().stocks[3].price===null`, 남의 asset null, 5라운드에 다시 보임. 두 번째 사용은 거부. 사람이 종목 3을 가지고 있으면 3라운드 `view().me.cash===null`.
  - 시크릿 겹침: 사람과 봇 1이 같은 라운드 같은 종목 → `secrets` 1개, 둘 다 `secretUsed`.
  - 힌트: `useHint(s,0)` 후 `view().stocks[0].stage===1`, hints 2; 토큰 3개 다 쓰면 4번째 거부; `cashHint`는 현금 +10000; 16라운드에는 거부.
  - 직렬화: `newGame(7)` → 5라운드 진행 → `JSON.parse(JSON.stringify(s))`로 복사본 → 양쪽 같은 매매 + `endRound` 15번 → `deepEqual`.
  - 봇 매매 뒤에도 모든 봇 현금 ≥ 0, 보유 ≥ 0, 정수.
- [ ] **Step 2: `node --test stock/test/` 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: `node --test stock/test/` 통과 확인**
- [ ] **Step 5: `stock/sim.js` 작성 후 `node stock/sim.js` 실행**: 시드 200개로 사람 자리에 (a) 아무것도 안 하기 (b) 무작위 매매 (c) 실제 규칙을 아는 예측 매매를 넣어 평균 순위 출력. 기대: (c) 평균 순위 ≤ 2.5, (b)는 (c)보다 확실히 나쁨, 최종 가격이 대부분 100원 바닥이나 100만 원 넘게 폭주하지 않음(중앙값 1,000~100,000원). 벗어나면 규칙 숫자 범위·봇 매매 크기를 조정하고 다시 실행.
- [ ] **Step 6: 커밋** `git add stock/ && git commit -m "숨은 시세: 라운드 진행·봇·시크릿·힌트"`

### Task 3: 화면 — index.html, ui.js, 저장·이어 하기, 결과 화면

**Files:**
- Create: `stock/index.html`, `stock/ui.js`
- Modify: `README.md` (게임 목록에 "숨은 시세: `stock/index.html`" 한 줄과 방송과 무관한 창작 게임이라는 설명)
- Test: `stock/test/smoke.mjs` (Playwright)

**Interfaces:**
- Consumes: `HM.newGame, buy, sell, useSecret, useHint, cashHint, endRound, view, finalReport`.
- Produces: localStorage 키 `hiddenMarket.save`(진행 중 state), `hiddenMarket.best`(최고 기록 `{rank, asset, date}`).

화면(밝은 테마, 기존 버스 게임과 같은 색 변수):
- 위: 제목 "숨은 시세", 라운드 `n / 20`, 다음 규칙 공개 라운드, 내 현금·자산, 힌트 토큰, 시크릿 남음 여부, [라운드 마침] 버튼.
- 가운데: 종목 카드 7장(이름, 가격과 직전 변동 ▲▼, 미니 그래프(canvas), 지난 매수/매도량, 보유 총량, 내 보유, 수량 입력 + [사기] [팔기] + 최대 수량 버튼, 규칙 문장(▢ 포함), 메모 입력, [힌트] [시크릿]). 가려진 종목은 값 자리에 "가려짐".
- 옆(좁은 화면에서는 아래): 순위표, 최근 기록 로그(공개 단계 알림, 시크릿 발생 "누군가 ○○에 시크릿을 썼습니다"는 쓰지 않음 — 가려졌다는 사실만 보임).
- 시작 화면: [새 게임] / 저장된 판이 있으면 [이어 하기], 짧은 규칙 설명.
- 결과 화면: 최종 순위, 종목별 실제 규칙과 내 메모 나란히, 최고 기록, [새 게임].
- 모든 행동 뒤 저장. 엔진이 `ok:false`를 주면 error를 짧은 알림으로 보여 줌.

- [ ] **Step 1: `stock/test/smoke.mjs` 작성**: `file://`로 열기 → [새 게임] → 종목 0에 1주 사기 → 현금 90,000 표시 확인 → [라운드 마침] 20번 → 결과 화면에 규칙 7개 보임 → 콘솔 오류 0. 별도로: 2라운드에서 새로고침 → [이어 하기] → 라운드 2 유지. 375px 폭에서 가로 스크롤 없음.
- [ ] **Step 2: `node stock/test/smoke.mjs` 실패 확인(파일 없음)**
- [ ] **Step 3: `index.html`, `ui.js` 구현, README 수정**
- [ ] **Step 4: `node stock/test/smoke.mjs` 통과 + `node --test stock/test/` 통과, 스크린샷(데스크톱·모바일) 눈으로 확인**
- [ ] **Step 5: 커밋 후 브랜치 푸시** `git add stock/ README.md && git commit -m "숨은 시세: 화면·저장·결과" && git push -u origin claude/zen-dijkstra-5njkm9`
