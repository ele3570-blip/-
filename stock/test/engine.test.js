const test = require('node:test');
const assert = require('node:assert/strict');
const HM = require('../engine.js');

const snap = s => JSON.stringify(s);

test('newGame: 8 players, cash, prices, 7 distinct rules, deterministic', () => {
  const s = HM.newGame(1);
  assert.equal(s.players.length, 8);
  assert.equal(s.players.filter(p => p.human).length, 1);
  assert.ok(s.players[0].human);
  for (const p of s.players) assert.equal(p.cash, 100000);
  assert.deepEqual(s.prices, Array(7).fill(10000));
  assert.equal(s.rules.length, 7);
  assert.equal(new Set(s.rules.map(r => r.kind)).size, 7);
  assert.equal(HM.COMPANIES.length, 7);
  assert.deepEqual(HM.newGame(1), HM.newGame(1));
  assert.notDeepEqual(HM.newGame(1).rules, HM.newGame(2).rules);
});

test('buy and sell', () => {
  const s = HM.newGame(1);
  assert.deepEqual(HM.buy(s, 0, 2, 3), { ok: true });
  assert.equal(s.players[0].cash, 70000);
  assert.equal(s.players[0].shares[2], 3);
  assert.equal(s.buys[2], 3);
  assert.deepEqual(HM.sell(s, 0, 2, 1), { ok: true });
  assert.equal(s.players[0].cash, 80000);
  assert.equal(s.sells[2], 1);
});

test('invalid orders are rejected and leave state unchanged', () => {
  const s = HM.newGame(1);
  const before = snap(s);
  for (const q of [0, -1, 1.5, NaN, 11]) assert.equal(HM.buy(s, 0, 0, q).ok, false, 'buy ' + q);
  assert.equal(HM.sell(s, 0, 0, 1).ok, false);
  assert.equal(HM.buy(s, 0, 7, 1).ok, false);
  assert.equal(snap(s), before);
});

function ctx(over) {
  return Object.assign({ stock: 0, price: 10000, buys: Array(7).fill(0), sells: Array(7).fill(0),
    holdBefore: 0, holdAfter: 0, prevDir: Array(7).fill(0), round: 1, leaders: [0],
    players: HM.newGame(1).players }, over);
}

test('rule effects', () => {
  const K = HM.RULE_KINDS;
  assert.deepEqual(K.holdInverse.effect({ D: 200 }, ctx({ holdBefore: 0, holdAfter: 5 })), { won: -1000 });
  assert.deepEqual(K.holdBand.effect({ lo: 10, hi: 30, U: 800, D: 400 }, ctx({ holdAfter: 20 })), { won: 800 });
  assert.deepEqual(K.holdBand.effect({ lo: 10, hi: 30, U: 800, D: 400 }, ctx({ holdAfter: 31 })), { won: -400 });
  assert.deepEqual(K.pattern.effect({ seq: [1, 1, -1], U: 700, D: 500 }, ctx({ round: 3 })), { won: -500 });
  assert.deepEqual(K.pattern.effect({ seq: [1, 1, -1], U: 700, D: 500 }, ctx({ round: 4 })), { won: 700 });
  assert.deepEqual(K.meanRevert.effect({ B: 10000, U: 600, D: 900 }, ctx({ price: 12000 })), { won: -900 });
  const players = HM.newGame(1).players;
  players[1].shares[0] = 6; players[2].shares[0] = 4;
  assert.deepEqual(K.monopoly.effect({ p: 10, U: 500 }, ctx({ players, holdAfter: 10 })), { pct: -10 });
  assert.deepEqual(K.follow.effect({ X: 3, p: 8, q: 4 }, ctx({ prevDir: [0, 0, 0, 1, 0, 0, 0] })), { pct: 8 });
  assert.deepEqual(K.contrary.effect({ X: 3, p: 8, q: 4 }, ctx({ prevDir: [0, 0, 0, 1, 0, 0, 0] })), { pct: -4 });
  assert.deepEqual(K.buyRace.effect({ X: 1, U: 900, D: 400 }, ctx({ buys: [5, 3, 0, 0, 0, 0, 0] })), { won: 900 });
  assert.deepEqual(K.sellPressure.effect({ U: 900, D: 400 }, ctx({ buys: [1, 0, 0, 0, 0, 0, 0], sells: [2, 0, 0, 0, 0, 0, 0] })), { won: 900 });
  assert.deepEqual(K.volume.effect({ T: 10, p: 6, q: 3 }, ctx({ buys: [4, 0, 0, 0, 0, 0, 0], sells: [6, 0, 0, 0, 0, 0, 0] })), { pct: 6 });
  assert.deepEqual(K.mood.effect({ p: 6, q: 3 }, ctx({ prevDir: [1, 1, 1, -1, 0, 0, 0], stock: 6 })), { pct: 6 });
  assert.deepEqual(K.leader.effect({ p: 7, q: 5 }, ctx({ players, leaders: [1] })), { pct: -7 });
  assert.deepEqual(K.leader.effect({ p: 7, q: 5 }, ctx({ players, leaders: [3] })), { pct: 5 });
  assert.equal(Object.keys(K).length, 12);
});

test('settle: floor at 100, multiples of 10, prevDir and history', () => {
  const s = HM.newGame(3);
  s.prices[0] = 150;
  s.rules[0] = { kind: 'follow', params: { X: 1, p: 50, q: 50 } };
  HM.settle(s);
  assert.equal(s.prices[0], 100);
  for (const p of s.prices) { assert.equal(p % 10, 0); assert.ok(p >= 100); }
  assert.equal(s.history.length, 2);
  for (let i = 0; i < 7; i++) assert.equal(s.prevDir[i], Math.sign(s.history[1][i] - s.history[0][i]));
});

test('settle uses this round volumes then clears them', () => {
  const s = HM.newGame(4);
  s.rules[2] = { kind: 'holdInverse', params: { D: 200 } };
  HM.buy(s, 0, 2, 3);
  HM.settle(s);
  assert.equal(s.prices[2], 10000 - 600);
  assert.deepEqual(s.lastBuys, [0, 0, 3, 0, 0, 0, 0]);
  assert.deepEqual(s.buys, Array(7).fill(0));
});

test('ruleText stages and stageFor', () => {
  const s = HM.newGame(5);
  for (let i = 0; i < 7; i++) {
    const t0 = HM.ruleText(s, i, 0);
    assert.ok(!/\d/.test(t0), t0);
    assert.ok(t0.includes('▢'));
    const t3 = HM.ruleText(s, i, 3);
    assert.ok(!t3.includes('▢'), t3);
    assert.ok(!t3.includes(' ,'), t3);
  }
  const at = r => { s.round = r; return HM.stageFor(s, 0); };
  assert.equal(at(1), 0); assert.equal(at(5), 0); assert.equal(at(6), 1);
  assert.equal(at(11), 2); assert.equal(at(16), 3); assert.equal(at(20), 3);
});

test('leader rule: any player tied for 1st counts', () => {
  const s = HM.newGame(21);
  s.rules[4] = { kind: 'leader', params: { p: 10, q: 5 } };
  s.players[2].shares[4] = 1; s.players[2].cash -= 10000; // still 100,000 asset, tied 1st with everyone
  HM.settle(s);
  assert.equal(s.prices[4], 9000);
});
