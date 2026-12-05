// 클래식 모드: 한반도 주요역·주요 선로만. 역 등급으로 승객이 생기고, 거리·등급으로 목적지가 정해짐.
// 시간(날짜·시간표) 없음 — 노선을 깔고 열차를 넣으면 끝없이 왕복. 돈은 코인(🪙), 유지비 없음. 점수와 별(★)로 목표.
// 규칙(CL)은 화면 없이도 돌아감(node 점검용). 화면은 아래 UI 부분.
(function (root) {
'use strict';
const D = root.GAME_DATA;

// ───────── 설정 ─────────
const CC = {
  startCoins: 150,
  grades: ['S', 'A', 'B', 'C', 'D'],
  gradeCut: [4, 12, 26, 42],                                     // 순위로 등급: 1~4위 S, ~12 A, ~26 B, ~42 C, 나머지 D
  pull: { S: 10, A: 5, B: 2.5, C: 1.2, D: 0.6 },                  // 목적지로 끄는 힘(등급 점수)
  rate: { S: 0.6, A: 0.35, B: 0.2, C: 0.1, D: 0.05 },             // 초당 생기는 승객(모든 역이 이어졌을 때)
  stCost: { S: 20, A: 15, B: 10, C: 6, D: 4 },                      // 역 개설비
  kmPerCoin: 5,                                                   // 선로 5km = 1코인
  trainCost: 20, sellBack: 10,
  cap: [6, 10, 15], capCost: [0, 10, 25],                          // 정원 단계별(열차 1대당 올리는 값)
  spd: [1, 1.3, 1.6], spdCost: [0, 15, 40],                        // 속도 배율
  kmps: 35,                                                       // 기본 열차 속도(km/초)
  dwell: 0.5, transfer: 60,                                       // 정차(초), 환승 부담(km로 환산)
  patience: 45, quick: 10,                                        // 포기까지 기다리는 시간, 빨리 탄 보너스 기준(초)
  near: 20, mergeKm: 18,
  bonus: { pairS: 50, region: 100, all: 300 },
  stars: [{ score: 2000 }, { score: 8000, allS: true }, { score: 25000, giveUp: 0.05 }],
  colors: ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#0f766e', '#9333ea', '#b45309'],
};
const RN = Object.fromEntries((D.regions || []).map(r => [r.id, r.name]));

// ───────── 지도: 주요역 고르기 + 선로 줄이기 ─────────
const distKm = (a, b) => { const R = 6371, k = Math.PI / 180, dl = (b.lat - a.lat) * k, dn = (b.lon - a.lon) * k;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * k) * Math.cos(b.lat * k) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const srcLines = D.lines.filter(l => (l.country === 'kr' || l.country === 'nk') && l.id !== 'ulleung');
const onLine = new Map(); srcLines.forEach(l => new Set(l.stations).forEach(i => onLine.set(i, (onLine.get(i) || 0) + 1)));
const cand = [...onLine.keys()].map(i => ({ src: i, ...D.stations[i] })).filter(s => !s.gone)
  .map(s => ({ ...s, w: s.on * (s.region.startsWith('nk_') ? 0.45 : 1) })).sort((a, b) => b.w - a.w); // 북한 승차는 추정이라 낮춤
const stations = [];
for (const s of cand) { if (stations.length >= 60) break; if (stations.some(t => distKm(s, t) < CC.mergeKm)) continue; stations.push(s); }
for (const r of new Set(cand.map(s => s.region))) if (!stations.some(s => s.region === r)) { const s = cand.find(s => s.region === r && !stations.some(t => distKm(s, t) < CC.mergeKm)); if (s) stations.push(s); }
stations.forEach((s, k) => { const g = CC.gradeCut.findIndex(c => k < c); s.g = CC.grades[g < 0 ? 4 : g]; });
// 갈림역: 가까운 큰 역에 합치고, 없으면 D역으로(선로가 끊기지 않게)
const alias = new Map();
for (const s of cand) {
  if (stations.some(t => t.src === s.src)) continue;
  const near = stations.filter(t => distKm(s, t) < CC.mergeKm).sort((a, b) => distKm(s, a) - distKm(s, b))[0];
  if (near) alias.set(s.src, near.src); else if (onLine.get(s.src) >= 2) { s.g = 'D'; stations.push(s); }
}
stations.forEach((s, i) => { s.id = i; s.pull = CC.pull[s.g]; });
const bySrc = new Map(stations.map(s => [s.src, s.id]));
const rep = src => bySrc.has(src) ? bySrc.get(src) : bySrc.get(alias.get(src));
const edgeMap = new Map();
for (const l of srcLines) {
  let prev = null, acc = 0;
  // 합친 작은 역은 지나가는 점으로 보고(거리는 이어서 셈), 다른 큰 역에 합친 역이면 그 큰 역까지 남은 직선거리를 더해 선로를 끊음
  l.stations.forEach((src, k) => { if (k > 0) acc += l.km[k - 1]; const i = rep(src); if (i == null) return;
    const real = bySrc.has(src);
    if (prev == null) { prev = i; acc = real ? 0 : -distKm(D.stations[src], stations[i]); return; }
    if (i === prev) { if (real) acc = 0; return; }
    const d = acc + (real ? 0 : distKm(D.stations[src], stations[i])), key = prev < i ? `${prev}-${i}` : `${i}-${prev}`;
    if (!edgeMap.has(key) || edgeMap.get(key) > d) edgeMap.set(key, Math.max(1, d));
    prev = i; acc = real ? 0 : -distKm(D.stations[src], stations[i]); });
}
let edges = [...edgeMap].map(([key, km]) => { const [a, b] = key.split('-').map(Number); return { key, a, b, km: Math.round(km) }; });
// 다른 길로 거의 같은 거리면 지름길 선로는 뺌(겹쳐 보이지 않게)
{ const adj0 = new Map(stations.map(s => [s.id, []])); edges.forEach(e => { adj0.get(e.a).push(e); adj0.get(e.b).push(e); });
  edges = edges.filter(e => !adj0.get(e.a).some(f => f !== e && (() => { const c = f.a === e.a ? f.b : f.a; const g = adj0.get(c).find(h => h !== f && ((h.a === c && h.b === e.b) || (h.b === c && h.a === e.b))); return g && f.km + g.km <= e.km * 1.12; })())); }
const edgeByKey = new Map(edges.map(e => [e.key, e]));
const adj = new Map(stations.map(s => [s.id, []])); edges.forEach(e => { adj.get(e.a).push(e); adj.get(e.b).push(e); });
const ek = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;

// ───────── 게임 상태 ─────────
let G;
function newGame() {
  G = { v: 1, coins: CC.startCoins, score: 0, t: 0, delivered: 0, gaveUp: 0, earned: 0, owned: new Set(), open: new Set(), routes: [], nextId: 1, awards: new Set(), stars: 0, speed: 1 };
  G.waiting = new Map(); G.trains = []; rebuild(); return G;
}
// 두 역 사이 가장 짧은 길(선로가 있든 없든)
function path(a, b) {
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set();
  while (true) {
    let u = null, du = Infinity; for (const [k, v] of dist) if (!done.has(k) && v < du) { u = k; du = v; }
    if (u == null) return null; if (u === b) break; done.add(u);
    for (const e of adj.get(u)) { const v = e.a === u ? e.b : e.a, nd = du + e.km; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); } }
  }
  const out = [b]; while (out[0] !== a) out.unshift(prev.get(out[0])); return out;
}
// 노선 계획: 고른 역들을 차례로 길로 잇고(중간 역도 정차), 새로 사야 할 선로·역과 값
function plan(picks) {
  if (picks.length < 1) return { stops: [], km: 0, newKm: 0, cost: 0, ok: false };
  let stops = [picks[0]];
  for (let k = 1; k < picks.length; k++) { const p = path(picks[k - 1], picks[k]); if (!p) return { err: '이을 수 없는 역입니다' }; stops = stops.concat(p.slice(1)); }
  if (new Set(stops).size !== stops.length) return { err: '같은 역을 두 번 지날 수 없습니다', stops };
  let km = 0, newKm = 0, trackCost = 0; const newEdges = [];
  for (let k = 1; k < stops.length; k++) { const e = edgeByKey.get(ek(stops[k - 1], stops[k])); km += e.km; if (!G.owned.has(e.key)) { newKm += e.km; newEdges.push(e.key); trackCost += Math.ceil(e.km / CC.kmPerCoin); } }
  const newSt = stops.filter(i => !G.open.has(i)), stCost = newSt.reduce((a, i) => a + CC.stCost[stations[i].g], 0);
  const cost = trackCost + stCost + CC.trainCost;
  return { stops, km, newKm, newEdges, trackCost, newSt, stCost, cost, ok: stops.length >= 2 && cost <= G.coins };
}
function addRoute(picks) {
  const p = plan(picks); if (p.err) return { err: p.err }; if (p.stops.length < 2) return { err: '역을 두 개 이상 고르세요' };
  if (p.cost > G.coins) return { err: `코인이 ${p.cost - G.coins}🪙 모자랍니다` };
  G.coins -= p.cost; p.newEdges.forEach(k => G.owned.add(k)); p.newSt.forEach(i => G.open.add(i));
  const used = new Set(G.routes.map(r => r.color));
  const r = { id: G.nextId++, color: CC.colors.find(c => !used.has(c)) || CC.colors[G.routes.length % CC.colors.length], stops: p.stops, capLv: 0, spdLv: 0, carried: 0, earned: 0 };
  G.routes.push(r); addTrain(r, true); rebuild(); return { r, p };
}
function routeLegs(r) { return r.stops.slice(1).map((b, k) => edgeByKey.get(ek(r.stops[k], b)).km); }
function routeKm(r) { return routeLegs(r).reduce((a, b) => a + b, 0); }
const routeTrains = r => G.trains.filter(t => t.r === r);
const trainPrice = r => CC.trainCost + CC.capCost.slice(0, r.capLv + 1).reduce((a, b) => a + b, 0) + CC.spdCost.slice(0, r.spdLv + 1).reduce((a, b) => a + b, 0);
function addTrain(r, free) {
  if (!free) { const c = trainPrice(r); if (G.coins < c) return { err: `코인이 ${c - G.coins}🪙 모자랍니다` }; G.coins -= c; }
  // 새 열차는 다른 열차와 겹치지 않게: 짝수 번째는 앞 끝·가운데, 홀수 번째는 뒤 끝에서 출발(출발할 때 그 역 승객을 태움)
  const n = routeTrains(r).length, L = r.stops.length - 1, k = n % 2 ? L : Math.floor((n / 2) * L / Math.max(1, n));
  const t = { r, k, dir: k === L ? -1 : 1, x: 0, dwell: 0.2 + n * 0.6, pax: [], fresh: true };
  G.trains.push(t); return { t };
}
function removeTrain(r) {
  const ts = routeTrains(r); if (ts.length <= 1) return { err: '노선마다 열차가 한 대는 있어야 합니다(노선을 지우세요)' };
  const t = ts[ts.length - 1]; dropPax(t); G.trains.splice(G.trains.indexOf(t), 1); G.coins += CC.sellBack; return { ok: true };
}
function dropPax(t) { const s = t.r.stops[t.k]; for (const p of t.pax) { p.tw = G.t; wq(s).push(p); } t.pax = []; }
function deleteRoute(r) {
  for (const t of routeTrains(r)) dropPax(t);
  const n = routeTrains(r).length; G.trains = G.trains.filter(t => t.r !== r); G.routes.splice(G.routes.indexOf(r), 1); G.coins += n * CC.sellBack; rebuild(); return { refund: n * CC.sellBack };
}
function upgrade(r, what) {
  const lvK = what === 'cap' ? 'capLv' : 'spdLv', costs = what === 'cap' ? CC.capCost : CC.spdCost;
  if (r[lvK] >= 2) return { err: '최고 단계입니다' };
  const c = costs[r[lvK] + 1] * routeTrains(r).length; if (G.coins < c) return { err: `코인이 ${c - G.coins}🪙 모자랍니다` };
  G.coins -= c; r[lvK]++; return { cost: c };
}
const fareOf = km => Math.max(1, Math.round(km / 150)); // 150km마다 1🪙(최소 1)
const wq = s => G.waiting.get(s) || (G.waiting.set(s, []), G.waiting.get(s));

