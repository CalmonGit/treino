'use strict';
/* =====================================================================
   Painel (aba Progresso): indicadores, mapa do corpo, rankings.
   Lê tudo do banco (db.js). Usa gráficos de views.js.
   ===================================================================== */

let dashPeriod = 'p4'; // p4 = 4 semanas, p12 = 12 semanas, all = tudo
const DAY = 86400e3, WEEK = 7 * DAY;

function periodStart() {
  if (dashPeriod === 'p4') return Date.now() - 4 * WEEK;
  if (dashPeriod === 'p12') return Date.now() - 12 * WEEK;
  return 0;
}
// semanas efetivas do período (não dilui a média antes do primeiro registro)
function spanWeeks(start, firstT) {
  const a = Math.max(start, firstT || Date.now());
  return Math.max(1, (Date.now() - a) / WEEK);
}

/* ---------------- sequência sem falhas ---------------- */
function requiredDay(d) { const w = S.schedule[d.getDay()]; return !!w && w !== EXTRA; } // domingo (D) é opcional
function streaks() {
  const ses = realSessions(); if (!ses.length) return { cur: 0, best: 0, missed4: 0 };
  const days = new Set(ses.map(s => ymd(s.start)));
  const first = new Date(Math.min(...ses.map(s => s.start))); first.setHours(12, 0, 0, 0);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  let run = 0, best = 0, missed4 = 0;
  for (let d = new Date(first); d <= today; d.setDate(d.getDate() + 1)) {
    const k = ymd(d), isToday = k === ymd(today);
    if (days.has(k)) { run++; best = Math.max(best, run); }
    else if (requiredDay(d) && !isToday) { run = 0; if (today - d <= 28 * DAY) missed4++; }
  }
  return { cur: run, best, missed4 };
}

/* ---------------- volume por músculo ---------------- */
// comD: soma o treino D (extra). dSets/perWeekD guardam só a parte do D, para comparar com e sem
const painelComD = () => localStorage.getItem('treino.painelD') === '1';
function muscleStats(start, comD = painelComD()) {
  const sets = DB.where('sets', r => !r.baseline && r.date >= start);
  const res = {}; Object.keys(MUSCLES).forEach(m => res[m] = { sets: 0, vol: 0, dSets: 0 });
  sets.forEach(r => {
    const map = MG[r.exercise] || {}, isD = r.workout === EXTRA;
    if (isD && !comD) { for (const m in map) res[m].dSets += map[m]; return; }
    for (const m in map) { res[m].sets += map[m]; res[m].vol += map[m] * (r.kg || 0) * (r.reps || 0); if (isD) res[m].dSets += map[m]; }
  });
  const first = sets.length ? Math.min(...sets.map(r => r.date)) : null;
  let planned = false, weeks = spanWeeks(start, first);
  if (!sets.length) {
    // sem treinos no período: mostra o que o programa prevê numa semana (A+B+C)
    planned = true; weeks = 1;
    Object.keys(PROGRAM).forEach(w => PROGRAM[w].blocks.forEach((b, i) => {
      const n = getCount(w, i);
      (b.superset ? b.items.map(x => x.ex) : [b.ex]).forEach(ex => { const map = MG[ex] || {}; for (const m in map) {
        if (w === EXTRA) res[m].dSets += map[m] * n;
        if (w !== EXTRA || comD) res[m].sets += map[m] * n;
      } });
    }));
  }
  for (const m in res) { res[m].perWeek = res[m].sets / weeks; res[m].volWeek = res[m].vol / weeks; res[m].perWeekD = res[m].dSets / weeks; }
  return { res, planned, weeks, comD };
}

/* escala de "calor" (amarelo-claro → laranja → vermelho), como os mapas de músculo dos apps de treino.
   A cor e a opacidade sobem juntas, então a ordem continua legível para daltônicos. */
const HEAT = [
  { min: 0, c: '#5b636e', o: 1, lbl: '0' },
  { min: 0.01, c: '#ffe08a', o: .5, lbl: '<4' },
  { min: 4, c: '#ffb347', o: .65, lbl: '4–8' },
  { min: 8, c: '#ff8a1f', o: .78, lbl: '8–12' },
  { min: 12, c: '#f5502a', o: .86, lbl: '12–16' },
  { min: 16, c: '#e01e37', o: .92, lbl: '16+' },
];
const heatO = v => [...HEAT].reverse().find(h => v >= h.min).o;
const heat = v => [...HEAT].reverse().find(h => v >= h.min).c;

