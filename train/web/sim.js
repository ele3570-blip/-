'use strict';
// 전국 기차역 경영 — 시뮬레이션 (화면 없이도 돌아감: node에서 밸런스 점검용)
// 수요: 실제 역별 하루 평균 승차(2025, 코레일) × 시간대 비율 ÷ 10
(function (root) {
const D = root.GAME_DATA;

// ───────────────────────── 밸런스 설정 ─────────────────────────
const CFG = {
  startMoney: 50_000_000,
  startRegion: 'daegu',
  demandScale: 1 / 5,           // 실제 5명 = 게임 승객 1명
  sellRatio: 0.5,
  // 열차 종류 × 등급. cap = 정원(게임 승객), vmax = 최고속도(km/h)
  // stopLoss = 정차 1번에 가감속으로 잃는 시간(분), perKm = 운행 1km 비용, perDay = 운행 중일 때 하루 고정비
  // cars·seats = 실제 편성(량)·좌석(대략). 게임 수요가 실제의 1/5이라 cap(게임 정원) ≈ seats ÷ 5
  // 등급을 올리면 정원이 늘도록: 누리로·ITX는 두 편성을 이은 중련, 산천·이음·청룡은 입석 포함
  // fare = [최저 요금, km당 요금], upgrade = 아래 등급에서 올리는 비용, elec = 전철화된 선로만
  kinds: {
    // 완행: 모든 역에 서는 옛 보통열차 계열. 싸고 느림. 비전철 선로 OK
    local: { name: '완행열차', icon: '🚂', price: 1_500_000, tracks: ['conv'], country: 'kr', levels: [
      { name: '비둘기호', cars: 5, seats: 400, cap: 80, vmax: 110, stopLoss: 1.8, perKm: 80,  perDay: 12_000, fare: [1_500, 50], comfort: 0,  upgrade: 0,         color: '#64748b' },
      { name: '통일호',   cars: 6, seats: 430, cap: 86, vmax: 130, stopLoss: 2.0, perKm: 120, perDay: 20_000, fare: [2_000, 58], comfort: 5,  upgrade: 1_500_000, color: '#b45309' },
      { name: '무궁화호', cars: 7, seats: 500, cap: 100, vmax: 150, stopLoss: 2.5, perKm: 180, perDay: 30_000, fare: [2_600, 66], comfort: 10, upgrade: 2_500_000, color: '#2563eb' },
    ] },
    // 일반(특급): 새마을호(객차·비전철 OK) → 누리로부터는 전동차라 전철화 선로만
    general: { name: '일반열차', icon: '🚆', price: 6_000_000, tracks: ['conv'], country: 'kr', levels: [
      { name: '새마을호',   cars: 6, seats: 330, cap: 66, vmax: 150, stopLoss: 2.2, perKm: 260, perDay: 45_000, fare: [3_200, 90], comfort: 15, upgrade: 0,         color: '#16a34a' },
      { name: '누리로',     cars: 8, seats: 528, cap: 106, vmax: 160, stopLoss: 1.6, perKm: 220, perDay: 42_000, fare: [3_400, 95], comfort: 16, upgrade: 3_000_000, color: '#ea580c', elec: true },
      { name: 'ITX-새마을', cars: 12, seats: 752, cap: 150, vmax: 180, stopLoss: 1.5, perKm: 200, perDay: 40_000, fare: [3_600, 100], comfort: 20, upgrade: 3_500_000, color: '#dc2626', elec: true },
      { name: 'ITX-마음',   cars: 12, seats: 780, cap: 156, vmax: 200, stopLoss: 1.4, perKm: 160, perDay: 35_000, fare: [3_800, 106], comfort: 25, upgrade: 4_000_000, color: '#7c3aed', elec: true },
    ] },
    ktx: { name: '고속열차', icon: '🚄', price: 40_000_000, tracks: ['hs', 'conv'], elec: true, country: 'kr', tunnel: true, levels: [
      { name: 'KTX',      cars: 20, seats: 935, cap: 187,  vmax: 280, stopLoss: 3.8, perKm: 1_800, perDay: 700_000, fare: [8_400, 145], comfort: 20, upgrade: 0,          color: '#334155' },
      { name: 'KTX-산천', cars: 20, seats: 730, cap: 190,  vmax: 300, stopLoss: 3.3, perKm: 1_650, perDay: 650_000, fare: [8_400, 150], comfort: 27, upgrade: 15_000_000, color: '#1e3a8a' },
      { name: 'KTX-이음', cars: 12, seats: 760, cap: 196,  vmax: 310, stopLoss: 2.2, perKm: 1_400, perDay: 560_000, fare: [8_400, 155], comfort: 32, upgrade: 20_000_000, color: '#0f766e' },
      { name: 'KTX-청룡', cars: 16, seats: 1030, cap: 220, vmax: 330, stopLoss: 2.0, perKm: 1_700, perDay: 650_000, fare: [8_400, 162], comfort: 38, upgrade: 30_000_000, color: '#be185d' },
    ] },
    // ── 일본(해저터널 뒤): 일본 선로만 다님. 편성·정원은 실제 대략값, 게임 정원 ≈ 실제 ÷ 5 (등급마다 오르도록 중련·입석 포함)
    jp_local: { name: '보통·쾌속(일본)', icon: '🚃', price: 1_500_000, tracks: ['conv'], country: 'jp', levels: [
      { name: '키하40', cars: 2, seats: 200, cap: 40, vmax: 95, stopLoss: 1.8, perKm: 90, perDay: 15_000, fare: [1_500, 55], comfort: 2, upgrade: 0, color: '#64748b' },
      { name: '113 시리즈 쾌속', cars: 4, seats: 560, cap: 112, vmax: 110, stopLoss: 1.5, perKm: 150, perDay: 30_000, fare: [2_000, 62], comfort: 6, upgrade: 2_000_000, color: '#ea580c', elec: true },
      { name: '223 시리즈 신쾌속', cars: 8, seats: 1100, cap: 220, vmax: 130, stopLoss: 1.2, perKm: 230, perDay: 45_000, fare: [2_600, 70], comfort: 12, upgrade: 3_000_000, color: '#0f766e', elec: true },
    ] },
    jp_ltd: { name: '특급(일본)', icon: '🚝', price: 6_000_000, tracks: ['conv'], country: 'jp', elec: true, levels: [
      { name: '485 시리즈', cars: 6, seats: 360, cap: 72, vmax: 120, stopLoss: 2.0, perKm: 250, perDay: 45_000, fare: [3_200, 95], comfort: 16, upgrade: 0, color: '#b91c1c' },
      { name: '783 시리즈', cars: 7, seats: 420, cap: 84, vmax: 130, stopLoss: 1.8, perKm: 230, perDay: 42_000, fare: [3_400, 100], comfort: 20, upgrade: 3_500_000, color: '#475569' },
      { name: '885 시리즈 소닉(중련)', cars: 12, seats: 600, cap: 120, vmax: 130, stopLoss: 1.6, perKm: 210, perDay: 40_000, fare: [3_600, 105], comfort: 24, upgrade: 4_000_000, color: '#1d4ed8' },
      { name: '271 시리즈 하루카', cars: 9, seats: 650, cap: 130, vmax: 130, stopLoss: 1.5, perKm: 190, perDay: 38_000, fare: [3_800, 110], comfort: 28, upgrade: 4_500_000, color: '#7c3aed' },
    ] },
    shinkansen: { name: '신칸센', icon: '🚅', price: 40_000_000, tracks: ['hs'], country: 'jp', elec: true, tunnel: true, levels: [
      { name: '0 시리즈', cars: 16, seats: 1340, cap: 268, vmax: 210, stopLoss: 3.5, perKm: 2_000, perDay: 750_000, fare: [8_400, 145], comfort: 18, upgrade: 0, color: '#1e40af' },
      { name: '100 시리즈', cars: 16, seats: 1321, cap: 272, vmax: 230, stopLoss: 3.2, perKm: 1_900, perDay: 720_000, fare: [8_400, 150], comfort: 24, upgrade: 15_000_000, color: '#1d4ed8' },
      { name: '300 시리즈', cars: 16, seats: 1323, cap: 280, vmax: 270, stopLoss: 2.8, perKm: 1_800, perDay: 680_000, fare: [8_400, 155], comfort: 30, upgrade: 20_000_000, color: '#2563eb' },
      { name: 'N700S', cars: 16, seats: 1319, cap: 290, vmax: 300, stopLoss: 2.4, perKm: 1_700, perDay: 650_000, fare: [8_400, 162], comfort: 36, upgrade: 30_000_000, color: '#0ea5e9' },
    ] },
    // ── 중국(국경 개방 뒤): 중국 선로만. 승객은 많지만 운임이 쌈(한국의 약 60%). 정원은 실제 ÷ 5(입석 포함, 등급마다 오르도록)
    cn_local: { name: '보통·쾌속(중국)', icon: '🚂', price: 1_500_000, tracks: ['hs', 'conv'], country: 'cn', levels: [
      { name: '녹피차 K열차', cars: 16, seats: 1400, cap: 280, vmax: 120, stopLoss: 2.5, perKm: 120, perDay: 25_000, fare: [800, 30], comfort: 0, upgrade: 0, color: '#15803d' },
      { name: 'T열차', cars: 18, seats: 1600, cap: 320, vmax: 140, stopLoss: 2.5, perKm: 150, perDay: 30_000, fare: [900, 33], comfort: 6, upgrade: 2_000_000, color: '#1d4ed8' },
      { name: 'Z열차', cars: 18, seats: 1700, cap: 340, vmax: 160, stopLoss: 2.5, perKm: 170, perDay: 35_000, fare: [1_000, 36], comfort: 12, upgrade: 3_000_000, color: '#b91c1c' },
    ] },
    cn_hs: { name: '고속 동차(중국)', icon: '🚄', price: 40_000_000, tracks: ['hs', 'conv'], country: 'cn', elec: true, levels: [
      { name: 'CRH2', cars: 8, seats: 610, cap: 122, vmax: 250, stopLoss: 3.2, perKm: 1_400, perDay: 500_000, fare: [5_000, 90], comfort: 16, upgrade: 0, color: '#334155' },
      { name: 'CRH380A', cars: 16, seats: 1061, cap: 212, vmax: 350, stopLoss: 3.0, perKm: 1_500, perDay: 520_000, fare: [5_000, 92], comfort: 22, upgrade: 15_000_000, color: '#1e40af' },
      { name: 'CR400AF 푸싱하오', cars: 17, seats: 1283, cap: 257, vmax: 350, stopLoss: 2.6, perKm: 1_450, perDay: 500_000, fare: [5_000, 95], comfort: 30, upgrade: 20_000_000, color: '#b91c1c' },
      { name: 'CR450', cars: 16, seats: 1300, cap: 264, vmax: 400, stopLoss: 2.2, perKm: 1_400, perDay: 480_000, fare: [5_000, 98], comfort: 36, upgrade: 30_000_000, color: '#7c3aed' },
    ] },
  },
  hsTrackFeePerKm: 300,         // 고속선 선로 사용료(열차 1km당)
  dwellBase: 1.0, dwellPerPax: 0.02, // 역 정차 시간(분)
  avgSpeedFactor: { conv: 0.72, hs: 0.8 }, // 최고속도 대비 평균 속도
  // 선로 용량: 한 시간에 지나갈 수 있는 열차 수(양방향 합). 넘치면 그만큼 느려짐
  capSingle: 4, capDouble: 16, capHs: 24,
  // 선로 등급 Lv1~5: 노선 자리(지나갈 수 있는 노선 수)와 시간당 열차 한도. Lv1 단선 → Lv2 복선화 → Lv3~5 선로 증설
  //  고속선은 Lv2(복선)부터, 열차 한도 +8. 증설 비용 = 복선화 비용 × cost, 회사 레벨 gate부터
  lineLv: { slots: [2, 4, 6, 8, 10, 12, 14, 16], cap: [4, 16, 20, 24, 32, 40, 48, 60], hsCapAdd: 8, cost: [0, 0, 1, 1.5, 2, 2.5, 3, 4], gate: [1, 2, 5, 8, 11, 14, 17, 20] }, // Lv6~8: 후반 대용량 선로
  // 선로 개량 비용(km당)
  // 선로는 모두 구형으로 시작: 일반선은 비전철·단선·최고 100km/h, 고속선은 250km/h. 돈을 벌어 전철화·복선화·고속화(real = 실제 선로 사양)
  track: { convVmax: 100, hsVmax: 250 },
  elecPerKm: 100_000, dblPerKm: 150_000, speedPerKm: 80_000, speedStep: 30, speedMax: 200, speedMaxHs: 330, speedHsMul: 2, // 고속선도 고속화(330km/h까지, 비용 2배)
  minTripKm: 8,
  // 목적지 끌림 = 하차 인원 × (e^(-거리/decay) + floor + local·e^(-거리/localKm)). local = 통근·통학 같은 가까운 이동
  tripDecayKm: 200, tripFloor: 0.1, tripLocal: 1.5, tripLocalKm: 30,
  carKmh: 75, carExtraMin: 15,       // 경쟁: 자동차로 가는 시간
  // 시간대 비율(5시~23시). 출퇴근과 오후에 많음
  hourly: Array(19).fill(1), // 5시~24시, 시간마다 같은 승객(출퇴근 피크 없음)
  demandHours: 19,
  peaks: [], // 출퇴근 피크 없음
  maxWaitMin: 90, okWaitMin: 15,
  patienceMin: 20, patienceExtraMean: 40, patienceMax: 150,
  holdRatio: 0.75, maxHoldMin: 40, // 종착역에서 앞차와 간격이 좁으면 대기
  repStart: 1.0, repMin: 0.6, repMax: 1.4, repSpeed: 0.35,
  psoMinSat: 60, psoRatio: 0.5,    // 공익서비스 보상: 적자라도 만족도가 높으면 적자의 50%
  dayStartMin: 5 * 60, dayEndMin: 24 * 60, // 운행 시간 5시~24시
  // 시간표: 첫차·막차, 종착역 돌아서는 시간, 승객이 기다려 줄 수 있는 최대 시간(일반·통근), 역에 오는 시각(출발 몇 분 전), 늦은 편을 결행으로 보는 시간
  tt: { first: 330, last: 1380, turnMin: 5, maxWait: 150, maxWaitCommute: 45, appearBefore: 10, lateGrace: 20, onTimeMin: 5 },
  // 통근 수요(광역열차 전용): 코레일 승하차 자료에 거의 없는 짧은 출퇴근 이동을 더함
  //  두 역 하루(게임) 통근 = k × √(승차A × 승차B) × e^(−거리/decayKm) × 배차 배율(0.1 + 0.9·e^(−배차/freqMin))
  //  minKm~maxKm 사이만. 출퇴근 시간(7~9시, 17~19시)에 몰림
  //  승하차 자료에 거의 안 잡히는 도시 역 보정: 통근 계산에서만 광역시 구(○○구)에 있는 역은 최소 cityFloor, 그 밖은 townFloor
  commute: { k: 0.05, decayKm: 25, minKm: 4, maxKm: 70, freqMin: 30, cityFloor: 2000, townFloor: 300,
    hourly: Array(19).fill(1) }, // 통근 승객도 운행 시간 내내 고르게
  // 회사 레벨: 누적 운임 수입으로 오르고, 레벨마다 열차·지역·공사가 풀림
  levels: [
    { need: 0,                desc: '비둘기호 · 대구권 · 전철화 공사' },
    { need: 200_000_000,      desc: '경북 북부 지역 · 복선화 공사' },
    { need: 500_000_000,      desc: '경북 동해안 지역 · 통일호 · 고속화 공사' },
    { need: 1_000_000_000,    desc: '경남 지역' },
    { need: 2_400_000_000,    desc: '부산·울산 지역' },
    { need: 6_000_000_000,    desc: '무궁화호 · 새마을호' },
    { need: 12_000_000_000,   desc: '충북 지역 · 누리로' },
    { need: 20_000_000_000,   desc: '대전·충남·세종 지역' },
    { need: 40_000_000_000,   desc: 'KTX · 고속선 구간 구입 · ITX-새마을' },
    { need: 80_000_000_000,   desc: 'KTX-산천' },
    { need: 140_000_000_000,  desc: '수도권 지역 · KTX-이음' },
    { need: 240_000_000_000,  desc: '북한 개성·황해 지역(도라산–개성)' },
    { need: 400_000_000_000,  desc: 'ITX-마음 · 강원 지역' },
    { need: 600_000_000_000,  desc: '북한 평양·평남 지역' },
    { need: 900_000_000_000,  desc: '전북 지역' },
    { need: 1_300_000_000_000, desc: '북한 평북·자강 · 강원·함남 지역' },
    { need: 1_800_000_000_000, desc: '광주·전남 지역' },
    { need: 2_400_000_000_000, desc: '북한 함북·양강 지역' },
    { need: 3_200_000_000_000, desc: '중국 국경 개방(신의주–단둥, 남양–투먼) · 중국 동북 지역 · 중국 열차' },
    { need: 3_800_000_000_000, desc: '중국 화북 지역(베이징·톈진·산둥) · T열차 · CRH380A' },
    { need: 4_500_000_000_000, desc: '중국 화동·화중 지역(상하이·난징·우한)' },
    { need: 5_300_000_000_000, desc: '중국 화남·서북·서남 지역(광저우·홍콩·시안·청두) · Z열차 · CR400AF · KTX-청룡' },
    { need: 6_200_000_000_000, desc: '한일 해저터널 공사(1조원 · 1년) → 일본 규슈 지역 · 일본 열차' },
    { need: 7_200_000_000_000, desc: '일본 주고쿠·시코쿠 지역 · 113 시리즈 · 783 시리즈 · 100 시리즈' },
    { need: 8_300_000_000_000, desc: '일본 간사이 지역 · 885 시리즈 · CR450' },
    { need: 9_500_000_000_000, desc: '일본 주부·간토 지역 · 223 시리즈 · 271 시리즈 · 300 시리즈 · N700S (열차 등급 모두 열림)' },
    { need: 10_800_000_000_000, desc: '일본 도호쿠·홋카이도 지역(마지막 지역)' },
  ],
  // 필요한 레벨(1부터). 열차는 '종류:등급'
  gate: {
    train: { 'local:0': 1, 'local:1': 3, 'local:2': 6, 'general:0': 6, 'general:1': 7, 'general:2': 9, 'general:3': 13,
             'ktx:0': 9, 'ktx:1': 10, 'ktx:2': 11, 'ktx:3': 22,
             'cn_local:0': 19, 'cn_local:1': 20, 'cn_local:2': 22,
             'cn_hs:0': 19, 'cn_hs:1': 20, 'cn_hs:2': 22, 'cn_hs:3': 25,
             'jp_local:0': 23, 'jp_local:1': 24, 'jp_local:2': 26, 'jp_ltd:0': 23, 'jp_ltd:1': 24, 'jp_ltd:2': 25, 'jp_ltd:3': 26,
             'shinkansen:0': 23, 'shinkansen:1': 24, 'shinkansen:2': 26, 'shinkansen:3': 26 },
    region: { daegu: 1, gyeongbuk_n: 2, gyeongbuk_e: 3, gyeongnam: 4, busan: 5, chungbuk: 7, chungcheong: 8, capital: 11, gangwon: 13, jeonbuk: 15, jeonnam: 17, jeju: 18,
              nk_hwanghae: 12, nk_pyongyang: 14, nk_pyongbuk: 16, nk_east: 16, nk_north: 18,
              cn_dongbei: 19, cn_huabei: 20, cn_huadong: 21, cn_huazhong: 21, cn_huanan: 22, cn_xibei: 22, cn_xinan: 22, // 중국: 국경(신의주·남양)에서 동북부터
              jp_kyushu: 23, jp_chugoku: 24, jp_shikoku: 24, jp_kansai: 25, jp_chubu: 26, jp_kanto: 26, jp_tohoku: 27, jp_hokkaido: 27 }, // 일본: 해저터널 개통 뒤 규슈부터 이어진 순서로 // 북한: 수도권(경의선 도라산)에서 개성으로
    work: { elec: 1, dbl: 2, speed: 3 }, // 모든 선로가 구형으로 시작 → 처음부터 개량해 나감
    hs: 9, // 고속선은 KTX와 같이
    tunnel: 23, // 한일 해저터널 공사
  },
  tunnel: { cost: 1_000_000_000_000, days: 365 },
  // 역세권 개발: 산 역에 단계별로. 그 역의 승객(타는 사람·오는 사람)이 늘고, 들인 돈의 일부가 매일 임대 수입
  // 값 = 그 역 값 × cost, 임대 = 지금까지 들인 돈 × rent(하루)
  dev: { rent: 0.0015, levels: [
    { name: '개발 없음', mul: 1 },
    { name: '역 상가', icon: '🏪', mul: 1.10, cost: 1.0, gate: 1 },
    { name: '환승센터', icon: '🚏', mul: 1.25, cost: 2.5, gate: 4 },
    { name: '역세권 복합개발', icon: '🏙️', mul: 1.45, cost: 5.0, gate: 7 },
  ] },
  // 해외 사업권: 사야 그 나라 지역을 열고 그 나라 열차를 살 수 있음(한 번만)
  license: { cn: { name: '중국 철도 사업권', icon: '🇨🇳', gate: 19, cost: 300_000_000_000 },
             jp: { name: '일본 철도 사업권', icon: '🇯🇵', gate: 23, cost: 500_000_000_000 } },
  // 물가: 늦게 열리는 것일수록 비쌈. 배율 = (그 레벨에서 다음 레벨까지 필요한 수입 ÷ Lv1의 것) ^ 지수
  // 선로·역·공사는 지수 infExp, 열차·등급 올리기는 trainExp(열차 1대가 버는 돈은 레벨이 올라도 크게 늘지 않아서 덜 오름)
  // upkeep: 산 선로·역의 하루 유지비 = 지금 값 × 비율
  price: { infExp: 0.85, trainExp: 0.5, trainMax: 30, upkeep: 0.0005, regionMul: { cn: 0.4 } }, // 중국은 공사비가 싸서 선로·역 × 0.4 // 열차 배율은 최대 30배(1대가 버는 돈으로 몇 달 안에 갚을 수 있게)
  loanLevelMul: [0.5, 0.57, 0.64, 0.71, 0.78, 0.85, 0.92, 0.98, 1.05, 1.12, 1.19, 1.26, 1.33, 1.4, 1.47, 1.54, 1.61, 1.68, 1.75, 1.82, 1.88, 1.95, 2.02, 2.09, 2.16, 2.23, 2.3], // 대출 한도 × 레벨 배율
  startDate: [2026, 1, 1], // 1일째 = 2026년 1월 1일. 실제 달력(달마다 28~31일), 달이 끝나면 월 결산
  // 은행 대출. 한도 = (기본 + 자산 × 비율) × 등급 배율, 이자는 하루 결산 때 남은 빚 × 하루 이자율
  loan: {
    base: 30_000_000, assetRatio: 0.5, step: 10_000_000,
    grades: {
      S: { rate: 0.0012, limitMul: 1.5, desc: '최근 30일 매일 흑자, 30일 만족도 80% 이상' },
      A: { rate: 0.002, limitMul: 1.2, desc: '최근 7일 흑자, 만족도 70% 이상' },
      B: { rate: 0.003, limitMul: 1.0, desc: '최근 7일 흑자' },
      C: { rate: 0.0045, limitMul: 0.8, desc: '기록이 없거나 적자지만 만족도 50% 이상' },
      D: { rate: 0.007, limitMul: 0, desc: '적자에 만족도 50% 미만, 또는 자금이 마이너스' },
    },
    graceDays: 3, // 자금이 마이너스인 채로 이만큼 하루를 마치면 강제 매각
  },
  // 지역을 연 뒤에도 쓰려는 선로 구간과 역을 따로 사야 함
  // 한국 지역: 그 지역 레벨에서 다음 레벨까지 버는 돈의 약 10%
  unlockCost: { gyeongbuk_n: 30_000_000, gyeongbuk_e: 50_000_000, gyeongnam: 140_000_000, busan: 360_000_000,
                chungbuk: 800_000_000, chungcheong: 2_000_000_000, capital: 10_000_000_000, gangwon: 20_000_000_000,
                jeonbuk: 40_000_000_000, jeonnam: 60_000_000_000, jeju: 80_000_000_000,
                nk_hwanghae: 50_000_000_000, nk_pyongyang: 100_000_000_000, nk_pyongbuk: 100_000_000_000, nk_east: 100_000_000_000, nk_north: 150_000_000_000,
                jp_kyushu: 200_000_000_000, jp_chugoku: 300_000_000_000, jp_shikoku: 100_000_000_000, jp_kansai: 500_000_000_000,
                jp_chubu: 300_000_000_000, jp_kanto: 500_000_000_000, jp_tohoku: 500_000_000_000, jp_hokkaido: 300_000_000_000,
                cn_dongbei: 100_000_000_000, cn_huabei: 200_000_000_000, cn_huadong: 200_000_000_000, cn_huazhong: 200_000_000_000,
                cn_huanan: 200_000_000_000, cn_xibei: 150_000_000_000, cn_xinan: 150_000_000_000 },
  // 선로 구간(노선 × 지역) 가격 = km × 단가. 개량을 마친 노선이면 개량비도 함께
  secPerKm: { conv: 60_000, hs: 150_000 }, secMin: 100_000,
  // 역 가격 = 기본 + 실제 하루 승차 × 단가 (10만원 단위)
  stationBase: 300_000, stationPerRider: 500,
  // 환승: 갈아타는 데 걸리는 시간(분)과 수요 배율
  transferMin: 10, transferQuality: 0.8, maxTransferOpts: 3,
  // 건설 중·계획 노선(추후 업데이트 예정)
  future: [
    { name: '충청권 광역철도 1단계', where: '계룡–대전–신탄진', state: '공사 중' },
    { name: '부전–마산 복선전철', where: '부산 부전–창원 마산', state: '공사 중' },
    { name: '남부내륙철도', where: '김천–진주–거제', state: '공사 중' },
    { name: '대구산업선', where: '서대구–대구국가산단', state: '공사 중' },
    { name: '광주–나주 광역철도', where: '광주–나주', state: '계획' },
  ],
  // 시작: 동대구역 + 경부선 대구권 구간 + 차량기지에 무궁화호 1대. 노선은 없음
  starter: { stations: ['동대구'], sections: ['gyeongbu@daegu'], depot: ['local'] }, // 시작: 동대구역 + 비둘기호 1대
};
const HOUR0 = 5;
const hourSum = CFG.hourly.reduce((a, b) => a + b, 0) * (CFG.demandHours || 24) / CFG.hourly.length; // 밤 수요: 시간마다 낮과 같은 몫

// ───────────────────────── 지도 좌표 ─────────────────────────
const LAT0 = 36.2, LON0 = 127.8, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KY = 110.54;
const toKm = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KY];
const stations = D.stations.map((s, id) => { const [x, y] = toKm(s.lon, s.lat); return { ...s, id, x, y }; });
const byName = new Map(stations.map(s => [s.name, s]));
const distKm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const regionName = Object.fromEntries(D.regions.map(r => [r.id, r.name]));

// 선로 구간(엣지): 노선 이웃 역 사이
const lines = D.lines.map(l => {
  const o = { ...l, real: { elec: l.elec, dbl: l.dbl, vmax: l.vmax } };
  const c = l.country || 'kr';
  if (c !== 'tunnel') { // 해저터널만 그대로(국경 철도도 비전철로 시작: KTX·중국 고속 동차가 넘으려면 전철화)
    if (l.kind === 'hs') o.vmax = Math.min(l.vmax, CFG.track.hsVmax);
    else { o.elec = false; o.dbl = false; o.vmax = Math.min(l.vmax, CFG.track.convVmax); }
  }
  return o;
});
// 지도용 선로 모양: 가로·세로·45° 대각선으로만, 한 번 꺾어서 역과 역을 이음
// 꺾는 방식은 두 가지(곧게 → 대각선, 대각선 → 곧게). 같은 선로의 앞 구간과 방향이 이어지는 쪽을 고름
function octiPath(A, B, prevDir, e) {
  const dx = B.x - A.x, dy = B.y - A.y, ax = Math.abs(dx), ay = Math.abs(dy), sgx = Math.sign(dx), sgy = Math.sign(dy);
  const d = Math.min(ax, ay), dir = (x, y) => Math.sign(x) + ',' + Math.sign(y);
  const st = ax > ay ? [dx - sgx * d, 0] : [0, dy - sgy * d], dg = [sgx * d, sgy * d];
  if (d < 1e-6 || Math.abs(ax - ay) < 1e-6) { e.lastDir = dir(dx, dy); return [[A.x, A.y], [B.x, B.y]]; }
  const c1 = { P: [[A.x, A.y], [A.x + st[0], A.y + st[1]], [B.x, B.y]], f: dir(...st), l: dir(...dg) }; // 곧게 → 대각선
  const c2 = { P: [[A.x, A.y], [A.x + dg[0], A.y + dg[1]], [B.x, B.y]], f: dir(...dg), l: dir(...st) }; // 대각선 → 곧게
  const c = prevDir === c2.f && prevDir !== c1.f ? c2 : prevDir === c1.f ? c1 : (ax > ay ? c2 : c1);
  e.lastDir = c.l; return c.P;
}
const edges = [];
const adj = stations.map(() => []);
for (const l of lines) {
  l.edges = [];
  for (let k = 0; k + 1 < l.stations.length; k++) {
    const e = { id: edges.length, a: l.stations[k], b: l.stations[k + 1], km: l.km[k], line: l };
    // 화면용 모양(km 좌표, a → b). 실제 선로가 없으면 직선. len[i] = 시작점부터 i번째 점까지 길이
    const A = stations[e.a], B = stations[e.b];
    e.P = octiPath(A, B, l.edges.length ? l.edges[l.edges.length - 1].lastDir : null, e); // 가로·세로·45° 대각선만(거리 km는 실제 선로 길이)
    e.len = [0]; for (let i = 1; i < e.P.length; i++) e.len.push(e.len[i - 1] + Math.hypot(e.P[i][0] - e.P[i - 1][0], e.P[i][1] - e.P[i - 1][1]));
    edges.push(e); l.edges.push(e);
    adj[e.a].push(e); adj[e.b].push(e);
  }
  l.totalKm = l.km.reduce((a, b) => a + b, 0);
}
// 선로 구간 = 역과 역 사이 선로 하나(역을 사듯이 하나씩 삼). id = 노선|역번호|역번호
//  regions: 양 끝 역의 지역(둘 다 열려야 살 수 있음). region: 그중 늦게 열리는 지역(가격·표시용)
const sections = [], secById = new Map();
for (const l of lines) {
  l.sections = [];
  for (const e of l.edges) {
    const A = stations[e.a], B = stations[e.b];
    const regions = [...new Set([A.region, B.region])];
    const region = regions.reduce((x, y) => ((CFG.gate.region[y] || 1) > (CFG.gate.region[x] || 1) ? y : x));
    const sec = { id: `${l.id}|${e.a}|${e.b}`, line: l, region, regions, edges: [e], km: e.km, name: `${A.name}–${B.name}` };
    const k = l.edges.indexOf(e), seq = l.src?.[k]; // 역 정리(v0.78) 전 원래 역 순서: 예전 저장 옮기기용
    if (seq) sec.src = seq.slice(1).map((b, i) => `${l.id}|${seq[i]}|${b}`);
    e.secs = [sec]; secById.set(sec.id, sec); sections.push(sec); l.sections.push(sec);
  }
}
// 예전 구간 id(노선@지역) 목록 → 지금 구간들: 예전에 쓸 수 있던 선로(양 끝 지역의 예전 구간을 모두 가졌던 것)만
function legacySecs(ids) {
  const old = new Set(ids), out = [];
  for (const l of lines) for (const sc of l.sections) if (sc.regions.every(r => old.has(`${l.id}@${r}`))) out.push(sc);
  return out;
}

// ───────────────────────── 상태 ─────────────────────────
// 새 게임 상태(처음 값). resetGame()에서도 씀
const freshState = () => ({
  money: CFG.startMoney, day: 1, t: CFG.dayStartMin, speed: 3, paused: false,
  unlocked: new Set([CFG.startRegion]),
  ownedSecs: new Set(), ownedSt: new Set(), // 산 선로 구간, 산 역
  lineUp: {},            // lineId → { elec, dbl, speed(+km/h) }
  lineSlots: {},         // lineId → 산 노선 슬롯 수
  routes: [], trains: [], depot: [], nextRouteNo: 1, nextTrainId: 1,
  waiting: new Map(),    // stationId → [passenger] (역에 와서 기다리는 승객)
  pend: [],              // 예매하고 아직 역에 안 온 승객
  today: null, rep: CFG.repStart, history: [],
  debt: 0, negDays: 0, over: false, // 빚, 자금이 마이너스로 끝난 날 수, 파산
  totalRev: 0, shownLevel: 1, // 누적 운임 수입(레벨), 화면에서 알린 레벨
  mon: null, // 이번 달 누계(월 결산)
  tunnel: null, // 한일 해저터널: { start, end, done }
  licenses: new Set(), // 산 해외 사업권(cn, jp)
  stDev: {}, // 역세권 개발: 역 id → { lvl, paid }
});
const G = freshState();
// 물가 배율
function levelGap(lv) { const L = CFG.levels, a = L[lv - 1]?.need ?? 0, b = L[lv]?.need ?? a + (a - (L[lv - 2]?.need ?? 0)) * 1.3; return Math.max(1, b - a); } // 마지막 레벨은 앞 간격 × 1.3
const priceMul = (lv, exp, max = Infinity) => Math.min(max, Math.max(1, Math.pow(levelGap(lv) / levelGap(1), exp)));
const infMul = region => priceMul(CFG.gate.region[region] || 1, CFG.price.infExp) * (CFG.price.regionMul[region.split('_')[0]] || 1);
// 열차 값·등급 올리는 값: 그 등급이 열리는 레벨의 배율(처음 값은 basePrice·baseUpgrade로 남김)
for (const [k, K] of Object.entries(CFG.kinds)) {
  if (K.basePrice == null) K.basePrice = K.price;
  K.price = Math.round(K.basePrice * priceMul(CFG.gate.train[`${k}:0`] || 1, CFG.price.trainExp, CFG.price.trainMax) / 100_000) * 100_000 || K.basePrice;
  K.levels.forEach((L, i) => { if (!i) return; if (L.baseUpgrade == null) L.baseUpgrade = L.upgrade;
    L.upgrade = Math.round(L.baseUpgrade * priceMul(CFG.gate.train[`${k}:${i}`] || 1, CFG.price.trainExp, CFG.price.trainMax) / 100_000) * 100_000; });
}
// 회사 레벨
function levelOf(rev = G.totalRev) { let lv = 1; CFG.levels.forEach((x, i) => { if (rev >= x.need) lv = i + 1; }); return lv; }
const level = () => levelOf();
const levelNeed = lv => CFG.levels[lv - 1]?.need;
const needTrain = (kind, lvl) => CFG.gate.train[`${kind}:${lvl}`] || 1;
const lvErr = need => level() < need ? `회사 레벨 ${need}부터 할 수 있습니다 (지금 Lv${level()})` : null;
function newToday() { return { soldOut: 0, noRun: 0, cancel: 0, runsDone: 0, onTime: 0, delaySum: 0, commute: 0, commuteSpawned: 0, interest: 0, pax: 0, transfers: 0, revenue: 0, cost: 0, potential: 0, spawned: 0, satSum: 0, satN: 0, gaveUp: 0, leftBehind: 0, trainKm: 0, bought: 0 }; }
G.today = newToday();
// 달력: 실제 달력. day 1 = CFG.startDate
const WEEK = '일월화수목금토';
function dateOf(day = G.day) {
  const [y0, m0, d0] = CFG.startDate;
  const t = new Date(Date.UTC(y0, m0 - 1, d0 + day - 1));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: WEEK[t.getUTCDay()] };
}
const isMonthEnd = (day = G.day) => dateOf(day + 1).d === 1;
function newMonth() {
  return { startDay: G.day, days: 0, pax: 0, transfers: 0, gaveUp: 0, leftBehind: 0, potential: 0, revenue: 0, opCost: 0, fixed: 0,
    interest: 0, pso: 0, bought: 0, trainKm: 0, satSum: 0, satDays: 0, repStart: G.rep, moneyStart: G.money, debtStart: G.debt, sold: [], negMax: 0 };
}
G.mon = newMonth();