// ───────── 길 찾기 표(노선을 바꿀 때마다) ─────────
// 상태 = (노선, 정차 순서). cost[d][상태] = 그 상태에서 d까지 남은 부담(km + 환승)
let ST = [], cost = [], stStates = new Map(), served = [], spawn = new Map();
function rebuild() {
  ST = []; stStates = new Map();
  for (const r of G.routes) { r.base = ST.length; r.legs = routeLegs(r); r.stops.forEach((s, k) => { const id = ST.length; ST.push({ r, k, s }); (stStates.get(s) || stStates.set(s, []).get(s)).push(id); }); }
  const n = ST.length; cost = [];
  for (const d of stations.map(s => s.id)) {
    const c = new Float64Array(n).fill(Infinity), done = new Uint8Array(n);
    for (const id of stStates.get(d) || []) c[id] = 0;
    if (!(stStates.get(d) || []).length) { cost[d] = c; continue; }
    for (let it = 0; it < n; it++) {
      let u = -1, du = Infinity; for (let i = 0; i < n; i++) if (!done[i] && c[i] < du) { du = c[i]; u = i; }
      if (u < 0) break; done[u] = 1; const { r, k, s } = ST[u];
      if (k > 0) { const v = r.base + k - 1, nd = du + r.legs[k - 1]; if (nd < c[v]) c[v] = nd; }
      if (k < r.stops.length - 1) { const v = r.base + k + 1, nd = du + r.legs[k]; if (nd < c[v]) c[v] = nd; }
      for (const v of stStates.get(s)) if (v !== u) { const nd = du + CC.transfer; if (nd < c[v]) c[v] = nd; }
    }
    cost[d] = c;
  }
  // 승객이 생기는 역: 노선이 서는 역. 갈 수 있는 목적지만 등급÷거리 비율로
  served = [...stStates.keys()]; spawn = new Map();
  for (const s of served) {
    const S = stations[s]; let all = 0, reach = 0; const list = [];
    for (const d of stations) { if (d.id === s) continue; const w = d.pull / Math.max(CC.near, distKm(S, d)); all += w; if (minAt(d.id, s) < Infinity) { reach += w; list.push([d.id, reach]); } }
    spawn.set(s, { rate: CC.rate[S.g] * Math.sqrt(reach / all), list, acc: (spawn.get(s) || {}).acc || 0 });
  }
  for (const [s, q] of G.waiting) G.waiting.set(s, q.filter(p => minAt(p.d, s) < Infinity)); // 이제 갈 수 없는 승객은 사라짐(포기 아님)
  checkBonus();
}
function minAt(d, s) { const c = cost[d]; let m = Infinity; for (const id of stStates.get(s) || []) if (c[id] < m) m = c[id]; return m; }
const connected = (a, b) => minAt(b, a) < Infinity;

