// 밸런스 확인: node stock/sim.js [판 수]
// 사람 자리에 세 가지 전략을 넣어 평균 순위와 최종 가격 분포를 본다.
const HM = require('./engine.js');
const GAMES = Number(process.argv[2]) || 200;
const N = HM.COMPANIES.length;

const strategies = {
  idle: () => {},
  random: s => {
    const i = Math.floor(HM.rand(s) * N);
    if (HM.rand(s) < 0.5) HM.buy(s, 0, i, Math.floor((s.players[0].cash * 0.2) / s.prices[i]));
    else HM.sell(s, 0, i, s.players[0].shares[i]);
  },
  // 규칙을 다 아는 사람: 지금 상태로 정산하면 오를 종목에 몰고, 내릴 종목은 판다.
  oracle: s => {
    const me = s.players[0];
    let next = HM.priceChanges(s);
    for (let i = 0; i < N; i++) if (next[i] <= s.prices[i] && me.shares[i] > 0) HM.sell(s, 0, i, me.shares[i]);
    next = HM.priceChanges(s);
    const gain = next.map((v, i) => v / s.prices[i] - 1);
    const best = gain.indexOf(Math.max(...gain));
    if (gain[best] > 0) HM.buy(s, 0, best, Math.floor(me.cash / s.prices[best]));
  },
};

const finals = [];
for (const [name, play] of Object.entries(strategies)) {
  let rankSum = 0, wins = 0;
  for (let g = 1; g <= GAMES; g++) {
    const s = HM.newGame(g * 7919);
    while (!s.over) { play(s); HM.endRound(s); }
    const r = HM.ranking(s).find(x => x.pid === 0);
    rankSum += r.rank; if (r.rank === 1) wins++;
    if (name === 'idle') finals.push(...s.prices);
  }
  console.log(`${name.padEnd(7)} 평균 순위 ${(rankSum / GAMES).toFixed(2)} / 8, 1위 ${((wins / GAMES) * 100).toFixed(0)}%`);
}
finals.sort((a, b) => a - b);
const q = f => finals[Math.floor(f * (finals.length - 1))];
console.log(`최종 가격: 10% ${q(0.1)}  중앙값 ${q(0.5)}  90% ${q(0.9)}  최저가(100원) 비율 ${((finals.filter(v => v === 100).length / finals.length) * 100).toFixed(0)}%`);
