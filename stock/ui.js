// 숨은 시세 — 화면
(function () {
  'use strict';
  const SAVE = 'hiddenMarket.save', BEST = 'hiddenMarket.best';
  const $ = id => document.getElementById(id);
  const fmt = v => (v == null ? '?' : v.toLocaleString('ko-KR') + '원');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 가려진 단어: 글자 수만큼의 칸
  const blanks = t => t.replace(/▢+/g, m => `<span class="blank" title="아직 공개되지 않음 (${m.length}글자)">${'<i></i>'.repeat(m.length)}</span>`);
  let s = null;
  let qtyVals = {}, resultShown = false;

  function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function store(key, val) { try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 저장 불가 환경 */ } }
  function save() { if (s && !s.over) store(SAVE, s); }

  // 페이지 안 선택창 (브라우저 기본 prompt/confirm 대신). 고른 버튼 번호, 취소면 null.
  function ask(text, options) {
    return new Promise(resolve => {
      $('askText').textContent = text;
      $('askBtns').innerHTML = options.map((o, k) =>
        `<button data-k="${k}" class="${o.primary ? 'primary' : ''}" ${o.disabled ? 'disabled' : ''}>${esc(o.label)}</button>`).join('') +
        '<button data-k="cancel">취소</button>';
      $('ask').hidden = false;
      $('askBtns').onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        $('ask').hidden = true;
        resolve(b.dataset.k === 'cancel' ? null : Number(b.dataset.k));
      };
    });
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }
  function act(res) { if (!res.ok) toast(res.error); save(); render(); return res.ok; }

  // ---------- 시작 화면 ----------
  function showStart(howOnly) {
    const saved = load(SAVE), best = load(BEST);
    $('continueGame').hidden = howOnly || !saved || saved.over;
    $('newGame').hidden = !!howOnly;
    $('closeHow').hidden = !howOnly;
    $('best').textContent = best ? `최고 기록: ${best.rank}위 · ${fmt(best.asset)} (${best.date})` : '';
    $('start').hidden = false;
  }
  $('newGame').onclick = () => {
    s = HM.newGame((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    s.log.push('1라운드 시작 · 규칙 종류가 공개되었습니다');
    qtyVals = {}; resultShown = false;
    $('start').hidden = true; $('result').hidden = true; save(); render();
  };
  $('continueGame').onclick = () => {
    s = load(SAVE); qtyVals = {}; resultShown = false;
    try { HM.view(s); } catch (e) { store(SAVE, null); toast('저장된 판을 읽을 수 없어 새 게임을 시작합니다'); $('newGame').onclick(); return; }
    $('start').hidden = true; render();
  };
  $('closeHow').onclick = () => { $('start').hidden = true; };
  $('howto').onclick = () => showStart(true);
  $('endRound').onclick = () => { if (s) act(HM.endRound(s)); };

  // ---------- 그리기 ----------
  function render() {
    if (!s) return;
    const v = HM.view(s);
    $('round').textContent = `${v.round} / ${v.rounds}`;
    $('reveal').textContent = v.nextReveal ? `다음 규칙 공개: ${v.nextReveal}라운드` : '규칙 전부 공개됨';
    $('cash').textContent = fmt(v.me.cash);
    $('asset').textContent = fmt(v.me.asset);
    $('hints').textContent = '●'.repeat(v.me.hints) + '○'.repeat(HM.CFG.hintTokens - v.me.hints);
    $('hints').title = v.me.canHint ? '' : '힌트는 15라운드까지';
    $('secret').textContent = v.me.secretUsed ? '시크릿 사용함' : '시크릿 1회 남음';
    $('secret').className = 'stat' + (v.me.secretUsed ? ' muted' : '');
    $('endRound').disabled = v.over;
    $('endRound').textContent = v.round === v.rounds ? '마지막 라운드 마침' : '라운드 마침';

    $('cards').innerHTML = v.stocks.map((st, i) => cardHtml(st, i, v)).join('');
    v.stocks.forEach((st, i) => drawSpark(document.querySelector(`.card[data-i="${i}"] canvas`), st.history));

    $('ranking').innerHTML = v.ranking.map(r =>
      `<tr class="${r.human ? 'me' : ''}"><td>${r.rank}</td><td>${esc(r.name)}</td><td class="num">${fmt(r.asset)}</td></tr>`).join('');
    $('log').innerHTML = v.log.slice().reverse().map(t => `<li>${esc(t)}</li>`).join('');
    if (v.over && !resultShown) { resultShown = true; showResult(); }
  }

  function cardHtml(st, i, v) {
    const h = st.history, n = h.length;
    let chg = '';
    if (!st.hidden && n >= 2 && h[n - 2] != null) {
      const d = h[n - 1] - h[n - 2], p = ((d / h[n - 2]) * 100).toFixed(1);
      chg = d === 0 ? '<span class="chg muted">0</span>' : `<span class="chg ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toLocaleString('ko-KR')} (${p}%)</span>`;
    }
    const maxQ = st.price && v.me.cash != null ? Math.floor(v.me.cash / st.price) : 0;
    const val = x => (x == null ? '?' : x);
    return `<article class="card${st.hidden ? ' is-hidden' : ''}" data-i="${i}">
      <div class="head"><span class="name">${esc(st.name)}</span>
        <span><span class="price">${st.hidden ? '가려짐' : fmt(st.price)}</span>${chg}</span></div>
      <canvas aria-hidden="true"></canvas>
      <div class="stats">
        <div><span class="muted">지난 매수</span><b>${val(st.lastBuys)}</b></div>
        <div><span class="muted">지난 매도</span><b>${val(st.lastSells)}</b></div>
        <div><span class="muted">보유 총량</span><b>${val(st.hold)}</b></div>
        <div><span class="muted">내 보유</span><b>${st.mine}</b></div>
      </div>
      <div class="trade">
        <input class="qty" type="number" min="1" step="1" value="${qtyVals[i] || 1}" inputmode="numeric" aria-label="${esc(st.name)} 수량">
        <button class="max" ${maxQ > 0 ? '' : 'disabled'} data-max="${maxQ}">최대</button>
        <button class="buy" ${v.over ? 'disabled' : ''}>사기</button>
        <button class="sell" ${v.over || st.mine === 0 ? 'disabled' : ''}>팔기</button>
      </div>
      <div class="rule"><div class="badge">숨은 규칙 · 공개 ${st.stage}/3</div>${blanks(esc(st.rule))}</div>
      <textarea class="memo" rows="1" placeholder="내 추측 메모">${esc(st.memo)}</textarea>
      <div class="acts">
        <button class="hint" ${v.me.canHint ? '' : 'disabled'}>힌트 쓰기</button>
        <button class="secret" ${v.over || v.me.secretUsed ? 'disabled' : ''}>시크릿</button>
      </div>
    </article>`;
  }

  function drawSpark(cv, hist) {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const pts = hist.map((y, x) => ({ x, y })).filter(p => p.y != null);
    const all = [HM.CFG.startPrice, ...pts.map(p => p.y)];
    const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1, slots = HM.CFG.rounds;
    const X = x => 4 + (x / slots) * (w - 8), Y = y => h - 4 - ((y - lo) / span) * (h - 8);
    g.strokeStyle = '#e5e7eb'; g.setLineDash([3, 3]); g.beginPath();
    g.moveTo(0, Y(HM.CFG.startPrice)); g.lineTo(w, Y(HM.CFG.startPrice)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.beginPath();
    let prev = null;
    pts.forEach(p => { if (prev && p.x === prev.x + 1) g.lineTo(X(p.x), Y(p.y)); else g.moveTo(X(p.x), Y(p.y)); prev = p; });
    g.stroke();
    const last = pts[pts.length - 1];
    if (last) { g.fillStyle = '#2563eb'; g.beginPath(); g.arc(X(last.x), Y(last.y), 3, 0, Math.PI * 2); g.fill(); }
  }

  // ---------- 카드 입력 ----------
  $('cards').addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn || !s) return;
    const card = btn.closest('.card'), i = Number(card.dataset.i);
    const qty = Number(card.querySelector('.qty').value);
    if (btn.classList.contains('max')) { card.querySelector('.qty').value = qtyVals[i] = btn.dataset.max; return; }
    if (btn.classList.contains('buy')) act(HM.buy(s, 0, i, qty));
    else if (btn.classList.contains('sell')) act(HM.sell(s, 0, i, qty));
    else if (btn.classList.contains('hint')) {
      const full = HM.stageFor(s, i) >= 3;
      ask(`${HM.COMPANIES[i]} — 힌트 토큰 1개를 어떻게 쓸까요? (남은 토큰 ${s.players[0].hints}개)`, [
        { label: full ? '규칙이 이미 전부 공개됨' : '다음 규칙 조각 미리 보기', primary: !full, disabled: full },
        { label: '10,000원으로 바꾸기' },
      ]).then(k => { if (k === 0) act(HM.useHint(s, i)); else if (k === 1) act(HM.cashHint(s)); });
    } else if (btn.classList.contains('secret')) {
      const left = HM.CFG.rounds - s.round;
      const late = left < HM.CFG.secretLen ? `\n\n주의: 남은 라운드가 ${left}개뿐이라 ${left === 0 ? '효과가 없습니다' : '1라운드만 가려집니다'}.` : '';
      ask(`${HM.COMPANIES[i]}에 시크릿을 쓸까요?\n다음 2라운드 동안 이 종목의 가격·매매량·보유량과 다른 사람의 자산이 가려집니다. 한 판에 한 번만 쓸 수 있습니다.${late}`,
        [{ label: '시크릿 쓰기', primary: true }]).then(k => {
        if (k === 0 && act(HM.useSecret(s, 0, i))) toast('시크릿을 걸었습니다. 다음 라운드부터 가려집니다.');
      });
    }
  });
  $('cards').addEventListener('input', e => {
    if (e.target.classList.contains('qty')) { qtyVals[Number(e.target.closest('.card').dataset.i)] = e.target.value; return; }
    if (!e.target.classList.contains('memo') || !s) return;
    s.memo[Number(e.target.closest('.card').dataset.i)] = e.target.value.slice(0, 300);
    save();
  });

  // ---------- 결과 ----------
  function showResult() {
    const r = HM.finalReport(s), me = r.ranking.find(x => x.human);
    const best = load(BEST);
    const isBest = !best || me.rank < best.rank || (me.rank === best.rank && me.asset > best.asset);
    if (isBest) store(BEST, { rank: me.rank, asset: me.asset, date: new Date().toLocaleDateString('ko-KR') });
    store(SAVE, null);
    $('resultBody').innerHTML = `
      <h2>${me.rank === 1 ? '우승!' : me.rank + '위'}</h2>
      <p class="muted">최종 자산 ${fmt(me.asset)}${isBest ? ' · <b>최고 기록</b>' : ''}</p>
      <table>${r.ranking.map(x => `<tr class="${x.human ? 'me' : ''}"><td>${x.rank}</td><td>${esc(x.name)}</td><td class="num">${fmt(x.asset)}</td></tr>`).join('')}</table>
      <h3 style="margin:18px 0 8px;font-size:14px">숨은 규칙과 내 메모</h3>
      ${r.rules.map(x => `<div class="rule-row"><b>${esc(x.name)}</b> ${esc(x.text)}
        <div class="memo-view">내 메모: ${x.memo ? esc(x.memo) : '—'}</div></div>`).join('')}
      <div class="btns"><button class="primary" id="again">새 게임</button><button id="look">판 다시 보기</button></div>`;
    $('result').hidden = false;
    $('again').onclick = () => $('newGame').onclick();
    $('look').onclick = () => { $('result').hidden = true; };
  }

  // 창 크기가 바뀌면 그래프만 다시 그린다(입력 중인 수량·메모를 지우지 않도록).
  window.addEventListener('resize', () => {
    if (!s) return;
    HM.view(s).stocks.forEach((st, i) => drawSpark(document.querySelector(`.card[data-i="${i}"] canvas`), st.history));
  });
  showStart(false);
})();