// ───────── 보너스·별 ─────────
let onEvent = () => {};
function award(key, pts, msg) { if (G.awards.has(key)) return; G.awards.add(key); G.score += pts; onEvent('bonus', `${msg} +${pts}점`); }
function checkBonus() {
  const S = stations.filter(s => s.g === 'S'), SA = stations.filter(s => s.g === 'S' || s.g === 'A');
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (connected(S[i].id, S[j].id)) award(`S:${S[i].id}-${S[j].id}`, CC.bonus.pairS, `🔗 ${S[i].name}–${S[j].name} 연결`);
  const byReg = new Map(); SA.forEach(s => (byReg.get(s.region) || byReg.set(s.region, []).get(s.region)).push(s));
  for (const [reg, ss] of byReg) if (ss.length >= 2 && ss.every(a => ss.every(b => a === b || connected(a.id, b.id)))) award(`R:${reg}`, CC.bonus.region, `🗺 ${RN[reg] || reg} 큰 역 모두 연결`);
  if (SA.every(a => SA.every(b => a === b || connected(a.id, b.id)))) award('ALL', CC.bonus.all, '🏆 S·A역 모두 연결');
  checkStars();
}
const allS = () => { const S = stations.filter(s => s.g === 'S'); return S.every(a => S.every(b => a === b || connected(a.id, b.id))); };
const giveRate = () => G.gaveUp / Math.max(1, G.delivered + G.gaveUp);
function starOk(k) { const c = CC.stars[k]; return G.score >= c.score && (!c.allS || allS()) && (c.giveUp == null || giveRate() < c.giveUp); }
function checkStars() { let n = 0; while (n < 3 && starOk(n)) n++; if (n > G.stars) { G.stars = n; onEvent('star', n); } }

