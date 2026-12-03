# 기차 경영 게임 — 첫 웹 버전(동아시아) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 동아시아 28개 역에서 일감을 싣고 나르며 역·선로·기차를 키우는, 브라우저에서 바로 플레이 가능한 첫 웹 버전을 만든다.

**Architecture:** 게임 규칙은 화면과 분리된 순수 타입스크립트 모듈(`train/src/core/`)로 만든다. 모든 규칙 함수는 `state`와 현재 시각 `now`(ms)를 받아 상태를 바꾸고, 실패하면 이유를 돌려준다. 시간 흐름은 `advance(state, now)` 하나가 처리한다(도착, 충전, 일감 생성, 미션 날짜 바뀜). 그래서 게임을 꺼 두었다 켜도 같은 함수로 따라잡는다. 지도와 기차는 PixiJS 캔버스에 그리고, 버튼과 목록 같은 패널은 그 위에 DOM으로 올린다. 저장은 localStorage에 한다.

**Tech Stack:** TypeScript 5, Vite 7, PixiJS 8, Vitest 4, world-atlas 2 + topojson-client 3 (Natural Earth 육지 데이터), Playwright(미리 설치된 것, 화면 확인용)

**Spec:** `docs/train/game-design.md`, `docs/train/stations.md`

## Global Constraints
- 모든 코드는 저장소의 새 폴더 `train/`에 둔다. 기존 `web/`, `scripts/`, `data/`는 건드리지 않는다.
- 화면 글자는 모두 한국어로 쓰고, `train/src/ui/text.ts` 한 파일에 모은다.
- 첫 버전은 **동아시아 28개 역**만 넣는다: 한국 7, 북한 4, 일본 7, 중국 9, 몽골 1.
- 지도는 직사각형, 등장방형(위경도를 그대로 x·y로) 투영, **가운데 경도 155°E, 좌우 끝 25°W**.
- 노선은 역과 역을 잇는 **직선**이다. 구간 거리는 두 역 사이의 대권(하버사인) 거리(km)로 계산한다.
- 바다 구간은 땅 구간과 규칙이 **완전히 같다**. 그림만 점선으로 다르게 한다.
- 시작 기차(증기 기관차, 업그레이드 0)로 **서울→부산(대전·대구 경유) 약 10분**이 걸려야 한다.
- 시간이 지난다고 돈이 쌓이는 방치형 수익은 없다. 기차가 알아서 다음 운행을 하지도 않는다.
- 웹과 앱은 진행이 따로다. 서버 없이 localStorage에만 저장한다.
- 그림은 단순한 도형으로 그린다(원, 선, 사각형). 이미지 파일은 쓰지 않는다.
- 상자 화면에 **부품별 확률표**를 보여 준다.
- 밸런스 수치는 모두 `train/src/core/config.ts`의 `CFG` 한곳에 둔다. 값은 아래 Task 2 표를 따른다.

## Review Focus
1. **오래 꺼 두었다 켜기:** 몇 시간~며칠 만에 켜도 도착, 충전, 일감 생성이 한꺼번에 맞게 처리되고, 일감은 역 적재 칸 수를 넘지 않으며, 처리 시간이 늘어지지 않는다. → Task 9 테스트
2. **기기 시계를 거꾸로 돌림:** `now`가 마지막 처리 시각보다 이르면 아무것도 바뀌지 않는다. 보상이 두 번 들어오지 않는다. → Task 9 테스트
3. **깨졌거나 예전 형식인 저장 데이터:** 오류로 멈추지 않고 새 게임으로 시작한다. → Task 2 테스트
4. **연료가 모자라거나 노선 밖 목적지로 보내기:** 출발을 거절하고 이유를 알려 주며, 상태는 그대로다. → Task 4 테스트
5. **칸이 꽉 찼을 때 싣기·내리기:** 기차 칸이 없는데 싣기, 역 적재 칸이 꽉 찼는데 내리기, 승객을 화물차에 싣기는 모두 거절된다. → Task 5 테스트

---

## 파일 구조