const isOpen = s => G.unlocked.has(s.region);
const devLvl = s => G.stDev?.[s.id]?.lvl || 0;
const devMul = s => CFG.dev.levels[devLvl(s)].mul; // 역세권 개발로 늘어난 승객 배율
const lineElec = l => l.elec || !!G.lineUp[l.id]?.elec;
const lineDbl = l => l.dbl || !!G.lineUp[l.id]?.dbl;
const lineVmax = l => l.vmax + (G.lineUp[l.id]?.speed || 0);
// 선로 등급(1~5): 단선 1, 복선(고속선 포함) 2, 증설 3~5
const lineLv = l => Math.max(l.kind === 'hs' || lineDbl(l) ? 2 : 1, G.lineUp[l.id]?.lv || 0);
const edgeOpen = e => isOpen(stations[e.a]) && isOpen(stations[e.b]);
const edgeOwned = e => e.secs.every(sc => G.ownedSecs.has(sc.id));
const stOwned = s => G.ownedSt.has(typeof s === 'number' ? s : s.id);
// 구간 평균 속도(km/h): 최고속도 그대로 계속 달리지는 못함(곡선·분기기·신호)
function edgeSpeed(e, vmax) { return Math.min(vmax, lineVmax(e.line)) * CFG.avgSpeedFactor[e.line.kind]; }
function edgeCap(e) { const L = CFG.lineLv; return L.cap[lineLv(e.line) - 1] + (e.line.kind === 'hs' ? L.hsCapAdd : 0); }