/* ---------------- desenho do corpo ----------------
   Fundo: img/body-front.webp e img/body-back.webp (250×650, cinza). Por cima, as regiões
   de cada músculo no mesmo sistema de coordenadas, pintadas pela escala HEAT. */
/* regiões de cada músculo sobre img/body-*.webp (250×650). bx = caixa aproximada [x0,y0,x1,y1] já espelhada */
const mirrorSh = s => `${s}<g transform="translate(250,0) scale(-1,1)">${s}</g>`;
const BODY_REG = {
  front: [
    ['upperback', '<path d="M108,96 L142,96 L172,118 L125,124 L78,118 Z"/>'],
    ['shoulders', mirrorSh('<ellipse cx="50" cy="152" rx="14" ry="28"/>')],
    ['chest', mirrorSh('<path d="M123,124 L80,126 Q63,150 72,180 Q96,193 123,189 Z"/>')],
    ['biceps', mirrorSh('<ellipse cx="43" cy="212" rx="11" ry="30"/>')],
    ['abs', '<path d="M100,194 L150,194 L148,288 Q125,306 102,288 Z"/>'],
    ['quads', mirrorSh('<path d="M78,302 Q58,362 69,452 L111,456 Q121,382 116,332 L97,306 Z"/>')],
    ['calves', mirrorSh('<ellipse cx="83" cy="525" rx="15" ry="50"/>')],
  ],
  back: [
    ['upperback', '<path d="M125,92 L165,114 L141,172 L125,234 L109,172 L85,114 Z"/>' + mirrorSh('<ellipse cx="91" cy="162" rx="27" ry="20"/>')],
    ['shoulders', mirrorSh('<ellipse cx="50" cy="152" rx="14" ry="28"/>')],
    ['lats', mirrorSh('<path d="M70,186 Q66,222 88,268 L110,258 L112,210 L97,188 Z"/>')],
    ['triceps', mirrorSh('<ellipse cx="42" cy="212" rx="12" ry="30"/>')],
    ['lowerback', '<rect x="108" y="232" width="34" height="48" rx="12"/>'],
    ['glutes', mirrorSh('<ellipse cx="97" cy="318" rx="29" ry="37"/>')],
    ['hamstrings', mirrorSh('<path d="M66,362 Q58,410 70,460 L112,460 Q120,410 118,362 Z"/>')],
    ['calves', mirrorSh('<ellipse cx="87" cy="510" rx="20" ry="50"/>')],
  ],
};
const BODY_BOX = {
  front: { upperback: [78, 92, 172, 126], shoulders: [36, 124, 214, 180], chest: [63, 124, 187, 193], biceps: [32, 182, 218, 242], abs: [100, 194, 150, 306], quads: [58, 302, 192, 456], calves: [68, 475, 182, 575] },
  back: { upperback: [64, 92, 186, 234], shoulders: [36, 124, 214, 180], lats: [66, 186, 184, 268], triceps: [30, 182, 220, 242], lowerback: [108, 232, 142, 280], glutes: [68, 281, 182, 355], hamstrings: [58, 362, 192, 460], calves: [67, 460, 183, 560] },
};

function bodyMap(res) {
  const M = (m, shape) => {
    const v = res[m].perWeek;
    return `<g class="mh${v > 0 ? '' : ' zero'}" data-m="${m}" style="--f:${heat(v)};--o:${heatO(v)}">${shape}</g>`;
  };
  const draw = side => BODY_REG[side].map(([m, sh]) => M(m, sh)).join('');
  const front = draw('front'), back = draw('back');
  const fig = (img, shapes, lbl) => `<div class="bm-fig"><svg viewBox="0 0 250 650">
      <image href="img/body-${img}.webp" width="250" height="650" class="bm-img"/>${shapes}</svg><span>${lbl}</span></div>`;
  return `<div class="bodymap">
    <svg width="0" height="0" style="position:absolute"><filter id="bm-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></svg>
    ${fig('front', front, 'Frente')}${fig('back', back, 'Costas')}
    <div class="ctip hidden"></div></div>
    <div class="heatlegend">${HEAT.map(h => `<span><i style="background:${h.c}"></i>${h.lbl}</span>`).join('')}<em>séries/semana · toque no músculo</em></div>`;
}
document.addEventListener('click', e => {
  const g = e.target.closest('.bodymap .mh');
  document.querySelectorAll('.bodymap .ctip').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.bodymap .mh.sel').forEach(x => x.classList.remove('sel'));
  if (!g) return;
  const m = g.dataset.m; const st = window.__dashMuscles && window.__dashMuscles[m]; if (!st) return;
  document.querySelectorAll(`.bodymap .mh[data-m="${m}"]`).forEach(x => x.classList.add('sel'));
  const box = g.closest('.bodymap'); const tip = box.querySelector('.ctip');
  const r = g.getBoundingClientRect(), b = box.getBoundingClientRect();
  tip.textContent = `${MUSCLES[m]}: ${fmtKg(st.perWeek)} séries/sem${st.volWeek ? ' · ' + Math.round(st.volWeek).toLocaleString('pt-BR') + ' kg/sem' : ''}`;
  tip.style.left = Math.min(Math.max((r.left + r.width / 2 - b.left) / b.width * 100, 25), 75) + '%';
  tip.style.top = ((r.top - b.top) / b.height * 100) + '%';
  tip.classList.remove('hidden');
});

