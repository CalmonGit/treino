'use strict';
/* =====================================================================
   Abas: Progresso, Corpo, Aeróbico + gráficos + barra de abas.
   Tudo lê do banco (db.js).
   ===================================================================== */

const STATUS = {
  up: { lbl: 'Progredindo', ico: '↑', c: '#3fb56b' },
  flat: { lbl: 'Estável', ico: '→', c: '#8b95a3' },
  stuck: { lbl: 'Estagnado', ico: '⏸', c: '#f2c14e' },
  down: { lbl: 'Caiu', ico: '↓', c: '#f0714f' },
  new: { lbl: 'Poucos dados', ico: '•', c: '#4c8dff' },
};
const CARDIO_TYPES = [['corrida', 'Corrida', '🏃'], ['natacao', 'Natação', '🏊'], ['bicicleta', 'Bicicleta', '🚴'], ['outro', 'Outro', '➕']];
const CARDIO_DAYS = [1, 3, 5]; // seg, qua, sex
const ymd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const fmtKg = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
const fmtD = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/* ---------------- barra de abas ---------------- */
function renderTabs() {
  let nav = $('#tabs');
  if (!nav) { nav = document.createElement('nav'); nav.id = 'tabs'; nav.className = 'tabs'; document.body.appendChild(nav); }
  const hide = ['workout', 'session'].includes(view.name);
  nav.classList.toggle('hidden', hide);
  const cur = { home: 'home', history: 'home', progress: 'progress', exprog: 'progress', body: 'body', cardio: 'cardio', nutri: 'nutri', food: 'nutri' }[view.name];
  nav.innerHTML = [['home', '🏋️', 'Treinos'], ['progress', '📊', 'Painel'], ['body', '⚖️', 'Corpo'], ['cardio', '🏃', 'Aeróbico'], ['food', '🍽️', 'Dieta']]
    .map(([v, i, l]) => `<button class="${(cur === v || (v === 'food' && cur === 'nutri')) ? 'on' : ''}" data-act="tab" data-v="${v}"><span>${i}</span>${l}</button>`).join('');
}
ACTIONS.tab = t => go({ name: t.dataset.v });

