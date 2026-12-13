const test = require('node:test');
const assert = require('node:assert/strict');
const HM = require('../engine.js');

function playRounds(s, n) { for (let k = 0; k < n; k++) assert.equal(HM.endRound(s).ok, true); }
function noBotSecrets(s) { s.players.forEach(p => { if (!p.human) p.secretUsed = true; }); }

test('game ends after 20 rounds and then rejects actions', () => {
  const s = HM.newGame(11);
  playRounds(s, 19);
  assert.equal(s.over, false);
  assert.equal(s.round, 20);
  playRounds(s, 1);
  assert.equal(s.over, true);
  assert.equal(HM.endRound(s).ok, false);
  assert.equal(HM.buy(s, 0, 0, 1).ok, false);
  assert.equal(HM.useHint(s, 0).ok, false);
  assert.equal(HM.cashHint(s).ok, false);
  assert.equal(HM.useSecret(s, 0, 0).ok, false);
  assert.equal(HM.view(s).over, true);
});

test('secret hides a stock for the next two rounds', () => {
  const s = HM.newGame(12);
  noBotSecrets(s);
  playRounds(s, 1); // round 2
  assert.equal(HM.useSecret(s, 0, 3).ok, true);
  assert.equal(HM.useSecret(s, 0, 4).ok, false);
  assert.equal(HM.view(s).me.secretUsed, true);
  playRounds(s, 1); // round 3
  let v = HM.view(s);
  assert.equal(v.stocks[3].price, null);
  assert.equal(v.stocks[3].lastBuys, null);
  assert.equal(v.stocks[3].hold, null);
  assert.notEqual(v.stocks[2].price, null);
  assert.ok(v.ranking.filter(r => !r.human).every(r => r.asset === null));
  assert.ok(v.ranking.every(r => Number.isInteger(r.rank)));
  assert.equal(v.stocks[3].history[2], null);
  assert.equal(v.stocks[3].history.length, 3);
  playRounds(s, 1); // round 4
  assert.equal(HM.view(s).stocks[3].price, null);
  playRounds(s, 1); // round 5
  v = HM.view(s);
  assert.equal(v.stocks[3].price, s.prices[3]);
  assert.ok(v.ranking.every(r => r.asset !== null));
});

test('holding a hidden stock hides my asset; trading it hides my cash too', () => {
  const s = HM.newGame(13);
  noBotSecrets(s);
  HM.buy(s, 0, 3, 2);
  HM.useSecret(s, 0, 3);
  playRounds(s, 1); // round 2: stock 3 hidden
  let v = HM.view(s);
  assert.equal(v.me.asset, null);
  assert.equal(v.me.cash, s.players[0].cash);
  assert.equal(HM.buy(s, 0, 3, 1).ok, true);
  v = HM.view(s);
  assert.equal(v.me.cash, null);
  assert.equal(v.me.asset, null);
  playRounds(s, 2); // round 4: visible again
  v = HM.view(s);
  assert.equal(v.me.cash, s.players[0].cash);
  assert.equal(v.me.asset, HM.asset(s, 0));
});

test('colliding secrets produce one effect and consume both', () => {
  const s = HM.newGame(14);
  noBotSecrets(s);
  s.players[1].secretUsed = false;
  playRounds(s, 1);
  assert.equal(HM.useSecret(s, 0, 5).ok, true);
  assert.equal(HM.useSecret(s, 1, 5).ok, true);
  s.players[1].style = 'cautious';
  playRounds(s, 1);
  assert.equal(s.secrets.filter(x => x.stock === 5).length, 1);
  assert.ok(s.players[0].secretUsed && s.players[1].secretUsed);
});

test('hints: preview a stage or cash in, limited to 3 and to round 15', () => {
  const s = HM.newGame(15);
  assert.equal(HM.useHint(s, 0).ok, true);
  const v = HM.view(s);
  assert.equal(v.stocks[0].stage, 1);
  assert.equal(v.me.hints, 2);
  assert.equal(HM.cashHint(s).ok, true);
  assert.equal(s.players[0].cash, 110000);
  assert.equal(HM.useHint(s, 1).ok, true);
  assert.equal(HM.useHint(s, 2).ok, false);
  const t = HM.newGame(15);
  playRounds(t, 15); // round 16
  assert.equal(HM.cashHint(t).ok, false);
  const u = HM.newGame(15);
  u.extraStage[0] = 3;
  assert.equal(HM.useHint(u, 0).ok, false);
});

test('serialized state continues identically', () => {
  const s = HM.newGame(7);
  playRounds(s, 5);
  const c = JSON.parse(JSON.stringify(s));
  for (const g of [s, c]) { HM.buy(g, 0, 1, 2); playRounds(g, 15); }
  assert.deepEqual(c, s);
});

test('bots keep valid cash and holdings', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = HM.newGame(seed);
    playRounds(s, 20);
    for (const p of s.players) {
      assert.ok(Number.isInteger(p.cash) && p.cash >= 0, 'cash ' + p.cash);
      for (const q of p.shares) assert.ok(Number.isInteger(q) && q >= 0);
    }
    assert.ok(s.players.slice(1).some(p => p.shares.some(q => q > 0) || p.cash !== 100000), 'bots trade');
  }
});

test('finalReport lists 7 fully revealed rules and a full ranking', () => {
  const s = HM.newGame(8);
  playRounds(s, 20);
  const r = HM.finalReport(s);
  assert.equal(r.rules.length, 7);
  assert.ok(r.rules.every(x => !x.text.includes('▢')));
  assert.equal(r.ranking.length, 8);
});