const kindOf = t => CFG.kinds[t.kind];
const tierOf = t => kindOf(t).levels[t.lvl];
const needsElec = (kind, lvl) => !!(CFG.kinds[kind].elec || CFG.kinds[kind].levels[lvl].elec);
function edgeAllowed(e, kind, lvl = 0) {
  const K = CFG.kinds[kind];
  if (!K.tracks.includes(e.line.kind)) return false;
  // 나라: 한국 열차는 한국(북한 포함) 선로, 일본 열차는 일본 선로만. 해저터널은 KTX·신칸센만, 개통 뒤에
  const c = e.line.country || 'kr';
  if (e.line.cross) { if (!e.line.cross.includes(kind) || (c === 'tunnel' && !G.tunnel?.done)) return false; } // 해저터널·국경: 정해진 열차만
  else if (c !== (K.country || 'kr')) return false;
  if (e.line.kind === 'hs' && level() < CFG.gate.hs && !edgeOwned(e)) return false;
  if (needsElec(kind, lvl) && !lineElec(e.line)) return false;
  return true;
}

// ───────────────────────── 경로 찾기 ─────────────────────────
// 열차 종류가 다닐 수 있는 선로로 가장 빠른 길. 반환: { nodes:[역…], edges:[엣지…], km }
// any = true: 아직 안 산 구간도 지나감(살 구간을 알려 줄 때) / 'all': 안 연 지역까지 지나감(열어야 할 지역을 알려 줄 때)
function findPath(from, to, kind, any = false) {
  if (from === to) return null;
  const v = CFG.kinds[kind].levels[CFG.kinds[kind].levels.length - 1].vmax;
  const dist = new Map([[from, 0]]), prev = new Map(), done = new Set();
  const heap = [[0, from]];
  while (heap.length) {
    let bi = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[bi][0]) bi = k;
    const [d, u] = heap.splice(bi, 1)[0];
    if (done.has(u)) continue; done.add(u);
    if (u === to) break;
    for (const e of adj[u]) {
      if ((any !== 'all' && !edgeOpen(e)) || !edgeAllowed(e, kind) || (!any && !edgeOwned(e))) continue;
      const w = e.a === u ? e.b : e.a;
      const nd = d + e.km / edgeSpeed(e, v) + 0.02; // 역을 지날 때 작은 벌점: 같은 시간이면 역이 적은 길
      if (nd < (dist.get(w) ?? Infinity)) { dist.set(w, nd); prev.set(w, e); heap.push([nd, w]); }
    }
  }
  if (!prev.has(to)) return null;
  const nodes = [to], es = [];
  let u = to;
  while (u !== from) { const e = prev.get(u); es.push(e); u = e.a === u ? e.b : e.a; nodes.push(u); }
  nodes.reverse(); es.reverse();
  return { nodes, edges: es, km: es.reduce((a, e) => a + e.km, 0) };
}

// ───────────────────────── 노선 ─────────────────────────
const PALETTE = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#14b8a6', '#eab308', '#6366f1'];
// 노선: { no, kind, color, stops:[역], legs:[{nodes, edges, km}] } — legs[i] = stops[i] → stops[i+1]
function buildLegs(kind, stops) {
  const legs = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const P = findPath(stops[i], stops[i + 1], kind);
    if (!P) return null;
    legs.push(P);
  }
  return legs;
}
function addRoute(kind, stops, name) {
  if (stops.some(id => !stOwned(id))) return null;
  const legs = buildLegs(kind, stops);
  if (!legs || slotErr(legs)) return null;
  const used = new Set(G.routes.map(r => r.color));
  const color = PALETTE.find(c => !used.has(c)) || PALETTE[G.routes.length % PALETTE.length];
  const r = { no: G.nextRouteNo++, kind, color, stops, legs, name: name || '' };
  G.routes.push(r);
  rebuildNetwork();
  return r;
}
// ── 노선 슬롯: 선로마다 지나갈 수 있는 노선 수 ──
const lineRoutes = (l, except) => G.routes.filter(r => r !== except && r.legs.some(g => g.edges.some(e => e.line === l)));
// 노선 자리는 역 사이 선로마다 셈: 이 선로에서 노선이 가장 많이 지나는 구간의 노선 수(긴 선로를 합쳐도 자리가 줄지 않게)
const edgeRoutes = (e, except) => G.routes.filter(r => r !== except && r.legs.some(g => g.edges.includes(e))).length;
const lineLoad = (l, except) => Math.max(0, ...l.edges.map(e => edgeRoutes(e, except)));
const slotBase = l => CFG.lineLv.slots[lineLv(l) - 1];
const slotMax = l => slotBase(l) + (G.lineSlots[l.id] || 0); // lineSlots: 예전 저장에서 이미 있던 노선이 들어가도록 준 자리
// 이 정차역들로 노선을 만들(바꿀) 때 슬롯이 모자란 선로가 있으면 이유
function slotErr(legs, except) {
  const es = new Set(); for (const g of legs) for (const e of g.edges) es.add(e);
  for (const e of es) { const l = e.line, n = edgeRoutes(e, except); if (n >= slotMax(l)) return `${l.name} ${stations[e.a].name}–${stations[e.b].name} 구간의 노선 자리가 가득 찼습니다(${n}/${slotMax(l)}). 🔧 선로 탭에서 선로 등급을 올리세요(복선화·선로 증설)`; }
  return null;
}
function routeTitle(r) { return r.name || `${stations[r.stops[0]].name}–${stations[r.stops[r.stops.length - 1]].name}`; }
function routeKm(r) { return r.legs.reduce((a, l) => a + l.km, 0); }
function routeHasNonElec(r) { return r.legs.some(l => l.edges.some(e => !lineElec(e.line))); }
function routeOpen(r) { return r.legs.every(l => l.edges.every(e => edgeOpen(e) && edgeOwned(e))); }
const routeTrains = r => G.trains.filter(t => t.route === r);

// 다리(leg) 소요 시간(분): 구간별 속도 = min(열차, 선로) ÷ 혼잡 + 가감속 손실
function legMinutes(leg, tier) {
  let m = 0;
  for (const e of leg.edges) m += e.km / edgeSpeed(e, tier.vmax) * 60 * (edgeLoadFactor.get(e.id) || 1);
  return m + tier.stopLoss;
}
function refTier(r) { const ts = routeTrains(r); return ts.length ? tierOf(ts[0]) : CFG.kinds[r.kind].levels[0]; }
// 한 바퀴(왕복) 시간과 한 방향 배차 간격
function cycleMinutes(r, tier = refTier(r)) {
  let m = 0;
  for (const leg of r.legs) m += legMinutes(leg, tier);
  return 2 * m + 2 * r.stops.length * (CFG.dwellBase + 0.3);
}
// 한 방향 배차 간격: 시간표의 평균 간격(열차 없으면 ∞)
function headway(r) {
  const n = routeTrains(r).length; if (!n) return Infinity;
  const d = r.T?.deps?.[0]; if (!d || d.length < 2) return d && d.length ? 240 : Infinity;
  return Math.min(240, (d[d.length - 1] - d[0]) / (d.length - 1));
}

// ───────────────────────── 시간표 ─────────────────────────
// 시간대(새벽·출근·낮·퇴근·밤)마다 배차 간격(분, 0 = 운행 안 함). 자동이면 열차 수에 맞춰 모든 시간대 같은 간격
const TT_BANDS = [
  { id: 'dawn', name: '새벽', from: 300, to: 420 }, { id: 'am', name: '출근', from: 420, to: 540 },
  { id: 'day', name: '낮', from: 540, to: 1020 }, { id: 'pm', name: '퇴근', from: 1020, to: 1140 }, { id: 'night', name: '밤', from: 1140, to: 1440 },
];
const NICE_HW = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 75, 90, 120, 150, 180, 240];
const defaultTT = () => ({ auto: true, first: CFG.tt.first, last: CFG.tt.last, hw: { dawn: 60, am: 60, day: 60, pm: 60, night: 60 } });
// 시간표 없음: 모든 노선이 첫차 5:30~막차 23:00, 가진 열차로 낼 수 있는 고른 간격(예전 저장의 직접 짠 시간표도 무시)
const ttOf = r => (r.tt && r.tt.auto && r.tt.first === CFG.tt.first && r.tt.last === CFG.tt.last) ? r.tt : (r.tt = defaultTT());
// 한쪽 종착역 출발 → 반대쪽 도착(분). 참고 열차 기준
function oneWayMin(r, tier = refTier(r)) { let m = 0; for (const l of r.legs) m += legMinutes(l, tier); return m + CFG.dwellBase * Math.max(0, r.stops.length - 2); }
// 자동 배차 간격: 가진 열차로 결행 없이 돌 수 있는 깔끔한 간격. 아주 긴 노선이면 4시간보다 길게(30분 단위로 올림)
function autoHw(r, n) { const raw = 2 * (oneWayMin(r) + CFG.tt.turnMin) / Math.max(1, n); return NICE_HW.find(x => x >= raw - 0.01) || Math.ceil(raw / 30) * 30; }
// 이 노선이 쓸 수 있는 선로 용량(양방향 시간당 대수): 다른 노선 열차가 쓰는 만큼을 뺀 가장 좁은 구간
function routeRoom(r) {
  const cur = routeTrains(r).length, C = cycleMinutes(r);
  let room = Infinity;
  for (const leg of r.legs) for (const e of leg.edges) room = Math.min(room, edgeCap(e) - Math.max(0, (edgeLoad.get(e.id) || 0) - 2 * cur * 60 / C));
  return room;
}
// 배차 간격(자동 시간표)마다 필요한 열차 수: 간격이 h분 이하가 되는 가장 적은 대수
function hwOptions(r) {
  const cyc = 2 * (oneWayMin(r) + CFG.tt.turnMin), out = [], seen = new Set();
  for (const h of NICE_HW) {
    const n = Math.max(1, Math.ceil(cyc / (h + 0.01) - 1e-9)), hh = autoHw(r, n);
    if (seen.has(n) || hh > h) continue; seen.add(n); out.push({ h: hh, n });
  }
  // 선로 용량: 이 간격이면 양방향 시간당 120/h 대. 남은 용량보다 많으면 막혀서 느려짐(over)
  const room = routeRoom(r);
  for (const o of out) o.over = 120 / o.h > room + 0.01;
  return out.sort((a, b) => a.h - b.h);
}
function bandAt(t) { return TT_BANDS.find(b => t >= b.from && t < b.to) || TT_BANDS[TT_BANDS.length - 1]; }
function depsOf(tt) {
  const out = []; let t = tt.first;
  while (t <= tt.last) { const b = bandAt(t), h = tt.hw[b.id]; if (!h) { t = b.to; continue; } out.push(Math.round(t)); t += h; }
  return out;
}
// 시간표를 돌리는 데 필요한 열차: 출발 순서대로 그 종착역에 준비된 열차를 쓰고, 없으면 한 대 더. starts = 열차마다 첫 편
function planTrains(deps, oneWay) {   // deps = [가는 방향 출발표, 오는 방향 출발표]
  const runs = [];
  for (let d = 0; d < 2; d++) deps[d].forEach((t, idx) => runs.push({ t, d, idx }));
  runs.sort((a, b) => a.t - b.t || a.d - b.d);
  const pool = [[], []], starts = [];
  for (const run of runs) {
    const p = pool[run.d], k = p.findIndex(x => x <= run.t + 1);   // 1분 여유(반올림·작은 지연)
    if (k >= 0) p.splice(k, 1); else starts.push(run);
    pool[1 - run.d].push(run.t + oneWay + CFG.tt.turnMin);
  }
  return { need: starts.length, starts };
}
// 노선 시간표 계산(바뀐 게 없으면 그대로 두어 예매·배정을 지킴)
let ttVer = 0;
function ttBuild(r) {
  const tt = ttOf(r), n = routeTrains(r).length;
  if (tt.auto) { const h = autoHw(r, n); for (const b of TT_BANDS) tt.hw[b.id] = h; }
  const tier = refTier(r), ow = oneWayMin(r, tier);
  const sig = JSON.stringify([tt, n, Math.round(ow), r.stops, tier.name]);
  if (r.T && r.T.sig === sig) return false;
  const L = r.legs.length, off = [[0], []];
  r.legs.forEach((l, k) => off[0].push(off[0][k] + legMinutes(l, tier) + CFG.dwellBase));
  off[1][L] = 0; for (let k = L - 1; k >= 0; k--) off[1][k] = off[1][k + 1] + legMinutes(r.legs[k], tier) + CFG.dwellBase;
  // 반대쪽 종착역 출발은 '도착 + 돌아서는 시간'만큼 밀어서, 열차가 왕복하며 빈틈없이 맞물리게
  const d0 = depsOf(tt), h0 = d0.length > 1 ? d0[1] - d0[0] : 60, shift = (ow + CFG.tt.turnMin) % h0;
  const d1 = d0.map(x => Math.round(x + shift)).filter(x => x <= Math.max(tt.last + shift, tt.last));
  const deps = [d0, d1], plan = planTrains(deps, ow);
  r.T = { sig, ver: ++ttVer, deps, off, oneWay: ow, need: plan.need, starts: plan.starts,
    taken: [new Set(), new Set()], cancel: [new Set(), new Set()], past: [new Set(), new Set()], load: [[], []] };
  // 하루 중간에 바뀌었으면 이미 지난 편은 결행으로 세지 않음
  for (let d = 0; d < 2; d++) deps[d].forEach((x, idx) => { if (x < G.t - 0.01 && G.t > CFG.dayStartMin) { r.T.cancel[d].add(idx); r.T.past[d].add(idx); } });
  // 이 노선 열차들: 가던 편은 시간표 없이 끝까지 가고, 서 있던 열차는 새 편 배정
  for (const t of routeTrains(r)) { if (t.run) t.run = { d: t.run.d, idx: -1 }; if (t.legDur == null && isTerminal(t)) t.run = null; }
  return true;
}
const isTerminal = t => t.i === 0 || t.i === t.route.stops.length - 1;
// 이 시간표에 필요한 열차 수(ttBuild 와 같은 방법)
function ttNeed(r, tt) {
  const ow = oneWayMin(r, refTier(r)), d0 = depsOf(tt); if (!d0.length) return { need: 0, runs: 0, ow };
  const h0 = d0.length > 1 ? d0[1] - d0[0] : 60, shift = (ow + CFG.tt.turnMin) % h0;
  const d1 = d0.map(x => Math.round(x + shift)).filter(x => x <= Math.max(tt.last + shift, tt.last));
  return { need: planTrains([d0, d1], ow).need, runs: d0.length + d1.length, ow };
}
// 승객 많은 시간에 맞춘 시간표 추천: 시간대별 기록(어제 하루, 없으면 오늘 끝난 시간대)으로
// 시간당 승객·km → 편성이 알맞게 찰 만큼 편수 → 배차 간격(깔끔한 값으로)
function recommendTT(r) {
  const cur = ttOf(r), cap = refTier(r).cap, km = routeKm(r), out = { tt: { auto: false, first: cur.first, last: cur.last, hw: {} }, bands: {} };
  let any = false;
  for (const b of TT_BANDS) {
    const from = Math.max(b.from, cur.first), to = Math.min(b.to, cur.last + 1);
    let x = r.yestB?.[b.id], hrs = (to - from) / 60;
    if (!x || x.board < 3) { // 오늘 기록: 끝난 시간대거나 지금 시간대(지난 만큼)
      const y = r.stB?.[b.id];
      if (y && y.board >= 3 && G.t > from) { x = y; hrs = (Math.min(G.t, to) - from) / 60; } else x = null;
    }
    const maxHw = CFG.kinds[r.kind].commute ? (b.id === 'am' || b.id === 'pm' ? 20 : 60) : (b.id === 'dawn' || b.id === 'night' ? 180 : 120);
    let hw;
    if (!x || hrs <= 0.2) hw = maxHw; // 기록 없음 = 승객이 거의 없는 시간
    else {
      any = true;
      const infl = Math.min(3, (x.board + x.gave + x.leftU) / Math.max(1, x.board));
      const pkh = x.paxKm * infl / hrs;               // 시간당 승객·km(놓친 승객 포함)
      const runsDir = pkh / (cap * km * 0.4) / 2;    // 방향마다 시간당 필요한 편수(평균 40% 차면 붐비는 구간은 거의 꽉)
      hw = runsDir > 0 ? 60 / runsDir : maxHw;
      out.bands[b.id] = { perHour: Math.round((x.board + x.gave + x.leftU) / hrs), from: x === r.yestB?.[b.id] ? '어제' : '오늘' };
    }
    out.bands[b.id] = { ...(out.bands[b.id] || {}), raw: Math.max(5, Math.min(maxHw, hw)), maxHw };
  }
  if (!any) return null;
  // 1) 가장 붐비는 시간대를 태울 만큼 열차 수(N)를 정하고, 그 N대로 낼 수 있는 간격을 기본으로
  //    (열차는 하루 종일 가지고 있으니 한가할 때도 굴리는 편이 손님이 늘어 이익)
  // 2) 승객이 거의 없어 한 편 운임이 운행비의 30%도 안 되는 시간대만 간격을 넓힘(기록이 없는 시간대는 그대로)
  const n = routeTrains(r).length, minRaw = Math.min(...TT_BANDS.map(b => out.bands[b.id].raw));
  let N = Math.max(1, n); while (N < 300 && autoHw(r, N) > minRaw) N++;
  const base = autoHw(r, N), tier = refTier(r);
  const yb = r.yest?.board ? r.yest : r.st, yr = r.yest?.board ? (r.yestRev || 0) : (r.revToday || 0);
  const fare = yr / Math.max(1, yb?.board || 0), runCost = km * (tier.perKm + (CFG.kinds[r.kind].tracks.includes('hs') ? CFG.hsTrackFeePerKm : 0));
  for (const b of TT_BANDS) {
    const x = out.bands[b.id];
    let hw = Math.min(x.raw, base);
    if (fare > 0 && x.perHour != null) while (hw < x.maxHw && x.perHour / 2 * hw / 60 * fare < runCost * 0.3) hw = NICE_HW.find(h => h > hw) || x.maxHw;
    out.tt.hw[b.id] = NICE_HW.filter(h => h <= Math.max(5, hw)).pop() || 5;
  }
  Object.assign(out, ttNeed(r, out.tt), { peakN: N });
  return out;
}
// 종착역에 선 열차에게 다음 편 주기(그 종착역에서 아직 아무도 안 맡은 가장 이른 편). 없으면 쉼
function assignNext(t, minGap = 0) {
  const r = t.route, T = r.T; if (!T || !isTerminal(t)) { t.run = null; return false; }
  const d = t.i === 0 ? 0 : 1;
  const D = T.deps[d];
  for (let idx = 0; idx < D.length; idx++) {
    if (T.taken[d].has(idx) || T.cancel[d].has(idx)) continue;
    if (D[idx] < G.t - CFG.tt.lateGrace) continue;             // 이미 한참 지난 편은 건너뜀(결행 처리됨)
    T.taken[d].add(idx);
    // 늦게 들어왔으면 최소한만 돌아서고 바로 출발(지연 운행)
    Object.assign(t, { run: { d, idx }, dir: d === 0 ? 1 : -1, dwell: Math.max(minGap ? Math.min(minGap, 2) : 0.01, D[idx] - G.t), legDur: null, legT: 0 });
    return true;
  }
  t.run = null; t.dwell = 0; return false;
}
// 하루 시작: 계획대로 열차를 종착역에 두고 첫 편 배정
function layoutRoute(r) {
  const T = r.T; if (!T) return;
  T.taken = [new Set(), new Set()]; T.cancel = [new Set(), new Set()]; T.load = [[], []]; T.cc = [0, 0];
  const ts = routeTrains(r), L = r.stops.length - 1;
  ts.forEach((t, k) => {
    const st = T.starts[k];
    Object.assign(t, { pax: [], legT: 0, legDur: null, run: null, dwell: 0 });
    if (!st) { t.i = 0; t.dir = 1; return; }        // 남는 열차: 1번 역에서 대기(빈 편이 생기면 나감)
    t.i = st.d === 0 ? 0 : L; t.dir = st.d === 0 ? 1 : -1;
    T.taken[st.d].add(st.idx);
    t.run = { d: st.d, idx: st.idx }; t.dwell = Math.max(0.01, T.deps[st.d][st.idx] - G.t);
  });
}
// 승객 예매: opts 중 희망 시각 t0 이후 가장 이른, 자리 남은 편. 반환 { r, d, idx, dep(이 역 출발), j, x, r2, a, b }
function bookRun(sid, dest, opts, t0, maxWait = CFG.tt.maxWait) {
  let best = null, sold = false;
  for (const o of opts) {
    const r = o.r; if (!r || !r.active || !r.T) continue;
    const i = r.idxOf.get(sid), j = r.idxOf.get(o.x ?? dest); if (i == null || j == null || i === j) continue;
    const d = j > i ? 0 : 1, T = r.T, off = T.off[d][i], cap = T.cap ?? (T.cap = refTier(r).cap), a = Math.min(i, j), b = Math.max(i, j); // 정원은 시간표에 기억(매번 열차 전체를 훑지 않게)
    // 출발표는 시각 순 → t0 이후 첫 편을 이분 탐색으로 찾고 거기서부터(예전엔 첫차부터 훑어 느렸음)
    const D = T.deps[d]; let lo = 0, hi = D.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (D[m] + off < t0) lo = m + 1; else hi = m; }
    for (let idx = lo; idx < D.length; idx++) {
      const dep = D[idx] + off; if (best && dep >= best.dep) break;
      if (T.cancel[d].has(idx)) continue;
      const Ld = T.load[d][idx] || (T.load[d][idx] = new Uint16Array(r.legs.length));
      let ok = true; for (let k = a; k < b; k++) if (Ld[k] >= cap) { ok = false; break; }
      if (!ok) { sold = true; continue; }
      best = { r, ver: T.ver, d, idx, dep, j, a, b, x: o.x ?? null, r2: o.r2 ?? null }; break;
    }
  }
  if (sold) G.today.soldOut++;
  if (!best || best.dep - t0 > maxWait) return null;
  const Ld = best.r.T.load[best.d][best.idx]; for (let k = best.a; k < best.b; k++) Ld[k]++;
  return best;
}
function unbook(run) {
  if (!run || !run.r.T || run.r.T.ver !== run.ver) return;
  const Ld = run.r.T.load[run.d][run.idx]; if (Ld) for (let k = run.a; k < run.b; k++) if (Ld[k]) Ld[k]--;
}
// 예매한 승객을 출발 몇 분 전에 역에 나타나게(그 전에는 대기 목록에만)
function pend(sid, p) { p.sid = sid; p.since = Math.max(G.t, p.run.dep - CFG.tt.appearBefore); G.pend.push(p); }