/* ---------------- análise por exercício ---------------- */
function bodyWeightAt(t) {
  const rows = DB.all('body').filter(r => r.weight && parseYmd(r.date) <= t + 86400e3).sort((a, b) => a.date < b.date ? -1 : 1);
  return rows.length ? rows[rows.length - 1].weight : null;
}
function metricInfo(ex) {
  const u = EXERCISES[ex].unit;
  if (u === 'bw') return { name: 'Melhor série (reps)', unit: 'reps', short: 'reps' };
  if (u === 'add') return { name: 'Força estimada (corpo + extra)', unit: 'kg', short: 'kg' };
  return { name: 'Força estimada (1RM)', unit: 'kg', short: 'kg' };
}
function exerciseSeries(ex) {
  const rows = DB.where('sets', r => r.exercise === ex);
  const by = {};
  rows.forEach(r => { (by[r.sessionId] = by[r.sessionId] || { date: r.date, workout: r.workout, baseline: !!r.baseline, sets: [] }).sets.push(r); });
  const u = EXERCISES[ex].unit; const [, hi] = repRange(ex);
  return Object.values(by).sort((a, b) => a.date - b.date).map(s => {
    s.sets.sort((a, b) => a.set - b.set);
    let metric;
    if (u === 'bw') metric = Math.max(...s.sets.map(x => x.reps || 0));
    else if (u === 'add') { const bw = bodyWeightAt(s.date) || 75; metric = Math.max(...s.sets.map(x => e1rm(bw + (x.kg || 0), x.reps))); }
    else metric = Math.max(...s.sets.map(x => x.e1rm || e1rm(x.kg, x.reps)));
    const top = s.sets.reduce((b, x) => (e1rm(x.kg || 1, x.reps) > e1rm(b.kg || 1, b.reps) ? x : b), s.sets[0]);
    s.metric = Math.round(metric * 10) / 10;
    s.top = top;
    s.vol = s.sets.reduce((a, x) => a + (x.kg || 0) * (x.reps || 0), 0);
    s.reps = s.sets.reduce((a, x) => a + (x.reps || 0), 0);
    s.allTop = s.sets.every(x => (x.reps || 0) >= hi);
    return s;
  });
}
function analyze(ex) {
  const ser = exerciseSeries(ex); const n = ser.length;
  const out = { ex, ser, n, status: 'new', stall: 0, ready: false, change: null, last: ser[n - 1] };
  if (!n) return out;
  out.ready = ser[n - 1].allTop;
  out.change = n > 1 && ser[0].metric ? (ser[n - 1].metric - ser[0].metric) / ser[0].metric : null;
  if (n < 2) return out;
  const last = ser[n - 1].metric;
  const bestPrev = Math.max(...ser.slice(0, n - 1).map(s => s.metric));
  let stall = 0;
  for (let i = n - 1; i >= 1; i--) { if (ser[i].metric > Math.max(...ser.slice(0, i).map(s => s.metric))) break; stall++; }
  out.stall = stall;
  if (last > bestPrev * 1.005) out.status = 'up';
  else if (last < ser[n - 2].metric * 0.97) out.status = 'down';
  else if (stall >= 3) out.status = 'stuck';
  else out.status = 'flat';
  return out;
}
function advice(a) {
  const [lo, hi] = repRange(a.ex); const t = [];
  if (a.ready) t.push(`Todas as séries chegaram em ${hi}+ reps: <b>aumente a carga</b> (~2,5–5%) e volte a trabalhar a partir de ${lo} reps.`);
  if (a.status === 'up') t.push('Está evoluindo. Mantenha a técnica e continue somando reps até o topo da faixa antes de subir carga.');
  if (a.status === 'flat') t.push('Oscilação normal. Na próxima, tente <b>1 repetição a mais</b> em pelo menos uma série com a mesma carga.');
  if (a.status === 'stuck') t.push(`Sem recorde há <b>${a.stall} treinos</b>. Opções: 1) reduzir ~10% da carga e reconstruir as reps; 2) cumprir o descanso completo; 3) trocar por uma variação por 4–6 semanas; 4) revisar sono, proteína e dor/desconforto.`);
  if (a.status === 'down') t.push('Caiu em relação ao último treino. Pode ser um dia ruim: repita a mesma carga. Se cair duas vezes seguidas, reduza o volume naquela semana.');
  if (a.status === 'new') t.push('Ainda há poucos registros. Depois de 2–3 treinos a análise começa a aparecer.');
  return t;
}
function statusChip(st) { const s = STATUS[st]; return `<span class="st" style="--c:${s.c}">${s.ico} ${s.lbl}</span>`; }