// ───────── 한 틱 ─────────
function tick(dt) {
  G.t += dt;
  // 승객 생김
  for (const [s, sp] of spawn) {
    if (!sp.list.length) continue; sp.acc += sp.rate * dt;
    while (sp.acc >= 1) { sp.acc -= 1; const x = Math.random() * sp.list[sp.list.length - 1][1]; const d = sp.list.find(e => e[1] >= x)[0];
      wq(s).push({ o: s, d, t0: G.t, tw: G.t, km: distKm(stations[s], stations[d]), first: null }); }
  }
  // 오래 기다리면 포기
  for (const [s, q] of G.waiting) { if (!q.length) continue; const keep = q.filter(p => G.t - p.tw < CC.patience); if (keep.length !== q.length) { G.gaveUp += q.length - keep.length; G.score -= q.length - keep.length; G.waiting.set(s, keep); } }
  // 열차
  for (const t of G.trains) {
    let rem = dt;
    while (rem > 0) {
      if (t.dwell > 0) { const u = Math.min(rem, t.dwell); t.dwell -= u; rem -= u; continue; }
      if (t.fresh) { t.fresh = false; arrive(t); continue; } // 처음 출발역에서 태우기
      const r = t.r, leg = r.legs[t.dir > 0 ? t.k : t.k - 1], v = CC.kmps * CC.spd[r.spdLv];
      const need = (leg - t.x) / v;
      if (need > rem) { t.x += v * rem; rem = 0; break; }
      rem -= need; t.k += t.dir; t.x = 0; arrive(t);
    }
  }
  checkStars();
}
function arrive(t) {
  const r = t.r, s = r.stops[t.k], L = r.stops.length - 1;
  if (t.k === L) t.dir = -1; else if (t.k === 0) t.dir = 1;
  const nextState = r.base + t.k + t.dir, leg = r.legs[t.dir > 0 ? t.k : t.k - 1];
  // 내림: 목적지거나, 갈아타는 게 나으면
  const stay = [];
  for (const p of t.pax) {
    if (p.d === s) { const fare = fareOf(p.km); G.coins += fare; G.earned += fare; r.earned += fare; r.carried++; G.delivered++;
      G.score += 1 + (p.km > 200 ? 1 : 0) + (p.first != null && p.first < CC.quick ? 1 : 0); continue; }
    const c = cost[p.d], cont = leg + c[nextState]; let best = Infinity;
    for (const id of stStates.get(s)) if (ST[id].r !== r) best = Math.min(best, CC.transfer + c[id]);
    if (cont <= best + 0.01) stay.push(p); else { p.tw = G.t; wq(s).push(p); }
  }
  t.pax = stay;
  // 탐: 이 방향이 목적지로 가는 가장 좋은 길이면
  const q = G.waiting.get(s), cap = CC.cap[r.capLv];
  if (q && q.length && t.pax.length < cap) {
    const left = [];
    for (const p of q) {
      if (t.pax.length < cap && leg + cost[p.d][nextState] <= minAt(p.d, s) + 0.01) { if (p.first == null) p.first = G.t - p.tw; t.pax.push(p); } else left.push(p);
    }
    G.waiting.set(s, left);
  }
  t.dwell = CC.dwell;
}

// ───────── 저장 ─────────
const KEY = 'korea-rail-classic-1';
function serialize() {
  return JSON.stringify({ v: 1, coins: G.coins, score: G.score, t: G.t, delivered: G.delivered, gaveUp: G.gaveUp, earned: G.earned, stars: G.stars, nextId: G.nextId,
    owned: [...G.owned].map(k => k.split('-').map(i => stations[i].name).join('|')), open: [...G.open].map(i => stations[i].name), awards: [...G.awards],
    routes: G.routes.map(r => ({ id: r.id, color: r.color, stops: r.stops.map(i => stations[i].name), capLv: r.capLv, spdLv: r.spdLv, n: routeTrains(r).length, carried: r.carried, earned: r.earned })) });
}
function deserialize(txt) {
  const o = JSON.parse(txt), byName = new Map(stations.map(s => [s.name, s.id])); newGame();
  Object.assign(G, { coins: o.coins, score: o.score, t: o.t, delivered: o.delivered, gaveUp: o.gaveUp, earned: o.earned || 0, stars: o.stars || 0, nextId: o.nextId || 1 });
  for (const k of o.owned || []) { const [a, b] = k.split('|').map(n => byName.get(n)); if (a != null && b != null && edgeByKey.has(ek(a, b))) G.owned.add(ek(a, b)); }
  for (const n of o.open || []) if (byName.has(n)) G.open.add(byName.get(n));
  G.awards = new Set(o.awards || []);
  for (const x of o.routes || []) {
    const stops = x.stops.map(n => byName.get(n)); if (stops.some(i => i == null) || stops.slice(1).some((b, k) => !edgeByKey.has(ek(stops[k], b)))) continue;
    const r = { id: x.id, color: x.color, stops, capLv: x.capLv || 0, spdLv: x.spdLv || 0, carried: x.carried || 0, earned: x.earned || 0 };
    G.routes.push(r); rebuild(); for (let i = 0; i < Math.max(1, x.n || 1); i++) addTrain(r, true);
  }
  rebuild(); return G;
}

root.CL = { fareOf, CC, stations, edges, edgeByKey, ek, distKm, get G() { return G; }, newGame, plan, addRoute, addTrain, removeTrain, deleteRoute, upgrade, routeTrains, routeKm, trainPrice, tick, minAt, connected, serialize, deserialize, KEY, giveRate, starOk, allS, RN,
  set onEvent(f) { onEvent = f; }, get spawn() { return spawn; } };
})(typeof window !== 'undefined' ? window : globalThis);