/* ---------------- cargas por exercício ---------------- */
function loadRanking() {
  const ids = [...new Set(Object.keys(PROGRAM).flatMap(exercisesOf))].filter(ex => EXERCISES[ex].unit === 'kg');
  return ids.map(ex => {
    const ser = exerciseSeries(ex); if (!ser.length) return null;
    const last = ser[ser.length - 1]; const kg = Math.max(...last.sets.map(s => s.kg || 0));
    const firstKg = Math.max(...ser[0].sets.map(s => s.kg || 0));
    return { ex, kg, d: kg - firstKg, reps: last.sets.find(s => s.kg === kg)?.reps };
  }).filter(x => x && x.kg > 0).sort((a, b) => b.kg - a.kg);
}

/* ---------------- recordes no período ---------------- */
function prsSince(start) {
  let n = 0; const list = [];
  [...new Set(Object.keys(PROGRAM).flatMap(exercisesOf))].forEach(ex => {
    const ser = exerciseSeries(ex);
    ser.forEach((s, i) => { if (i && !s.baseline && s.date >= start && s.metric > Math.max(...ser.slice(0, i).map(x => x.metric))) { n++; list.push({ ex, t: s.date }); } });
  });
  return { n, list: list.sort((a, b) => b.t - a.t) };
}