```
train/
  package.json, tsconfig.json, vite.config.ts, index.html
  src/
    main.ts                 # 시작: 불러오기 → advance 루프 → 그리기 → 자동 저장
    core/                   # 화면과 무관한 규칙 (Vitest로 테스트)
      types.ts              # 모든 상태 타입
      config.ts             # CFG 밸런스 수치
      data.ts               # 28개 역, 28개 구간, 10개 사업권
      geo.ts                # 거리, 투영
      rng.ts                # 시드 난수
      state.ts              # newGame, 저장/불러오기 직렬화
      graph.ts              # 구간 찾기, 노선 검사, 노선 안 경로
      trains.ts             # 편성, 연료, 출발, 도착, 즉시 충전, 빠른 도착
      jobs.ts               # 일감 생성, 싣기, 내리기, 보상
      economy.ts            # 역·사업권 구매, 역 업그레이드, 시설, 선로, 기관차 업그레이드, 차량 구매
      crates.ts             # 상자 열기, 확률표, 부품 교환
      missions.ts           # 일일 미션, 업적
      advance.ts            # 시간 흐름 처리
    render/
      map.ts                # 육지, 구간, 역 그리기
      trains.ts             # 움직이는 기차 그리기
      camera.ts             # 끌어서 이동, 휠·핀치 확대
    ui/
      text.ts               # 모든 한국어 문구
      hud.ts                # 위쪽 막대: 코인, 티켓, 메뉴 버튼
      stationPanel.ts       # 역 패널
      trainPanel.ts         # 기차 패널(노선 편집, 목적지 찍기)
      garage.ts             # 차고: 부품, 교환, 차량 구매, 기관차 업그레이드
      shop.ts               # 상점·상자
      missionsPanel.ts      # 미션·업적
      licensePanel.ts       # 사업권
  tests/                    # core 테스트 (core 파일 이름과 같게)
  scripts/smoke.mjs         # Playwright 화면 확인
```

---

### Task 1: 프로젝트 뼈대, 역 데이터, 거리·투영

**Files:**
- Create: `train/package.json`, `train/tsconfig.json`, `train/vite.config.ts`, `train/index.html`, `train/src/main.ts`(빈 캔버스만)
- Create: `train/src/core/data.ts`, `train/src/core/geo.ts`
- Test: `train/tests/geo.test.ts`, `train/tests/data.test.ts`
- Modify: 저장소 `.gitignore`에 `train/node_modules/`, `train/dist/` 추가

**Interfaces:**
- Produces:
  - `type StationId = string` (영문 소문자 id)
  - `interface StationDef { id: StationId; name: string; lat: number; lon: number; country: 'KR'|'KP'|'JP'|'CN'|'MN'; region: RegionId }`
  - `interface SegmentDef { id: string; a: StationId; b: StationId; sea: boolean }` — `id`는 `` `${a}-${b}` ``
  - `type RegionId = 'eastasia'|'russia'|'seasia'|'centralasia'|'southasia'|'europe'|'africa'|'northamerica'|'southamerica'|'oceania'`
  - `interface RegionDef { id: RegionId; name: string; price: number; available: boolean }`
  - `const STATIONS: StationDef[]`, `const SEGMENTS: SegmentDef[]`, `const REGIONS: RegionDef[]`, `function station(id): StationDef`
  - `function distanceKm(a: {lat,lon}, b: {lat,lon}): number` (하버사인, 지구 반지름 6371)
  - `function project(lat: number, lon: number): { x: number; y: number }` — 지도 폭 3600, 높이 1800. `x = ((lon - (-25)) mod 360 + 360) mod 360 * 10`, `y = (90 - lat) * 10`
  - `function segmentKm(seg: SegmentDef): number`

- [ ] **Step 1: 뼈대 만들기** — `train/`에서 `npm init -y`, `npm i pixi.js@8 world-atlas@2 topojson-client@3`, `npm i -D typescript@5 vite@7 vitest@4 @types/topojson-client`. 스크립트: `dev`=`vite`, `build`=`tsc --noEmit && vite build`, `test`=`vitest run`. tsconfig는 `strict: true`, `target: ES2022`, `module: ESNext`, `moduleResolution: bundler`. `vite.config.ts`에 `base: './'`.

- [ ] **Step 2: 실패하는 테스트 작성**

```ts
// tests/geo.test.ts
test('서울-부산 직선 거리 약 325km', () => {
  expect(distanceKm({lat:37.57,lon:126.98},{lat:35.18,lon:129.08})).toBeCloseTo(325, -1)
})
test('투영: 25°W가 왼쪽 끝, 155°E가 가운데', () => {
  expect(project(0, -25).x).toBe(0)
  expect(project(0, 155).x).toBe(1800)
  expect(project(90, 0).y).toBe(0)
})
test('180°를 넘어도 이어진다', () => {
  expect(project(0, -170).x).toBeGreaterThan(project(0, 170).x)
})
// tests/data.test.ts
test('역 28개, 구간 28개, 사업권 10개', () => { /* 길이 확인 */ })
test('모든 구간의 양 끝이 있는 역이다', () => {})
test('모든 역이 서로 이어져 있다(하나의 연결 그래프)', () => {})
test('바다 구간은 광주-제주, 부산-후쿠오카 둘뿐', () => {})
test('동아시아만 available=true', () => {})
```

- [ ] **Step 3: 실패 확인** — Run: `cd train && npx vitest run` / Expected: FAIL(모듈 없음)