/* ---------------- gráficos (SVG) ---------------- */
let chartSeq = 0;
function niceTicks(min, max, n = 3) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min; const step0 = span / n; const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks };
}
function lineChart(pts, { unit = '', h = 170, fmt = v => fmtKg(v) } = {}) {
  if (!pts.length) return `<div class="chart empty-chart">Sem dados ainda</div>`;
  const W = 340, H = h, L = 36, R = 14, T = 16, B = 24;
  const ys = pts.map(p => p.y); const { lo, hi, ticks } = niceTicks(Math.min(...ys), Math.max(...ys));
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const X = t => pts.length === 1 ? (L + W - R) / 2 : L + (t - t0) / (t1 - t0 || 1) * (W - L - R);
  const Y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B);
  const id = 'c' + (++chartSeq);
  let g = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 6}" y="${Y(v) + 4}" class="yl">${fmt(v)}</text>`).join('');
  g += `<text x="${L}" y="${H - 6}" class="xl" text-anchor="start">${fmtD(t0)}</text>`;
  if (pts.length > 1) g += `<text x="${W - R}" y="${H - 6}" class="xl" text-anchor="end">${fmtD(t1)}</text>`;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  const dots = pts.map(p => `<circle cx="${X(p.t)}" cy="${Y(p.y)}" r="4" class="${p.base ? 'pt base' : 'pt'}"/>`).join('');
  const hits = pts.map((p, i) => `<circle cx="${X(p.t)}" cy="${Y(p.y)}" r="15" class="hit" data-tip="${esc(p.tip || `${fmtD(p.t)} · ${fmt(p.y)} ${unit}`)}" data-x="${X(p.t) / W * 100}" data-y="${Y(p.y) / H * 100}"/>`).join('');
  const lx = X(last.t), ly = Y(last.y);
  const lab = `<text x="${Math.min(lx, W - R - 2)}" y="${ly - 9}" class="vl" text-anchor="${lx > W - 60 ? 'end' : 'middle'}">${fmt(last.y)}</text>`;
  return `<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${H}" role="img">${g}<path d="${d}" class="ln"/>${dots}${lab}${hits}</svg><div class="ctip hidden"></div></div>`;
}
function barChart(bars, { h = 150, unit = '', goal = null, goalLabel = 'meta' } = {}) {
  const W = 340, H = h, L = 30, R = 8, T = 16, B = 22;
  const max = Math.max(goal || 0, ...bars.map(b => b.y), 1);
  const { hi, ticks } = niceTicks(0, max, 3);
  const Y = v => T + (hi - v) / (hi || 1) * (H - T - B);
  const bw = (W - L - R) / bars.length; const w = Math.min(26, bw - 6);
  let g = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 5}" y="${Y(v) + 4}" class="yl">${v}</text>`).join('');
  if (goal) g += `<line x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}" class="goal"/><text x="${W - R}" y="${Y(goal) - 4}" class="xl" text-anchor="end">${goalLabel} ${goal}</text>`;
  const marks = bars.map((b, i) => {
    const x = L + i * bw + (bw - w) / 2, y = Y(b.y), y0 = Y(0), r = Math.min(4, (y0 - y) / 2);
    const path = b.y > 0 ? `<path d="M${x},${y0} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y0} Z" class="bar ${b.cur ? 'cur' : ''}"/>` : '';
    return `${path}<text x="${x + w / 2}" y="${H - 6}" class="xl">${b.label}</text><rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" class="hit" data-tip="${esc(b.tip || `${b.y} ${unit}`)}" data-x="${(x + w / 2) / W * 100}" data-y="${y / H * 100}"/>`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}${marks}</svg><div class="ctip hidden"></div></div>`;
}
function sparkline(vals) {
  if (vals.length < 2) return '<svg class="spark" viewBox="0 0 60 22"></svg>';
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${(i / (vals.length - 1) * 56 + 2).toFixed(1)},${(20 - (v - mn) / (mx - mn || 1) * 18).toFixed(1)}`).join('');
  return `<svg class="spark" viewBox="0 0 60 22"><path d="${d}"/></svg>`;
}
// toque no ponto/barra mostra o valor
document.addEventListener('click', e => {
  const h = e.target.closest('.chart .hit');
  document.querySelectorAll('.chart .ctip').forEach(t => { if (!h || !h.closest('.chart').contains(t)) t.classList.add('hidden'); });
  if (!h) return;
  const tip = h.closest('.chart').querySelector('.ctip');
  tip.textContent = h.dataset.tip; tip.classList.remove('hidden');
  tip.style.left = Math.min(Math.max(+h.dataset.x, 18), 82) + '%'; tip.style.top = h.dataset.y + '%';
});

/* ---------------- semanas ---------------- */
function weeksBack(n) { const s = startOfWeek(); const out = []; for (let i = n - 1; i >= 0; i--) { const a = new Date(s); a.setDate(s.getDate() - 7 * i); const b = new Date(a); b.setDate(a.getDate() + 7); out.push({ a: a.getTime(), b: b.getTime(), label: fmtD(a), cur: i === 0 }); } return out; }

