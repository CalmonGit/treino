/* ================= SEMANA ROLÁVEL + CALENDÁRIO DO MÊS (tela inicial) =================
   ‹ › ou arrastar para o lado troca de semana/mês. O botão 📅 abre o mês inteiro.
   Tocar num dia com treino abre o treino feito; só com aeróbico, abre o aeróbico. */
const CAL = { week: 0, month: 0, open: false, anim: '' };

function calMaps() {
  const ses = {}, car = {};
  realSessions().forEach(h => { const k = ymd(new Date(h.start)); (ses[k] = ses[k] || []).push(h); });
  DB.all('cardio').forEach(r => { (car[r.date] = car[r.date] || []).push(r); });
  /* previsão: a sequência A→B→C continua de onde parou, nos próximos dias de treino */
  const pred = {}; const seq = ['A', 'B', 'C']; let i = Math.max(0, seq.indexOf(nextInRotation()));
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (ses[ymd(d)]) d.setDate(d.getDate() + 1);
  for (let n = 0; n < 120; n++, d.setDate(d.getDate() + 1)) {
    const p = S.schedule[d.getDay()]; if (!p) continue;
    pred[ymd(d)] = p === 'D' ? 'D' : seq[i++ % 3];
  }
  return { ses, car, pred };
}

/* estado de um dia: feito / faltou / planejado / descanso */
function calDay(d, maps, today) {
  const k = ymd(d); const list = (maps.ses[k] || []).sort((a, b) => a.start - b.start);
  const plan = S.schedule[d.getDay()];
  const past = d < today && !sameDay(d, today);
  const did = list.length > 0;
  return {
    k, list, plan, did, cardio: (maps.car[k] || []).length > 0,
    missed: !did && past && plan && plan !== 'D',
    label: did ? list.map(h => h.workout).join('+') : (!past && plan ? (maps.pred[k] || plan) : ''),
  };
}
function calCell(d, st, today, extra = '') {
  const cls = ['cday-c', st.did ? 'did' : '', st.missed ? 'miss' : '', !st.did && st.plan ? 'plan' : '', st.plan === 'D' && !st.did ? 'optday' : '', sameDay(d, today) ? 'today' : '', extra].join(' ');
  return { cls, act: st.did || st.cardio ? `data-act="calday" data-k="${st.k}"` : '' };
}

function weekStripHTML() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const sow = startOfWeek(today); sow.setDate(sow.getDate() + CAL.week * 7);
  const end = new Date(sow); end.setDate(sow.getDate() + 6);
  const maps = calMaps();
  const fmt = (d, m) => d.toLocaleDateString('pt-BR', m ? { day: 'numeric', month: 'short' } : { day: 'numeric' }).replace('.', '').replace(' de ', ' ');
  const title = CAL.week === 0 ? 'Esta semana' : CAL.week === -1 ? 'Semana passada' : CAL.week === 1 ? 'Próxima semana' : `${fmt(sow, sow.getMonth() !== end.getMonth())} – ${fmt(end, true)}`;
  let cells = '', n = 0, nc = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(sow); d.setDate(sow.getDate() + i);
    const st = calDay(d, maps, today); const c = calCell(d, st, today);
    if (st.did) n++; if (st.cardio) nc++;
    cells += `<div class="day ${c.cls}" ${c.act}><span>${DOW[d.getDay()]} <em>${d.getDate()}</em></span><div class="dot">${st.label || (st.missed ? '·' : '')}</div><i class="cdot ${st.cardio ? 'on' : ''}"></i></div>`;
  }
  const counts = `${n} treino${n === 1 ? '' : 's'} · ${nc} aeróbico${nc === 1 ? '' : 's'}`;
  const range = `${fmt(sow, sow.getMonth() !== end.getMonth())} – ${fmt(end, true)}`;
  const sub = CAL.week > 0 ? range : (Math.abs(CAL.week) <= 1 ? `${range} · ${counts}` : counts);
  return `<div class="wk-head">
      <button class="wk-nav" data-act="calweek" data-d="-1" aria-label="Semana anterior">‹</button>
      <div class="wk-title"><b>${title}</b><small>${sub}</small></div>
      ${CAL.week !== 0 ? '<button class="wk-today" data-act="caltoday">Hoje</button>' : ''}
      <button class="wk-nav" data-act="calweek" data-d="1" aria-label="Próxima semana">›</button>
      <button class="wk-cal ${CAL.open ? 'on' : ''}" data-act="calopen" aria-label="Calendário">📅</button>
    </div>
    <div class="week ${CAL.anim}" data-swipe="week">${cells}</div>
    ${CAL.open ? monthHTML(maps, today) : ''}`;
}