- [ ] **Step 4: `data.ts`, `geo.ts` 구현** — 역 좌표와 이름은 `docs/train/stations.md`의 한국·북한·일본·중국 표와 울란바토르를 그대로 쓴다. id: `seoul gangneung daejeon gwangju daegu busan jeju pyongyang sinuiju wonsan chongjin fukuoka hiroshima osaka nagoya tokyo sendai sapporo shenyang beijing harbin shanghai wuhan guangzhou xian chengdu kunming ulaanbaatar`. 구간(28개):
  `seoul-gangneung, seoul-daejeon, daejeon-gwangju, daejeon-daegu, daegu-busan, gwangju-jeju(sea), seoul-pyongyang, pyongyang-sinuiju, gangneung-wonsan, wonsan-chongjin, busan-fukuoka(sea), fukuoka-hiroshima, hiroshima-osaka, osaka-nagoya, nagoya-tokyo, tokyo-sendai, sendai-sapporo, sinuiju-shenyang, shenyang-beijing, shenyang-harbin, beijing-shanghai, beijing-wuhan, wuhan-shanghai, wuhan-guangzhou, beijing-xian, xian-chengdu, chengdu-kunming, beijing-ulaanbaatar`.
  사업권: 설계 문서 표의 10개. 동아시아 `price: 0, available: true`, 나머지는 `available: false`, `price`는 러시아 20000부터 지역마다 5000씩 올린다.

- [ ] **Step 5: 통과 확인** — Run: `npx vitest run` / Expected: PASS

- [ ] **Step 6: 커밋** — `git add train .gitignore && git commit -m "기차 게임: 프로젝트 뼈대, 동아시아 역 데이터, 거리·투영"`

---

### Task 2: 상태 타입, 밸런스 수치, 난수, 새 게임, 저장

**Files:**
- Create: `train/src/core/types.ts`, `config.ts`, `rng.ts`, `state.ts`
- Test: `train/tests/state.test.ts`, `train/tests/rng.test.ts`

**Interfaces:**
- Produces (`types.ts`):
```ts
type TrainType = 'steam'|'diesel'|'electric'|'highspeed'|'maglev'
type CarKind = 'passenger'|'cargo'|'fuel'
type JobKind = 'passenger'|'cargo'|'crate'
type CrateTier = 'common'|'rare'|'special'
type FacilityType = 'restaurant'|'store'|'hotel'|'warehouse'|'garage'|'souvenir'
interface Car { kind: CarKind; fuelType?: TrainType }       // 연료차만 fuelType
interface Job { id: number; kind: JobKind; from: StationId; to: StationId; baseReward: number;
  crateTier?: CrateTier; carriers: number[]; at: { station: StationId } | { train: number } }
interface Trip { path: StationId[]; departAt: number; arriveAt: number; km: number }
interface Train { id: number; type: TrainType; upgrades: { speed: number; pull: number; eff: number };
  cars: Car[]; route: string[]; at: StationId; trip: Trip | null; fuelKm: number; fuelUpdatedAt: number }
interface StationState { level: number; facilities: FacilityType[] }
interface GameState { version: 1; seed: number; rngState: number; lastTick: number; nextJobId: number; nextTrainId: number;
  coins: number; tickets: number; regions: RegionId[]; stations: Record<StationId, StationState>;
  tracks: Record<string, number>; trains: Train[]; jobs: Job[];
  inventory: { locomotives: TrainType[]; fuelCars: TrainType[]; passengerCars: number; cargoCars: number;
    parts: Record<TrainType, number>; crates: Record<CrateTier, number> };
  nextSpawnAt: Record<StationId, number>;
  missions: { day: string; daily: DailyMission[]; achievements: string[]; stats: Stats } }
interface Stats { delivered: number; coinsEarned: number; cratesOpened: number; transfersDelivered: number;
  deliveredTo: Record<StationId, number>; locomotivesBuilt: number }
interface DailyMission { id: string; kind: 'deliver'|'deliverTo'|'earn'|'openCrate'; target: number;
  station?: StationId; startValue: number; reward: { tickets?: number; crate?: CrateTier }; claimed: boolean }
type Result = { ok: true } | { ok: false; reason: string }   // reason은 text.ts의 키
```
- `rng.ts`: `function nextRandom(state: GameState): number` — mulberry32로 `state.rngState`를 갱신하고 [0,1) 값 반환. `function randInt(state, n): number`.
- `state.ts`: `function newGame(now: number, seed?: number): GameState`, `function serialize(s): string`, `function deserialize(str: string | null, now: number): GameState` — `null`, JSON 오류, `version !== 1`이면 `newGame(now)`.

**CFG 값 (`config.ts`)** — 설계 문서가 만드는 사람에게 맡긴 수치를 이렇게 정한다:

| 항목 | 값 |
|---|---|
| 기차 속도 km/분 | steam 34, diesel 45, electric 60, highspeed 90, maglev 130 |
| 끌 수 있는 차량 | steam 3, diesel 5, electric 6, highspeed 8, maglev 10 |
| 연료통 km | steam 600, diesel 900, electric 1000, highspeed 1300, maglev 1600 |
| 연료차 1량 추가 km | 400 |
| 기관차 업그레이드 | 항목마다 최대 5단계. 속도 +10%/단계, 견인 +1량/단계, 연료 효율 +10%/단계(1km당 소모 ÷ (1+0.1×단계)). 비용 `200 × (현재단계+1)` |
| 빈 연료통 → 가득 | 내 역에 서 있을 때 10분(정비소 있으면 5분), 비율로 채움 |
| 즉시 충전 | 티켓 1 |
| 빠른 도착 | 남은 시간 5분마다 티켓 1(올림) |
| 역 구매 | 500 코인 |
| 역 업그레이드 | 최대 5등급. 등급 n→n+1 비용 `300 × n`. 시설 칸 = 등급, 적재 칸 = `4 + 2×(등급−1)` |
| 시설 | 짓기 400 코인. 음식점: 이 역에 승객 내릴 때 +30%. 편의점: 이 역 출발 일감 +20%. 호텔: 2구간 이상 떨어진 목적지 확률 2배. 창고: 적재 칸 +3. 정비소: 충전 2배 빠르게. 기념품점: 상자 일감 확률 3배 |
| 선로 | 최대 3선. n선 → n+1선 비용 `ceil(구간km × 2 × n)` |
| 차량 구매 | 객차 150, 화물차 150 |
| 일감 생성 | 내 역마다 3분에 1개, 적재 칸이 차면 멈춤. 승객 50% / 화물 50%, 상자 일감 확률 5% |
| 일감 보상 | 승객 `20 + 0.25×km`, 화물 `30 + 0.3×km` (km는 출발→도착 직선 거리, 반올림). 상자 일감은 코인 없음 |
| 상자 등급(상자 일감) | 직선 거리 <500 일반, <1000 고급, 그 이상 특급 |
| 환승 보너스 | 실어 나른 기차 수 n일 때 `× (1 + 0.25 × (min(n,3) − 1))` |
| 상자 열기 비용 | 일반 50, 고급 150, 특급 400 코인 |
| 상점 상자 가격 | 일반 2, 고급 5, 특급 12 티켓 |
| 상자 1개 부품 | 2~4개(같은 기차 종류) |
| 부품 교환 | 기관차 10개, 연료차 4개 |
| 시작 | 코인 1000, 티켓 5, 서울·대구·부산(등급 1), 동아시아 사업권, 증기 기관차 1대(객차 2, 화물차 1), 모든 구간 단선 |

상자 확률(종류별, %):

| 등급 | steam | diesel | electric | highspeed | maglev |
|---|---|---|---|---|---|
| 일반 | 50 | 35 | 12 | 3 | 0 |
| 고급 | 20 | 35 | 30 | 12 | 3 |
| 특급 | 0 | 15 | 35 | 35 | 15 |

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
test('새 게임: 서울·대구·부산, 코인 1000, 티켓 5, 증기 1대(객차2 화물1)', () => {})
test('새 게임: 모든 구간 tracks=1, 동아시아 사업권만', () => {})
test('serialize → deserialize 하면 같은 상태', () => {})
test('deserialize(null) / 깨진 JSON / version 2 → 새 게임, 예외 없음', () => {})
test('같은 seed면 같은 난수열', () => {})
```

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run tests/state.test.ts tests/rng.test.ts` / Expected: FAIL
- [ ] **Step 3: 구현** — `types.ts`, `config.ts`(위 표 그대로), `rng.ts`, `state.ts`
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 상태 타입, 밸런스 수치, 새 게임·저장"`

---

### Task 3: 그래프 — 노선 검사와 노선 안 경로

**Files:**
- Create: `train/src/core/graph.ts`
- Test: `train/tests/graph.test.ts`

**Interfaces:**
- Consumes: `SEGMENTS`, `segmentKm`, `GameState`
- Produces:
  - `function segmentBetween(a, b): SegmentDef | undefined`
  - `function segmentUsable(s: GameState, segId): boolean` — 구간 양 끝 역의 사업권이 모두 있어야 한다(국경 규칙)
  - `function trackUsage(s: GameState, segId, exceptTrainId?: number): number` — 그 구간을 노선에 넣은 기차 수
  - `function validateRoute(s: GameState, trainId: number, route: string[]): Result` — 실패 이유: `routeEmpty`, `routeNotConnected`, `routeMissingCurrentStation`(기차가 서 있는 역이 노선에 없음), `segmentLocked`, `trackFull`(그 구간 기차 수가 `s.tracks[seg]`에 도달)
  - `function pathInRoute(route: string[], from, to): { path: StationId[]; km: number } | null` — 노선 구간만 써서 거리 최단 경로(다익스트라). 사지 않은 역도 지나간다.

- [ ] **Step 1: 실패하는 테스트**