/* ---------------- ABA PROGRESSO ---------------- */
let progFilter = 'all';
function progressListHTML() {
  const ids = progFilter === 'all' ? [...new Set(Object.keys(PROGRAM).flatMap(exercisesOf))] : exercisesOf(progFilter);
  const list = ids.map(analyze);
  const cnt = k => list.filter(a => a.status === k).length;
  const attention = list.filter(a => a.status === 'stuck' || a.status === 'down');
  const ready = list.filter(a => a.ready);
  const row = a => {
    const st = a.status; const L = a.last; const info = metricInfo(a.ex);
    const top = L ? (isBW(a.ex) ? `${L.top.reps} reps` : `${fmtN(L.top.kg)} kg × ${L.top.reps}`) : '–';
    const ch = a.change == null ? '' : `<span class="chg ${a.change >= 0 ? 'pos' : 'neg'}">${a.change >= 0 ? '+' : ''}${Math.round(a.change * 100)}%</span>`;
    return `<button class="prow" data-act="exprog" data-id="${a.ex}"><div class="pinfo"><b>${EXERCISES[a.ex].name}</b><span>${top} · ${a.n} registro${a.n === 1 ? '' : 's'}${a.ready ? ' · <em>subir carga</em>' : ''}</span></div>${sparkline(a.ser.map(s => s.metric))}<div class="pright">${statusChip(st)}${ch}</div></button>`;
  };
  return `
    <div class="sec">Evolução por exercício</div>
    <div class="tiles">
      ${['up', 'flat', 'stuck', 'down'].map(k => `<div class="tile" style="--c:${STATUS[k].c}"><b>${cnt(k)}</b><span>${STATUS[k].ico} ${STATUS[k].lbl}</span></div>`).join('')}
    </div>
    <div class="chips">${['all', 'A', 'B', 'C', 'D'].map(f => `<button class="${progFilter === f ? 'on' : ''}" data-act="pfilter" data-f="${f}">${f === 'all' ? 'Todos' : 'Treino ' + f}</button>`).join('')}</div>
    ${attention.length ? `<div class="sec">Precisa de atenção</div><div class="plist">${attention.map(row).join('')}</div>` : ''}
    ${ready.length ? `<div class="sec">Pronto para subir carga</div><div class="plist">${ready.map(row).join('')}</div>` : ''}
    <div class="sec">Todos os exercícios</div><div class="plist">${list.map(row).join('')}</div>
    <p class="foot">“Força estimada” = carga × (1 + reps/30). Juntar carga e repetições num número só permite comparar treinos mesmo quando você muda a carga. O primeiro ponto de cada exercício (cinza) são as cargas das gravações de dez/2026.</p>`;
}
ACTIONS.pfilter = t => { progFilter = t.dataset.f; render(); };
ACTIONS.exprog = t => go({ name: 'exprog', id: t.dataset.id });

function renderExProgress(ex) {
  const a = analyze(ex); const E = EXERCISES[ex]; const info = metricInfo(ex);
  const ser = a.ser; const best = ser.length ? Math.max(...ser.map(s => s.metric)) : 0;
  const pts = ser.map(s => ({ t: s.date, y: s.metric, base: s.baseline, tip: `${s.baseline ? 'Base' : fmtD(s.date)} · ${fmtKg(s.metric)} ${info.short} · melhor: ${isBW(ex) ? s.top.reps + ' reps' : fmtN(s.top.kg) + '×' + s.top.reps}` }));
  const vol = ser.map(s => ({ t: s.date, y: isBW(ex) ? s.reps : Math.round(s.vol), base: s.baseline }));
  const workouts = [...new Set(ser.map(s => s.workout))].join(', ');
  app.innerHTML = `
    <div class="top"><div class="toprow"><button class="back" data-act="tab" data-v="progress">←</button><div class="ttl"><small>${E.en}</small><h1>${E.name}</h1></div><button class="icon-btn" data-act="ex" data-id="${ex}">▶</button></div></div>
    <div class="tiles">
      <div class="tile"><b>${a.last ? fmtKg(a.last.metric) : '–'}</b><span>atual (${info.short})</span></div>
      <div class="tile"><b>${fmtKg(best)}</b><span>recorde</span></div>
      <div class="tile"><b class="${a.change >= 0 ? 'pos' : 'neg'}">${a.change == null ? '–' : (a.change >= 0 ? '+' : '') + Math.round(a.change * 100) + '%'}</b><span>desde o início</span></div>
      <div class="tile"><b>${a.n}</b><span>registros</span></div>
    </div>
    <div class="panel adv"><div style="margin-bottom:6px">${statusChip(a.status)} ${a.ready ? '<span class="st" style="--c:#3fb56b">⬆ Subir carga</span>' : ''}</div>${advice(a).map(x => `<p>${x}</p>`).join('')}</div>
    <div class="sec">${info.name}</div><div class="panel">${lineChart(pts, { unit: info.short })}</div>
    <div class="sec">${isBW(ex) ? 'Repetições totais por treino' : 'Volume por treino (kg × reps)'}</div><div class="panel">${lineChart(vol, { unit: isBW(ex) ? 'reps' : 'kg', fmt: v => Math.round(v).toLocaleString('pt-BR') })}</div>
    <div class="sec">Registros ${workouts ? '· treino ' + workouts : ''}</div>
    ${[...ser].reverse().map(s => `<div class="hex"><b>${s.baseline ? 'Base (gravação)' : new Date(s.date).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })}</b> <span style="color:var(--mut);font-size:13px">· Treino ${s.workout} · ${fmtKg(s.metric)} ${info.short}</span><div>${s.sets.map(x => isBW(ex) ? `${x.reps}` : `${fmtN(x.kg)}×${x.reps}`).join(' · ')}</div></div>`).join('')}
    <p class="foot">Faixa alvo: ${repsLabel(ex)}.</p>`;
}