/* ---------------- PAINEL ---------------- */
function renderProgress() {
  const start = periodStart();
  const ses = realSessions();
  const sesP = ses.filter(s => s.start >= start);
  const firstSes = ses.length ? Math.min(...ses.map(s => s.start)) : null;
  const wk = spanWeeks(start, firstSes);
  const perWeek = sesP.length / wk;
  const st = streaks();
  const avgDur = sesP.length ? sesP.reduce((a, s) => a + (s.end - s.start), 0) / sesP.length : 0;
  const volWeek = sesP.reduce((a, s) => a + s.vol, 0) / wk;

  // corpo
  const body = [...DB.all('body')].sort((a, b) => a.date < b.date ? -1 : 1);
  const bw = body.filter(r => r.weight); const bfRows = body.filter(r => r.weight && r.bf);
  const inP = arr => { const f = arr.filter(r => parseYmd(r.date) >= start); return f.length >= 2 ? f : arr; };
  const bwP = inP(bw), bfP = inP(bfRows);
  const dW = bwP.length > 1 ? bwP[bwP.length - 1].weight - bwP[0].weight : null;
  const lean = r => r.weight * (1 - r.bf / 100);
  const dLean = bfP.length > 1 ? lean(bfP[bfP.length - 1]) - lean(bfP[0]) : null;

  // aeróbico
  const car = DB.all('cardio'); const carP = car.filter(r => parseYmd(r.date) >= start);
  const firstCar = car.length ? Math.min(...car.map(r => parseYmd(r.date))) : null;
  const carWeek = carP.reduce((a, r) => a + (+r.minutes || 0), 0) / spanWeeks(start, firstCar);
  const carDays = new Set(carP.map(r => r.date)).size / spanWeeks(start, firstCar);

  const prs = prsSince(start);
  const { res, planned, comD } = muscleStats(start); window.__dashMuscles = res;
  const mRank = Object.keys(MUSCLES).map(m => ({ m, ...res[m] })).sort((a, b) => b.perWeek - a.perWeek);
  const maxM = Math.max(1, ...mRank.map(x => x.perWeek));
  const loads = loadRanking();

  const nW = dashPeriod === 'p12' || dashPeriod === 'all' ? 12 : 8;
  const weeks = weeksBack(nW);
  const freq = weeks.map(w => { const n = ses.filter(s => s.start >= w.a && s.start < w.b).length; return { label: w.label, y: n, cur: w.cur, tip: `Semana de ${w.label}: ${n} treino${n === 1 ? '' : 's'}` }; });
  const carBars = weeks.map(w => { const m = car.filter(r => { const t = parseYmd(r.date); return t >= w.a && t < w.b; }).reduce((a, r) => a + (+r.minutes || 0), 0); return { label: w.label, y: m, cur: w.cur, tip: `Semana de ${w.label}: ${m} min` }; });

  const sign = (v, u = '', dec = true) => v == null ? '–' : `${v > 0 ? '+' : ''}${dec ? fmtKg(v) : Math.round(v)}${u}`;
  const kpi = (ico, val, lbl, sub = '', cls = '') => `<div class="kpi ${cls}"><div class="k-ico">${ico}</div><b>${val}</b><span>${lbl}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const pname = { p4: 'últimas 4 semanas', p12: 'últimas 12 semanas', all: 'desde o início' }[dashPeriod];
  const loadRow = x => `<button class="lrow" data-act="exprog" data-id="${x.ex}"><span>${EXERCISES[x.ex].name.split(' (')[0]}</span><b>${fmtKg(x.kg)} kg</b>${x.d ? `<em class="${x.d > 0 ? 'pos' : 'neg'}">${x.d > 0 ? '+' : ''}${fmtKg(x.d)}</em>` : '<em></em>'}</button>`;

  app.innerHTML = `
    <div class="home-h"><div><small>${pname}</small><h1>Painel</h1></div></div>
    <div class="chips">${[['p4', '4 semanas'], ['p12', '12 semanas'], ['all', 'Tudo']].map(([k, l]) => `<button class="${dashPeriod === k ? 'on' : ''}" data-act="dperiod" data-p="${k}">${l}</button>`).join('')}</div>

    <div class="streak">
      <div class="fire">🔥</div>
      <div><b>${st.cur}</b><span>treino${st.cur === 1 ? '' : 's'} seguido${st.cur === 1 ? '' : 's'} sem falhar</span><small>recorde: ${st.best} · faltas nas últimas 4 semanas: ${st.missed4}</small></div>
    </div>

    <div class="kpis">
      ${kpi('📅', ses.length ? fmtKg(perWeek) : '–', 'treinos por semana', `meta 3 · ${sesP.length} no período`, perWeek >= 3 ? 'good' : '')}
      ${kpi('⚖️', sign(dW, ' kg'), 'peso no período', bw.length ? `atual ${fmtKg(bw[bw.length - 1].weight)} kg` : 'registre na aba Corpo')}
      ${kpi('💪', sign(dLean, ' kg'), 'massa magra', bfRows.length ? `gordura ${fmtKg(bfRows[bfRows.length - 1].bf)}%` : 'precisa de peso + % gordura')}
      ${kpi('🏃', car.length ? Math.round(carWeek) + ' min' : '–', 'aeróbico por semana', car.length ? `${fmtKg(carDays)} dias/sem · meta 3` : 'registre na aba Aeróbico')}
      ${kpi('🏆', prs.n, 'recordes batidos', prs.list[0] ? 'último: ' + EXERCISES[prs.list[0].ex].name.split(' (')[0] : 'no período')}
      ${kpi('⏱', avgDur ? fmtDur(avgDur) : '–', 'duração média', volWeek ? Math.round(volWeek).toLocaleString('pt-BR') + ' kg/semana' : '')}
    </div>

    <div class="sec">Frequência · treinos por semana</div>
    <div class="panel">${barChart(freq, { unit: 'treinos', goal: 3 })}</div>

    <div class="sec">Músculos trabalhados ${planned ? '· plano semanal' : ''}</div>
    ${PROGRAM[EXTRA] ? `<div class="chips dchips"><button class="${comD ? '' : 'on'}" data-act="painelD" data-v="0">Sem o ${EXTRA}</button><button class="${comD ? 'on' : ''}" data-act="painelD" data-v="1">Com o ${EXTRA}</button><span>vale para o mapa e o ranking</span></div>` : ''}
    <div class="panel">
      ${planned ? `<p class="note">Nenhum treino registrado no período. O mapa mostra o que o programa ${[...ROT, ...(comD && PROGRAM[EXTRA] ? [EXTRA] : [])].join('+')} prevê numa semana.</p>` : ''}
      ${bodyMap(res)}
      <p class="note">Toque num músculo para ver o número. Séries auxiliares contam meia série. Para crescer, uma referência comum é de 10 a 20 séries por músculo por semana.</p>
    </div>

    <div class="sec">Ranking de músculos · séries por semana</div>
    <div class="panel">
      ${mRank.map((x, i) => { const d = comD ? x.perWeekD : 0, base = x.perWeek - d;
        return `<div class="mrow ${i >= mRank.length - 3 ? 'low' : ''}"><span>${MUSCLES[x.m]}</span><div><i style="width:${base / maxM * 100}%;background:${heat(x.perWeek)}"></i>${d ? `<i class="dpart" style="width:${d / maxM * 100}%;--c:${heat(x.perWeek)}"></i>` : ''}</div><b>${fmtKg(x.perWeek)}${d ? `<em>+${fmtKg(d)}</em>` : ''}</b></div>`; }).join('')}
      <p class="note">Os 3 marcados com ↓ são os menos trabalhados.${!PROGRAM[EXTRA] ? '' : comD ? ` A parte listrada e o número “+” são o que o treino ${EXTRA} acrescenta.` : ` Toque em “Com o ${EXTRA}” para ver quanto o treino ${EXTRA} acrescenta.`}</p>
    </div>

    <div class="two-col">
      <div><div class="sec">Maiores cargas</div><div class="panel tight">${loads.slice(0, 5).map(loadRow).join('') || '<p class="note">–</p>'}</div></div>
      <div><div class="sec">Menores cargas</div><div class="panel tight">${loads.slice(-5).reverse().map(loadRow).join('') || '<p class="note">–</p>'}</div></div>
    </div>
    <p class="foot" style="margin-top:2px">Carga mais alta usada no último treino de cada exercício. O número colorido é a diferença para a primeira vez registrada.</p>

    <div class="sec">Aeróbico · minutos por semana</div>
    <div class="panel">${barChart(carBars, { unit: 'min', goal: car.length ? Math.round(carWeek) : null, goalLabel: 'média' })}</div>

    ${progressListHTML()}`;
}
ACTIONS.dperiod = t => { dashPeriod = t.dataset.p; render(); };
ACTIONS.painelD = t => { localStorage.setItem('treino.painelD', t.dataset.v); const y = scrollY; render(); scrollTo(0, y); };

/* ---------------- mapa miniatura do treino ----------------
   Na tela do treino: o que aquele treino trabalha, em séries do próprio treino
   (série auxiliar conta meia). Mesmas cores do Painel, com faixas de um treino só. */
const HEAT_TREINO = [
  { min: 0, c: '#5b636e', o: 1, lbl: '0' },
  { min: 0.01, c: '#ffe08a', o: .5, lbl: '<2' },
  { min: 2, c: '#ffb347', o: .65, lbl: '2–3' },
  { min: 3, c: '#ff8a1f', o: .78, lbl: '3–5' },
  { min: 5, c: '#f5502a', o: .86, lbl: '5–7' },
  { min: 7, c: '#e01e37', o: .92, lbl: '7+' },
];
const heatT = v => [...HEAT_TREINO].reverse().find(h => v >= h.min);
function workoutMuscles(w) {
  const res = {}; Object.keys(MUSCLES).forEach(m => res[m] = 0);
  PROGRAM[w].blocks.forEach((b, i) => {
    const n = getCount(w, i);
    (b.superset ? b.items.map(x => x.ex) : [b.ex]).forEach(ex => { const map = MG[ex] || {}; for (const m in map) res[m] += map[m] * n; });
  });
  return res;
}
// tempo estimado: ~40 s por série de cada exercício + descanso; usa a média real se já houver treinos salvos
function workoutTime(w) {
  let sec = 0, series = 0;
  PROGRAM[w].blocks.forEach((b, i) => {
    const n = getCount(w, i), r = getRest(w, i), k = b.superset ? b.items.length : 1;
    sec += n * (k * 40 + r); series += n * k;
  });
  const reais = realSessions().filter(x => x.workout === w && x.end - x.start > 10 * 60e3 && x.end - x.start < 3 * 3600e3)
    .sort((a, b) => b.start - a.start).slice(0, 5);
  const media = reais.length ? reais.reduce((t, x) => t + (x.end - x.start), 0) / reais.length : null;
  return { est: Math.round(sec / 60 / 5) * 5, media, n: reais.length, series };
}
function miniMapHTML(w) {
  const res = workoutMuscles(w);
  const fechado = localStorage.getItem('treino.miniMapa') === '0';
  const draw = side => BODY_REG[side].map(([m, sh]) => {
    const v = res[m], h = heatT(v);
    return `<g class="mh${v > 0 ? '' : ' zero'}" style="--f:${h.c};--o:${h.o}">${sh}</g>`;
  }).join('');
  const fig = side => `<svg viewBox="0 0 250 650"><image href="img/body-${side}.webp" width="250" height="650" class="bm-img"/>${draw(side)}</svg>`;
  const top = Object.keys(res).filter(m => res[m] > 0).sort((a, b) => res[b] - res[a]);
  const total = top.reduce((t, m) => t + res[m], 0) || 1, max = res[top[0]] || 1;
  const nome = m => ({ upperback: 'Meio das costas', hamstrings: 'Posteriores' })[m] || MUSCLES[m];
  const lista = top.map(m => { const h = heatT(res[m]), pct = Math.round(res[m] / total * 100);
    return `<li><i style="background:${h.c}"></i><span>${nome(m)}</span><b>${fmtKg(res[m])}<em>${pct}%</em></b><u><s style="width:${res[m] / max * 100}%;background:${h.c}"></s></u></li>`; }).join('');
  const t = workoutTime(w);
  const tempo = `⏱ ~${t.est} min estimado${t.media ? ` · média real ${fmtDur(t.media)}` : ''} · ${t.series} séries`;
  return `<div class="minimap${fechado ? ' fechado' : ''}">
    <svg width="0" height="0" style="position:absolute"><filter id="mm-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></svg>
    <button class="mm-top" data-act="minimapa"><span>O que este treino trabalha</span><em>${fechado ? '⌄' : '⌃'}</em></button>
    <div class="mm-body">
      <p class="mm-tempo">${tempo}</p>
      <div class="mm-figs">${fig('front')}${fig('back')}</div>
      <div class="mm-side"><ul>${lista}</ul><small>nº de séries e % do total · auxiliar conta meia</small></div>
      <div class="mm-leg">${HEAT_TREINO.slice(1).map(h => `<span><i style="background:${h.c}"></i>${h.lbl}</span>`).join('')}<em>séries neste treino</em></div>
    </div></div>`;
}

// bonequinho do treino do dia: de frente e, atrás e acima, de costas
function heroFigHTML(w) {
  const res = workoutMuscles(w);
  const draw = side => BODY_REG[side].map(([m, sh]) => { const v = res[m], h = heatT(v);
    return `<g class="mh${v > 0 ? '' : ' zero'}" style="--f:${h.c};--o:${h.o}">${sh}</g>`; }).join('');
  const fig = side => `<svg class="hf-${side}" viewBox="0 0 250 650"><image href="img/body-${side}.webp" width="250" height="650"/>${draw(side)}</svg>`;
  return `<div class="hfig" aria-hidden="true"><svg width="0" height="0" style="position:absolute"><filter id="hf-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></svg><div class="hf-rot">${fig('back')}${fig('front')}</div></div>`;
}

// panorama: todos os treinos lado a lado (bonequinhos de frente e costas, letra e tempo)
function overviewHTML(hoje) {
  const svg = (res, side) => `<svg viewBox="0 0 250 650"><image href="img/body-${side}.webp" width="250" height="650"/>${BODY_REG[side].map(([m, sh]) => { const v = res[m], h = heatT(v);
    return `<g class="mh${v > 0 ? '' : ' zero'}" style="--f:${h.c};--o:${h.o}">${sh}</g>`; }).join('')}</svg>`;
  const cards = Object.keys(PROGRAM).map(w => { const res = workoutMuscles(w);
    return `<button class="ov-card${w === hoje ? ' hoje' : ''}" data-act="open" data-w="${w}"><div class="ov-figs">${svg(res, 'front')}${svg(res, 'back')}</div><b>${w}</b><span>~${workoutTime(w).est} min</span></button>`; }).join('');
  return `<div class="ov" style="grid-template-columns:repeat(${Math.min(4, Object.keys(PROGRAM).length)},1fr)"><svg width="0" height="0" style="position:absolute"><filter id="ov-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></svg>${cards}</div>`;
}