// ═════════════════ 화면 ═════════════════
if (typeof document !== 'undefined') (function () {
'use strict';
const { CC, stations, edges } = CL, D = window.GAME_DATA;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ko-KR');
const GRADE_COLOR = { S: '#dc2626', A: '#ea580c', B: '#2563eb', C: '#0f766e', D: '#6b7280' };
const GRADE_R = { S: 9, A: 7.5, B: 6, C: 5, D: 4 };

// 저장 불러오기
let G;
try { const t = localStorage.getItem(CL.KEY); G = t ? CL.deserialize(t) : CL.newGame(); } catch (e) { G = CL.newGame(); }
const save = () => { try { localStorage.setItem(CL.KEY, CL.serialize()); } catch (e) { /* 저장 불가 */ } };

// ───────── 지도 ─────────
const cv = $('cv'), ctx = cv.getContext('2d');
const LAT0 = 38, COS = Math.cos(LAT0 * Math.PI / 180);
const px = lon => (lon - 127.5) * COS, py = lat => -(lat - LAT0);
const cam = { x: 0, y: 1.3, z: 120 };
let W = 0, H = 0, DPR = 1;
function fit() {
  const xs = stations.map(s => px(s.lon)), ys = stations.map(s => py(s.lat));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const bottom = narrow() ? H * 0.42 : 0, right = narrow() ? 0 : 360; // 패널에 가리지 않게
  cam.z = Math.min((W - right) / (x1 - x0 + .6), (H - bottom) / (y1 - y0 + .6));
  cam.x = (x0 + x1) / 2 + right / 2 / cam.z; cam.y = (y0 + y1) / 2 + bottom / 2 / cam.z;
}
const narrow = () => innerWidth < 760;
const sx = lon => (px(lon) - cam.x) * cam.z + W / 2, sy = lat => (py(lat) - cam.y) * cam.z + H / 2;
function resize() { DPR = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; }
const KR_REG = (D.regions || []).filter(r => !/^(jp_|cn_)/.test(r.id) && r.id !== 'jp_tunnel');
function ring(rg) { ctx.beginPath(); rg.forEach(([lo, la], i) => i ? ctx.lineTo(sx(lo), sy(la)) : ctx.moveTo(sx(lo), sy(la))); ctx.closePath(); }
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#cfe2ee'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e7e3d8'; for (const rg of D.land || []) { ring(rg); ctx.fill(); }
  ctx.fillStyle = '#f8f5ec'; ctx.strokeStyle = '#d8d1c0'; ctx.lineWidth = 1;
  for (const r of KR_REG) for (const rg of r.shape) { ring(rg); ctx.fill(); ctx.stroke(); }
  const S = s => [sx(s.lon), sy(s.lat)];
  // 놓을 수 있는 선로(점선) / 산 선로(회색)
  for (const e of edges) {
    const [x1, y1] = S(stations[e.a]), [x2, y2] = S(stations[e.b]), own = G.owned.has(e.key);
    ctx.strokeStyle = own ? '#9ca3af' : 'rgba(100,116,139,.35)'; ctx.lineWidth = own ? 5 : 1.5; ctx.setLineDash(own ? [] : [4, 4]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.setLineDash([]);
  // 노선: 같은 선로를 여러 노선이 쓰면 나란히
  const use = new Map();
  for (const r of G.routes) for (let k = 1; k < r.stops.length; k++) { const key = CL.ek(r.stops[k - 1], r.stops[k]); (use.get(key) || use.set(key, []).get(key)).push(r); }
  const off = (r, a, b) => { const l = use.get(CL.ek(a, b)), n = l.length, i = l.indexOf(r); return (i - (n - 1) / 2) * 4.5; };
  const segXY = (r, k) => { // 정차 k → k+1 구간 화면 좌표(나란히 밀기 포함)
    const A = stations[r.stops[k]], B = stations[r.stops[k + 1]]; let [x1, y1] = S(A), [x2, y2] = S(B);
    const o = off(r, A.id, B.id) * (A.id < B.id ? 1 : -1), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L * o, ny = dx / L * o;
    return [x1 + nx, y1 + ny, x2 + nx, y2 + ny]; };
  for (const r of G.routes) {
    ctx.strokeStyle = r.color; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (selRoute === r) { ctx.lineWidth = 6; }
    ctx.beginPath(); for (let k = 0; k < r.stops.length - 1; k++) { const [x1, y1, x2, y2] = segXY(r, k); if (!k) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); } ctx.stroke();
  }
  // 그리는 중인 노선
  if (drawing && drawing.p && drawing.p.stops) {
    const st = drawing.p.stops; ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
    ctx.beginPath(); st.forEach((i, k) => { const [x, y] = S(stations[i]); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
  }
  // 열차
  for (const t of G.trains) {
    const r = t.r, k0 = t.dir > 0 ? t.k : t.k - 1; if (k0 < 0 || k0 >= r.stops.length - 1) continue;
    const [x1, y1, x2, y2] = segXY(r, k0), f = t.dwell > 0 ? 0 : t.x / r.legs[k0], u = t.dir > 0 ? f : 1 - f;
    const x = x1 + (x2 - x1) * u, y = y1 + (y2 - y1) * u, ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const cap = CC.cap[r.capLv], w = 12 + r.capLv * 3;
    ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2 - 1.5, -5.5, w + 3, 11); ctx.fillStyle = r.color; ctx.fillRect(-w / 2, -4, w, 8);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-w / 2, -4, w * (1 - t.pax.length / cap), 8);
    ctx.restore();
  }
  // 역
  const z = cam.z;
  for (const s of stations) {
    const [x, y] = S(s), open = G.open.has(s.id), rr = GRADE_R[s.g] * Math.min(1.4, Math.max(0.8, z / 140));
    const q = (G.waiting.get(s.id) || []); const hot = q.length ? Math.max(...q.map(p => G.t - p.tw)) / CC.patience : 0;
    if (drawing && drawing.picks.includes(s.id)) { ctx.fillStyle = 'rgba(37,99,235,.25)'; ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fillStyle = open ? '#fff' : '#eef0f3'; ctx.fill();
    ctx.lineWidth = s.g === 'S' ? 3 : 2; ctx.strokeStyle = open ? GRADE_COLOR[s.g] : '#9ca3af'; ctx.stroke();
    if (s.g === 'S' || s.g === 'A') { ctx.fillStyle = open ? GRADE_COLOR[s.g] : '#9ca3af'; ctx.font = `700 ${Math.round(rr * 1.1)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.g, x, y + .5); }
    const show = s.g === 'S' || s.g === 'A' || z > 170 || (s.g === 'B' && z > 120) || selSt === s.id || (drawing && drawing.picks.includes(s.id));
    if (show) { ctx.font = `${s.g === 'S' ? 700 : 500} ${s.g === 'S' ? 13 : 11.5}px sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(s.name, x + rr + 3, y); ctx.fillStyle = '#1f2937'; ctx.fillText(s.name, x + rr + 3, y); }
    if (q.length) { // 기다리는 승객: 숫자 + 오래 기다릴수록 빨강
      const tx = String(q.length); ctx.font = '700 10px sans-serif'; const w = ctx.measureText(tx).width + 8, bx = x - w / 2, by = y - rr - 15;
      ctx.fillStyle = hot > 0.7 ? '#dc2626' : hot > 0.4 ? '#f59e0b' : '#334155'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, 13, 6) : ctx.rect(bx, by, w, 13); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(tx, x, by + 7); }
  }
}

// ───────── 상단·패널 ─────────
let selRoute = null, selSt = null, drawing = null, panel = 'routes';
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
function renderTop() {
  $('coins').textContent = fmt(G.coins); $('score').textContent = fmt(G.score); $('stars').textContent = stars(G.stars);
  $('pax').textContent = `${fmt(G.delivered)}명 도착 · 포기 ${fmt(G.gaveUp)}`;
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === G.speed));
}
function toast(msg, color = '#15803d') { const t = $('toast'); t.textContent = msg; t.style.background = color; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 2400); }
CL.onEvent = (k, v) => { if (k === 'bonus') toast(v, '#7c3aed'); if (k === 'star') toast(`${stars(v)} 별 ${v}개 달성!`, '#b45309'); };
function stationHtml(s) {
  const q = G.waiting.get(s.id) || [], sp = CL.spawn.get(s.id), open = G.open.has(s.id);
  const rs = G.routes.filter(r => r.stops.includes(s.id));
  return `<div class="hd"><b style="font-size:16px">${esc(s.name)}</b> <span class="grade g${s.g}">${s.g}등급</span> <span class="muted">${esc(CL.RN[s.region] || '')}</span></div>
    <div>${open ? '개설됨' : `아직 개설 안 함 · 노선을 깔면 ${CC.stCost[s.g]}🪙에 개설`}</div>
    <div>기다리는 승객 <b>${q.length}</b>명${sp ? ` · 초당 약 ${sp.rate.toFixed(2)}명 생김` : ''}</div>
    ${rs.length ? `<div class="muted">지나는 노선: ${rs.map(r => `<span style="color:${r.color};font-weight:700">●</span> ${esc(routeName(r))}`).join(', ')}</div>` : ''}
    <div class="muted" style="margin-top:6px;font-size:12px">등급이 높을수록 승객이 많이 생기고, 다른 역 승객도 많이 찾아옵니다(가까울수록 많이).</div>`;
}
const routeName = r => `${stations[r.stops[0]].name}–${stations[r.stops[r.stops.length - 1]].name}`;
function routesHtml() {
  if (!G.routes.length) return `<p class="muted">아직 노선이 없습니다. <b>＋ 새 노선</b>을 눌러 역을 차례로 고르세요.</p>`;
  return G.routes.map(r => { const n = CL.routeTrains(r).length, nxCap = CC.capCost[r.capLv + 1], nxSpd = CC.spdCost[r.spdLv + 1], tp = CL.trainPrice(r);
    return `<div class="card ${selRoute === r ? 'sel' : ''}" data-selroute="${r.id}">
      <div class="hd"><span class="sw" style="background:${r.color}"></span><b>${esc(routeName(r))}</b> <span class="muted">${r.stops.length}역 · ${fmt(CL.routeKm(r))}km</span></div>
      <div class="muted">열차 <b style="color:#111">${n}대</b> · 정원 ${CC.cap[r.capLv]}명 · 속도 ×${CC.spd[r.spdLv]} · 실어 나름 ${fmt(r.carried)}명 · 번 돈 ${fmt(r.earned)}🪙</div>
      <div class="btns">
        <button class="primary" data-addtrain="${r.id}" ${G.coins < tp ? 'disabled' : ''}>＋ 열차 ${tp}🪙</button>
        <button data-rmtrain="${r.id}" ${n <= 1 ? 'disabled' : ''}>－ 열차 (+${CC.sellBack}🪙)</button>
        <button data-up="${r.id}:cap" ${r.capLv >= 2 || G.coins < nxCap * n ? 'disabled' : ''}>🚃 정원 ${r.capLv >= 2 ? '최고' : `${CC.cap[r.capLv + 1]}명 ${nxCap * n}🪙`}</button>
        <button data-up="${r.id}:spd" ${r.spdLv >= 2 || G.coins < nxSpd * n ? 'disabled' : ''}>⚡ 속도 ${r.spdLv >= 2 ? '최고' : `×${CC.spd[r.spdLv + 1]} ${nxSpd * n}🪙`}</button>
        <button data-delroute="${r.id}" title="선로·역은 남습니다">🗑</button>
      </div></div>`; }).join('');
}
function goalsHtml() {
  const g = CL.giveRate(), allS = CL.allS();
  const row = (k, txt) => `<tr><td style="font-size:18px;color:${G.stars > k ? '#b45309' : '#cbd5e1'}">${stars(k + 1).slice(0, k + 1)}</td><td>${txt}</td><td>${CL.starOk(k) || G.stars > k ? '✅' : ''}</td></tr>`;
  return `<table class="goals">
    ${row(0, `점수 ${fmt(CC.stars[0].score)} <span class="muted">(지금 ${fmt(G.score)})</span>`)}
    ${row(1, `점수 ${fmt(CC.stars[1].score)} · S역 모두 연결 ${allS ? '✓' : '✗'}`)}
    ${row(2, `점수 ${fmt(CC.stars[2].score)} · 포기한 승객 5% 미만 <span class="muted">(지금 ${(g * 100).toFixed(1)}%)</span>`)}
  </table>
  <h4>점수표</h4>
  <table class="pts"><tr><td>승객 1명 도착</td><td>+1</td></tr><tr><td>200km 넘게 이동한 승객</td><td>+1</td></tr><tr><td>${CC.quick}초 안에 탄 승객</td><td>+1</td></tr><tr><td>${CC.patience}초 넘게 기다려 포기</td><td class="neg">−1</td></tr>
  <tr><td>S역끼리 처음 연결(쌍마다)</td><td>+${CC.bonus.pairS}</td></tr><tr><td>한 지역 S·A역 모두 연결</td><td>+${CC.bonus.region}</td></tr><tr><td>모든 S·A역 연결</td><td>+${CC.bonus.all}</td></tr></table>
  <h4>받은 보너스</h4><div class="muted">${G.awards.size ? [...G.awards].map(k => k === 'ALL' ? '🏆 전체 연결' : k.startsWith('R:') ? `🗺 ${CL.RN[k.slice(2)] || k}` : `🔗 ${k.slice(2).split('-').map(i => stations[i].name).join('–')}`).join(' · ') : '아직 없음'}</div>`;
}
function helpHtml() {
  return `<p><b>클래식 모드</b>는 한반도 주요역만 있는 간단한 모드입니다. 날짜·시간표·유지비가 없습니다.</p>
  <ol><li><b>＋ 새 노선</b>을 누르고 지도에서 역을 차례로 누르세요. 사이 역은 저절로 이어집니다.</li>
  <li>새 선로(${CC.kmPerCoin}km당 1🪙)와 새 역 개설비, 첫 열차(${CC.trainCost}🪙)를 내면 노선이 생기고 열차가 끝없이 왕복합니다.</li>
  <li>역마다 <b>등급(S~D)</b>에 따라 승객이 생깁니다. 승객은 등급이 높고 가까운 역으로 많이 가며, <b>갈 수 있는 곳(노선으로 이어진 곳)</b>만 갑니다. 갈아타기도 합니다.</li>
  <li>승객이 목적지에 내리면 <b>150km마다 1🪙</b>(최소 1🪙)을 법니다.</li>
  <li>승객이 많으면 열차를 늘리거나 <b>🚃 정원</b>(6→10→15명), 긴 노선은 <b>⚡ 속도</b>(×1.3→×1.6)를 올리세요.</li>
  <li>${CC.patience}초 넘게 못 탄 승객은 포기합니다(−1점). 역 위 숫자가 빨개지면 위험!</li></ol>
  <p class="muted">역 등급: S ${CC.rate.S}/초 · A ${CC.rate.A} · B ${CC.rate.B} · C ${CC.rate.C} · D ${CC.rate.D} (모든 역이 이어졌을 때). 역 개설비 S ${CC.stCost.S} · A ${CC.stCost.A} · B ${CC.stCost.B} · C ${CC.stCost.C} · D ${CC.stCost.D}🪙</p>
  <button data-reset="1" style="margin-top:6px">🔄 처음부터 다시</button>`;
}
function drawHtml() {
  const p = drawing.p;
  const names = drawing.picks.map(i => esc(stations[i].name)).join(' → ') || '<span class="muted">지도에서 역을 누르세요</span>';
  let h = `<div class="hd"><b>✏️ 새 노선</b></div><div style="margin:4px 0">${names}</div>`;
  if (p && p.err) h += `<div class="neg">${esc(p.err)}</div>`;
  else if (p && p.stops && p.stops.length >= 2) h += `<div class="calc">
      <div>정차 ${p.stops.length}역 · ${fmt(p.km)}km</div>
      <div>새 선로 ${fmt(p.newKm)}km <b>${p.trackCost}🪙</b></div>
      <div>새 역 ${p.newSt.length}개 <b>${p.stCost}🪙</b></div>
      <div>열차 1대 <b>${CC.trainCost}🪙</b></div>
      <div style="border-top:1px solid #e5e7eb;margin-top:3px;padding-top:3px">합계 <b>${p.cost}🪙</b> ${p.cost > G.coins ? `<span class="neg">(${p.cost - G.coins}🪙 모자람)</span>` : ''}</div></div>`;
  h += `<div class="btns"><button class="primary" data-drawok="1" ${p && p.ok && !p.err ? '' : 'disabled'}>✔ 만들기</button><button data-drawundo="1" ${drawing.picks.length ? '' : 'disabled'}>↶ 되돌리기</button><button data-drawcancel="1">✖ 취소</button></div>`;
  return h;
}
function renderPanel() {
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === panel && !drawing));
  $('newRoute').classList.toggle('on', !!drawing);
  let h = '';
  if (drawing) h = drawHtml();
  else if (panel === 'station' && selSt != null) h = stationHtml(stations[selSt]);
  else if (panel === 'routes') h = routesHtml();
  else if (panel === 'goals') h = goalsHtml();
  else if (panel === 'help') h = helpHtml();
  else h = routesHtml();
  $('panel').innerHTML = h; $('panelWrap').hidden = narrow() && !drawing && panel === 'none';
}
let busyUntil = 0; $('panel').addEventListener('pointerdown', () => busyUntil = performance.now() + 1500, true);
$('panel').addEventListener('scroll', () => busyUntil = performance.now() + 1500, { passive: true });