/* ---------------- ABA CORPO ---------------- */
function renderBody() {
  const rows = [...DB.all('body')].sort((a, b) => a.date < b.date ? -1 : 1);
  const w = rows.filter(r => r.weight), f = rows.filter(r => r.bf);
  const lastW = w[w.length - 1], lastF = f[f.length - 1];
  const delta = (arr, key, days) => {
    if (arr.length < 2) return null; const last = arr[arr.length - 1];
    let ref = arr[0];
    if (days) { const lim = parseYmd(last.date) - days * 86400e3; ref = [...arr].reverse().find(r => parseYmd(r.date) <= lim) || arr[0]; }
    return ref === last ? null : last[key] - ref[key];
  };
  const dtxt = (v, u) => v == null ? '' : `<span class="chg ${v <= 0 ? 'pos' : 'neg'}">${v > 0 ? '+' : ''}${fmtKg(v)}${u}</span>`;
  const comp = rows.filter(r => r.weight && r.bf).map(r => ({ t: parseYmd(r.date), fat: r.weight * r.bf / 100, lean: r.weight * (1 - r.bf / 100) }));
  const lc = comp[comp.length - 1];
  const leanD = comp.length > 1 ? lc.lean - comp[0].lean : null;
  app.innerHTML = `
    <div class="home-h"><div><small>peso e composição corporal</small><h1>Corpo</h1></div></div>
    <div class="panel form">
      <div class="frow"><label>Data<input type="date" id="b-date" class="field" value="${ymd(Date.now())}"></label></div>
      <div class="frow two"><label>Peso (kg)<input id="b-w" class="field" inputmode="decimal" placeholder="${lastW ? fmtN(lastW.weight) : 'ex. 80,5'}"></label>
      <label>% Gordura<input id="b-f" class="field" inputmode="decimal" placeholder="${lastF ? fmtN(lastF.bf) : 'ex. 18'}"></label></div>
      <label>Observação<input id="b-n" class="field" placeholder="ex. balança da academia, em jejum"></label>
      <button class="go" id="b-save">Salvar medida</button>
    </div>
    <div class="tiles">
      <div class="tile"><b>${lastW ? fmtKg(lastW.weight) : '–'}</b><span>peso (kg) ${dtxt(delta(w, 'weight', 30), '')}</span></div>
      <div class="tile"><b>${lastF ? fmtKg(lastF.bf) + '%' : '–'}</b><span>gordura ${dtxt(delta(f, 'bf', 30), '')}</span></div>
      <div class="tile"><b>${lc ? fmtKg(lc.fat) : '–'}</b><span>massa gorda (kg)</span></div>
      <div class="tile"><b>${lc ? fmtKg(lc.lean) : '–'}</b><span>massa magra ${leanD == null ? '' : `<span class="chg ${leanD >= 0 ? 'pos' : 'neg'}">${leanD > 0 ? '+' : ''}${fmtKg(leanD)}</span>`}</span></div>
    </div>
    ${w.length > 1 ? `<p class="foot" style="margin-top:0">Desde o início (${fmtD(parseYmd(w[0].date))}): peso ${dtxt(delta(w, 'weight'), ' kg')} ${f.length > 1 ? '· gordura ' + dtxt(delta(f, 'bf'), ' p.p.') : ''}. Setas entre parênteses nos cartões = últimos 30 dias.</p>` : ''}
    <div class="sec">Peso (kg)</div><div class="panel">${lineChart(w.map(r => ({ t: parseYmd(r.date), y: r.weight })), { unit: 'kg' })}</div>
    <div class="sec">% de gordura</div><div class="panel">${lineChart(f.map(r => ({ t: parseYmd(r.date), y: r.bf })), { unit: '%' })}</div>
    <div class="sec">Massa magra (kg)</div><div class="panel">${lineChart(comp.map(c => ({ t: c.t, y: Math.round(c.lean * 10) / 10 })), { unit: 'kg' })}</div>
    <div class="sec">Registros</div>
    ${rows.length ? [...rows].reverse().map(r => `<button class="hitem" data-act="bedit" data-id="${r.id}"><b>${new Date(parseYmd(r.date)).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</b><span>${r.weight ? fmtKg(r.weight) + ' kg' : ''}${r.weight && r.bf ? ' · ' : ''}${r.bf ? fmtKg(r.bf) + '% gordura' : ''}${r.note ? ' · ' + esc(r.note) : ''}</span></button>`).join('') : '<div class="empty">Nenhuma medida ainda.</div>'}
    <p class="foot">Dica: pese sempre nas mesmas condições (manhã, em jejum, depois do banheiro) e use o mesmo método para o % de gordura, assim a tendência é confiável.</p>`;
  $('#b-save').onclick = () => {
    const date = $('#b-date').value; const wt = parseFloat($('#b-w').value.replace(',', '.')); const bf = parseFloat($('#b-f').value.replace(',', '.'));
    if (!date || (isNaN(wt) && isNaN(bf))) { toast('Preencha o peso e/ou o % de gordura'); return; }
    const ex = DB.all('body').find(r => r.date === date);
    const row = { date, weight: isNaN(wt) ? (ex ? ex.weight : null) : wt, bf: isNaN(bf) ? (ex ? ex.bf : null) : bf, note: $('#b-n').value || (ex ? ex.note : '') };
    if (ex) DB.update('body', ex.id, row); else DB.insert('body', row);
    DB.flush(); toast('Medida salva'); render();
  };
}
ACTIONS.bedit = t => {
  const r = DB.get('body', t.dataset.id); if (!r) return;
  openSheet(`<h2>Medida de ${new Date(parseYmd(r.date)).toLocaleDateString('pt-BR')}</h2>
    <div class="frow two"><label>Peso (kg)<input id="e-w" class="field" inputmode="decimal" value="${r.weight ?? ''}"></label><label>% Gordura<input id="e-f" class="field" inputmode="decimal" value="${r.bf ?? ''}"></label></div>
    <label>Observação<input id="e-n" class="field" value="${esc(r.note || '')}"></label>
    <button class="go" id="e-save">Salvar</button><button class="discard" id="e-del">Apagar medida</button>`);
  $('#e-save').onclick = () => { const n = v => { const x = parseFloat(v.replace(',', '.')); return isNaN(x) ? null : x; }; DB.update('body', r.id, { weight: n($('#e-w').value), bf: n($('#e-f').value), note: $('#e-n').value }); DB.flush(); closeSheet(); render(); };
  $('#e-del').onclick = () => { if (confirm('Apagar esta medida?')) { DB.remove('body', x => x.id === r.id); DB.flush(); closeSheet(); render(); } };
};

/* ---------------- ABA AERÓBICO ---------------- */
const fmtKm = v => (Math.round(v * 100) / 100).toLocaleString('pt-BR');
function cardioOn(date) { return DB.all('cardio').filter(r => r.date === date); }
function cardioSummary(r) {
  const names = (r.types || []).map(k => k === 'outro' ? (r.other || 'Outro') : CARDIO_TYPES.find(t => t[0] === k)?.[1]).filter(Boolean);
  const km = +r.km || 0; const pace = km && r.minutes ? r.minutes / km : 0;
  return `${r.minutes || 0} min${km ? ' · ' + fmtKm(km) + ' km' + (pace >= 2.5 && pace <= 15 ? ` (${Math.floor(Math.round(pace * 60) / 60)}:${String(Math.round(pace * 60) % 60).padStart(2, '0')}/km)` : '') : ''}${names.length ? ' · ' + names.join(', ') : ''}`;
}
function renderCardio() {
  const sow = startOfWeek(); const today = ymd(Date.now());
  const dayCard = dow => {
    const d = new Date(sow); d.setDate(sow.getDate() + ((dow + 6) % 7)); const key = ymd(d);
    const recs = cardioOn(key); const done = recs.length > 0;
    const past = key < today, isToday = key === today;
    const state = done ? 'done' : past ? 'miss' : isToday ? 'today' : '';
    return `<button class="cday ${state}" data-act="cedit" data-date="${key}"><span class="cd-dow">${DOW[dow]} ${d.getDate()}</span><span class="cd-box">${done ? '✓' : past ? '✕' : ''}</span><span class="cd-txt">${done ? recs.map(cardioSummary).join('<br>') : past ? 'não registrado' : isToday ? 'hoje · registrar' : 'pendente'}</span></button>`;
  };
  const all = DB.all('cardio');
  const weeks = weeksBack(8).map(w => { const m = all.filter(r => { const t = parseYmd(r.date); return t >= w.a && t < w.b; }).reduce((a, r) => a + (+r.minutes || 0), 0); return { label: w.label, y: m, cur: w.cur, tip: `Semana de ${w.label}: ${m} min` }; });
  const thisWeek = all.filter(r => { const t = parseYmd(r.date); return t >= sow.getTime(); });
  const weekMin = thisWeek.reduce((a, r) => a + (+r.minutes || 0), 0);
  const weekDays = new Set(thisWeek.map(r => r.date)).size;
  const last30 = all.filter(r => parseYmd(r.date) >= Date.now() - 30 * 86400e3);
  const byType = CARDIO_TYPES.map(([k, l, i]) => ({ l, i, m: last30.filter(r => (r.types || []).includes(k)).reduce((a, r) => a + (+r.minutes || 0) / Math.max(1, (r.types || []).length), 0) })).filter(x => x.m > 0);
  const maxT = Math.max(1, ...byType.map(x => x.m));
  app.innerHTML = `
    <div class="home-h"><div><small>segunda, quarta e sexta</small><h1>Aeróbico</h1></div></div>
    <div class="sec">Esta semana</div>
    <div class="cdays">${CARDIO_DAYS.map(dayCard).join('')}</div>
    <div class="tiles three">
      <div class="tile"><b>${weekDays}/3</b><span>dias feitos</span></div>
      <div class="tile"><b>${weekMin}</b><span>min na semana</span></div>
      <div class="tile"><b>${fmtKm(thisWeek.reduce((a, r) => a + (+r.km || 0), 0))}</b><span>km na semana</span></div>
    </div>
    <button class="wide-out" data-act="cedit" data-date="">＋ Registrar em outro dia</button>
    <div class="sec">Minutos por semana</div><div class="panel">${barChart(weeks, { unit: 'min' })}</div>
    ${byType.length ? `<div class="sec">Por tipo · últimos 30 dias</div><div class="panel">${byType.map(x => `<div class="tbar"><span>${x.i} ${x.l}</span><div><i style="width:${x.m / maxT * 100}%"></i></div><b>${Math.round(x.m)} min</b></div>`).join('')}</div>` : ''}
    <div class="sec">Registros</div>
    ${all.length ? [...all].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 40).map(r => `<button class="hitem" data-act="cedit" data-date="${r.date}" data-id="${r.id}"><b>${new Date(parseYmd(r.date)).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</b><span>${cardioSummary(r)}${r.note ? ' · ' + esc(r.note) : ''}</span></button>`).join('') : '<div class="empty">Nenhum aeróbico registrado ainda.</div>'}`;
}
ACTIONS.cedit = t => {
  const date = t.dataset.date; const r = t.dataset.id ? DB.get('cardio', t.dataset.id) : (date ? cardioOn(date)[0] : null);
  const types = r ? r.types || [] : [];
  openSheet(`<h2>Aeróbico</h2><div class="en">${date ? new Date(parseYmd(date)).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Escolha o dia'}</div>
    ${date ? '' : `<label>Data<input type="date" id="c-date" class="field" value="${ymd(Date.now())}"></label>`}
    <label>Tempo (minutos)<input id="c-min" class="field" inputmode="numeric" value="${r ? r.minutes : ''}" placeholder="ex. 30"></label>
    <div class="quick">${[15, 20, 30, 40, 45, 60].map(m => `<button data-m="${m}">${m}</button>`).join('')}</div>
    <label>Distância (km) · opcional<input id="c-km" class="field" inputmode="decimal" value="${r && r.km ? String(r.km).replace('.', ',') : ''}" placeholder="ex. 5,2"></label>
    <div class="quick km">${[2, 3, 5, 8, 10].map(k => `<button data-k="${k}">${k} km</button>`).join('')}</div>
    <h3>Tipo</h3>
    <div class="checks">${CARDIO_TYPES.map(([k, l, i]) => `<label class="ck"><input type="checkbox" value="${k}" ${types.includes(k) ? 'checked' : ''}><span>${i} ${l}</span></label>`).join('')}</div>
    <input id="c-other" class="field ${types.includes('outro') ? '' : 'hidden'}" placeholder="Qual? (ex. elíptico, escada, caminhada)" value="${esc(r?.other || '')}">
    <label>Observação<input id="c-note" class="field" value="${esc(r?.note || '')}" placeholder="ex. intervalado, ritmo leve"></label>
    <button class="go" id="c-save">${r ? 'Salvar' : '✓ Marcar como feito'}</button>
    ${r ? '<button class="discard" id="c-del">Apagar registro</button>' : ''}`);
  const sh = $('#sheet');
  sh.querySelectorAll('.quick button[data-m]').forEach(b => b.onclick = () => { $('#c-min').value = b.dataset.m; });
  sh.querySelectorAll('.quick button[data-k]').forEach(b => b.onclick = () => { $('#c-km').value = b.dataset.k; });
  sh.querySelector('input[value="outro"]').onchange = e => $('#c-other').classList.toggle('hidden', !e.target.checked);
  $('#c-save').onclick = () => {
    const d = date || $('#c-date').value; const min = parseInt($('#c-min').value, 10);
    const tps = [...sh.querySelectorAll('.checks input:checked')].map(i => i.value);
    if (!d || !min) { toast('Informe o tempo em minutos'); return; }
    if (!tps.length) { toast('Marque pelo menos um tipo'); return; }
    const km = parseFloat(($('#c-km').value || '').replace(',', '.')) || 0;
    const row = { date: d, minutes: min, km: km > 0 ? Math.round(km * 100) / 100 : null, types: tps, other: tps.includes('outro') ? $('#c-other').value : '', note: $('#c-note').value };
    if (r) DB.update('cardio', r.id, row); else DB.insert('cardio', row);
    DB.flush(); closeSheet(); toast('Aeróbico registrado'); render();
  };
  const del = $('#c-del'); if (del) del.onclick = () => { if (confirm('Apagar este registro de aeróbico?')) { DB.remove('cardio', x => x.id === r.id); DB.flush(); closeSheet(); render(); } };
};

/* cartão na tela inicial (seg/qua/sex) */
function homeCardioCard() {
  const d = new Date(); if (!CARDIO_DAYS.includes(d.getDay())) return '';
  const key = ymd(d); const recs = cardioOn(key);
  return `<button class="wcard" data-act="cedit" data-date="${key}"><div class="wletter" style="background:#1f3b2a;color:#3fb56b">${recs.length ? '✓' : '🏃'}</div><div class="info"><b>Aeróbico de hoje</b><span>${recs.length ? recs.map(cardioSummary).join(' · ') : 'Ainda não registrado · toque para marcar'}</span></div><div class="chev">›</div></button>`;
}

/* ---------------- início ---------------- */
dbSeed();
if (S.active) { view = { name: 'workout', w: S.active.w }; wake(true); }
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