// ───────────────────────── 네트워크 계산 ─────────────────────────
let edgeLoad = new Map();       // 엣지 → 시간당 열차 수(양방향)
let edgeLoadFactor = new Map(); // 엣지 → 느려지는 배율(≥1)
let servedBy = new Map();       // 역 → [노선]
let destTable = new Map();      // 출발역 → { list:[역], cum:[], total, served } (served = 이어진 목적지 비율 × 서비스 질)
let commuteTable = new Map();
let commuteSt = new Map(); // 역 → 오늘 생긴 통근 승객(출발)   // 출발역 → { list, cum, total(하루 통근 승객), map: d → { w, opts } }
const commuteSum = CFG.commute.hourly.reduce((a, b) => a + b, 0) * (CFG.demandHours || 24) / CFG.commute.hourly.length; // 통근도 밤에 낮만큼
const spawnAccC = new Map();
const baseWeight = new Map();   // 출발역 → { d → 끌림 } (열린 역 전부)

function computeLoads() {
  edgeLoad = new Map(); edgeLoadFactor = new Map();
  for (const r of G.routes) {
    const n = routeTrains(r).length;
    if (!n) continue;
    // 혼잡 없는 상태로 한 바퀴 시간을 잼
    let m = 0; const tier = refTier(r);
    for (const leg of r.legs) for (const e of leg.edges) m += e.km / edgeSpeed(e, tier.vmax) * 60;
    m = 2 * (m + r.legs.length * tier.stopLoss) + 2 * r.stops.length * (CFG.dwellBase + 0.3);
    const perHour = 2 * n * 60 / m;
    for (const leg of r.legs) for (const e of leg.edges) edgeLoad.set(e.id, (edgeLoad.get(e.id) || 0) + perHour);
  }
  for (const [id, load] of edgeLoad) { const c = edgeCap(edges[id]); if (load > c) edgeLoadFactor.set(id, load / c); }
}

function destWeights(o) {
  let w = baseWeight.get(o.id);
  if (w) return w;
  w = new Map();
  for (const d of stations) {
    if (d === o || d.gone) continue;
    const km = distKm(o, d);
    if (km < CFG.minTripKm) continue;
    w.set(d.id, (d.off * devMul(d) + 1) * (Math.exp(-km / CFG.tripDecayKm) + CFG.tripFloor + CFG.tripLocal * Math.exp(-km / CFG.tripLocalKm)));
  }
  baseWeight.set(o.id, w);
  return w;
}
// 전국 모든 역 기준: 아직 열지 않은 지역으로 가려는 수요는 놓친 수요
function weightTotal(o) { let s = 0; for (const w of destWeights(o).values()) s += w; return s; }

// 노선 r에서 i번째 역 → j번째 역 시간(분, 대기 제외)
function rideMinutes(r, i, j, tier = refTier(r)) {
  const a = Math.min(i, j), b = Math.max(i, j);
  let m = 0;
  for (let k = a; k < b; k++) m += legMinutes(r.legs[k], tier) + (k > a ? CFG.dwellBase : 0);
  return m;
}
function rideKm(r, i, j) { const a = Math.min(i, j), b = Math.max(i, j); let s = 0; for (let k = a; k < b; k++) s += r.legs[k].km; return s; }

// 서비스 질: 자동차보다 빠를수록, 자주 다닐수록 승객이 많음
function quality(minutes, km, hw) {
  const car = km / CFG.carKmh * 60 + CFG.carExtraMin;
  const ratio = (minutes + Math.min(hw, 240) / 2) / car;
  const speed = Math.max(0.25, Math.min(1.4, 1.7 - 0.7 * ratio));
  const freq = 0.35 + 0.85 * Math.exp(-hw / 90);
  return speed * freq;
}

function rebuildNetwork() {
  computeLoads();
  servedBy = new Map(); destTable = new Map();
  for (const r of G.routes) {
    r.idxOf = new Map(r.stops.map((id, i) => [id, i]));
    r.cumKm = [0]; for (const l of r.legs) r.cumKm.push(r.cumKm[r.cumKm.length - 1] + l.km);
    r.active = routeTrains(r).length > 0 && routeOpen(r);
    if (!r.active) continue;
    // 역 i → j 시간 = |cumMin[j] - cumMin[i]| - 정차시간 (참고 열차 기준)
    const tier = refTier(r);
    r.cumMin = [0]; r.legs.forEach((l, k) => r.cumMin.push(r.cumMin[k] + legMinutes(l, tier) + CFG.dwellBase));
    ttBuild(r);
    r.hw = headway(r);
    for (const id of r.stops) { if (!servedBy.has(id)) servedBy.set(id, []); servedBy.get(id).push(r); }
  }
  const ride = (r, i, j) => Math.abs(r.cumMin[j] - r.cumMin[i]) - CFG.dwellBase;
  const kmOf = (r, i, j) => Math.abs(r.cumKm[j] - r.cumKm[i]);
  for (const [oid, rs] of servedBy) {
    const o = stations[oid];
    // 바로 가는 곳: d → { min, km, invH, opts:[{r}] }
    const best = new Map();
    for (const r of rs) {
      const i = r.idxOf.get(oid);
      r.stops.forEach((did, j) => {
        if (j === i) return;
        const b = best.get(did) || { min: Infinity, invH: 0, km: kmOf(r, i, j), opts: [] };
        b.min = Math.min(b.min, ride(r, i, j)); b.invH += 1 / r.hw; b.opts.push({ r });
        best.set(did, b);
      });
    }
    // 한 번 갈아타서 가는 곳: o →(r)→ x →(r2)→ d. 바로 가는 노선이 없는 목적지만
    const via = new Map();
    for (const r of rs) {
      const i = r.idxOf.get(oid);
      r.stops.forEach((x, j) => {
        if (j === i) return;
        const t1 = ride(r, i, j), km1 = kmOf(r, i, j);
        for (const r2 of servedBy.get(x)) {
          if (r2 === r) continue;
          const k = r2.idxOf.get(x), wait2 = CFG.transferMin + Math.min(r2.hw, 120) / 2;
          r2.stops.forEach((did, l) => {
            if (l === k || did === oid || best.has(did)) return;
            const tm = t1 + wait2 + ride(r2, k, l);
            const b = via.get(did);
            if (!b || tm < b.min) {
              const keep = b ? b.opts.filter(op => op.t < tm * 1.15) : [];
              via.set(did, { min: tm, km: km1 + kmOf(r2, k, l), invH: 1 / r.hw, transfer: true,
                opts: [{ r, x, r2, t: tm }, ...keep].slice(0, CFG.maxTransferOpts) });
            } else if (tm < b.min * 1.15 && b.opts.length < CFG.maxTransferOpts && !b.opts.some(op => op.r === r && op.r2 === r2)) {
              b.opts.push({ r, x, r2, t: tm });
            }
          });
        }
      });
    }
    for (const [d, b] of via) best.set(d, b);
    const W = destWeights(o), list = [], cum = []; let acc = 0;
    for (const [did, b] of best) {
      const w = W.get(did); if (!w) continue;
      acc += w * quality(b.min, b.km, 1 / b.invH) * (b.transfer ? CFG.transferQuality : 1);
      list.push(did); cum.push(acc);
    }
    const tot = weightTotal(o);
    destTable.set(oid, { list, cum, total: acc, served: tot ? acc / tot : 0, best });
  }
  // 통근 표: 광역열차 노선 위 역 쌍마다 하루 통근 승객(게임 승객 수)
  commuteTable = new Map();
  { const C = CFG.commute, add = (o, d, w, r) => {
      let T = commuteTable.get(o); if (!T) commuteTable.set(o, T = new Map());
      const e = T.get(d) || { w: 0, opts: [] }; e.w += w; if (!e.opts.some(x => x.r === r)) e.opts.push({ r }); T.set(d, e);
    };
    for (const r of G.routes) {
      r.commuteDay = 0; r.commuteQ = 0;
      if (!r.active || !CFG.kinds[r.kind].commute) continue;
      const q = 0.1 + 0.9 * Math.exp(-r.hw / C.freqMin); r.commuteQ = q;
      for (let i = 0; i < r.stops.length; i++) for (let j = i + 1; j < r.stops.length; j++) {
        const km = Math.abs(r.cumKm[j] - r.cumKm[i]); if (km < C.minKm || km > C.maxKm) continue;
        const A = stations[r.stops[i]], B = stations[r.stops[j]];
        const fl = x => Math.max(x.on * devMul(x), /구$/.test(x.si) ? C.cityFloor : C.townFloor);
        const w = C.k * Math.sqrt(fl(A) * fl(B)) * Math.exp(-km / C.decayKm) * q;
        add(A.id, B.id, w, r); add(B.id, A.id, w, r); r.commuteDay += 2 * w;
      }
    }
    for (const [o, T] of commuteTable) { const list = [], cum = []; let acc = 0; for (const [d, e] of T) { acc += e.w; list.push(d); cum.push(acc); } commuteTable.set(o, { list, cum, total: acc, map: T }); }
  }
  // 기다리는(또는 예매한) 승객: 시간표가 바뀐 노선이면 다시 예매, 갈 수 없으면 돌려보냄
  const rebook = (sid, p) => {
    if (p.run && G.routes.includes(p.run.r) && p.run.r.active && p.run.r.T && p.run.r.T.ver === p.run.ver) return true;
    if (p.fixed && G.routes.includes(p.fixed) && p.fixed.active && p.fixed.idxOf.has(sid) && p.fixed.idxOf.has(p.dest)) p.opts = [{ r: p.fixed }];
    else { p.fixed = null; p.opts = p.commute ? (commuteTable.get(sid)?.map.get(p.dest)?.opts || []) : planFrom(sid, p.dest); }
    if (!p.opts.length) return false;
    p.run = bookRun(sid, p.dest, p.opts, G.t, p.commute ? CFG.tt.maxWaitCommute : CFG.tt.maxWait);
    return !!p.run;
  };
  for (const [sid, q] of G.waiting) G.waiting.set(sid, q.filter(p => rebook(sid, p)));
  G.pend = G.pend.filter(p => rebook(p.sid, p) && (p.since = Math.max(G.t, p.run.dep - CFG.tt.appearBefore), true));
}
// 출발역에서 목적지까지 방법: [{ r, x?, r2? }] (x = 갈아타는 역)
// 광역열차 노선의 하루 통근 수요(게임 승객): 지금 배차 기준과, 배차 hw분이면 얼마인지
// 역의 통근 수요: 지금 광역열차로 생기는 하루 통근 승객(출발)과 많이 가는 곳
function stationCommute(s, n = 3) {
  const T = commuteTable.get(s.id);
  if (!T || !T.total) return null;
  const dests = [...T.map].map(([d, e]) => ({ id: d, n: e.w * G.rep })).sort((a, b) => b.n - a.n).slice(0, n);
  return { day: T.total * G.rep, today: commuteSt.get(s.id) || 0, dests };
}
// 주변 역(4~70km, 한국 일반선)을 모두 광역열차로 잇고 hw분마다 다닐 때의 하루 통근 수요(출발)
function commutePotential(s, hw = 10) {
  const C = CFG.commute, kr = l => (l.country || 'kr') === 'kr' && l.kind !== 'hs';
  if (!adj[s.id].some(e => kr(e.line))) return 0;
  const fl = x => Math.max(x.on * devMul(x), /구$/.test(x.si) ? C.cityFloor : C.townFloor);
  const q = 0.1 + 0.9 * Math.exp(-hw / C.freqMin), d = new Map([[s.id, 0]]), Q = [[0, s.id]];
  let sum = 0;
  while (Q.length) {
    let bi = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[bi][0]) bi = i;
    const [k, u] = Q.splice(bi, 1)[0];
    if (k > d.get(u)) continue;
    if (u !== s.id && k >= C.minKm) sum += C.k * Math.sqrt(fl(s) * fl(stations[u])) * Math.exp(-k / C.decayKm);
    for (const e of adj[u]) {
      if (!kr(e.line)) continue;
      const v = e.a === u ? e.b : e.a, nk = k + e.km;
      if (nk <= C.maxKm && nk < (d.get(v) ?? Infinity)) { d.set(v, nk); Q.push([nk, v]); }
    }
  }
  return sum * q * G.rep;
}
function commuteDemand(r, hw) {
  if (!CFG.kinds[r.kind].commute || !r.commuteQ) return 0;
  const q = hw == null ? r.commuteQ : 0.1 + 0.9 * Math.exp(-hw / CFG.commute.freqMin);
  return r.commuteDay / r.commuteQ * q * G.rep;
}
function planFrom(sid, dest) { return destTable.get(sid)?.best.get(dest)?.opts || []; }