```ts
test('서울→대구 경로는 대전을 지나간다(대전을 사지 않았어도)', () => {
  expect(pathInRoute(['seoul-daejeon','daejeon-daegu'],'seoul','daegu')!.path).toEqual(['seoul','daejeon','daegu'])
})
test('노선 밖 목적지는 null', () => {})
test('끊긴 노선은 routeNotConnected', () => {})
test('단선 구간에 이미 다른 기차가 있으면 trackFull, 복선으로 올리면 통과', () => {})
test('기차가 선 역을 포함하지 않으면 routeMissingCurrentStation', () => {})
```

- [ ] **Step 2: 실패 확인** / **Step 3: 구현** / **Step 4: 통과 확인** (`npx vitest run tests/graph.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 노선 검사와 노선 안 경로"`

---

### Task 4: 기차 — 편성, 연료, 출발, 도착, 시간 단축

**Files:**
- Create: `train/src/core/trains.ts`
- Test: `train/tests/trains.test.ts`

**Interfaces:**
- Consumes: Task 2·3
- Produces:
  - `function maxCars(t: Train): number`, `function speedKmPerMin(t): number`, `function fuelCapacityKm(t): number`(연료통 + 연료차 수×400), `function fuelPerKm(t): number`
  - `function currentFuel(s, t, now): number` — 내 역에 서 있으면 `fuelUpdatedAt` 이후 시간만큼 채운 값(최대 용량), 달리는 중이거나 사지 않은 역이면 저장된 값
  - `function setRoute(s, trainId, route, now): Result` — 달리는 중이면 `trainMoving`. 바꾸면 `validateRoute` 사용
  - `function sendTrain(s, trainId, to, now): Result` — 실패: `trainMoving`, `notInRoute`, `destNotOwned`, `notEnoughFuel`. 성공하면 먼저 `currentFuel`로 그때까지 충전된 값을 확정한 뒤, 연료를 `km × fuelPerKm` 만큼 미리 빼고 `trip`을 만든다(`arriveAt = now + km / speed 분`)
  - `function arriveIfDue(s, t, now): boolean` — `now ≥ arriveAt`이면 `at = path 끝`, `trip = null`, `fuelUpdatedAt = arriveAt`
  - `function trainPosition(t, now): { lat: number; lon: number }` — 경로를 거리 비율로 보간
  - `function attachCar(s, trainId, kind, fuelType?, now)`, `function detachCar(s, trainId, index, now): Result` — 역에 서 있을 때만. 연료차는 기관차와 같은 종류만(`fuelTypeMismatch`), 칸 초과는 `tooManyCars`, 짐이 실린 칸은 뗄 수 없음(`carNotEmpty`)
  - `function assembleTrain(s, type, at: StationId): Result` — 보유 기관차로 새 기차 만들기(내 역에서만)
  - `function instantRefuel(s, trainId, now): Result` — 티켓 1, 내 역에 서 있을 때만(`notAtOwnedStation`, `notEnoughTickets`)
  - `function fastArrive(s, trainId, now): Result` — 남은 5분마다 티켓 1

- [ ] **Step 1: 실패하는 테스트**

```ts
test('증기 기관차 서울→부산(대전·대구 경유) 10분 ±1분', () => {
  // 노선 seoul-daejeon, daejeon-daegu, daegu-busan
  const r = sendTrain(s, 1, 'busan', 0); expect(r.ok).toBe(true)
  expect(s.trains[0].trip!.arriveAt / 60000).toBeGreaterThan(9); expect(...).toBeLessThan(11)
})
test('연료 모자라면 notEnoughFuel, 상태 그대로', () => {})
test('노선 밖 목적지면 notInRoute, 사지 않은 역이 목적지면 destNotOwned', () => {})
test('내 역에서 5분 서 있으면 빈 연료통 절반', () => {})
test('사지 않은 역에서는 충전되지 않는다', () => {})
test('연료차 종류가 다르면 fuelTypeMismatch', () => {})
test('달리는 중 노선 변경은 trainMoving', () => {})
test('빠른 도착: 남은 12분 → 티켓 3, 즉시 도착', () => {})
```

- [ ] **Step 2: 실패 확인** / **Step 3: 구현** / **Step 4: 통과 확인** (`npx vitest run tests/trains.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 기차 편성, 연료, 출발·도착"`

---

### Task 5: 일감 — 생성, 싣기, 내리기, 보상

**Files:**
- Create: `train/src/core/jobs.ts`
- Test: `train/tests/jobs.test.ts`

**Interfaces:**
- Consumes: Task 2~4
- Produces:
  - `function storageCapacity(s, st: StationId): number` — 등급 공식 + 창고 3
  - `function jobsAt(s, st): Job[]`, `function jobsOn(s, trainId): Job[]`
  - `function spawnJob(s, st: StationId): Job | null` — 적재 칸이 차면 null. 목적지는 내 역 중 출발역이 아닌 곳(호텔이 있으면 2구간 이상 떨어진 역의 가중치 2배). 상자 일감 확률 5%(기념품점 ×3)
  - `function loadJob(s, trainId, jobId, now): Result` — 기차가 그 역에 서 있어야 한다. 승객→객차 빈칸, 화물·상자→화물차 빈칸. 실패: `trainMoving`, `jobNotHere`, `noFreeCar`. 성공하면 `carriers`에 기차 id를 (중복 없이) 넣는다
  - `function unloadJob(s, trainId, jobId, now): Result` — 그 역이 목적지면 배달: 보상 = `baseReward × 시설 배율 × 환승 보너스`, 코인 지급(상자 일감이면 상자 1개), 일감 삭제, 통계 갱신. 아니면 환승: 내 역이고 적재 칸이 남아야 한다(`stationNotOwned`, `storageFull`)
  - `function jobReward(s, job): number` — 위 배달 보상 계산(화면 미리보기에도 사용)

- [ ] **Step 1: 실패하는 테스트**

```ts
test('대전을 사지 않았으면 대전 출발·도착 일감이 생기지 않는다(1000번 생성)', () => {})
test('적재 칸 4개가 차면 spawnJob은 null', () => {})
test('승객 일감을 객차 없는 기차에 실으면 noFreeCar', () => {})
test('서울→부산 승객 보상 = round(20 + 0.25 × 325) 근처', () => {})
test('기차 2대가 나르면 ×1.25, 4대가 나르면 ×1.5(상한)', () => {})
test('부산에 음식점이 있으면 부산 도착 승객 ×1.3', () => {})
test('적재 칸이 꽉 찬 역에 환승으로 내리면 storageFull', () => {})
test('사지 않은 역에서는 내릴 수 없다(stationNotOwned)', () => {})
test('상자 일감 배달 → inventory.crates에 해당 등급 +1, 코인 변화 없음', () => {})
```

- [ ] **Step 2~4: 실패 확인 → 구현 → 통과 확인** (`npx vitest run tests/jobs.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 일감 생성, 싣기·내리기, 보상과 환승"`

---

### Task 6: 경제 — 역·사업권·업그레이드·시설·선로·차량

**Files:**
- Create: `train/src/core/economy.ts`
- Test: `train/tests/economy.test.ts`

**Interfaces:**
- Produces (모두 `Result` 반환, 실패 시 코인 그대로):
  - `buyStation(s, st, now)` — 그 역 지역의 사업권이 있어야(`regionLocked`), 이미 있으면 `alreadyOwned`, 코인 부족 `notEnoughCoins`. 산 순간 `nextSpawnAt[st] = now + 3분`
  - `buyRegion(s, region)` — `available: false`면 `regionUnavailable`
  - `upgradeStation(s, st)` — 최대 5등급(`maxLevel`)
  - `buildFacility(s, st, type)` — 빈 시설 칸이 없으면 `noFacilitySlot`, 같은 시설 중복 `facilityExists`
  - `upgradeTrack(s, segId)` — 최대 3선
  - `upgradeLocomotive(s, trainId, stat: 'speed'|'pull'|'eff')` — 최대 5
  - `buyCar(s, kind: 'passenger'|'cargo')`
  - 각각의 가격 함수: `stationPrice(st)`, `stationUpgradePrice(level)`, `trackUpgradePrice(segId, tracks)`, `locoUpgradePrice(level)`

- [ ] **Step 1: 실패하는 테스트** — 함수마다 성공 1개와 대표 실패 1개(`regionUnavailable`, `noFacilitySlot`, `maxLevel`, `notEnoughCoins`). 그리고 `test('역 3등급: 시설 칸 3, 적재 칸 8, 창고 있으면 11')`
- [ ] **Step 2~4: 실패 확인 → 구현 → 통과 확인** (`npx vitest run tests/economy.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 역·사업권·업그레이드·시설·선로·차량 구매"`

---

### Task 7: 상자와 부품

**Files:**
- Create: `train/src/core/crates.ts`
- Test: `train/tests/crates.test.ts`

**Interfaces:**
- Produces:
  - `const CRATE_ODDS: Record<CrateTier, Record<TrainType, number>>` (CFG 표, 합 100)
  - `function openCrate(s, tier): { ok: true; type: TrainType; count: number } | { ok: false; reason: string }` — 상자와 코인 차감(`noCrate`, `notEnoughCoins`)
  - `function buyCrate(s, tier): Result` — 티켓 차감
  - `function exchangeParts(s, type, into: 'locomotive'|'fuelCar'): Result` — 10개/4개(`notEnoughParts`)

- [ ] **Step 1: 실패하는 테스트**

```ts
test('각 등급 확률 합이 100', () => {})
test('일반 상자 10000번: 자기부상 0번, 증기 비율 45~55%', () => {})
test('상자를 열면 같은 종류 부품 2~4개', () => {})
test('디젤 부품 10개 → 기관차, 남은 부품 0', () => {})
test('부품 3개로 연료차 교환 → notEnoughParts', () => {})
```

- [ ] **Step 2~4: 실패 확인 → 구현 → 통과 확인** (`npx vitest run tests/crates.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 상자 열기, 확률표, 부품 교환"`

---

### Task 8: 미션과 업적

**Files:**
- Create: `train/src/core/missions.ts`
- Test: `train/tests/missions.test.ts`

**Interfaces:**
- Produces:
  - `function localDay(now: number): string` — 기기 시간대 기준 `YYYY-MM-DD`
  - `function rollDailyMissions(s, now): void` — 날짜가 바뀌었으면 3개 새로 뽑기. 템플릿: 일감 10개 배달(티켓 2), 내 역 하나로 3번 배달(일반 상자 1), 코인 1500 벌기(티켓 2), 상자 1개 열기(티켓 1). `startValue`는 그 순간의 통계 값
  - `function missionProgress(s, m): number`, `function claimMission(s, id): Result` — 다 못 채웠으면 `notComplete`, 이미 받았으면 `alreadyClaimed`
  - `const ACHIEVEMENTS: { id: string; check: (s) => boolean; reward: { tickets: number } }[]` — 첫 역 구매(5), 역 10개(10), 첫 기관차 조립(5), 첫 환승 배달(3), 일감 100개 배달(10), 삿포로·쿤밍 모두 배달(5)
  - `function checkAchievements(s): string[]` — 새로 달성한 id를 기록하고 티켓 지급, 그 id 목록 반환

- [ ] **Step 1: 실패하는 테스트** — `날짜가 바뀌면 새 미션 3개, 같은 날이면 그대로`, `달성 전 받기는 notComplete`, `받으면 티켓 지급, 두 번째는 alreadyClaimed`, `첫 역 구매 업적은 한 번만 지급`
- [ ] **Step 2~4: 실패 확인 → 구현 → 통과 확인** (`npx vitest run tests/missions.test.ts`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 일일 미션과 업적"`

---

### Task 9: 시간 흐름 처리 (advance)

**Files:**
- Create: `train/src/core/advance.ts`
- Test: `train/tests/advance.test.ts`

**Interfaces:**
- Produces: `function advance(s: GameState, now: number): void`
  - `now ≤ s.lastTick`이면 아무것도 하지 않는다.
  - 기차 도착: `arriveIfDue`.
  - 일감 생성: 내 역마다 `nextSpawnAt ≤ now`인 동안 `spawnJob` 후 `nextSpawnAt += 3분`. 적재 칸이 차면 `nextSpawnAt = now + 3분`으로 넘기고 멈춘다(반복이 적재 칸 수를 넘지 않게).
  - 날짜 바뀜: `rollDailyMissions`, `checkAchievements`.
  - 마지막에 `lastTick = now`.

- [ ] **Step 1: 실패하는 테스트**

```ts
test('3일 꺼 두었다 켜기: 각 역 일감 = 적재 칸 수, 기차는 도착해 있음, 50ms 안에 끝남', () => {})
test('시계를 거꾸로(now < lastTick): 상태 변화 없음', () => {})
test('advance를 같은 now로 두 번: 두 번째는 변화 없음', () => {})
test('도착 후 내 역에 서 있으면 연료가 시간만큼 찬다', () => {})
```

- [ ] **Step 2~4: 실패 확인 → 구현 → 통과 확인** (`npx vitest run`)
- [ ] **Step 5: 커밋** — `git commit -m "기차 게임: 시간 흐름 처리와 오프라인 따라잡기"`

---

### Task 10: 지도와 기차 그리기

**Files:**
- Create: `train/src/render/map.ts`, `train/src/render/trains.ts`, `train/src/render/camera.ts`
- Modify: `train/src/main.ts`

**Interfaces:**
- Consumes: `project`, `STATIONS`, `SEGMENTS`, `trainPosition`, `GameState`
- Produces:
  - `function createMap(app: Application, onStationClick: (id) => void, onSegmentClick: (segId) => void): { world: Container; update(s: GameState, selection: Selection): void }`
  - `type Selection = { station?: StationId; train?: number; editRouteOf?: number }`
  - `function drawTrains(world: Container, s: GameState, now: number, onTrainClick: (id) => void): void` — 매 프레임 호출
  - `function attachCamera(app, world): void` — 드래그 이동, 휠·두 손가락 확대(0.5×~20×), 시작 화면은 동아시아(경도 95~150, 위도 20~50)에 맞춤

- [ ] **Step 1: 그리기 구현** — 바다는 옅은 파랑 배경. 육지는 `world-atlas/land-50m.json`을 `topojson-client`의 `feature`로 풀어 `project`로 옮긴 다각형(옅은 회색). 경도 25°W를 지나는 다각형은 그 지점에서 잘라 두 조각으로 그린다. 구간은 직선. 두께는 선로 수(1선 2px, 2선 4px, 3선 6px). 바다 구간은 점선. 선택된 기차의 노선은 강조색. 노선 편집 중에는 쓸 수 있는 구간을 따로 표시한다. 역: 내 역은 채운 원, 사지 않은 역은 빈 원, 대기 일감 수를 작은 숫자로 표시. 기차: 종류별 색의 둥근 사각형.
- [ ] **Step 2: 확인** — Run: `cd train && npm run build` / Expected: 오류 없이 `dist/` 생성
- [ ] **Step 3: 화면 확인** — `npx vite preview --port 4173 &` 후 Playwright로 1280×800 스크린샷을 찍는다. 한반도, 일본, 중국 육지가 보이고, 역 28개와 구간 28개가 직선으로 그려졌는지 눈으로 확인한다.
- [ ] **Step 4: 커밋** — `git commit -m "기차 게임: 지도, 노선, 역, 기차 그리기"`

---

### Task 11: 화면 패널, 연결, 자동 저장, 화면 확인

**Files:**
- Create: `train/src/ui/*.ts`(파일 구조 참고), `train/scripts/smoke.mjs`
- Modify: `train/src/main.ts`, `train/index.html`

**Interfaces:**
- Consumes: core 전체, render 전체
- Produces: `function mountUI(root: HTMLElement, getState: () => GameState, act: (fn: (s: GameState, now: number) => Result | void) => void): { refresh(): void }` — 모든 버튼은 `act`를 거친다. `act`는 `advance` → 동작 실행 → 실패하면 `text.ts`의 이유 문구를 2초 알림으로 띄움 → 업적 확인 → 저장 → 다시 그리기

**화면 동작:**
- **위쪽 막대:** 코인, 티켓, 버튼(차고, 상점, 미션, 사업권)
- **역 패널(역 클릭):**
  - 사지 않은 역: 가격과 사기 버튼
  - 내 역: 등급, 적재 칸, 시설 칸, 업그레이드·시설 짓기 버튼, 대기 일감 목록(종류, 목적지, 예상 보상)
  - 선택한 기차가 이 역에 서 있으면 일감마다 "싣기", 실린 일감마다 "내리기"
- **기차 패널(기차 클릭):** 종류, 연료 막대, 편성(칸마다 실린 일감), 칸 붙이기·떼기, 기관차 업그레이드
  - "노선 편집" 버튼: 지도에서 구간을 눌러 넣고 빼고, 저장 시 `setRoute`
  - "목적지 찍기": 지도에서 역을 누르면 `sendTrain`
  - 달리는 중이면 남은 시간과 "빠른 도착(티켓 n)" 버튼
  - 서 있으면 "즉시 충전(티켓 1)" 버튼
- **구간 클릭(노선 편집 중이 아닐 때):** 선로 수와 "선로 늘리기(가격)"
- **차고:** 부품 수, 교환 버튼, 보유 기관차·연료차, 새 기차 만들기(역 선택), 객차·화물차 사기
- **상점:** 상자 3등급의 보유 수, 열기(코인), 사기(티켓), **확률표**
- **미션:** 일일 미션 3개(진행도, 받기), 업적 목록
- **사업권:** 10개 지역. 동아시아는 "보유", 나머지는 "준비 중"
- **main.ts:**
  - 시작 시 `deserialize(localStorage.getItem('train-save'), Date.now())` → `advance`
  - 매 프레임 `advance(state, Date.now())` 후 기차를 그린다
  - 1초마다 패널을 새로 고치고, 5초마다와 `visibilitychange`에서 저장한다

- [ ] **Step 1: `scripts/smoke.mjs` 작성** — `require('playwright')`(미리 설치된 것)로 `vite preview` 주소를 연다. 1280×800(deviceScaleFactor 1)에서 순서대로 검사한다:
  - 콘솔 오류 0개
  - 위쪽 막대에 "1000"과 "5"가 보인다
  - 서울역을 누르면 패널에 "서울"이 보인다
  - 기차를 누르고 노선 편집(서울–대전, 대전–대구) → 저장 → 대구 찍기 → 남은 시간이 보인다
  - 새로 고침 후에도 기차가 달리는 중이다(저장 확인)
  - 스크린샷을 저장한다
- [ ] **Step 2: 실패 확인** — Run: `npm run build && (npx vite preview --port 4173 &) && node scripts/smoke.mjs` / Expected: FAIL(패널 없음)
- [ ] **Step 3: UI 구현**
- [ ] **Step 4: 통과 확인** — 같은 명령 / Expected: `smoke ok` 출력, 스크린샷에서 패널과 지도가 겹치지 않음
- [ ] **Step 5: 전체 테스트** — Run: `npx vitest run` / Expected: 모두 PASS
- [ ] **Step 6: 실행 방법 문서화** — `train/README.md`에 `npm install`, `npm run dev`, `npm test`, `npm run build` 적기
- [ ] **Step 7: 커밋** — `git commit -m "기차 게임: 화면 패널, 자동 저장, 화면 확인"`