// ───────── 입력 ─────────
document.addEventListener('click', e => {
  const b = e.target.closest('button, [data-selroute]'); if (!b) return; const d = b.dataset;
  const R = id => G.routes.find(r => r.id === +id);
  if (d.speed != null) { G.speed = +d.speed; renderTop(); return; }
  if (d.tab) { panel = d.tab; drawing = null; renderPanel(); return; }
  if (d.back) { save(); location.href = new URLSearchParams(location.search).get('back') || 'index.html'; return; }
  if (b.id === 'newRoute') { drawing = drawing ? null : { picks: [], p: null }; selRoute = null; renderPanel(); return; }
  if (d.drawundo) { drawing.picks.pop(); drawing.p = drawing.picks.length ? CL.plan(drawing.picks) : null; renderPanel(); return; }
  if (d.drawcancel) { drawing = null; renderPanel(); return; }
  if (d.drawok) { const res = CL.addRoute(drawing.picks); if (res.err) toast(res.err, '#b91c1c'); else { toast(`${routeName(res.r)} 노선 개통! (−${res.p.cost}🪙)`); drawing = null; panel = 'routes'; selRoute = res.r; save(); } renderPanel(); renderTop(); return; }
  if (d.addtrain) { const res = CL.addTrain(R(d.addtrain)); if (res.err) toast(res.err, '#b91c1c'); save(); renderPanel(); renderTop(); return; }
  if (d.rmtrain) { const res = CL.removeTrain(R(d.rmtrain)); if (res.err) toast(res.err, '#b91c1c'); save(); renderPanel(); renderTop(); return; }
  if (d.up) { const [id, w] = d.up.split(':'); const res = CL.upgrade(R(id), w); if (res.err) toast(res.err, '#b91c1c'); else toast(`${w === 'cap' ? '정원' : '속도'} 올림 (−${res.cost}🪙)`); save(); renderPanel(); renderTop(); return; }
  if (d.delroute) { const r = R(d.delroute); if (confirm(`${routeName(r)} 노선을 지울까요? 열차는 대당 ${CC.sellBack}🪙에 팝니다(선로·역은 남음)`)) { CL.deleteRoute(r); if (selRoute === r) selRoute = null; save(); renderPanel(); renderTop(); } return; }
  if (d.reset) { if (confirm('클래식 모드를 처음부터 다시 할까요? 지금 진행은 지워집니다')) { G = CL.newGame(); selRoute = null; selSt = null; save(); renderPanel(); renderTop(); } return; }
  if (d.selroute && !e.target.closest('button')) { selRoute = R(d.selroute); renderPanel(); return; }
});
// 지도: 끌기·확대·누르기
const ptrs = new Map(); let downAt = null, moved = false, pinch0 = null;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); downAt = { x: e.clientX, y: e.clientY }; moved = false; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; } });
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 2 && pinch0) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; cam.z = Math.max(40, Math.min(900, pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d)); moved = true; return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) moved = true;
  if (moved) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; }
});
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null; if (!moved && ptrs.size === 0 && e.type === 'pointerup') tap(e); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const wx = (mx - W / 2) / cam.z + cam.x, wy = (my - H / 2) / cam.z + cam.y; cam.z = Math.max(40, Math.min(900, cam.z * Math.exp(-e.deltaY * 0.0015)));
  cam.x = wx - (mx - W / 2) / cam.z; cam.y = wy - (my - H / 2) / cam.z; }, { passive: false });