// ───────────────────────── 시뮬레이션 ─────────────────────────
function hourShare(t) { const h = Math.floor(t / 60) - HOUR0; return (CFG.hourly[Math.max(0, Math.min(CFG.hourly.length - 1, h))] || 0) / hourSum; }
function peakAt(t) { return CFG.peaks.find(p => t >= p.from && t < p.to) || null; }
function patience() { return Math.min(CFG.patienceMax, CFG.patienceMin - Math.log(1 - Math.random()) * CFG.patienceExtraMean); }
const spawnAcc = new Map();

function spawn(dt) {
  const share = hourShare(G.t) / 60 * dt;
  for (const s of stations) {
    if (!isOpen(s)) continue;
    const base = s.on * devMul(s) * CFG.demandScale * share;
    G.today.potential += base;
    const T = destTable.get(s.id);
    if (!T || !T.total) continue;
    let a = (spawnAcc.get(s.id) ?? Math.random()) + base * Math.min(1.5, T.served) * G.rep;
    while (a >= 1) {
      a -= 1;
      const x = Math.random() * T.total;
      let lo = 0, hi = T.cum.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (T.cum[m] < x) lo = m + 1; else hi = m; }
      const dest = T.list[lo];
      G.today.spawned++;
      // 시간표에서 가장 이른 탈 수 있는 편을 예매하고, 출발 몇 분 전에 역에 옴
      const opts = T.best.get(dest).opts, run = bookRun(s.id, dest, opts, G.t + 5);
      if (!run) { G.today.noRun++; continue; }
      pend(s.id, { dest, opts, run, start: G.t, patience: patience() });
    }
    spawnAcc.set(s.id, a);
  }
  // 통근 승객(광역열차 전용)
  const h = Math.floor(G.t / 60) - HOUR0, cs = (CFG.commute.hourly[Math.max(0, Math.min(CFG.commute.hourly.length - 1, h))] || 0) / commuteSum / 60 * dt;
  for (const [oid, T] of commuteTable) {
    if (!T.total) continue;
    let a = (spawnAccC.get(oid) ?? Math.random()) + T.total * cs * G.rep;
    while (a >= 1) {
      a -= 1;
      const x = Math.random() * T.total;
      let lo = 0, hi = T.cum.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (T.cum[m] < x) lo = m + 1; else hi = m; }
      const dest = T.list[lo];
      G.today.spawned++; G.today.commuteSpawned++;
      const opts = T.map.get(dest).opts, run = bookRun(oid, dest, opts, G.t + 5, CFG.tt.maxWaitCommute);
      if (!run) { G.today.noRun++; continue; }
      commuteSt.set(oid, (commuteSt.get(oid) || 0) + 1);
      pend(oid, { dest, opts, run, start: G.t, patience: Math.min(40, patience()), commute: true });
    }
    spawnAccC.set(oid, a);
  }
}

function fareFor(tier, km) { return Math.max(tier.fare[0], Math.round(km * tier.fare[1] / 100) * 100); }
function recordSat(waitMin, comfort) {
  const s = Math.min(100, comfort + (waitMin <= CFG.okWaitMin ? 100 : Math.max(0, 100 - (waitMin - CFG.okWaitMin) * 100 / (CFG.maxWaitMin - CFG.okWaitMin))));
  G.today.satSum += s; G.today.satN++;
}

// 열차: { id, kind, lvl, route, i(지금/마지막 역 번호), dir(±1), legT, legDur, dwell, pax:[{dest, j}] }
function nextIdx(t) {
  let dir = t.dir;
  const n = t.route.stops.length;
  if (t.i + dir < 0 || t.i + dir >= n) dir = -dir;
  return { j: t.i + dir, dir };
}
// 역에 도착: 내릴 승객 내리고(갈아탈 사람은 다음 편 예매), 탈 승객 태우고, 시간표보다 일찍 떠나지 않게 기다림
function arrive(t) {
  const r = t.route, sid = r.stops[t.i];
  let moved = 0;
  const stay = [];
  for (const p of t.pax) {
    if (p.j !== t.i) { stay.push(p); continue; }
    moved++;
    if (p.next) {
      const n = p.next;
      const ok = G.routes.includes(n) && n.active && n.idxOf.has(sid) && n.idxOf.has(p.dest);
      const opts = ok ? [{ r: n }] : planFrom(sid, p.dest).filter(o => !o.x);
      const run = opts.length ? bookRun(sid, p.dest, opts, G.t + 3) : null;
      if (!run) { G.today.gaveUp++; continue; }
      G.today.transfers++;
      pend(sid, { dest: p.dest, opts, run, fixed: ok ? n : null, start: p.start, patience: patience(), paid: true, transfer: true, commute: p.commute });
    } else { G.today.pax++; r.paxToday = (r.paxToday || 0) + 1; if (p.commute) r.commuteToday = (r.commuteToday || 0) + 1; }
  }
  t.pax = stay;
  moved += board(t);
  t.dwell = CFG.dwellBase + moved * CFG.dwellPerPax;
  const end = t.run && ((t.run.d === 0 && t.i === r.stops.length - 1) || (t.run.d === 1 && t.i === 0));
  if (end) { // 편 끝: 정시 기록, 돌아서서 다음 편
    if (t.run.idx >= 0 && r.T) {
      const sched = r.T.deps[t.run.d][t.run.idx] + r.T.off[t.run.d][t.i] - CFG.dwellBase, late = G.t - sched;
      G.today.runsDone++; G.today.delaySum += Math.max(0, late); if (late <= CFG.tt.onTimeMin) G.today.onTime++;
    }
    t.dwell = 0; assignNext(t, CFG.tt.turnMin);
  } else if (t.run && t.run.idx >= 0 && r.T) {
    const sched = r.T.deps[t.run.d][t.run.idx] + r.T.off[t.run.d][t.i];
    t.dwell = Math.max(t.dwell, sched - G.t);               // 시간표보다 일찍 떠나지 않음
  }
}
// 이 역에서 이 열차(편)로 갈 승객 태우기. 태운 수를 돌려줌
function board(t) {
  const r = t.route, sid = r.stops[t.i], tier = tierOf(t), q = G.waiting.get(sid);
  if (!q || !q.length || !t.run) return 0;
  const dir = t.run.d === 0 ? 1 : -1;
  let moved = 0; const left = [];
  for (const p of q) {
    let j = null, x = null, r2 = null;
    if (p.run && p.run.r === r) {
      // 예매한 편이거나, 그 편이 결행·지연돼 같은 방향 뒷 편이 온 경우
      if (p.run.d === t.run.d && (p.run.idx <= t.run.idx || t.run.idx < 0 || p.run.ver !== r.T?.ver)) { j = p.run.j; x = p.run.x; r2 = p.run.r2; }
    } else if (!p.run) {
      for (const o of p.opts) { if (o.r !== r) continue; const jj = r.idxOf.get(o.x ?? p.dest); if (jj !== undefined && (jj - t.i) * dir > 0) { j = jj; x = o.x ?? null; r2 = o.r2 ?? null; break; } }
    }
    if (j == null || (j - t.i) * dir <= 0) { left.push(p); continue; }
    if (t.pax.length >= tier.cap) {
      stat(r, st => st.full++);
      if (!p.leftBehind) { p.leftBehind = true; G.today.leftBehind++; r.leftToday = (r.leftToday || 0) + 1; stat(r, st => st.leftU++); }
      left.push(p); continue;
    }
    const fare = fareFor(tier, rideKm(r, t.i, j));
    G.money += fare; G.today.revenue += fare; G.totalRev += fare; r.revToday = (r.revToday || 0) + fare;
    if (!p.paid) { p.paid = true; recordSat(G.t - p.start, tier.comfort); if (p.commute) G.today.commute++; }
    stat(r, st => { st.board++; st.waitSum += G.t - p.since; });
    t.pax.push({ dest: p.dest, j, next: x != null ? r2 : null, start: p.start, commute: p.commute });
    moved++;
  }
  G.waiting.set(sid, left);
  return moved;
}
function startLeg(t) {
  const { j } = nextIdx(t);
  const leg = t.route.legs[Math.min(t.i, j)];
  t.legDur = legMinutes(leg, tierOf(t));
  t.legT = 0;
}
function stepTrains(dt) {
  for (const t of G.trains) {
    let rem = dt;
    while (rem > 0) {
      if (!t.run) { if (!assignNext(t)) break; }            // 맡은 편이 없으면 종착역에서 쉼(빈 편이 생기면 나감)
      if (t.dwell > 0) { const u = Math.min(t.dwell, rem); t.dwell -= u; rem -= u; if (t.dwell <= 0) { board(t); startLeg(t); } continue; }
      if (t.legDur == null) { board(t); startLeg(t); }
      const need = t.legDur - t.legT;
      if (need > rem) { t.legT += rem; rem = 0; }
      else {
        rem -= need;
        const { j, dir } = nextIdx(t);
        const leg = t.route.legs[Math.min(t.i, j)], tier = tierOf(t);
        let c = leg.km * tier.perKm;
        for (const e of leg.edges) if (e.line.kind === 'hs') c += e.km * CFG.hsTrackFeePerKm;
        G.money -= c; G.today.cost += c; G.today.trainKm += leg.km; t.route.costToday = (t.route.costToday || 0) + c;
        stat(t.route, st => { st.seatKm += leg.km * tier.cap; st.paxKm += leg.km * t.pax.length; st.peakLoad = Math.max(st.peakLoad, t.pax.length / tier.cap); });
        t.i = j; t.dir = dir; t.legT = 0; t.legDur = null;
        arrive(t);
      }
    }
  }
}
// 예매하고 기다리는 승객: 탈 편이 출발 예정보다 한참(참을성) 지나도 안 오면 포기. 예매 없는 승객은 기다린 시간으로
function giveUps() {
  for (const [sid, q] of G.waiting) {
    if (!q.length) continue;
    const keep = [];
    for (const p of q) {
      const limit = p.run ? p.run.dep + Math.max(CFG.tt.lateGrace, p.patience) : p.since + p.patience;
      if (G.t <= limit) { keep.push(p); continue; }
      unbook(p.run); const r = p.run?.r || p.opts?.[0]?.r; if (r) stat(r, st => st.gave++);
      G.today.gaveUp++; G.today.satN++;
    }
    G.waiting.set(sid, keep);
  }
}
// 예매한 승객이 역에 나타남(출발 몇 분 전)
function arrivePend() {
  if (!G.pend.length) return;
  const keep = [];
  for (const p of G.pend) {
    if (p.since > G.t) { keep.push(p); continue; }
    if (!G.waiting.has(p.sid)) G.waiting.set(p.sid, []);
    G.waiting.get(p.sid).push(p);
  }
  G.pend = keep;
}
// 출발 시각이 한참 지나도 맡은 열차가 없는 편 = 결행
function checkCancels() {
  for (const r of G.routes) {
    const T = r.T; if (!r.active || !T) continue;
    // 이미 확인한 편은 다시 안 봄(T.cc = 방향별 다음에 볼 편). 지난 편은 더 맡을 수 없어 결과가 바뀌지 않음
    const cc = T.cc || (T.cc = [0, 0]);
    for (let d = 0; d < 2; d++) for (let idx = cc[d]; idx < T.deps[d].length; idx++) {
      if (T.deps[d][idx] >= G.t - CFG.tt.lateGrace) break;
      cc[d] = idx + 1;
      if (T.taken[d].has(idx) || T.cancel[d].has(idx)) continue;
      T.cancel[d].add(idx); G.today.cancel++; r.cancelToday = (r.cancelToday || 0) + 1;
    }
  }
}
function tick(dt) {
  spawn(dt);
  arrivePend();
  stepTrains(dt);
  giveUps();
  checkCancels();
  G.t += dt;
}
function satPct() { return G.today.satN ? G.today.satSum / G.today.satN : null; }

// 하루 마감: 고정비, 보상금, 평판. 결과 요약을 돌려줌
function closeDay() {
  const T = G.today;
  let fixed = 0;
  for (const t of G.trains) fixed += tierOf(t).perDay;
  const upkeep = upkeepPerDay();
  G.money -= fixed + upkeep; T.cost += fixed + upkeep; T.fixed = fixed; T.upkeep = upkeep;
  const sat = satPct();
  const profit = T.revenue - T.cost;
  let pso = 0;
  if (profit < 0 && sat != null && sat >= CFG.psoMinSat) pso = Math.round(-profit * CFG.psoRatio);
  G.money += pso;
  const rent = rentPerDay(); G.money += rent; T.rent = rent; // 역세권 임대 수입(운임이 아니라 레벨에는 안 셈)
  // 대출 이자
  const grade = creditGrade();
  const interest = Math.round(G.debt * CFG.loan.grades[grade].rate);
  G.money -= interest; T.interest = interest;
  // 자금이 마이너스면 경고 → 강제 매각 → 파산
  const sold = [];
  if (G.money < 0) {
    G.negDays++;
    if (G.negDays >= CFG.loan.graceDays) {
      const pool = [...G.depot, ...G.trains].sort((a, b) => trainValue(b) - trainValue(a));
      for (const t of pool) {
        if (G.money >= 0) break;
        if (G.trains.includes(t)) recall(t);
        const dep = G.depot.find(x => x.id === t.id);
        sold.push({ label: `${CFG.kinds[dep.kind].icon} ${dep.no}호 ${CFG.kinds[dep.kind].levels[dep.lvl].name}`, value: sellValue(dep) });
        sellTrain(dep);
      }
      if (G.money < 0) G.over = true;
      else G.negDays = 0;
    }
  } else G.negDays = 0;
  const repBefore = G.rep;
  if (sat != null) {
    const target = CFG.repMin + (CFG.repMax - CFG.repMin) * (sat / 100);
    G.rep = Math.max(CFG.repMin, Math.min(CFG.repMax, G.rep + (target - G.rep) * CFG.repSpeed));
  }
  const res = { day: G.day, ...T, sat, profit, pso, grade, sold, negDays: G.negDays, over: G.over, debt: G.debt, cover: T.potential ? T.pax / T.potential * 100 : 0, repBefore, rep: G.rep, money: G.money };
  G.history.push({ day: G.day, pax: T.pax, revenue: T.revenue, cost: T.cost, pso, interest, sat });
  if (G.history.length > 60) G.history.shift();
  // 이번 달 누계
  const M = G.mon;
  M.days++; M.commute = (M.commute || 0) + T.commute; for (const k of ['runsDone', 'onTime', 'cancel', 'soldOut', 'noRun']) M[k] = (M[k] || 0) + (T[k] || 0); M.pax += T.pax; M.transfers += T.transfers; M.gaveUp += T.gaveUp; M.leftBehind += T.leftBehind; M.potential += T.potential;
  M.revenue += T.revenue; M.opCost += T.cost - fixed - upkeep; M.fixed += fixed; M.upkeep = (M.upkeep || 0) + upkeep; M.interest += interest; M.pso += pso; M.rent = (M.rent || 0) + rent; M.bought += T.bought; M.trainKm += T.trainKm;
  if (sat != null) { M.satSum += sat; M.satDays++; }
  M.sold.push(...sold); M.negMax = Math.max(M.negMax, G.negDays);
  for (const r of G.routes) {
    const m = r.mon = r.mon || { pax: 0, rev: 0, cost: 0, left: 0 };
    m.pax += r.paxToday || 0; m.rev += r.revToday || 0; m.cost += r.costToday || 0; m.left += r.leftToday || 0;
  }
  res.monthEnd = isMonthEnd();
  return res;
}
// 월 결산 요약(달이 끝난 뒤 보여 주고 startMonth로 넘어감)
function monthReport() {
  const M = G.mon;
  const profit = M.revenue - M.opCost - M.fixed - (M.upkeep || 0) - M.interest + M.pso + (M.rent || 0);
  const routes = G.routes.map(r => ({ r, ...(r.mon || { pax: 0, rev: 0, cost: 0, left: 0 }) })).sort((a, b) => (b.rev - b.cost) - (a.rev - a.cost));
  return { ...M, profit, sat: M.satDays ? M.satSum / M.satDays : null, cover: M.potential ? M.pax / M.potential * 100 : 0,
    rep: G.rep, money: G.money, debt: G.debt, grade: creditGrade(), routes, date: dateOf(M.startDay) };
}
function startMonth() { G.mon = newMonth(); G.mon.startDay = G.day; for (const r of G.routes) r.mon = { pax: 0, rev: 0, cost: 0, left: 0 }; }
// 어제 하루 중 열차가 가장 많이 필요했던 시간대의 대수(시간대마다 그 시간대 몫 비용으로 이익이 가장 큰 대수 중 최대)
function yesterdayPeak(r) { // 어제 하루 기록으로 이익이 가장 큰 열차 수(시간대 차이 없음)
  if (!r.yest || r.yest.board < 20) return null;
  const n0 = r.yestN || routeTrains(r).length; if (!n0) return null;
  const fare = (r.yestRev || 0) / r.yest.board, dayCost = (r.yestCost || 0) + refTier(r).perDay * n0;
  const occ = r.yest.seatKm ? r.yest.paxKm / r.yest.seatKm : 0.5;
  const o = recommendTrains(r, n0, occ, r.yest, fare * r.yest.board, dayCost);
  return { rec: o.rec, capped: o.capped, nMax: o.nMax, band: '' };
}
function updateRec(r) {
  const p = yesterdayPeak(r); if (!p) return;
  r.recHist = [...(r.recHist || []), { day: G.day - 1, ...p }].slice(-7);
  const monday = dateOf().w === '월';
  if (!r.recShown || monday) {
    const top = r.recHist.reduce((a, x) => x.rec > a.rec ? x : a);
    let k = 1; while (dateOf(G.day + k).w !== '월') k++;
    r.recShown = { ...top, next: G.day + k };
  }
}
function startNextDay() {
  G.day++; G.t = CFG.dayStartMin; G.today = newToday();
  if (G.tunnel && !G.tunnel.done && G.day >= G.tunnel.end) finishTunnel();
  G.waiting = new Map(); spawnAcc.clear();
  G.pend = [];
  for (const t of G.trains) t.pax = [];
  for (const r of G.routes) { r.yest = r.st; r.st = null; r.yestB = r.stB; r.stB = null; r.yestN = routeTrains(r).length; r.yestRev = r.revToday || 0; r.yestCost = r.costToday || 0; commuteSt = new Map(); r.yestCommute = r.commuteToday || 0; r.paxToday = 0; r.commuteToday = 0; r.revToday = 0; r.costToday = 0; r.leftToday = 0; r.cancelToday = 0; r.lastDep = {};  updateRec(r); }
  layoutAll();
}
// 모든 노선 열차를 시간표 첫 편에 맞춰 종착역에 배치
function layoutAll() { for (const r of G.routes) { if (r.active && r.T) layoutRoute(r); else for (const t of routeTrains(r)) Object.assign(t, { i: 0, dir: 1, run: null, dwell: 0, legDur: null, legT: 0, pax: [] }); } }

