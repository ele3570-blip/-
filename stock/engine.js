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
    ['AI 하람', 'momentum'], ['AI 도윤', 'contrarian'], ['AI 세아', 'random'], ['AI 루카', 'detective'],
    ['AI 노아', 'whale'], ['AI 지호', 'cautious'], ['AI 민트', 'holder'],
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
      tokens: p => [T('보유 총량이', 1), T('1주 늘 때마다', 1), T(won(-p.D), 3), T(', 1주 줄 때마다', 1), T(won(p.D), 3)],
      effect: (p, c) => ({ won: -(c.holdAfter - c.holdBefore) * p.D }),
    },
    holdBand: {
      hint: '보유량과 관련',
      make: s => { const lo = ri(s, 5, 20); return { lo, hi: lo + ri(s, 10, 25), U: ri(s, 600, 1500, 100), D: ri(s, 300, 900, 100) }; },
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
      make: s => ({ T: ri(s, 10, 40, 5), p: ri(s, 5, 12), q: ri(s, 3, 8) }),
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
      effect: (p, c) => ({ pct: c.players[c.leaderPid].shares[c.stock] > 0 ? -p.p : p.q }),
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
    const mk = (id, name, human, style) => ({ id, name, human, style, cash: CFG.startCash, shares: zeros(), secretUsed: false, minAsset: CFG.startCash });
    s.players.push(Object.assign(mk(0, '나', true, null), { hints: CFG.hintTokens }));
    const styles = shuffle(s, BOTS.map(b => b[1]));
    BOTS.forEach((b, k) => s.players.push(mk(k + 1, b[0], false, styles[k])));
    const kinds = shuffle(s, Object.keys(RULE_KINDS)).slice(0, N);
    s.rules = kinds.map((kind, i) => ({ kind, params: RULE_KINDS[kind].make(s, i) }));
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
    if (p.human) (s.tradedNow = s.tradedNow || zeros())[stock] = 1;
    return { ok: true };
  }
  function sell(s, pid, stock, qty) {
    const err = checkOrder(s, pid, stock, qty);
    if (err) return { ok: false, error: err };
    const p = s.players[pid];
    if (qty > p.shares[stock]) return { ok: false, error: '보유 주식이 부족합니다' };
    p.cash += s.prices[stock] * qty; p.shares[stock] -= qty; s.sells[stock] += qty;
    if (p.human) (s.tradedNow = s.tradedNow || zeros())[stock] = 1;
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
  function priceChanges(s) {
    const hold = holdings(s), leaderPid = ranking(s)[0].pid;
    return s.rules.map((r, i) => {
      const c = { stock: i, price: s.prices[i], buys: s.buys, sells: s.sells, holdBefore: s.lastHold[i], holdAfter: hold[i],
        prevDir: s.prevDir, round: s.round, leaderPid, players: s.players };
      const e = RULE_KINDS[r.kind].effect(r.params, c);
      const next = 'pct' in e ? round10(s.prices[i] * (1 + e.pct / 100)) : round10(s.prices[i] + e.won);
      return Math.max(CFG.minPrice, next);
    });
  }
  function settle(s) {
    const next = priceChanges(s);
    s.prevDir = next.map((v, i) => Math.sign(v - s.prices[i]));
    s.prices = next;
    s.history.push(next.slice());
    s.lastHold = holdings(s);
    s.lastBuys = s.buys; s.lastSells = s.sells;
    s.buys = zeros(); s.sells = zeros();
    s.tradedNow = zeros();
  }

  // ---------- 규칙 공개 ----------
  function globalStage(s) { let st = 0; CFG.revealRounds.forEach((r, k) => { if (s.round >= r) st = k; }); return st; }
  function stageFor(s, stock) { return Math.min(3, Math.max(globalStage(s), s.extraStage[stock])); }
  function ruleText(s, stock, stage) {
    const r = s.rules[stock], K = RULE_KINDS[r.kind];
    return '[' + K.hint + '] ' + K.tokens(r.params).map(tk => (tk.s <= stage ? tk.t : '▢')).join(' ');
  }

  const HM = { CFG, COMPANIES, RULE_KINDS, rand, newGame, buy, sell, holdings, asset, ranking, settle, priceChanges, stageFor, ruleText };
  if (typeof module !== 'undefined' && module.exports) module.exports = HM; else root.HM = HM;
})(this);