function tap(e) {
  const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  let best = null, bd = 22; for (const s of stations) { const d = Math.hypot(sx(s.lon) - mx, sy(s.lat) - my); if (d < bd) { bd = d; best = s; } }
  if (drawing) {
    if (!best) return; const k = drawing.picks.indexOf(best.id);
    if (k >= 0 && k === drawing.picks.length - 1) drawing.picks.pop(); else drawing.picks.push(best.id); // 마지막 역을 다시 누르면 취소
    drawing.p = drawing.picks.length ? CL.plan(drawing.picks) : null; renderPanel(); return;
  }
  if (best) { selSt = best.id; panel = 'station'; renderPanel(); }
  else { // 노선 누르기: 가장 가까운 노선 구간
    let br = null, brd = 10;
    for (const rt of G.routes) for (let k = 0; k < rt.stops.length - 1; k++) { const A = stations[rt.stops[k]], B = stations[rt.stops[k + 1]]; const d = segDist(mx, my, sx(A.lon), sy(A.lat), sx(B.lon), sy(B.lat)); if (d < brd) { brd = d; br = rt; } }
    selRoute = br; selSt = null; if (br) panel = 'routes'; else if (narrow()) panel = 'none'; renderPanel();
  }
}
function segDist(x, y, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)); return Math.hypot(x - x1 - t * dx, y - y1 - t * dy); }

// ───────── 돌리기 ─────────
let last = performance.now(), uiT = 0, saveT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (G.speed > 0) { const steps = G.speed; for (let i = 0; i < steps; i++) CL.tick(dt); }
  uiT += dt; saveT += dt;
  if (uiT > 0.4) { uiT = 0; renderTop(); if (performance.now() > busyUntil && !drawing && panel !== 'help') renderPanel(); }
  if (saveT > 5) { saveT = 0; save(); }
  draw(); requestAnimationFrame(frame);
}
addEventListener('resize', () => { resize(); });
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
resize(); fit(); renderTop(); renderPanel();
if (!G.routes.length) { panel = 'help'; renderPanel(); }
requestAnimationFrame(frame);
window.__CL = { CL, cam, get G() { return G; }, sx, sy };
})();