// ───────────────────────── 노선 진단: 열차가 더 필요한가 ─────────────────────────
// 노선 하루 기록: 좌석km·승객km(승차율), 탄 승객·대기 시간, 만석으로 못 탄 횟수, 기다리다 떠난 승객
const newSt = () => ({ seatKm: 0, paxKm: 0, peakLoad: 0, board: 0, waitSum: 0, full: 0, gave: 0, leftU: 0 });
function rs(r) { return r.st || (r.st = newSt()); }
// 하루 기록 + 시간대(새벽·출근·낮·퇴근·밤)별 기록. 추천 열차 수는 가장 붐비는 시간대 기준
function stat(r, f) { f(rs(r)); const B = r.stB || (r.stB = {}), id = bandAt(G.t).id; f(B[id] || (B[id] = newSt())); }
// 추천 열차 수: 이익이 가장 큰 대수
//  타려던 사람 D = 탄 + 만석으로 놓친 + 기다리다 떠난. 자주 다닐수록 D가 늘어남(수요 식의 배차 배율)
//  m대일 때 태울 수 있는 사람 = 지금 탄 사람 × (m/n) × (실제로 찰 수 있는 승차율 / 지금 승차율)
//  이익 = 태운 사람 × 1인 평균 운임 − m × 1대 비용. 선로 용량(다른 노선 몫 제외)을 넘지 않게
const FULL_OCC = 0.7;
function recommendTrains(r, n, occ, st, rev, cost) {
  const C = cycleMinutes(r);
  // 배차 배율: 광역열차는 통근 승객이 대부분이라 배차에 훨씬 민감(통근 식), 나머지는 일반 수요 식
  const fq = CFG.kinds[r.kind].commute ? (h => 0.1 + 0.9 * Math.exp(-Math.min(h, 240) / CFG.commute.freqMin)) : (h => 0.35 + 0.85 * Math.exp(-Math.min(h, 240) / 90));
  const D = st.board + (st.leftU || 0) + st.gave;
  let nMax = Infinity;
  for (const leg of r.legs) for (const e of leg.edges) {
    const other = Math.max(0, (edgeLoad.get(e.id) || 0) - 2 * n * 60 / C);
    nMax = Math.min(nMax, Math.floor((edgeCap(e) - other) * C / 120));
  }
  nMax = Math.max(1, nMax);
  const fare = rev / Math.max(1, st.board), c1 = cost / n;
  // 열차 m대일 때 하루 이익 추정: 승객 = 배차가 짧을수록 늘지만 점점 덜 늘고(포화), 좌석보다 많이 못 태움. 비용은 대수에 비례
  const est = m => { const want = D * fq(C / m) / fq(C / n), seats = st.board * (m / n) * (FULL_OCC / Math.max(0.05, occ));
    const pax = Math.min(want, seats); return { pax, rev: pax * fare, cost: m * c1, p: pax * fare - m * c1, full: seats < want }; };
  let best = { m: 1, p: -Infinity };
  for (let m = 1; m <= Math.min(300, nMax); m++) { const p = est(m).p; if (p > best.p + 1) best = { m, p }; }
  return { rec: best.m, nMax, recProfit: best.p, capped: best.m >= nMax, est };
}
// 판정: 오늘 기록이 적으면(오전) 어제 기록으로
function routeDiag(r) {
  const n = routeTrains(r).length;
  if (!n) return { level: 'none', label: '열차 없음', icon: '⚪', advice: '열차를 배차하세요' };
  // 편도가 하루 운행 시간(첫차~막차)보다 길면: 하루 안에 못 오가서 결행이 생김 → 노선을 나누라고 알림
  { const tt = ttOf(r); if (r.T && r.T.oneWay > tt.last - tt.first)
    return { level: 'more', icon: '🟠', label: '노선이 너무 김', advice: `편도 ${Math.floor(r.T.oneWay / 60)}시간 ${Math.round(r.T.oneWay % 60)}분으로 하루 운행 시간(첫차~막차)보다 길어 결행이 생깁니다. 노선을 둘로 나누거나 더 빠른 열차·고속화 선로를 쓰세요`, n }; }
  // 직접 짠 시간표인데 열차가 모자라면: 결행이 생김
  if (r.tt && !r.tt.auto && r.T && n < r.T.need)
    return { level: 'more', icon: '🔴', label: '열차 부족(결행)', advice: `이 시간표는 열차 ${r.T.need}대가 필요한데 ${n}대뿐이라 결행이 생깁니다. 열차를 늘리거나 시간표 간격을 넓히세요`, n, rec: r.T.need, nMax: Infinity };
  const today = r.st, useY = (!today || today.board < 20) && r.yest && r.yest.board >= 20;
  const st = useY ? r.yest : today;
  if (!st || st.board < 5) return { level: 'wait', label: '집계 중', icon: '⏳', advice: '운행 기록이 쌓이면 알려 드립니다', n };
  const occ = st.seatKm ? st.paxKm / st.seatKm : 0, wait = st.board ? st.waitSum / st.board : 0;
  const gaveRate = st.gave / Math.max(1, st.gave + st.board), fullRate = st.full / Math.max(1, st.board);
  const hw = headway(r), hw1 = cycleMinutes(r) / (n + 1), hwm = n > 1 ? cycleMinutes(r) / (n - 1) : Infinity;
  // 운임·비용: 같은 날 기록(오늘이면 지금까지, 어제면 하루치). 고정비는 지난 시간 비율만큼
  const dayFrac = useY ? 1 : Math.max(0.05, (G.t - CFG.dayStartMin) / (CFG.dayEndMin - CFG.dayStartMin));
  const rv = useY ? (r.yestRev || 0) : (r.revToday || 0), cs = (useY ? (r.yestCost || 0) : (r.costToday || 0)) + routeTrains(r).reduce((a, t) => a + tierOf(t).perDay, 0) * dayFrac;
  const base = { n, occ, wait, gaveRate, fullRate, st, hw, hw1, hwm, from: useY ? '어제' : '오늘', dayFrac, ...recommendTrains(r, n, occ, st, rv, cs) };
  // 추천 대수 = 지난 7일 중 열차가 가장 많이 필요했던 날·시간대 기준. 매주 월요일에만 바뀜(그 사이엔 그대로)
  if (r.recShown) Object.assign(base, { rec: r.recShown.rec, capped: r.recShown.capped, nMax: r.recShown.nMax, peakBand: r.recShown.band, recFrom: 'week', recDays: r.recHist?.length || 0, recNext: r.recShown.next });
  else return { ...base, level: 'wait', label: '집계 중', icon: '⏳', advice: '하루 운행 기록을 모으는 중입니다. 내일부터 열차가 모자란지·남는지 알려 드립니다' };
  // 판정은 추천 대수와 같은 방향으로: 추천이 지금보다 많으면 부족, 적으면 남음
  const { rec } = base, diff = rec - n, near = Math.abs(diff) <= Math.max(1, Math.round(n * 0.15));
  const lossy = base.recProfit < 0;
  if (!near && diff > 0)
    return fullRate > 0.05
      ? { ...base, level: 'more', icon: '🔴', label: '열차 부족(만석)', advice: `만석이라 못 탄 승객이 있습니다. 배차 간격을 줄이면(열차 추가) 이익이 늘어납니다` }
      : { ...base, level: 'more', icon: '🟠', label: '배차 간격이 김', advice: `기다리다 떠나는 승객이 ${Math.round(gaveRate * 100)}%입니다. 배차 간격을 줄이면(열차 추가) 이익이 늘어납니다` };
  if (!near && diff < 0)
    return { ...base, level: 'less', icon: '🟡', label: '열차가 남음', advice: `승차율이 ${Math.round(occ * 100)}%입니다. 배차 간격을 넓혀도(열차 빼기) 승객은 거의 그대로고 비용이 줄어듭니다` };
  if (lossy)
    return { ...base, level: 'low', icon: '🟡', label: '적자 노선', advice: `열차 수를 바꿔도 적자입니다. 큰 역까지 늘리거나 정차역을 바꿔 보세요` };
  return { ...base, level: 'ok', icon: '🟢', label: '적당', advice: `지금 열차 수가 알맞습니다` };
}

// ───────────────────────── 조작 ─────────────────────────
function trainValue(t) { if (t.paid != null) return t.paid; const K = CFG.kinds[t.kind]; let v = K.basePrice; for (let k = 1; k <= t.lvl; k++) v += K.levels[k].baseUpgrade; return v; } // 예전에 산 열차는 예전 값
const sellValue = t => Math.round(trainValue(t) * CFG.sellRatio);
// 차량 번호(호차): 열차 종류별로 1호부터. 판 번호는 비워 두었다가 다음에 산 열차가 씀(가장 작은 빈 번호)
function freeNo(kind) {
  const used = new Set([...G.trains, ...G.depot].filter(t => t.kind === kind).map(t => t.no));
  let n = 1; while (used.has(n)) n++; return n;
}
// 예전 저장처럼 번호가 없는 열차에 종류별로 번호 매기기(구입 순서대로)
function numberTrains() {
  const all = [...G.trains, ...G.depot].sort((a, b) => a.id - b.id);
  for (const t of all) if (!t.no) t.no = freeNo(t.kind);
}
function buyTrain(kind, free = false) {
  const K = CFG.kinds[kind];
  if (!free) { const e = lvErr(needTrain(kind, 0)); if (e) return { err: `${K.levels[0].name}: ${e}` }; }
  if (!free && CFG.license[K.country] && !G.licenses.has(K.country)) return { err: `${CFG.license[K.country].name}을 먼저 사야 합니다` };
  if (!free) { if (G.money < K.price) return { err: '돈이 부족합니다' }; G.money -= K.price; G.today.bought += K.price; }
  const t = { id: G.nextTrainId++, kind, lvl: 0, no: freeNo(kind), paid: free ? 0 : K.price };
  G.depot.push(t);
  return { t };
}
// 등급 올리기: 차량기지에서도, 운행 중에도. 운행 중이면 다음 등급이 노선을 다닐 수 있어야 함
function upgradeBlock(t) {
  const L = CFG.kinds[t.kind].levels;
  if (t.lvl + 1 >= L.length) return '최고 등급입니다';
  { const e = lvErr(needTrain(t.kind, t.lvl + 1)); if (e) return `${L[t.lvl + 1].name}: ${e}`; }
  if (G.trains.includes(t) && needsElec(t.kind, t.lvl + 1) && routeHasNonElec(t.route))
    return `${L[t.lvl + 1].name}은(는) 전철화된 선로만 다닙니다. 노선에 비전철 구간이 있어 운행 중에는 올릴 수 없습니다`;
  return null;
}
function upgradeTrain(t) {
  const why = upgradeBlock(t); if (why) return { err: why };
  const c = CFG.kinds[t.kind].levels[t.lvl + 1].upgrade;
  if (G.money < c) return { err: '돈이 부족합니다' };
  G.money -= c; G.today.bought += c; t.lvl++; if (t.paid != null) t.paid += c;
  if (G.trains.includes(t)) rebuildNetwork(); // 운행 중: 속도·정원이 바뀜 → 수요 다시 계산 (지금 달리는 구간은 다음 역부터 새 속도)
  return {};
}
function sellTrain(t) { G.depot = G.depot.filter(x => x !== t); G.money += sellValue(t); }
// 배차 가능? 전철화가 필요한 등급인데 노선에 비전철 구간이 있으면 불가
function canDispatch(t, r) {
  if (t.kind !== r.kind) return `${CFG.kinds[r.kind].name} 노선에는 ${CFG.kinds[r.kind].name}만 넣을 수 있습니다`;
  if (needsElec(t.kind, t.lvl) && routeHasNonElec(r)) return `${tierOf(t).name}은(는) 전철화된 선로만 다닙니다`;
  if (!routeOpen(r)) return '노선에 아직 열지 않은 구간이 있습니다';
  return null;
}
// ── 노선 한 바퀴 위의 위치(분) ──
// 한 바퀴 = 가는 구간 0..L-1, 오는 구간 L-1..0. 구간 길이 = 그 구간 달리는 시간 + 정차
function cycleSegs(r, tier) {
  const L = r.legs.length, segs = [];
  for (let k = 0; k < L; k++) segs.push({ k, dir: 1, d: legMinutes(r.legs[k], tier) + CFG.dwellBase });
  for (let k = L - 1; k >= 0; k--) segs.push({ k, dir: -1, d: legMinutes(r.legs[k], tier) + CFG.dwellBase });
  return segs;
}
function cyclePos(t, segs) {
  const L = t.route.legs.length, { j, dir } = nextIdx(t);
  const k = Math.min(t.i, j), idx = dir === 1 ? k : L + (L - 1 - k);
  let p = 0; for (let x = 0; x < idx; x++) p += segs[x].d;
  return p + (t.legDur == null ? 0 : Math.min(t.legT, segs[idx].d));
}
function placeAt(t, r, p, segs) {
  const C = segs.reduce((a, x) => a + x.d, 0);
  p = ((p % C) + C) % C;
  let idx = 0; while (idx < segs.length - 1 && p >= segs[idx].d) { p -= segs[idx].d; idx++; }
  const sg = segs[idx], leg = r.legs[sg.k];
  const dur = legMinutes(leg, tierOf(t));
  Object.assign(t, { route: r, i: sg.dir === 1 ? sg.k : sg.k + 1, dir: sg.dir, legDur: dur, legT: Math.min(p, dur - 0.01), dwell: 0 });
}
function dispatch(t, r) {
  const err = canDispatch(t, r); if (err) return { err };
  G.depot = G.depot.filter(x => x !== t);
  Object.assign(t, { route: r, pax: [], legT: 0, legDur: null, dwell: 0, run: null, i: 0, dir: 1 });
  G.trains.push(t);
  rebuildNetwork();                 // 시간표 다시(자동이면 간격이 촘촘해짐)
  // 아직 아무도 안 맡은 가장 이른 편이 있는 종착역에 세움
  const T = r.T, L = r.stops.length - 1;
  if (T) {
    let best = null;
    for (let d = 0; d < 2; d++) for (let idx = 0; idx < T.deps[d].length; idx++) {
      if (T.taken[d].has(idx) || T.cancel[d].has(idx) || T.deps[d][idx] < G.t) continue;
      if (!best || T.deps[d][idx] < best.t) best = { d, t: T.deps[d][idx] }; break;
    }
    if (best) { t.i = best.d === 0 ? 0 : L; t.dir = best.d === 0 ? 1 : -1; }
    assignNext(t);
  }
  return {};
}
// 노선 열차들을 시간표에 맞춰 종착역에 다시 배치(타고 있던 승객은 도착 처리)
function respaceRoute(r) {
  for (const t of routeTrains(r)) { G.today.pax += t.pax.length; t.pax = []; }
  if (r.T) { const keepCancel = r.T.cancel, keepPast = r.T.past; layoutRoute(r); r.T.cancel = keepCancel; r.T.past = keepPast; }
  return {};
}
// 노선 열차 간격이 얼마나 고른지: 가장 긴 간격 ÷ 고른 간격 (1 = 완전히 고름)
function spacingRatio(r) {
  const ts = routeTrains(r); if (ts.length < 2) return 1;
  const segs = cycleSegs(r, refTier(r)), C = segs.reduce((a, x) => a + x.d, 0);
  const ps = ts.map(o => cyclePos(o, segs)).sort((a, b) => a - b);
  let mx = 0; ps.forEach((p, k) => { mx = Math.max(mx, (k + 1 < ps.length ? ps[k + 1] : ps[0] + C) - p); });
  return mx / (C / ts.length);
}
function recall(t) {
  G.trains = G.trains.filter(x => x !== t);
  const keep = { id: t.id, kind: t.kind, lvl: t.lvl, no: t.no };
  G.depot.push(keep);
  for (const p of t.pax) { G.today.pax++; }       // 타고 있던 승객은 도착 처리
  rebuildNetwork();
  return keep;
}
function deleteRoute(r) {
  for (const t of routeTrains(r)) recall(t);
  G.routes = G.routes.filter(x => x !== r);
  rebuildNetwork();
}
// 정차역 바꾸기: 새 정차역 목록으로 경로 다시 계산
function setRouteStops(r, stops) {
  if (stops.some(id => !stOwned(id))) return { err: '사지 않은 역이 있습니다' };
  const legs = buildLegs(r.kind, stops);
  if (!legs) return { err: '이을 수 없는 역이 있습니다' };
  { const e = slotErr(legs, r); if (e) return { err: e }; }
  r.stops = stops; r.legs = legs; r.recHist = []; r.recShown = null; // 정차역이 바뀌면 추천은 처음부터
  for (const t of routeTrains(r)) { t.i = Math.min(t.i, stops.length - 1); t.dir = t.i === stops.length - 1 ? -1 : t.dir; t.legT = 0; t.legDur = null; t.pax = []; }
  rebuildNetwork();
  return {};
}

