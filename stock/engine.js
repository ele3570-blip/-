// 숨은 시세 — 게임 엔진 (DOM 없음). 브라우저에서는 window.HM, Node에서는 module.exports.
(function (root) {
  'use strict';

  const CFG = {
    rounds: 20, startCash: 100000, startPrice: 10000, minPrice: 100,
    revealRounds: [1, 6, 11, 16], hintTokens: 3, hintLastRound: 15, hintCash: 10000, secretLen: 2,
  };
  const COMPANIES = ['노을식품', '파도해운', '별빛게임즈', '단단건설', '바람에너지', '새싹바이오', '은하통신'];
  const N = COMPANIES.length;
  const BOTS = [
    ['AI 하람', 'momentum'], ['AI 도윤', 'contrarian'], ['AI 세아', 'analyst'], ['AI 루카', 'detective'],
    ['AI 노아', 'whale'], ['AI 지호', 'cautious'], ['AI 민트', 'hunter'],
  ];

  // ---------- 난수 (상태 안에 저장되어 직렬화 가능) ----------
  function rand(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ri(s, a, b, step) { step = step || 1; return a + step * Math.floor(rand(s) * (Math.floor((b - a) / step) + 1)); }
  function shuffle(s, arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  function otherStock(s, stock) { let x = ri(s, 0, N - 2); if (x >= stock) x++; return x; }

  // 한 종목에 평균적으로 몰릴 수 있는 주식 수 = 플레이어 수 × 시작 현금 ÷ 시작가 ÷ 종목 수 (지금 8×10÷7 ≈ 11주).
  // 보유량·거래량 규칙의 기준 숫자는 이 값에 맞춰 뽑는다.
  function stockCapacity(s) { return (s.players.length * CFG.startCash) / CFG.startPrice / N; }
  const zeros = () => Array(N).fill(0);
  const round10 = v => Math.round(v / 10) * 10;
  const won = v => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('ko-KR') + '원';
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v) + '%';
  const T = (t, s) => ({ t, s });
  const nm = i => COMPANIES[i];

  // ---------- 숨은 규칙 12종 ----------
  // tokens: s=1 조건 틀, s=2 조건 숫자·종목, s=3 효과 크기. hint는 단계 0에서 보이는 종류 힌트.
  const RULE_KINDS = {
    holdInverse: {
      hint: '보유량과 관련',
      make: s => ({ D: ri(s, 100, 300, 50) }),
      tokens: p => [T('보유 총량이', 1), T('1주', 2), T('늘 때마다', 1), T(won(-p.D) + ',', 3), T('1주', 2), T('줄 때마다', 1), T(won(p.D), 3)],
      effect: (p, c) => ({ won: -(c.holdAfter - c.holdBefore) * p.D }),
    },
    holdBand: {
      hint: '보유량과 관련',
      make: s => { const c = stockCapacity(s), lo = ri(s, Math.max(1, Math.round(c * 0.2)), Math.max(1, Math.round(c * 0.6))); return { lo, hi: lo + ri(s, 3, 10), U: ri(s, 600, 1500, 100), D: ri(s, 300, 900, 100) }; },
      tokens: p => [T('보유 총량이', 1), T(p.lo + '~' + p.hi + '주', 2), T('이면', 1), T(won(p.U), 3), T(', 아니면', 1), T(won(-p.D), 3)],
      effect: (p, c) => ({ won: c.holdAfter >= p.lo && c.holdAfter <= p.hi ? p.U : -p.D }),
    },
    buyRace: {
      hint: '매수량과 관련',
      make: (s, i) => ({ X: otherStock(s, i), U: ri(s, 500, 1500, 100), D: ri(s, 300, 900, 100) }),
      tokens: p => [T('이번 라운드 이 종목 매수량이', 1), T(nm(p.X), 2), T('매수량보다 많으면', 1), T(won(p.U), 3), T(', 아니면', 1), T(won(-p.D), 3)],
      effect: (p, c) => ({ won: c.buys[c.stock] > c.buys[p.X] ? p.U : -p.D }),
    },
    follow: {
      hint: '다른 종목과 관련',
      make: (s, i) => ({ X: otherStock(s, i), p: ri(s, 5, 15), q: ri(s, 3, 8) }),
      tokens: p => [T('지난 라운드', 1), T(nm(p.X), 2), T('이(가) 올랐으면', 1), T(pct(p.p), 3), T(', 아니면', 1), T(pct(-p.q), 3)],
      effect: (p, c) => ({ pct: c.prevDir[p.X] > 0 ? p.p : -p.q }),
    },
    contrary: {
      hint: '다른 종목과 관련',
      make: (s, i) => ({ X: otherStock(s, i), p: ri(s, 5, 15), q: ri(s, 3, 8) }),
      tokens: p => [T('지난 라운드', 1), T(nm(p.X), 2), T('이(가) 내렸으면', 1), T(pct(p.p), 3), T(', 아니면', 1), T(pct(-p.q), 3)],
      effect: (p, c) => ({ pct: c.prevDir[p.X] < 0 ? p.p : -p.q }),
    },
    mood: {
      hint: '시장 전체와 관련',
      make: s => ({ p: ri(s, 5, 12), q: ri(s, 3, 8) }),
      tokens: p => [T('지난 라운드 다른 종목 중', 1), T('오른 종목 수가 내린 종목 수보다 많으면', 2), T(pct(p.p), 3), T(', 아니면', 1), T(pct(-p.q), 3)],
      effect: (p, c) => {
        let up = 0, down = 0;
        c.prevDir.forEach((d, i) => { if (i !== c.stock) { if (d > 0) up++; else if (d < 0) down++; } });
        return { pct: up > down ? p.p : -p.q };
      },
    },
    sellPressure: {
      hint: '매도량과 관련',
      make: s => ({ U: ri(s, 500, 1500, 100), D: ri(s, 300, 900, 100) }),
      tokens: p => [T('이번 라운드', 1), T('매도량이 매수량보다 많으면', 2), T(won(p.U), 3), T(', 아니면', 1), T(won(-p.D), 3)],
      effect: (p, c) => ({ won: c.sells[c.stock] > c.buys[c.stock] ? p.U : -p.D }),
    },
    volume: {
      hint: '거래량과 관련',
      make: s => { const c = stockCapacity(s); return { T: ri(s, Math.max(2, Math.round(c * 0.15)), Math.max(2, Math.round(c * 0.45))), p: ri(s, 5, 12), q: ri(s, 3, 8) }; },
      tokens: p => [T('이번 라운드 매수+매도가', 1), T(p.T + '주 이상이면', 2), T(pct(p.p), 3), T(', 아니면', 1), T(pct(-p.q), 3)],
      effect: (p, c) => ({ pct: c.buys[c.stock] + c.sells[c.stock] >= p.T ? p.p : -p.q }),
    },
    pattern: {
      hint: '라운드 순서와 관련',
      make: s => {
        const L = ri(s, 3, 4);
        let seq;
        do { seq = Array.from({ length: L }, () => (rand(s) < 0.5 ? 1 : -1)); } while (!seq.includes(1) || !seq.includes(-1));
        return { seq, U: ri(s, 500, 1200, 100), D: ri(s, 400, 1000, 100) };
      },
      tokens: p => [T('정해진 순서를 반복한다:', 1), T(p.seq.map(d => (d > 0 ? '오름' : '내림')).join('→'), 2), T('(오름', 1), T(won(p.U), 3), T(', 내림', 1), T(won(-p.D) + ')', 3)],
      effect: (p, c) => ({ won: p.seq[(c.round - 1) % p.seq.length] > 0 ? p.U : -p.D }),
    },
    meanRevert: {
      hint: '가격 수준과 관련',
      make: s => ({ B: ri(s, 8000, 12000, 500), U: ri(s, 400, 1200, 100), D: ri(s, 400, 1200, 100) }),
      tokens: p => [T('가격이', 1), T(p.B.toLocaleString('ko-KR') + '원', 2), T('보다 높으면', 1), T(won(-p.D), 3), T(', 아니면', 1), T(won(p.U), 3)],
      effect: (p, c) => ({ won: c.price > p.B ? -p.D : p.U }),
    },
    leader: {
      hint: '순위와 관련',
      make: s => ({ p: ri(s, 5, 12), q: ri(s, 3, 8) }),
      tokens: p => [T('정산 직전', 1), T('자산 1위가 이 종목을 1주라도 가지고 있으면', 2), T(pct(-p.p), 3), T(', 아니면', 1), T(pct(p.q), 3)],
      effect: (p, c) => ({ pct: c.leaders.some(pid => c.players[pid].shares[c.stock] > 0) ? -p.p : p.q }),
    },
    monopoly: {
      hint: '보유자 분포와 관련',
      make: s => ({ p: ri(s, 5, 15), U: ri(s, 300, 900, 100) }),
      tokens: p => [T('한 사람이', 1), T('보유 총량의 절반 이상을 가지고 있으면', 2), T(pct(-p.p), 3), T(', 아니면', 1), T(won(p.U), 3)],
      effect: (p, c) => {
        const max = Math.max(...c.players.map(pl => pl.shares[c.stock]));
        return c.holdAfter > 0 && max * 2 >= c.holdAfter ? { pct: -p.p } : { won: p.U };
      },
    },
  };

  // ---------- 새 판 ----------
  function newGame(seed) {
    const s = {
      seed, rng: (seed >>> 0) || 1, round: 1, over: false,
      prices: Array(N).fill(CFG.startPrice), prevDir: zeros(), history: [Array(N).fill(CFG.startPrice)],
      players: [], rules: [], buys: zeros(), sells: zeros(), lastBuys: zeros(), lastSells: zeros(), lastHold: zeros(),
      secrets: [], pendingSecrets: [], extraStage: zeros(), memo: Array(N).fill(''), log: [],
    };
    const mk = (id, name, human, style) => ({ id, name, human, style, cash: CFG.startCash, shares: zeros(), cost: zeros(), secretUsed: false, minAsset: CFG.startCash });
    s.players.push(Object.assign(mk(0, '나', true, null), { hints: CFG.hintTokens }));
    const styles = shuffle(s, BOTS.map(b => b[1]));
    BOTS.forEach((b, k) => s.players.push(mk(k + 1, b[0], false, styles[k])));
    const kinds = shuffle(s, Object.keys(RULE_KINDS)).slice(0, N);
    s.rules = kinds.map((kind, i) => ({ kind, params: RULE_KINDS[kind].make(s, i) }));
    s.reveal = buildReveal(s);
    return s;
  }

  // ---------- 매매 ----------
  function checkOrder(s, pid, stock, qty) {
    if (s.over) return '게임이 끝났습니다';
    if (!s.players[pid]) return '없는 플레이어';
    if (!Number.isInteger(stock) || stock < 0 || stock >= N) return '없는 종목';
    if (!Number.isInteger(qty) || qty <= 0) return '수량은 1 이상의 정수';
    return null;
  }
  function buy(s, pid, stock, qty) {
    const err = checkOrder(s, pid, stock, qty);
    if (err) return { ok: false, error: err };
    const p = s.players[pid], cost = s.prices[stock] * qty;
    if (cost > p.cash) return { ok: false, error: '현금이 부족합니다' };
    p.cash -= cost; p.shares[stock] += qty; s.buys[stock] += qty;
    (p.cost = p.cost || zeros())[stock] += cost;
    if (p.human && isHidden(s, stock)) s.blind = true;
    return { ok: true };
  }
  function sell(s, pid, stock, qty) {
    const err = checkOrder(s, pid, stock, qty);
    if (err) return { ok: false, error: err };
    const p = s.players[pid];
    if (qty > p.shares[stock]) return { ok: false, error: '보유 주식이 부족합니다' };
    p.cost = p.cost || zeros();
    p.cost[stock] = Math.round(p.cost[stock] * (p.shares[stock] - qty) / p.shares[stock]);
    p.cash += s.prices[stock] * qty; p.shares[stock] -= qty; s.sells[stock] += qty;
    if (p.human && isHidden(s, stock)) s.blind = true;
    return { ok: true };
  }
  function holdings(s) { const h = zeros(); s.players.forEach(p => p.shares.forEach((q, i) => { h[i] += q; })); return h; }
  function asset(s, pid) { const p = s.players[pid]; return p.cash + p.shares.reduce((a, q, i) => a + q * s.prices[i], 0); }
  function ranking(s) {
    const rows = s.players.map(p => ({ pid: p.id, asset: asset(s, p.id), minAsset: p.minAsset }));
    rows.sort((a, b) => b.asset - a.asset || b.minAsset - a.minAsset || a.pid - b.pid);
    rows.forEach((r, k) => { r.rank = k > 0 && r.asset === rows[k - 1].asset && r.minAsset === rows[k - 1].minAsset ? rows[k - 1].rank : k + 1; });
    return rows.map(r => ({ pid: r.pid, asset: r.asset, rank: r.rank }));
  }

  // ---------- 정산 ----------
  function applyEffect(price, e) {
    return Math.max(CFG.minPrice, 'pct' in e ? round10(price * (1 + e.pct / 100)) : round10(price + e.won));
  }
  function priceChanges(s) {
    const hold = holdings(s), leaders = ranking(s).filter(r => r.rank === 1).map(r => r.pid);
    return s.rules.map((r, i) => {
      const c = { stock: i, price: s.prices[i], buys: s.buys, sells: s.sells, holdBefore: s.lastHold[i], holdAfter: hold[i],
        prevDir: s.prevDir, round: s.round, leaders, players: s.players };
      return applyEffect(s.prices[i], RULE_KINDS[r.kind].effect(r.params, c));
    });
  }
  // 정산 한 번에 대한 관찰 기록(추리 봇이 규칙 후보를 걸러 내는 데 쓴다).
  function observe(s) {
    const hold = holdings(s), leaders = ranking(s).filter(r => r.rank === 1).map(r => r.pid);
    return { round: s.round, prices: s.prices.slice(), buys: s.buys.slice(), sells: s.sells.slice(), holdBefore: s.lastHold.slice(), holdAfter: hold,
      prevDir: s.prevDir.slice(), leaderHolds: COMPANIES.map((_, i) => (leaders.some(pid => s.players[pid].shares[i] > 0) ? 1 : 0)),
      maxShare: COMPANIES.map((_, i) => Math.max(...s.players.map(p => p.shares[i]))) };
  }
  function settle(s) {
    const ob = observe(s);
    const next = priceChanges(s);
    ob.next = next.slice();
    (s.obs = s.obs || []).push(ob);
    s.prevDir = next.map((v, i) => Math.sign(v - s.prices[i]));
    s.prices = next;
    s.history.push(next.slice());
    s.lastHold = holdings(s);
    s.lastBuys = s.buys; s.lastSells = s.sells;
    s.buys = zeros(); s.sells = zeros();
  }

  // ---------- 규칙 공개 ----------
  function globalStage(s) { let st = 0; CFG.revealRounds.forEach((r, k) => { if (s.round >= r) st = k; }); return st; }
  function stageFor(s, stock) { return Math.min(3, Math.max(globalStage(s), s.extraStage[stock])); }
  // 규칙 문장을 단어로 나눈다. 단독 쉼표는 앞 단어에 붙인다. key = 조건 숫자·참조 종목(tokens의 s=2).
  function ruleWords(r) {
    const out = [];
    RULE_KINDS[r.kind].tokens(r.params).forEach(tk => tk.t.split(' ').filter(Boolean).forEach(w => {
      if (w === ',' && out.length) out[out.length - 1].w += ',';
      else out.push({ w, key: tk.s === 2 });
    }));
    return out;
  }
  // 단어마다 공개 단계(0~3): 시작에 1~2개, 나머지 일반 단어는 1·2단계에 나눠서, 핵심 단어는 3단계에.
  function buildReveal(s) {
    return s.rules.map(r => {
      const ws = ruleWords(r), stage = ws.map(w => (w.key ? 3 : 2));
      const plain = shuffle(s, ws.map((w, j) => j).filter(j => !ws[j].key));
      const k0 = Math.min(plain.length, ri(s, 1, 2)), rest = plain.length - k0, k1 = Math.ceil(rest / 2);
      plain.forEach((j, n) => { stage[j] = n < k0 ? 0 : n < k0 + k1 ? 1 : 2; });
      return stage;
    });
  }
  function ruleText(s, stock, stage) {
    if (!s.reveal) s.reveal = buildReveal(s); // 이전 버전 저장 파일
    const r = s.rules[stock], st = s.reveal[stock];
    return '[' + RULE_KINDS[r.kind].hint + '] ' + ruleWords(r).map((w, j) => (st[j] <= stage ? w.w : '▢'.repeat([...w.w].length))).join(' ');
  }

  // ---------- 시크릿 ----------
  function isHidden(s, stock) { return s.secrets.some(x => x.stock === stock && s.round >= x.from && s.round <= x.to); }
  function hiddenAt(s, stock, round) { return s.secrets.some(x => x.stock === stock && round >= x.from && round <= x.to && s.round <= x.to); }
  function useSecret(s, pid, stock) {
    if (s.over) return { ok: false, error: '게임이 끝났습니다' };
    const p = s.players[pid];
    if (!p || !Number.isInteger(stock) || stock < 0 || stock >= N) return { ok: false, error: '잘못된 선택' };
    if (p.secretUsed) return { ok: false, error: '시크릿은 한 번만 쓸 수 있습니다' };
    p.secretUsed = true;
    s.pendingSecrets.push({ pid, stock });
    return { ok: true };
  }

  // ---------- 힌트 ----------
  function hintCheck(s) {
    if (s.over) return '게임이 끝났습니다';
    if (s.round > CFG.hintLastRound) return CFG.hintLastRound + '라운드까지만 쓸 수 있습니다';
    if (s.players[0].hints <= 0) return '힌트 토큰이 없습니다';
    return null;
  }
  function useHint(s, stock) {
    const err = hintCheck(s);
    if (err) return { ok: false, error: err };
    if (!Number.isInteger(stock) || stock < 0 || stock >= N) return { ok: false, error: '없는 종목' };
    const st = stageFor(s, stock);
    if (st >= 3) return { ok: false, error: '이미 전부 공개된 규칙입니다' };
    s.extraStage[stock] = st + 1;
    s.players[0].hints--;
    return { ok: true };
  }
  function cashHint(s) {
    const err = hintCheck(s);
    if (err) return { ok: false, error: err };
    s.players[0].hints--;
    s.players[0].cash += CFG.hintCash;
    return { ok: true };
  }

  // ---------- 봇 ----------
  let noBuy = []; // 이번 턴에 손절한 종목(같은 턴에 다시 사지 않음)
  function botBuy(s, pid, stock, frac) {
    if (noBuy.includes(stock)) return;
    const p = s.players[pid], q = Math.floor((p.cash * frac) / s.prices[stock]);
    if (q > 0) buy(s, pid, stock, q);
  }
  function botSell(s, pid, stock, frac) {
    const p = s.players[pid], q = Math.ceil(p.shares[stock] * frac);
    if (q > 0) sell(s, pid, stock, q);
  }
  function randomTrade(s, pid) {
    if (rand(s) < 0.5) botBuy(s, pid, ri(s, 0, N - 1), 0.1);
    if (rand(s) < 0.3) botSell(s, pid, ri(s, 0, N - 1), 0.5);
  }
  // ---------- 추리: 지난 기록과 맞는 규칙 후보 ----------
  const range = (a, b, step) => { const r = []; for (let v = a; v <= b; v += step || 1) r.push(v); return r; };
  function ruleGrid(s, stock) {
    const c = stockCapacity(s), others = range(0, N - 1).filter(x => x !== stock), out = [];
    const add = (kind, list) => list.forEach(params => out.push({ kind, params }));
    const UD = (u, d) => u.flatMap(U => d.map(D => ({ U, D })));
    add('holdInverse', range(100, 300, 50).map(D => ({ D })));
    range(Math.max(1, Math.round(c * 0.2)), Math.max(1, Math.round(c * 0.6))).forEach(lo => range(3, 10).forEach(w =>
      UD(range(600, 1500, 100), range(300, 900, 100)).forEach(x => out.push({ kind: 'holdBand', params: { lo, hi: lo + w, U: x.U, D: x.D } }))));
    others.forEach(X => UD(range(500, 1500, 100), range(300, 900, 100)).forEach(x => out.push({ kind: 'buyRace', params: { X, U: x.U, D: x.D } })));
    ['follow', 'contrary'].forEach(kind => others.forEach(X => range(5, 15).forEach(p => range(3, 8).forEach(q => out.push({ kind, params: { X, p, q } })))));
    range(5, 12).forEach(p => range(3, 8).forEach(q => { out.push({ kind: 'mood', params: { p, q } }); out.push({ kind: 'leader', params: { p, q } }); }));
    add('sellPressure', UD(range(500, 1500, 100), range(300, 900, 100)));
    range(Math.max(2, Math.round(c * 0.15)), Math.max(2, Math.round(c * 0.45))).forEach(T => range(5, 12).forEach(p => range(3, 8).forEach(q => out.push({ kind: 'volume', params: { T, p, q } }))));
    [3, 4].forEach(L => range(0, 2 ** L - 1).forEach(bits => {
      const seq = range(0, L - 1).map(k => ((bits >> (L - 1 - k)) & 1 ? 1 : -1));
      if (seq.includes(1) && seq.includes(-1)) UD(range(500, 1200, 100), range(400, 1000, 100)).forEach(x => out.push({ kind: 'pattern', params: { seq, U: x.U, D: x.D } }));
    }));
    range(8000, 12000, 500).forEach(B => UD(range(400, 1200, 100), range(400, 1200, 100)).forEach(x => out.push({ kind: 'meanRevert', params: { B, U: x.U, D: x.D } })));
    range(5, 15).forEach(p => range(300, 900, 100).forEach(U => out.push({ kind: 'monopoly', params: { p, U } })));
    return out;
  }
  // 관찰(또는 지금 상태)을 규칙 효과 계산용 ctx로. 개별 보유 정보는 '1위 보유 여부'와 '최대 보유량'만 쓴다.
  function obsCtx(ob, stock) {
    return { stock, price: ob.prices[stock], buys: ob.buys, sells: ob.sells, holdBefore: ob.holdBefore[stock], holdAfter: ob.holdAfter[stock],
      prevDir: ob.prevDir, round: ob.round, leaders: [0],
      players: [{ shares: ob.leaderHolds }, { shares: ob.maxShare }] };
  }
  const fits = (cand, ob, stock) => applyEffect(ob.prices[stock], RULE_KINDS[cand.kind].effect(cand.params, obsCtx(ob, stock))) === ob.next[stock];
  const candCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function candidates(s, stock) {
    let c = candCache && candCache.get(s);
    if (!c) { c = { n: 0, list: COMPANIES.map((_, i) => ruleGrid(s, i)) }; if (candCache) candCache.set(s, c); }
    const obs = s.obs || [];
    for (; c.n < obs.length; c.n++) c.list = c.list.map((l, i) => l.filter(cand => fits(cand, obs[c.n], i)));
    return c.list[stock];
  }
  // 남은 후보들이 예측하는 다음 가격의 평균 수익률
  function analystGains(s) {
    const now = observe(s);
    return COMPANIES.map((_, i) => {
      const list = candidates(s, i);
      if (!list.length) return 0;
      const sample = list.length > 300 ? list.filter((_, k) => k % Math.ceil(list.length / 300) === 0) : list;
      const avg = sample.reduce((a, cand) => a + applyEffect(s.prices[i], RULE_KINDS[cand.kind].effect(cand.params, obsCtx(now, i))), 0) / sample.length;
      return avg / s.prices[i] - 1;
    });
  }
  function tradeOnGains(s, pid, gain, frac) {
    gain.forEach((g, i) => { if (g < -0.01) botSell(s, pid, i, 1); });
    const best = gain.indexOf(Math.max(...gain));
    if (gain[best] > 0.02) botBuy(s, pid, best, frac);
  }

  function botTurn(s, pid) {
    const p = s.players[pid], d = s.prevDir;
    const anyMove = d.some(x => x !== 0);
    // 손절: 평균 단가보다 15% 넘게 떨어진 종목은 정리 (고래는 버팀)
    noBuy = [];
    if (p.style !== 'whale' && p.cost) for (let i = 0; i < N; i++) {
      if (p.shares[i] > 0 && s.prices[i] < (p.cost[i] / p.shares[i]) * 0.85) { botSell(s, pid, i, 1); noBuy.push(i); }
    }
    switch (p.style) {
      case 'analyst':
        if (s.round >= 3) tradeOnGains(s, pid, analystGains(s), 0.4); else randomTrade(s, pid);
        break;
      case 'hunter': {
        if (s.round >= 3) tradeOnGains(s, pid, analystGains(s), 0.3); else randomTrade(s, pid);
        const me = s.players[0], myRank = ranking(s).find(r => r.pid === 0).rank;
        const values = me.shares.map((q, i) => q * s.prices[i]), top = values.indexOf(Math.max(...values));
        if (!p.secretUsed && s.round >= 2 && s.round <= 18 && myRank <= 2 && values[top] > 0) useSecret(s, pid, top);
        return;
      }
      case 'momentum':
      case 'contrarian': {
        if (!anyMove) { randomTrade(s, pid); break; }
        const sign = p.style === 'momentum' ? 1 : -1;
        for (let i = 0; i < N; i++) {
          if (d[i] * sign > 0) botBuy(s, pid, i, 0.12);
          else if (d[i] * sign < 0) botSell(s, pid, i, 0.5);
        }
        break;
      }
      case 'detective': {
        if (rand(s) < Math.min(0.95, 0.35 + s.round / CFG.rounds)) {
          const next = priceChanges(s);
          const gain = next.map((v, i) => v / s.prices[i] - 1);
          gain.forEach((g, i) => { if (g < 0) botSell(s, pid, i, 1); });
          const best = gain.indexOf(Math.max(...gain));
          if (gain[best] > 0) botBuy(s, pid, best, 0.3);
        } else randomTrade(s, pid);
        break;
      }
      case 'whale': {
        if (p.target == null || rand(s) < 0.15) {
          if (p.target != null) botSell(s, pid, p.target, 1);
          p.target = ri(s, 0, N - 1);
        }
        botBuy(s, pid, p.target, 0.5);
        break;
      }
      case 'cautious': {
        for (let i = 0; i < N; i++) if (d[i] < 0) botSell(s, pid, i, 1);
        if (p.cash > asset(s, pid) * 0.6) botBuy(s, pid, ri(s, 0, N - 1), 0.08);
        break;
      }
      default: randomTrade(s, pid);
    }
    if (!p.secretUsed && s.round >= 2 && s.round <= 18 && rand(s) < 0.06) useSecret(s, pid, ri(s, 0, N - 1));
  }

  // ---------- 라운드 진행 ----------
  function endRound(s) {
    if (s.over) return { ok: false, error: '게임이 끝났습니다' };
    for (const p of s.players) if (!p.human) botTurn(s, p.id);
    const stocks = [...new Set(s.pendingSecrets.map(x => x.stock))];
    stocks.forEach(stock => s.secrets.push({ stock, from: s.round + 1, to: s.round + CFG.secretLen }));
    s.pendingSecrets = [];
    settle(s);
    s.players.forEach(p => { p.minAsset = Math.min(p.minAsset, asset(s, p.id)); });
    const stBefore = globalStage(s);
    s.round++;
    if (s.round > CFG.rounds) { s.over = true; s.round = CFG.rounds; s.log.push('게임 종료'); return { ok: true }; }
    if (!COMPANIES.some((_, i) => isHidden(s, i))) s.blind = false;
    s.log.push(s.round + '라운드 시작');
    if (globalStage(s) > stBefore) s.log.push('규칙이 한 단계 더 공개되었습니다');
    stocks.forEach(i => s.log.push(COMPANIES[i] + '이(가) ' + CFG.secretLen + '라운드 동안 가려집니다'));
    return { ok: true };
  }

  // ---------- 화면용 정보 ----------
  function view(s) {
    const hold = holdings(s), me = s.players[0];
    const hidden = COMPANIES.map((_, i) => !s.over && isHidden(s, i));
    const anyHidden = hidden.some(Boolean);
    const holdsHidden = hidden.some((h, i) => h && me.shares[i] > 0);
    const stocks = COMPANIES.map((name, i) => {
      const h = hidden[i], stage = s.over ? 3 : stageFor(s, i);
      return {
        name, hidden: h, price: h ? null : s.prices[i],
        dir: h ? null : s.prevDir[i],
        lastBuys: h ? null : s.lastBuys[i], lastSells: h ? null : s.lastSells[i], hold: h ? null : hold[i],
        rule: ruleText(s, i, stage), stage, mine: me.shares[i], memo: s.memo[i],
        history: s.history.map((row, k) => (!s.over && hiddenAt(s, i, k + 1) ? null : row[i])),
      };
    });
    const ranking = ranking_(s).map(r => {
      const p = s.players[r.pid];
      const visible = s.over || !anyHidden || (p.human && !holdsHidden && !s.blind);
      return { name: p.name, rank: r.rank, human: p.human, asset: visible ? r.asset : null };
    });
    const blind = !s.over && s.blind;
    return {
      round: s.round, rounds: CFG.rounds, over: s.over, stocks, ranking, anyHidden,
      nextReveal: CFG.revealRounds.find(r => r > s.round) || null,
      me: { cash: blind ? null : me.cash, asset: blind || (!s.over && holdsHidden) ? null : asset(s, 0), hints: me.hints, secretUsed: me.secretUsed,
        canHint: !s.over && s.round <= CFG.hintLastRound && me.hints > 0 },
      log: s.log.slice(-30),
    };
  }
  const ranking_ = ranking;
  function finalReport(s) {
    return {
      ranking: ranking(s).map(r => ({ name: s.players[r.pid].name, human: s.players[r.pid].human, rank: r.rank, asset: r.asset })),
      rules: COMPANIES.map((name, i) => ({ name, text: ruleText(s, i, 3), memo: s.memo[i] })),
    };
  }

  const HM = { stockCapacity, CFG, COMPANIES, RULE_KINDS, rand, newGame, buy, sell, holdings, asset, ranking, settle, priceChanges, stageFor, ruleText,
    candidates, isHidden, useSecret, useHint, cashHint, botTurn, endRound, view, finalReport };
  if (typeof module !== 'undefined' && module.exports) module.exports = HM; else root.HM = HM;
})(this);
