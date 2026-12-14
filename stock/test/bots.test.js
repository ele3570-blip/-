const test = require('node:test');
const assert = require('node:assert/strict');
const HM = require('../engine.js');

test('bot lineup: analyst and hunter replace random and holder', () => {
  const styles = HM.newGame(3).players.slice(1).map(p => p.style).sort();
  assert.deepEqual(styles, ['analyst', 'cautious', 'contrarian', 'detective', 'hunter', 'momentum', 'whale']);
});

test('cost basis follows buys and sells', () => {
  const s = HM.newGame(1);
  HM.buy(s, 0, 2, 2);
  assert.equal(s.players[0].cost[2], 20000);
  HM.sell(s, 0, 2, 1);
  assert.equal(s.players[0].cost[2], 10000);
  HM.sell(s, 0, 2, 1);
  assert.equal(s.players[0].cost[2], 0);
});

test('analyst inference: the true rule stays among candidates, and candidates shrink', () => {
  for (const seed of [2, 9, 17, 23]) {
    const s = HM.newGame(seed);
    const before = HM.COMPANIES.map((_, i) => HM.candidates(s, i).length);
    for (let k = 0; k < 10; k++) HM.endRound(s);
    for (let i = 0; i < 7; i++) {
      const c = HM.candidates(s, i);
      assert.ok(c.some(x => x.kind === s.rules[i].kind && JSON.stringify(x.params) === JSON.stringify(s.rules[i].params)),
        `seed ${seed} stock ${i} ${s.rules[i].kind} ${JSON.stringify(s.rules[i].params)} lost`);
      assert.ok(c.length < before[i] / 10, `seed ${seed} stock ${i}: ${before[i]} → ${c.length}`);
    }
  }
});

test('candidates survive a save/reload identically', () => {
  const s = HM.newGame(31);
  for (let k = 0; k < 6; k++) HM.endRound(s);
  const c = JSON.parse(JSON.stringify(s));
  for (let i = 0; i < 7; i++) assert.deepEqual(HM.candidates(c, i), HM.candidates(s, i));
});

test('stop-loss: a bot sells a stock that fell 15% below its average cost', () => {
  const s = HM.newGame(4);
  const bot = s.players.find(p => p.style === 'momentum');
  bot.shares[1] = 5; bot.cost[1] = 50000; bot.cash -= 50000;
  s.prices[1] = 8000; s.prevDir = Array(7).fill(0); s.prevDir[1] = 1; // momentum would otherwise buy it
  HM.botTurn(s, bot.id);
  assert.equal(bot.shares[1], 0);
});

test('hunter puts its secret on the leading human\'s biggest holding', () => {
  const s = HM.newGame(5);
  for (let k = 0; k < 2; k++) HM.endRound(s);
  const hunter = s.players.find(p => p.style === 'hunter');
  hunter.secretUsed = false;
  s.players[0].cash += 500000; // human clearly 1st
  s.players[0].shares[4] = 30;
  HM.botTurn(s, hunter.id);
  assert.ok(s.pendingSecrets.some(x => x.pid === hunter.id && x.stock === 4));
});