// 역·선로 구간 구입
const r100k = x => Math.round(x / 100_000) * 100_000;
function stationPrice(s) { return r100k((CFG.stationBase + s.on * CFG.stationPerRider) * infMul(s.region)); }
function buyStation(s, free = false) {
  if (stOwned(s)) return { err: '이미 산 역입니다' };
  if (!isOpen(s)) return { err: '아직 열지 않은 지역의 역입니다' };
  const c = free ? 0 : stationPrice(s);
  if (G.money < c) return { err: `돈이 부족합니다 (${s.name}역 ${Math.round(c / 1e4).toLocaleString()}만원)` };
  G.money -= c; G.today.bought += c; G.ownedSt.add(s.id);
  return {};
}
// 지운 선로(산 구간은 저장을 불러올 때 값을 돌려줌): 실제 선로 길이·성질로 정확히 계산
const REMOVED_LINES = { namhae: { id: 'namhae', kind: 'conv', elec: true, dbl: false, vmax: 150 } }; // v1.02 남해선(목포–보성)
const REMOVED_SEC_KM = { 'namhae|69|231': 80.1 };
function sectionPrice(sec) {
  const l = sec.line, u = G.lineUp[l.id] || {};
  let per = CFG.secPerKm[l.kind];
  if (u.elec && !l.elec) per += CFG.elecPerKm;           // 이미 개량한 노선이면 이 구간 개량비도
  if (u.dbl && !l.dbl) per += CFG.dblPerKm;
  for (let v = 3; v <= (u.lv || 0); v++) per += CFG.dblPerKm * CFG.lineLv.cost[v - 1]; // 증설한 선로면 증설비도
  if (u.speed) per += u.speed / CFG.speedStep * CFG.speedPerKm * (l.kind === 'hs' ? CFG.speedHsMul : 1);
  return Math.max(CFG.secMin, r100k(sec.km * per * infMul(sec.region)));
}
const secOwned = sec => G.ownedSecs.has(sec.id);
function buySection(sec, free = false) {
  if (secOwned(sec)) return { err: '이미 산 구간입니다' };
  if (!sec.regions.every(r => G.unlocked.has(r))) return { err: '아직 열지 않은 지역입니다' };
  if (!free && sec.line.kind === 'hs') { const e = lvErr(CFG.gate.hs); if (e) return { err: `고속선: ${e}` }; }
  const c = free ? 0 : sectionPrice(sec);
  if (G.money < c) return { err: '돈이 부족합니다' };
  G.money -= c; G.today.bought += c; G.ownedSecs.add(sec.id);
  for (const r of G.routes) r.legs = buildLegs(r.kind, r.stops) || r.legs;
  rebuildNetwork();
  return {};
}
// 한 선로에서 지금 살 수 있는(지역이 열린) 안 산 구간 전부
const buyableSecs = l => l.sections.filter(sc => !secOwned(sc) && sc.regions.every(r => G.unlocked.has(r)) && (l.country || 'kr') !== 'tunnel');
// 경로에서 아직 안 산 구간
function missingSections(path) {
  const need = new Map();
  for (const e of path.edges) for (const sc of e.secs) if (!secOwned(sc)) need.set(sc.id, sc);
  return [...need.values()];
}
function buySections(list) {
  const total = list.reduce((a, sc) => a + sectionPrice(sc), 0);
  if (list.some(sc => !sc.regions.every(r => G.unlocked.has(r)))) return { err: '아직 열지 않은 지역을 지나야 합니다' };
  if (list.some(sc => sc.line.kind === 'hs')) { const e = lvErr(CFG.gate.hs); if (e) return { err: `고속선: ${e}` }; }
  if (G.money < total) return { err: '돈이 부족합니다' };
  for (const sc of list) { G.money -= sectionPrice(sc); G.today.bought += sectionPrice(sc); G.ownedSecs.add(sc.id); }
  for (const r of G.routes) r.legs = buildLegs(r.kind, r.stops) || r.legs;
  rebuildNetwork();
  return {};
}

// ───────── 은행 ─────────
// 자산 = 열차(구입+등급) + 산 역 + 산 선로 구간 (지금 가격)
function assetValue() {
  let v = 0;
  for (const t of [...G.trains, ...G.depot]) v += trainValue(t);
  for (const id of G.ownedSt) v += stationPrice(stations[id]);
  for (const id of G.ownedSecs) v += sectionPrice(secById.get(id));
  return v;
}
// 신용등급: 최근 7일 손익(이자 포함)과 만족도
// S등급 조건: 최근 30일 하루도 빠짐없이 흑자(이자 포함) + 30일 평균 만족도 80% 이상. streak = 연속 흑자 일수
function sGrade() {
  const h = G.history; let streak = 0;
  for (let k = h.length - 1; k >= 0; k--) { const x = h[k]; if (x.revenue - x.cost + (x.pso || 0) - (x.interest || 0) > 0) streak++; else break; }
  const last = h.slice(-30), sats = last.filter(x => x.sat != null), sat = sats.length ? sats.reduce((a, x) => a + x.sat, 0) / sats.length : 0;
  return { streak, sat, ok: streak >= 30 && sat >= 80 && !(G.money < 0 || G.negDays > 0) };
}
function creditGrade() {
  if (G.money < 0 || G.negDays > 0) return 'D';
  const h = G.history.slice(-7);
  if (!h.length) return 'C';
  const profit = h.reduce((a, x) => a + x.revenue - x.cost + (x.pso || 0) - (x.interest || 0), 0);
  const sats = h.filter(x => x.sat != null), sat = sats.length ? sats.reduce((a, x) => a + x.sat, 0) / sats.length : 0;
  if (profit > 0 && sGrade().ok) return 'S';
  if (profit > 0) return sat >= 70 ? 'A' : 'B';
  return sat >= 50 ? 'C' : 'D';
}
function loanLimit() {
  const L = CFG.loan;
  const lvMul = CFG.loanLevelMul[level() - 1] ?? 1;
  return Math.floor((L.base + assetValue() * L.assetRatio) * L.grades[creditGrade()].limitMul * lvMul / 1_000_000) * 1_000_000;
}
const canBorrow = () => Math.max(0, loanLimit() - G.debt);
function borrow(amount) {
  amount = Math.min(amount, canBorrow());
  if (amount <= 0) return { err: creditGrade() === 'D' ? '신용등급 D: 지금은 빌릴 수 없습니다' : '대출 한도를 다 썼습니다' };
  G.debt += amount; G.money += amount;
  return { amount };
}
function repay(amount) {
  amount = Math.min(amount, G.debt, Math.max(0, G.money));
  if (amount <= 0) return { err: G.debt ? '갚을 돈이 없습니다' : '갚을 빚이 없습니다' };
  G.debt -= amount; G.money -= amount;
  return { amount };
}

// 지역 개방
function unlockRegion(id) {
  const c = CFG.unlockCost[id];
  if (G.unlocked.has(id)) return { err: '이미 열린 지역입니다' };
  if (c == null) return { err: '해저터널이 개통되면 열립니다' };
  if (id.startsWith('jp_') && !G.tunnel?.done) return { err: '한일 해저터널이 개통되어야 열 수 있습니다' };
  { const lc = licenseOf(id); if (lc && !G.licenses.has(lc)) return { err: `${CFG.license[lc].name}을 먼저 사야 합니다` }; }
  { const e = lvErr(CFG.gate.region[id] || 1); if (e) return { err: e }; }
  if (G.money < c) return { err: '돈이 부족합니다' };
  G.money -= c; G.today.bought += c; G.unlocked.add(id);
  rebuildNetwork();
  return {};
}
// 지역이 열린 지역과 선로로 이어져 있는지
// 한일 해저터널: Lv19 · 1조원 · 1년. 개통하면 터널 지역(쓰시마·이키)이 열리고 터널 선로는 저절로 내 것
const tunnelLine = () => lines.find(l => (l.country || 'kr') === 'tunnel');
function tunnelBlock() {
  if (!tunnelLine()) return '해저터널 자료가 없습니다';
  if (G.tunnel) return G.tunnel.done ? '이미 개통했습니다' : '공사 중입니다';
  const e = lvErr(CFG.gate.tunnel); if (e) return e;
  if (!G.unlocked.has('busan')) return '부산·울산 지역을 먼저 여세요';
  if (G.money < CFG.tunnel.cost) return '돈이 부족합니다';
  return null;
}
function startTunnel() {
  const why = tunnelBlock(); if (why) return { err: why };
  G.money -= CFG.tunnel.cost; G.today.bought += CFG.tunnel.cost;
  G.tunnel = { start: G.day, end: G.day + CFG.tunnel.days, done: false };
  return {};
}
function finishTunnel() {
  G.tunnel.done = true; G.tunnelNews = true;
  const l = tunnelLine(); G.unlocked.add(l.stations ? stations[l.edges[1].a].region : 'jp_tunnel');
  for (const sc of l.sections) G.ownedSecs.add(sc.id);
  for (const e of l.edges) for (const id of [e.a, e.b]) if (stations[id].region === stations[l.edges[1].a].region) G.ownedSt.add(id);
  rebuildNetwork();
}
// 역세권 개발: 역 크기(하루 승차)마다 할 수 있는 단계가 다르고, 환승센터부터는 환승역(선로 둘 이상이 만나는 역)만
const stSize = s => s.on < 200 ? 0 : s.on < 1000 ? 1 : s.on < 4000 ? 2 : 3; // 간이·소형·중형·대형 이상
const SIZE_NAME = ['간이역', '소형역', '중형역', '대형역'];
const isHub = s => new Set(adj[s.id].map(e => e.line.id)).size >= 2;
function devCap(s) { // 이 역이 갈 수 있는 마지막 단계와, 더 못 가는 이유
  const size = stSize(s), bySize = [0, 1, 2, 3][size];
  if (bySize >= 2 && !isHub(s)) return { max: 1, why: '환승센터부터는 환승역(선로 둘 이상이 만나는 역)만 지을 수 있습니다' };
  const why = size === 0 ? '간이역은 개발할 수 없습니다' : size === 1 ? '소형역은 역 상가까지만 지을 수 있습니다' : size === 2 ? '중형역은 환승센터까지만 지을 수 있습니다(복합개발은 대형역부터)' : '';
  return { max: bySize, why };
}
function devCost(s) { const L = CFG.dev.levels[devLvl(s) + 1]; return L ? r100k(stationPrice(s) * L.cost) || 100_000 : null; }
function devBlock(s) {
  const L = CFG.dev.levels[devLvl(s) + 1];
  if (!L) return '마지막 단계까지 개발했습니다';
  { const c = devCap(s); if (devLvl(s) >= c.max) return c.why || '더 개발할 수 없습니다'; }
  if (!stOwned(s)) return '먼저 역을 사야 합니다';
  const e = lvErr(L.gate); if (e) return e;
  if (G.money < devCost(s)) return '돈이 부족합니다';
  return null;
}
function developStation(s) {
  const why = devBlock(s); if (why) return { err: why };
  const c = devCost(s);
  G.money -= c; G.today.bought += c;
  const d = G.stDev[s.id] || (G.stDev[s.id] = { lvl: 0, paid: 0 }); d.lvl++; d.paid += c;
  baseWeight.clear(); rebuildNetwork(); // 오는 승객(목적지 끌림)도 바뀜
  return {};
}
const rentPerDay = () => Math.round(Object.values(G.stDev || {}).reduce((a, d) => a + d.paid, 0) * CFG.dev.rent);
// 해외 사업권
const licenseOf = region => region.startsWith('cn_') ? 'cn' : region.startsWith('jp_') && region !== 'jp_tunnel' ? 'jp' : null;
function licenseBlock(c) {
  const L = CFG.license[c]; if (!L) return '없는 사업권입니다';
  if (G.licenses.has(c)) return '이미 샀습니다';
  const e = lvErr(L.gate); if (e) return e;
  if (G.money < L.cost) return '돈이 부족합니다';
  return null;
}
function buyLicense(c) {
  const why = licenseBlock(c); if (why) return { err: why };
  G.money -= CFG.license[c].cost; G.today.bought += CFG.license[c].cost; G.licenses.add(c);
  return {};
}
function regionReachable(id) {
  for (const e of edges) {
    const ra = stations[e.a].region, rb = stations[e.b].region;
    if ((ra === id && G.unlocked.has(rb)) || (rb === id && G.unlocked.has(ra))) return true;
  }
  return false;
}

// 선로 개량
function openKm(l) { let s = 0; for (const e of l.edges) if (edgeOpen(e)) s += e.km; return s; }
function ownedKm(l) { let s = 0; for (const sc of l.sections) if (secOwned(sc)) s += sc.km; return s; }
// 공사비 = 구간마다 km × km당 단가 × 그 지역 물가
function workCost(secs, what) {
  const per = what === 'elec' ? CFG.elecPerKm : what === 'dbl' ? CFG.dblPerKm : CFG.speedPerKm * (secs[0]?.line.kind === 'hs' ? CFG.speedHsMul : 1);
  return Math.round(secs.reduce((a, sc) => a + sc.km * per * infMul(sc.region), 0) / 100_000) * 100_000;
}
// 개량에 필요한 회사 레벨(선로 증설은 다음 등급마다 다름)
function lvGateOf(l, what) { return what === 'lv' ? CFG.lineLv.gate[Math.min(CFG.lineLv.gate.length - 1, lineLv(l))] : CFG.gate.work[what] || 1; }
function upgradeCost(l, what) {
  const own = l.sections.filter(secOwned);
  if (what === 'elec') return lineElec(l) ? null : workCost(own, 'elec');
  if (what === 'dbl') return l.kind === 'hs' || lineDbl(l) ? null : workCost(own, 'dbl');
  if (what === 'lv') { const v = lineLv(l); return v < 2 || v >= CFG.lineLv.cap.length ? null : Math.round(workCost(own, 'dbl') * CFG.lineLv.cost[v] / 100_000) * 100_000; }
  if (what === 'speed') { const hs = l.kind === 'hs'; return lineVmax(l) + CFG.speedStep > (hs ? CFG.speedMaxHs : CFG.speedMax) ? null : workCost(own, 'speed'); }
  return null;
}
// 산 선로·역 하루 유지비
function upkeepPerDay() {
  let v = 0;
  for (const id of G.ownedSecs) { const sc = secById.get(id); if (sc && (sc.line.country || 'kr') !== 'tunnel') v += sectionPrice(sc); }
  for (const id of G.ownedSt) if (stations[id]) v += stationPrice(stations[id]);
  return Math.round(v * CFG.price.upkeep);
}
// 선로 레벨업 한 번 = 할 수 있는 개량을 묶어서: ⚡전철화(안 됐으면) + 🛤복선화/증설(다음 등급) + 🚀고속화(+30km/h)
// 회사 레벨이 모자란 개량은 빼고, 다음에 열리면 그때 레벨업에 들어감
function trackUpPlan(l) {
  const parts = [], locked = [];
  for (const w of ['elec', lineLv(l) < 2 ? 'dbl' : 'lv', 'speed']) {
    const c = upgradeCost(l, w); if (c == null) continue;
    const need = lvGateOf(l, w);
    if (level() < need) locked.push({ w, need }); else parts.push({ w, c });
  }
  return { parts, locked, cost: parts.reduce((a, x) => a + x.c, 0) };
}
function upgradeLine(l, what) {
  if (what === 'up') {
    const P = trackUpPlan(l);
    if (!P.parts.length) return { err: P.locked.length ? `회사 레벨 ${Math.min(...P.locked.map(x => x.need))}부터 할 수 있습니다` : '최고 등급입니다' };
    if (!ownedKm(l)) return { err: '산 구간이 없습니다' };
    if (G.money < P.cost) return { err: '돈이 부족합니다' };
    for (const x of P.parts) { const r = upgradeLine(l, x.w); if (r.err) return r; }
    return {};
  }
  const c = upgradeCost(l, what);
  if (c == null) return { err: '할 수 없는 개량입니다' };
  { const e = lvErr(lvGateOf(l, what)); if (e) return { err: e }; }
  if (!ownedKm(l)) return { err: '산 구간이 없습니다' };
  if (G.money < c) return { err: '돈이 부족합니다' };
  G.money -= c; G.today.bought += c;
  const u = G.lineUp[l.id] = G.lineUp[l.id] || {};
  if (what === 'speed') u.speed = (u.speed || 0) + CFG.speedStep; else if (what === 'lv') u.lv = lineLv(l) + 1; else u[what] = true;
  for (const r of G.routes) r.legs = buildLegs(r.kind, r.stops) || r.legs; // 더 빠른 길이 생겼을 수 있음
  rebuildNetwork();
  return {};
}