function monthHTML(maps, today) {
  const m0 = new Date(today.getFullYear(), today.getMonth() + CAL.month, 1);
  const first = startOfWeek(m0); const mName = m0.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  let cells = '', n = 0, nc = 0, miss = 0;
  const d = new Date(first);
  for (let i = 0; i < 42; i++) {
    const inM = d.getMonth() === m0.getMonth();
    if (i >= 35 && !inM && d.getDay() === 1) break; // não mostra 6ª linha vazia
    const st = calDay(new Date(d), maps, today); const c = calCell(d, st, today, inM ? '' : 'out');
    if (inM) { if (st.did) n++; if (st.cardio) nc++; if (st.missed) miss++; }
    cells += `<div class="mday ${c.cls}" ${c.act}><span>${d.getDate()}</span><b>${st.label}</b><i class="cdot ${st.cardio ? 'on' : ''}"></i></div>`;
    d.setDate(d.getDate() + 1);
  }
  return `<div class="cal panel ${CAL.anim}" data-swipe="month">
      <div class="cal-head"><button class="wk-nav" data-act="calmonth" data-d="-1" aria-label="Mês anterior">‹</button><b>${mName}</b><button class="wk-nav" data-act="calmonth" data-d="1" aria-label="Próximo mês">›</button></div>
      <div class="cal-grid cal-dow">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-sum"><span><i class="lg did"></i>${n} treino${n === 1 ? '' : 's'}</span><span><i class="lg cd"></i>${nc} aeróbico${nc === 1 ? '' : 's'}</span><span><i class="lg miss"></i>${miss} falta${miss === 1 ? '' : 's'}</span><span><i class="lg plan"></i>planejado</span></div>
      <p class="note">Toque num dia com treino para ver o que foi feito. Arraste para o lado para trocar o mês.</p>
    </div>`;
}

function calGo(kind, d) {
  CAL[kind] += d; CAL.anim = d < 0 ? 'slide-r' : 'slide-l';
  render(); CAL.anim = '';
}
ACTIONS.calweek = t => calGo('week', +t.dataset.d);
ACTIONS.calmonth = t => calGo('month', +t.dataset.d);
ACTIONS.caltoday = () => { CAL.week = 0; CAL.month = 0; render(); };
ACTIONS.calopen = () => {
  CAL.open = !CAL.open;
  if (CAL.open) { // abre no mês da semana que está à mostra
    const t = new Date(); const s = startOfWeek(t); s.setDate(s.getDate() + CAL.week * 7);
    CAL.month = (s.getFullYear() - t.getFullYear()) * 12 + s.getMonth() - t.getMonth();
  }
  render();
};
ACTIONS.calday = t => {
  const k = t.dataset.k; const maps = calMaps();
  const ses = (maps.ses[k] || []).sort((a, b) => a.start - b.start);
  if (ses.length === 1) return go({ name: 'session', id: ses[0].id, from: 'home' });
  if (ses.length > 1) {
    return openSheet(`<h2>${new Date(parseYmd(k)).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      ${ses.map(h => `<button class="opt" data-act="calses" data-id="${h.id}">${PROGRAM[h.workout]?.title || h.workout} · ${new Date(h.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</button>`).join('')}`);
  }
  if ((maps.car[k] || []).length) ACTIONS.cedit({ dataset: { date: k } });
};
ACTIONS.calses = t => { closeSheet(); go({ name: 'session', id: t.dataset.id, from: 'home' }); };

/* arrastar para o lado */
(() => {
  let x0 = null, y0 = 0, el = null;
  document.addEventListener('touchstart', e => { el = e.target.closest('[data-swipe]'); if (!el) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (x0 === null || !el) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; const kind = el.dataset.swipe; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) calGo(kind, dx < 0 ? 1 : -1);
  }, { passive: true });
})();