// ───────────────────────── 저장 ─────────────────────────
const SAVE_KEY = 'korea-rail-save-v3'; // v3: 동대구역 + 무궁화 1대로 시작
function serialize() {
  return JSON.stringify({
    kindsVer: 2, money: G.money, totalRev: G.totalRev, shownLevel: G.shownLevel, debt: G.debt, negDays: G.negDays, over: G.over, day: G.day, rep: G.rep, unlocked: [...G.unlocked], lineUp: G.lineUp, lineSlots: G.lineSlots, ownedSecs: [...G.ownedSecs], ownedSt: [...G.ownedSt],
    nextRouteNo: G.nextRouteNo, nextTrainId: G.nextTrainId, history: G.history, tunnel: G.tunnel, licenses: [...G.licenses], stDev: G.stDev, trackVer: 3,
    mon: G.mon,
    routes: G.routes.map(r => ({ no: r.no, kind: r.kind, color: r.color, stops: r.stops, name: r.name, mon: r.mon, tt: r.tt, yest: r.yest, yestB: r.yestB, yestN: r.yestN, yestRev: r.yestRev, yestCost: r.yestCost, recHist: r.recHist, recShown: r.recShown })), // 어제 기록·추천 열차 수
    trains: G.trains.map(t => ({ id: t.id, no: t.no, kind: t.kind, lvl: t.lvl, route: t.route.no, i: t.i, dir: t.dir, paid: t.paid })),
    depot: G.depot.map(t => ({ id: t.id, no: t.no, kind: t.kind, lvl: t.lvl, paid: t.paid })),
  });
}
// 예전 열차 체계(일반: 무궁화·ITX-새마을·ITX-마음 / 고속: 이음·산천·청룡) → 지금 체계(완행·일반·고속 4단계)
function migrateKinds(o) {
  if (o.kindsVer >= 2) return;
  const map = { general: [['local', 2], ['general', 2], ['general', 3]], ktx: [['ktx', 2], ['ktx', 1], ['ktx', 3]] };
  const conv = t => { const m = map[t.kind]?.[t.lvl]; if (m && (m[0] !== t.kind || m[1] !== t.lvl)) { if (m[0] !== t.kind) delete t.no; t.kind = m[0]; t.lvl = m[1]; } };
  o.trains.forEach(conv); o.depot.forEach(conv);
  for (const r of o.routes) {
    if (r.kind !== 'general') continue;
    const ts = o.trains.filter(t => t.route === r.no);
    if (ts.every(t => t.kind === 'local')) r.kind = 'local';                     // 무궁화만 다니던 노선 → 완행 노선
    else for (const t of ts) if (t.kind !== r.kind) delete t.route;              // 섞여 있으면 종류가 다른 열차는 차량기지로
  }
  o.kindsVer = 2;
}
const stRoot = id => { let s = stations[id]; while (s && s.into != null) { id = s.into; s = stations[id]; } return id; }; // 합쳐진 역 → 남은 역(v0.78)
// 합친 선로: 예전 선로 id → 지금 선로 id(v0.74 동해선, v0.77 이어지는 선로)
const LINE_MERGED = { donghae_s: 'donghae', donghae_n: 'donghae', // v0.77: 끝과 끝이 이어지는 선로를 하나로
      gyeongjeon_e: 'gyeongjeon', gyeongjeon_m: 'gyeongjeon', gyeongjeon_w: 'gyeongjeon', bujeon: 'donghae', samcheok: 'donghae',
      pyongbu: 'gyeongui', pyongui: 'gyeongui', gyeongwon_nk: 'gyeongwon', gangwon_n: 'gyeongwon', donghae_nk: 'donghae_bukbu', geumgang: 'donghae_bukbu',
      dongseo: 'gyeongchun', jp_tokaido_s: 'jp_tokaido_sanyo_s', jp_sanyo_s: 'jp_tokaido_sanyo_s', jp_tohoku_s: 'jp_tohoku_hokkaido_s', jp_hokkaido_s: 'jp_tohoku_hokkaido_s' };
function deserialize(s) {
  const o = JSON.parse(s);
  migrateKinds(o);
  // 통근 열차는 한국에만: 예전 저장의 일본 통근전철·중국 도시간 동차는 그 나라 보통 열차(가장 낮은 등급)로
  { const gone = { jp_metro: 'jp_local', cn_intercity: 'cn_local', metro: 'local' }, fix = t => { if (gone[t.kind]) { if (t.kind === 'metro') o.money += t.paid || 0; /* v0.78 광역열차 없앰: 산 값은 돌려주고 비둘기호로 */ t.kind = gone[t.kind]; t.lvl = 0; delete t.no; delete t.paid; } };
    o.trains.forEach(fix); o.depot.forEach(fix); for (const r of o.routes) if (gone[r.kind]) r.kind = gone[r.kind]; }
  // 누적 수입이 없는 예전 저장: 남아 있는 결산 기록으로 어림
  const estRev = (o.history || []).reduce((a, h) => a + (h.revenue || 0), 0) + (o.mon?.revenue || 0);
  Object.assign(G, { money: o.money, totalRev: o.totalRev ?? estRev, shownLevel: Math.min(o.shownLevel ?? 99, levelOf(o.totalRev ?? estRev)) /* 레벨 기준이 바뀌어 내려갔으면 지금 레벨로 */, debt: o.debt || 0, negDays: o.negDays || 0, over: !!o.over, day: o.day, rep: o.rep, unlocked: new Set(o.unlocked), lineUp: o.lineUp || {}, lineSlots: o.lineSlots || {},
    ownedSecs: new Set(o.ownedSecs || []), ownedSt: new Set(o.ownedSt || []),
    nextRouteNo: o.nextRouteNo, nextTrainId: o.nextTrainId, history: o.history || [], t: CFG.dayStartMin, today: newToday(), waiting: new Map(), tunnel: o.tunnel || null, licenses: new Set(o.licenses || []), stDev: o.stDev || {} });
  G.mon = o.mon || newMonth();
  // v0.78 역 정리: 합쳐진 역(into)을 가졌으면 남은 역을 줌(이미 가졌으면 합쳐진 역값을 돌려줌)
  for (const id of [...G.ownedSt]) { const s = stations[id]; if (s?.into == null) continue;
    G.ownedSt.delete(id); const k = stRoot(id); if (G.ownedSt.has(k)) G.money += stationPrice({ ...s, ...(s.was || {}) }); else G.ownedSt.add(k); }
  // v0.78 역 정리: 예전 구간(노선|역|역)은 그것들이 모두 들어간 새 구간(src)을 다 가졌을 때만 새 구간으로, 나머지는 값을 돌려줌(아래)
  { const fix = id => id.replace(/^([a-z_]+)(?=[|@])/, m => LINE_MERGED[m] || m);
    const own = new Set([...G.ownedSecs].map(fix)), used = new Set(), out = new Set();
    for (const sc of sections) { if (!sc.src) continue; const ids = sc.src;
      if (ids.every(x => own.has(x) || own.has(x.replace(/\|(\d+)\|(\d+)$/, '|$2|$1')))) { out.add(sc.id); ids.forEach(x => { used.add(x); used.add(x.replace(/\|(\d+)\|(\d+)$/, '|$2|$1')); }); } }
    G.ownedSecs = new Set([...[...own].filter(x => !used.has(x)), ...out]); }
  // 지운 선로의 역(gone)·선로: 가진 역은 역값을 돌려주고 지움, 없는 선로 id는 버림(v0.75: 광주선)
  for (const id of [...G.ownedSt]) if (stations[id]?.gone) { G.ownedSt.delete(id); G.money += stationPrice({ ...stations[id], ...(stations[id].was || {}) }); }
  // 없어진 선로 구간: 같은 두 역을 잇는 선로가 다른 노선에 있으면 그쪽으로 옮기고(v0.76: 경북선 김천–점촌 → 중부내륙선), 아니면 값을 돌려줌
  { const byEnds = new Map(sections.map(sc => [`${sc.edges[0].a}|${sc.edges[0].b}`, sc]));
    G.ownedSecs = new Set([...G.ownedSecs].flatMap(id => {
      if (id.includes('@') || secById.has(id)) return [id];
      const [lid, a, b] = id.split('|'), sc = byEnds.get(`${a}|${b}`) || byEnds.get(`${b}|${a}`);
      if (sc) return [sc.id];
      // 같은 노선에 두 역이 아직 있으면(사이에 역이 끼거나 길이 바뀜) 그 사이 선로를 모두 줌(v0.76: 중부내륙선 문경–상주 → 문경–점촌–함창–상주)
      const L = lines.find(l => l.id === lid), stops = L ? [L.edges[0].a, ...L.edges.map(e => e.b)] : [];
      const i = stops.indexOf(+a), j = stops.indexOf(+b);
      if (i >= 0 && j >= 0) return L.sections.slice(Math.min(i, j), Math.max(i, j)).map(sc => sc.id);
      const A = stations[a], B = stations[b];
      if (A && B) { const line = lines.find(l => l.id === lid) || REMOVED_LINES[lid] || { id: lid, kind: 'conv', elec: true, dbl: true };
        G.money += sectionPrice({ line, km: REMOVED_SEC_KM[id] || REMOVED_SEC_KM[`${lid}|${b}|${a}`] || distKm(A, B) * 1.15, region: (A.was?.region || A.region) || (B.was?.region || B.region) }); }
      return [];
    })); }
  // 합친 선로(v0.74: 동해선(부산~포항)+동해선(포항~삼척) → 동해선): 산 선로·개량을 새 선로 id로(개량은 둘 중 높은 쪽)
  { const MERGED = LINE_MERGED, fix = id => id.replace(/^([a-z_]+)(?=[|@])/, m => MERGED[m] || m);
    G.ownedSecs = new Set([...G.ownedSecs].map(fix));
    for (const [a, b] of Object.entries(MERGED)) {
      const u = G.lineUp[a]; if (!u) continue; delete G.lineUp[a];
      const t = G.lineUp[b] = G.lineUp[b] || {};
      if (u.elec) t.elec = true; if (u.dbl) t.dbl = true;
      t.speed = Math.max(t.speed || 0, u.speed || 0) || undefined; t.lv = Math.max(t.lv || 0, u.lv || 0) || undefined;
    }
    for (const [a, b] of Object.entries(MERGED)) if (G.lineSlots[a]) { G.lineSlots[b] = Math.max(G.lineSlots[b] || 0, G.lineSlots[a]); delete G.lineSlots[a]; } }
  // v0.31~v0.34 불러오기 버그 복구: 날짜·연 지역이 처음 값으로 돌아갔던 저장 → 결산 기록·산 역/구간으로 되살림
  { const last = Math.max(0, ...G.history.map(h => h.day || 0));
    if (!(G.day > last)) G.day = last + 1;
    G.unlocked.add(CFG.startRegion);
    for (const id of G.ownedSt) if (stations[id]) G.unlocked.add(stations[id].region);
    // 예전 저장(노선×지역 구간): 그 구간에 들던 역 사이 선로를 모두 가진 것으로
    { const old = [...G.ownedSecs].filter(id => id.includes('@'));
      if (old.length) { for (const id of old) G.ownedSecs.delete(id); for (const sc of legacySecs(old)) G.ownedSecs.add(sc.id); } }
    for (const id of G.ownedSecs) { const sc = secById.get(id); if (sc) for (const r of sc.regions) G.unlocked.add(r); }
    if (G.rep == null) G.rep = CFG.repStart;
    // 구형 선로 이전 저장: 산 구간이 있는 노선은 실제 사양(전철·복선·속도)을 개량한 것으로 넣어 줌(노선이 갑자기 느려지거나 막히지 않게)
    if (!(o.trackVer >= 2)) for (const l of lines) {
      if (!l.sections.some(sc => G.ownedSecs.has(sc.id))) continue;
      const u = G.lineUp[l.id] = G.lineUp[l.id] || {};
      if (l.real.elec && !l.elec) u.elec = true;
      if (l.real.dbl && !l.dbl) u.dbl = true;
      const want = l.real.vmax + (u.speed || 0); if (want > l.vmax) u.speed = want - l.vmax;
    }
    // 국경 철도가 전철로 시작하던 저장(v0.71까지): 산 국경 철도는 전철화한 것으로(넘던 KTX 노선이 끊기지 않게)
    if (!(o.trackVer >= 3)) for (const l of lines) if (l.country === 'border' && l.sections.some(sc => G.ownedSecs.has(sc.id))) (G.lineUp[l.id] = G.lineUp[l.id] || {}).elec = true;
    // 사업권이 생기기 전 저장: 이미 연 중국·일본 지역이나 그 나라 열차가 있으면 사업권을 가진 것으로
    for (const r of G.unlocked) { const lc = licenseOf(r); if (lc) G.licenses.add(lc); }
    for (const t of [...(o.trains || []), ...(o.depot || [])]) { const c = CFG.kinds[t.kind]?.country; if (CFG.license[c]) G.licenses.add(c); } }
  G.routes = [];
  for (const r of o.routes) {
    // v0.78 역 정리: 합쳐진 역은 남은 역으로, 빠진 역은 정차역에서 뺌
    const stops = r.stops.map(stRoot).filter((id, i, a) => stations[id] && !stations[id].gone && id !== a[i - 1]);
    const legs = stops.length >= 2 && buildLegs(r.kind, stops); if (legs) G.routes.push({ ...r, stops, legs }); }
  // 노선 슬롯이 생기기 전 저장: 이미 있는 노선이 들어가도록 모자란 만큼 슬롯을 줌
  // 예전에 돈 주고 산 노선 자리(v0.67~0.70) → 그만큼 선로 등급으로(복선 이상인 선로만)
  for (const [id, k] of Object.entries(o.lineSlots || {})) {
    const l = lines.find(x => x.id === id); if (!l || !(k > 0) || lineLv(l) < 2) continue;
    const want = 4 + k, u = G.lineUp[l.id] = G.lineUp[l.id] || {};
    while (lineLv(l) < 5 && slotBase(l) < want) u.lv = lineLv(l) + 1;
  }
  G.lineSlots = {}; for (const l of lines) { const n = lineLoad(l); if (n > slotMax(l)) G.lineSlots[l.id] = n - slotBase(l); }
  G.trains = [];
  for (const t of o.trains) {
    const r = G.routes.find(x => x.no === t.route);
    if (r) G.trains.push({ id: t.id, no: t.no, kind: t.kind, lvl: t.lvl, paid: t.paid, route: r, i: Math.min(t.i, r.stops.length - 1), dir: t.dir, legT: 0, legDur: null, dwell: 0.5, pax: [] });
    else G.depot.push({ id: t.id, no: t.no, kind: t.kind, lvl: t.lvl, paid: t.paid });
  }
  G.depot = o.depot.map(t => ({ ...t })).concat(G.depot.filter(x => !o.depot.some(y => y.id === x.id)));
  numberTrains(); // 예전 저장: 번호 없는 열차에 종류별 번호
  G.pend = [];
  baseWeight.clear(); rebuildNetwork(); // 역세권 개발이 목적지 끌림에 들어가서 다시 계산
  layoutAll();    // 불러오면 그날 아침: 시간표 첫 편에 맞춰 배치
}
// 게임을 처음 상태로(새 게임·불러오기 전에)
function resetGame() {
  Object.assign(G, freshState());
  G.today = newToday(); G.mon = newMonth();
  spawnAcc.clear(); baseWeight.clear();
  rebuildNetwork();
}
function setupNewGame() {
  const st = CFG.starter;
  for (const n of st.stations) buyStation(byName.get(n), true);
  for (const sc of legacySecs(st.sections)) G.ownedSecs.add(sc.id);
  for (const k of st.depot) buyTrain(k, true);
  rebuildNetwork();
}

root.SIM = { sGrade, trackUpPlan, hwOptions, routeRoom, buyableSecs, legacySecs, lineRoutes, lineLoad, edgeRoutes, slotBase, slotMax, slotErr, lineLv, lvGateOf, commuteDemand, stationCommute, commutePotential, devCap, stSize, isHub, devLvl, devMul, devCost, devBlock, developStation, rentPerDay, licenseOf, licenseBlock, buyLicense, priceMul, infMul, workCost, upkeepPerDay, levelGap, tunnelBlock, startTunnel, tunnelLine, ttNeed, recommendTT, TT_BANDS, NICE_HW, ttOf, depsOf, planTrains, oneWayMin, autoHw, ttBuild, layoutAll, respaceRoute, spacingRatio, get commuteTable() { return commuteTable; }, CFG, D, G, level, levelOf, levelNeed, needTrain, lvErr, resetGame, routeDiag, upgradeBlock, dateOf, isMonthEnd, monthReport, startMonth, assetValue, creditGrade, loanLimit, canBorrow, borrow, repay, stations, byName, lines, edges, adj, sections, secById, edgeOwned, stOwned, secOwned, stationPrice, buyStation,
  sectionPrice, buySection, missingSections, buySections, ownedKm, regionName, toKm, distKm, isOpen, lineElec, lineDbl, lineVmax, edgeOpen, edgeCap,
  kindOf, tierOf, needsElec, edgeAllowed, findPath, buildLegs, addRoute, routeTitle, routeKm, routeHasNonElec, routeOpen, routeTrains,
  legMinutes, edgeSpeed, cycleMinutes, headway, rideMinutes, rideKm, rebuildNetwork, planFrom, hourShare, peakAt, tick, satPct, closeDay, startNextDay,
  trainValue, sellValue, buyTrain, upgradeTrain, sellTrain, canDispatch, dispatch, recall, deleteRoute, setRouteStops, unlockRegion,
  regionReachable, openKm, upgradeCost, upgradeLine, fareFor, nextIdx, SAVE_KEY, serialize, deserialize, setupNewGame,
  get edgeLoad() { return edgeLoad; }, get edgeLoadFactor() { return edgeLoadFactor; }, get servedBy() { return servedBy; }, get destTable() { return destTable; },
  destWeights, weightTotal, PALETTE };
})(typeof window !== 'undefined' ? window : globalThis);
