'use strict';
/* =====================================================================
   TreinoUp — PWA offline (vanilla JS)
   Estado em localStorage; vídeos locais em IndexedDB.
   ===================================================================== */

const LS_KEY = 'treino.v1';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/* ---------------- estado ---------------- */
function blank() {
  return { last: {}, notes: {}, rest: {}, setCount: {}, videos: {}, history: [], active: null, collapsed: {}, schedule: DEFAULT_SCHEDULE };
}
let S = load();
function load() {
  try { const o = JSON.parse(localStorage.getItem(LS_KEY)); if (o) return Object.assign(blank(), o); } catch (e) {}
  return blank();
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => localStorage.setItem(LS_KEY, JSON.stringify(S)), 150); }
function saveNow() { clearTimeout(saveT); localStorage.setItem(LS_KEY, JSON.stringify(S)); }

/* ---------------- helpers do programa ---------------- */
const exKey = (w, id) => `${w}:${id}`;
const blockKey = (w, i) => `${w}:b${i}`;
const repRange = id => { const [a, b] = (EXERCISES[id].reps || '8-12').split('-').map(Number); return [a, b || a]; };
const repsLabel = id => `${EXERCISES[id].reps} reps${EXERCISES[id].perSide ? ' por lado' : ''}`;
const isBW = id => EXERCISES[id].unit === 'bw';
const fmtN = n => (n === null || n === undefined || n === '') ? '' : String(+n);

function seedPrev(w, id) {
  for (const b of PROGRAM[w].blocks) {
    if (b.superset) { const it = b.items.find(x => x.ex === id); if (it) return it.prev || []; }
    else if (b.ex === id) return b.prev || [];
  }
  return [];
}
function seedNote(w, id) {
  for (const b of PROGRAM[w].blocks) {
    if (b.superset) { const it = b.items.find(x => x.ex === id); if (it) return it.note || ''; }
    else if (b.ex === id) return b.note || '';
  }
  return '';
}
const getPrev = (w, id) => S.last[exKey(w, id)] || seedPrev(w, id);
const getNote = (w, id) => S.notes[exKey(w, id)] ?? seedNote(w, id);
const tmpOf = w => (S.tmp && S.tmp[w]) || {};
const getRest = (w, i) => tmpOf(w).rest?.[blockKey(w, i)] ?? S.rest[blockKey(w, i)] ?? PROGRAM[w].blocks[i].rest;
const getCount = (w, i) => { const b = PROGRAM[w].blocks[i]; return tmpOf(w).count?.[blockKey(w, i)] ?? S.setCount[blockKey(w, i)] ?? (b.superset ? b.rounds : b.sets); };
function exercisesOf(w) { const out = []; PROGRAM[w].blocks.forEach(b => b.superset ? b.items.forEach(it => out.push(it.ex)) : out.push(b.ex)); return out; }

/* ---------------- treino ativo ---------------- */
function ensureSets(w) {
  const a = S.active; if (!a || a.w !== w) return;
  PROGRAM[w].blocks.forEach((b, i) => {
    const n = getCount(w, i);
    (b.superset ? b.items.map(x => x.ex) : [b.ex]).forEach(id => {
      const k = exKey(w, id); a.sets[k] = a.sets[k] || [];
      while (a.sets[k].length < n) a.sets[k].push({ kg: '', reps: '', done: false });
      if (a.sets[k].length > n) a.sets[k].length = n;
    });
  });
}
function startWorkout(w) {
  S.active = { w, start: Date.now(), sets: {} };
  ensureSets(w); saveNow(); wake(true);
}
function exDone(w, id) { const a = S.active; if (!a || a.w !== w) return false; const r = a.sets[exKey(w, id)] || []; return r.length > 0 && r.every(x => x.done); }
function progress(w) { const ids = exercisesOf(w); return [ids.filter(id => exDone(w, id)).length, ids.length]; }

/* ---------------- sugestão de progressão ---------------- */
// devolve [setaKg, setaReps]: '↑' '↓' ou ''
function suggest(id, prev) {
  if (!prev || prev.reps == null) return ['', ''];
  const [lo, hi] = repRange(id);
  if (prev.reps >= hi) return isBW(id) ? ['', '↑'] : ['↑', '↓'];
  if (prev.reps < lo) return isBW(id) ? ['', ''] : ['↓', ''];
  return ['', '↑'];
}
const arrowHTML = a => a === '↑' ? '︽' : a === '↓' ? '︾' : '';

/* ---------------- roteamento ---------------- */
let view = { name: 'home' };
function go(v) { view = v; render(); window.scrollTo(0, 0); }
function render() {
  if (view.name === 'home') renderHome();
  else if (view.name === 'workout') renderWorkout(view.w);
  else if (view.name === 'history') renderHistory();
  else if (view.name === 'session') renderSession(view.id);
  else if (view.name === 'progress') renderProgress();
  else if (view.name === 'exprog') renderExProgress(view.id);
  else if (view.name === 'body') renderBody();
  else if (view.name === 'cardio') renderCardio();
  else if (view.name === 'nutri') renderNutri();
  else if (view.name === 'food') renderFood();
  else if (view.name === 'backup') renderBackup();
  renderTabs();
}

/* ---------------- HOME ---------------- */
function nextInRotation() {
  if (!ROT.length) return Object.keys(PROGRAM)[0];
  const last = realSessions().filter(h => ROT.includes(h.workout)).sort((a, b) => b.start - a.start)[0];
  if (!last) return ROT[0];
  return ROT[(ROT.indexOf(last.workout) + 1) % ROT.length];
}
function startOfWeek(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x; }
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function fmtDate(t) { return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
function fmtDur(ms) { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`; }

function renderHome() {
  const today = new Date();
  let hero, heroW;
  if (S.active) {
    const a = S.active; const [d, t] = progress(a.w);
    hero = `<div class="hero"><small>EM ANDAMENTO</small><h2>${PROGRAM[a.w].title}</h2><p>${fmtDur(Date.now() - a.start)} · ${d}/${t} exercícios</p><button class="go" data-act="open" data-w="${a.w}">Continuar treino</button></div>`;
  } else {
    const plan = S.schedule[today.getDay()];
    let w, label;
    if (plan === EXTRA && PROGRAM[EXTRA]) { w = EXTRA; label = 'HOJE · EXTRA (SE QUISER)'; }
    else if (plan) { w = nextInRotation(); label = 'TREINO DE HOJE'; }
    else { w = nextInRotation(); label = 'PRÓXIMO TREINO · HOJE É DESCANSO'; }
    const n = exercisesOf(w).length; heroW = w;
    hero = `<div class="hero hero-fig"><div class="hero-txt"><small>${label}</small><h2>${PROGRAM[w].title}</h2><p>${PROGRAM[w].subtitle} · ${n} exercícios · ~${workoutTime(w).est} min</p><button class="go" data-act="open" data-w="${w}">Abrir treino</button></div>${heroFigHTML(w)}</div>`;
  }
  const cards = Object.keys(PROGRAM).map(w => {
    const ids = exercisesOf(w);
    const last = realSessions().filter(h => h.workout === w).sort((a, b) => b.start - a.start)[0];
    const names = ids.slice(0, 3).map(id => EXERCISES[id].name.split(' (')[0]).join(', ');
    return `<button class="wcard" data-act="open" data-w="${w}"><div class="wletter">${w}</div><div class="info"><b>${PROGRAM[w].title}</b> <span style="display:inline;color:var(--mut);font-size:13px">· ${PROGRAM[w].subtitle}</span><span>${ids.length} exercícios${last ? ' · último ' + fmtDate(last.start) : ''}</span><span>${names}…</span></div><div class="chev">›</div></button>`;
  }).join('');
  const sched = [2, 4, 6, 0].map(d => `${DOW[d]}`).join(' · ');
  app.innerHTML = `
    <div class="home-h"><div><small>${today.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>Treinos</h1></div>
      <button class="icon-btn" data-act="settings" aria-label="Ajustes">⚙︎</button></div>
    ${weekStripHTML()}
    <div class="sec">${progLabel('ABC full body + D extra')}</div>
    ${overviewHTML(S.active ? S.active.w : heroW)}
    ${hero}
    ${homeInstallCard()}
    ${homeBackupCard()}
    ${homeCardioCard()}
    ${cards}
    <button class="wcard wnew" data-act="ed-neww"><div class="wletter">＋</div><div class="info"><b>Novo treino</b><span>Vazio ou copiando um que já existe</span></div></button>
    <div class="links"><button data-act="history">🗓️ Histórico</button><button data-act="backup">💾 Backup</button></div>
    <p style="color:var(--mut2);font-size:12px;text-align:center;margin:6px 20px">Dias: ${sched} (domingo opcional). A sequência ${ROT.join("→") || "–"} continua de onde você parou.</p>`;
}

/* ---------------- TREINO ---------------- */
const PALETTE = ['#f6d6c8', '#d6e4f6', '#dff3d8', '#f3e6c4', '#e6dcf6', '#f6d8e6'];
const vidOf = id => S.videos[id] || (EXERCISES[id].yt ? { type: 'yt', url: EXERCISES[id].yt, padrao: true } : null);
function thumb(id) {
  const hasV = vidOf(id);
  return `<button class="thumb fig" data-act="ex" data-id="${id}" aria-label="Ver ${esc(EXERCISES[id].name)}">${exThumbSVG(id)}${hasV ? '<span class="play">▶</span>' : ''}</button>`;
}

function rowHTML(w, id, i, label, alt) {
  const k = exKey(w, id);
  const a = S.active && S.active.w === w ? S.active.sets[k] : null;
  const cur = a ? a[i] : { kg: '', reps: '', done: false };
  const prev = getPrev(w, id)[i];
  const [ak, ar] = suggest(id, prev);
  const bw = isBW(id);
  const prevTxt = prev ? (bw || prev.kg == null ? `${fmtN(prev.reps)} reps` : `${fmtN(prev.kg)} x ${fmtN(prev.reps)}`) : '–';
  const kgPh = prev && prev.kg != null ? fmtN(prev.kg) : (EXERCISES[id].unit === 'add' ? '0' : '');
  const repPh = prev ? fmtN(prev.reps) : '';
  return `<div class="grid row ${bw ? 'bw' : ''} ${alt ? 'alt' : ''} ${cur.done ? 'ok' : ''}" data-k="${k}" data-i="${i}">
    <div class="setno">${label}</div>
    <div class="prev" data-act="copyprev">${prevTxt}${prev ? '<i></i>' : ''}</div>
    ${bw ? '' : `<input class="cell" inputmode="decimal" data-f="kg" value="${cur.kg}" placeholder="${kgPh}"><div class="arr">${arrowHTML(ak)}</div>`}
    <input class="cell" inputmode="numeric" data-f="reps" value="${cur.reps}" placeholder="${repPh}"><div class="arr">${arrowHTML(ar)}</div>
    <button class="chk" data-act="check">${cur.done ? '✓' : ''}</button>
  </div>`;
}
function theadHTML(id) {
  const u = EXERCISES[id].unit;
  if (u === 'bw') return `<div class="grid bw thead"><span>SÉRIE</span><span>ANTERIOR</span><span>REPS</span><span></span><span>FEITO</span></div>`;
  return `<div class="grid thead"><span>SÉRIE</span><span>ANTERIOR</span><span>${u === 'add' ? '+KG' : 'KG'}</span><span></span><span>REPS</span><span></span><span>FEITO</span></div>`;
}
function noteHTML(w, id, small) {
  const v = getNote(w, id);
  return `<div class="notes ${small ? 'small' : ''}"><label>✎ ${small ? (v ? '' : 'Adicionar nota') : 'NOTAS'}</label><textarea rows="1" data-note="${exKey(w, id)}" placeholder="${small ? '' : 'Adicionar nota…'}">${esc(v)}</textarea></div>`;
}
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const mmss = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function blockHTML(w, b, i) {
  const n = getCount(w, i); const bk = blockKey(w, i);
  const col = S.collapsed[bk] ? 'collapsed' : '';
  const foot = `<div class="cardfoot"><button data-act="rest-set" data-b="${i}">⏱ Descanso: ${mmss(getRest(w, i))}</button><button data-act="addset" data-b="${i}">＋ Série</button></div>`;
  if (!b.superset) {
    const id = b.ex; const done = exDone(w, id);
    let rows = ''; for (let s = 0; s < n; s++) rows += rowHTML(w, id, s, s + 1, false);
    return `<div class="card ${done ? 'done' : ''} ${col}" data-block="${i}">
      <div class="exhead">${thumb(id)}<div class="exname"><b data-act="ex" data-id="${id}">${EXERCISES[id].name}</b><span>${repsLabel(id)}</span>${done ? '<div><span class="chip-done">✓ FEITO</span></div>' : ''}</div>
        <button class="icon-btn" data-act="menu" data-id="${id}" data-b="${i}">⋮</button><button class="icon-btn" data-act="collapse" data-b="${i}">${col ? '⌄' : '⌃'}</button></div>
      <div class="body">${noteHTML(w, id)}${theadHTML(id)}${rows}${foot}</div></div>`;
  }
  const ids = b.items.map(x => x.ex); const L = ['A', 'B', 'C'];
  const done = ids.every(id => exDone(w, id));
  const heads = ids.map((id, j) => `<div class="exhead">${thumb(id)}<div class="exname"><b data-act="ex" data-id="${id}">${EXERCISES[id].name}</b><span>${repsLabel(id)}</span></div><span class="letter">${L[j]}</span><button class="icon-btn" data-act="menu" data-id="${id}" data-b="${i}">⋮</button></div>${noteHTML(w, id, true)}`).join('');
  // se os dois tiverem unidades diferentes, usa cabeçalho completo
  const anyKg = ids.some(id => !isBW(id));
  let rows = '';
  for (let s = 0; s < n; s++) ids.forEach((id, j) => { rows += rowHTML(w, id, s, `${s + 1}${L[j]}`, j % 2 === 1); });
  return `<div class="card ${done ? 'done' : ''} ${col}" data-block="${i}">
    <div class="ss-top"><span class="ss-tag">🔗 SUPERSÉRIE</span><button class="icon-btn" data-act="collapse" data-b="${i}">${col ? '⌄' : '⌃'}</button></div>
    ${heads}<div class="body">${theadHTML(anyKg ? ids.find(id => !isBW(id)) : ids[0])}${rows}${foot}</div></div>`;
}

function renderWorkout(w) {
  const active = S.active && S.active.w === w;
  if (active) ensureSets(w);
  const [d, t] = progress(w);
  const otherActive = S.active && S.active.w !== w;
  app.innerHTML = `
    <div class="top"><div class="toprow"><button class="back" data-act="home">←</button>
      <div class="ttl"><small>${active ? 'Treino de hoje' : 'Pré-visualização'}</small><h1>${PROGRAM[w].title}</h1></div>
      ${active ? `<button class="btn-out" data-act="finish">✓ Finalizar</button>` : `<button class="btn-out fill" data-act="start" data-w="${w}">▶ Iniciar</button>`}</div>
      <div class="prog"><span class="clock" id="clock">⏱ ${active ? '0s' : '—'}</span><div class="bar"><i id="pbar" style="width:${t ? d / t * 100 : 0}%"></i></div><span class="cnt" id="pcnt">${d}/${t}</span></div></div>
    ${otherActive ? `<p class="aviso-outro" style="margin:8px 16px;font-size:14px">Há outro treino em andamento (${PROGRAM[S.active.w].title}). Iniciar este descarta aquele.</p>` : ''}
    <div class="list">${aquecHTML()}${miniMapHTML(w)}${PROGRAM[w].blocks.map((b, i) => blockHTML(w, b, i)).join('')}${editBarHTML(w)}</div>
    ${active ? `<button class="discard" data-act="discard">Descartar treino</button>` : ''}`;
  autosize();
  tickClock();
}
function autosize() { app.querySelectorAll('textarea').forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }); }
function refreshProgress(w) {
  const [d, t] = progress(w);
  const pb = $('#pbar'), pc = $('#pcnt'); if (pb) pb.style.width = (t ? d / t * 100 : 0) + '%'; if (pc) pc.textContent = `${d}/${t}`;
  app.querySelectorAll('.card[data-block]').forEach(c => {
    const b = PROGRAM[w].blocks[+c.dataset.block];
    const ids = b.superset ? b.items.map(x => x.ex) : [b.ex];
    c.classList.toggle('done', ids.every(id => exDone(w, id)));
  });
}

/* ---------------- relógio do treino ---------------- */
function tickClock() {
  const el = $('#clock'); if (!el || !S.active || view.name !== 'workout' || view.w !== S.active.w) return;
  const s = Math.floor((Date.now() - S.active.start) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  el.textContent = '⏱ ' + (h ? `${h}h ${m}m` : m ? `${m}m ${ss}s` : `${ss}s`);
}
setInterval(() => { tickClock(); tickRest(); }, 250);

/* ---------------- descanso ---------------- */
let rest = null; // {end, total}
function startRest(sec, ctx = null) {
  unlockAudio();
  rest = { end: Date.now() + sec * 1000, beeped: false, ctx };
  $('#rest-pop')?.classList.remove('on');
  $('#restbar').classList.remove('hidden', 'end');
  tickRest();
}
function stopRest() { rest = null; $('#restbar').classList.add('hidden'); }
function tickRest() {
  if (!rest) return;
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  const v = Math.max(0, left);
  $('#resttime').textContent = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
  if (left <= 3 && left > 0 && rest.lastTick !== left) { rest.lastTick = left; beep(660, .08); }
  if (left <= 0 && !rest.beeped) {
    rest.beeped = true; $('#restbar').classList.add('end');
    beep(880, .18); setTimeout(() => beep(880, .18), 250); setTimeout(() => beep(1175, .35), 500);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    restDonePop(rest.end, rest.ctx);
  }
  if (left <= -8) stopRest();
}

/* frases de motivação do aviso de fim de descanso */
const FRASES = ['Bora!', 'Hora de fazer forte e com técnica.', 'Respira, concentra e vai!', 'Foco na execução, sem pressa.', 'Cada série conta.', 'Mais uma pra conta!', 'Controle na descida, força na subida.', 'Você aguenta mais do que pensa.', 'Bora, sem enrolar!', 'Técnica primeiro, carga depois.'];
const sorteia = a => a[Math.floor(Math.random() * a.length)];
function fraseMotiv(faltam, acabouEx, ultimo) {
  if (ultimo) return sorteia(['Fechou o treino! 🔥', 'Treino concluído, mandou bem! 🔥', 'Missão cumprida! 🔥']);
  if (acabouEx) return sorteia(['Bora pro próximo! 💪', 'Esse já foi. Próximo! 💪', 'Mais um riscado da lista! 💪']);
  if (faltam === 1) return sorteia(['Só falta mais uma! 💪', 'Última! Capricha! 💪', 'Só mais uma, faz valer! 💪']);
  if (faltam === 2) return sorteia(['Só faltam mais duas! 💪', 'Mais duas e acabou esse! 💪']);
  return sorteia(FRASES);
}
/* aviso grande de fim do descanso (aparece também no modo silencioso) */
function restDonePop(fim = Date.now(), ctx = null) {
  let el = $('#rest-pop');
  if (!el) { el = document.createElement('div'); el.id = 'rest-pop'; el.className = 'rest-pop'; el.setAttribute('role', 'alert'); document.body.appendChild(el); el.onclick = () => el.classList.remove('on'); }
  const nm = id => EXERCISES[id].name.split(' (')[0];
  let ex = '', info = 'Hora da próxima série', frase = sorteia(FRASES);
  const a = S.active;
  if (a && ctx && a.w === ctx.w && PROGRAM[ctx.w].blocks[ctx.bi]) {
    const b = PROGRAM[ctx.w].blocks[ctx.bi], ids = b.superset ? b.items.map(x => x.ex) : [b.ex];
    ex = ids.map(nm).join(' + ');
    const sets = a.sets[exKey(ctx.w, ids[ids.length - 1])] || [];
    const feitas = sets.filter(x => x.done).length, total = sets.length, un = b.superset ? 'rodadas' : 'séries';
    if (ids.every(id => exDone(ctx.w, id))) {
      const prox = exercisesOf(ctx.w).find(x => !exDone(ctx.w, x));
      const qt = `<b class="rp-qt">${feitas} de ${total} ${un} feitas ✓</b>`;
      info = qt + (prox ? `Próximo exercício: <b class="rp-prox">${nm(prox)}</b>` : 'Essa foi a última série do treino. Toque em Finalizar.');
      frase = fraseMotiv(0, true, !prox);
    } else { info = `<b class="rp-qt">${feitas} de ${total} ${un} feitas</b>Próxima: ${b.superset ? 'rodada' : 'série'} ${Math.min(feitas + 1, total)}`; frase = fraseMotiv(total - feitas, false, false); }
  } else if (a) { const id = exercisesOf(a.w).find(x => !exDone(a.w, x)); if (id) info = `Próximo: ${nm(id)}`; }
  el.innerHTML = `<div class="rp-box"><div class="rp-ico">⏱</div><b>Descanso acabou!</b><div class="rp-frase">${frase}</div><em class="rp-hora">Acabou às ${new Date(fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}<br><i class="rp-passou"></i></em>${ex ? `<div class="rp-ex">${ex}</div>` : ''}<span>${info}</span><button class="rp-ok">OK</button></div>`;
  el.classList.add('on');
  // tempo que já passou desde o fim, contando ao vivo até tocar em OK
  const passou = () => { const s = Math.max(0, Math.floor((Date.now() - fim) / 1000)); const p = el.querySelector('.rp-passou'); if (p) p.textContent = `há ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  passou(); clearInterval(el._t); el._t = setInterval(() => { if (!el.classList.contains('on')) return clearInterval(el._t); passou(); }, 1000);
}

/* som (Web Audio) */
let actx;
function unlockAudio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {}
}
function beep(f = 880, d = .15) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.value = f; o.type = 'sine';
  g.gain.setValueAtTime(.001, actx.currentTime); g.gain.exponentialRampToValueAtTime(.5, actx.currentTime + .01); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d);
  o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d + .02);
}

/* tela sempre acesa durante o treino */
let wl = null;
async function wake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    if (!on && wl) { await wl.release(); wl = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (S.active) wake(true); tickRest(); tickClock(); } });

/* ---------------- ações ---------------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  const fn = ACTIONS[act]; if (fn) { e.preventDefault(); fn(t, e); }
});
const ACTIONS = {
  home: () => go({ name: 'home' }),
  history: () => go({ name: 'history' }),
  open: t => go({ name: 'workout', w: t.dataset.w }),
  start: t => {
    const w = t.dataset.w;
    if (S.active && S.active.w !== w && !confirm(`Descartar ${PROGRAM[S.active.w].title} em andamento?`)) return;
    unlockAudio(); startWorkout(w); render();
  },
  collapse: t => { const k = blockKey(view.w, t.dataset.b); S.collapsed[k] = !S.collapsed[k]; save(); render(); },
  minimapa: t => { const b = t.closest('.minimap'); const f = !b.classList.contains('fechado'); b.classList.toggle('fechado', f); t.querySelector('em').textContent = f ? '⌄' : '⌃'; localStorage.setItem('treino.miniMapa', f ? '0' : '1'); },
  check: t => {
    const row = t.closest('.row'); const k = row.dataset.k, i = +row.dataset.i; const w = view.w;
    let fresh = false;
    if (!S.active || S.active.w !== w) {
      if (S.active && !confirm(`Descartar ${PROGRAM[S.active.w].title} em andamento?`)) return;
      startWorkout(w); fresh = true;
    }
    unlockAudio();
    const id = k.split(':')[1];
    const set = S.active.sets[k][i];
    const wasDone = exDone(w, id);
    if (!set.done) {
      // usa o placeholder (valor anterior) se o campo estiver vazio
      row.querySelectorAll('.cell').forEach(c => { if (c.value === '' && c.placeholder !== '') { c.value = c.placeholder; set[c.dataset.f] = c.placeholder; } });
      set.done = true;
      // descanso: em supersérie só depois do último exercício da rodada
      const bi = +row.closest('.card').dataset.block; const b = PROGRAM[w].blocks[bi];
      const lastInRound = !b.superset || b.items[b.items.length - 1].ex === id;
      if (lastInRound) startRest(getRest(w, bi), { w, bi });
      // exercício (ou supersérie) terminado: recolhe o cartão
      const idsB = b.superset ? b.items.map(x => x.ex) : [b.ex];
      if (idsB.every(x => exDone(w, x))) { S.collapsed[blockKey(w, bi)] = true; saveNow(); row.classList.add('ok'); t.textContent = '✓'; setTimeout(() => { if (view.name === 'workout' && view.w === w) { const y = scrollY; render(); scrollTo(0, y); } }, 450); return; }
    } else set.done = false;
    saveNow();
    if (fresh) { render(); return; }
    if (wasDone !== exDone(w, id) &&!PROGRAM[w].blocks[+row.closest('.card').dataset.block].superset) { render(); return; }
    row.classList.toggle('ok', set.done); t.textContent = set.done ? '✓' : ''; refreshProgress(w);
  },
  copyprev: t => {
    const row = t.closest('.row'); row.querySelectorAll('.cell').forEach(c => { if (c.placeholder) { c.value = c.placeholder; c.dispatchEvent(new Event('input', { bubbles: true })); } });
  },
  addset: t => {
    const w = view.w, bi = +t.dataset.b, n = getCount(w, bi) + 1;
    ondeSalvar(w, bi, `${n} séries`, 'count', m => { m[blockKey(w, bi)] = n; });
  },
  'rest-set': t => openRestSheet(view.w, +t.dataset.b),
  'rest-adj': t => { if (!rest) return; rest.end += (+t.dataset.v) * 1000; rest.beeped = false; $('#restbar').classList.remove('end'); tickRest(); },
  'rest-skip': () => stopRest(),
  ex: t => openExercise(t.dataset.id),
  menu: t => openMenu(view.w, t.dataset.id, +t.dataset.b),
  finish: () => finishWorkout(),
  discard: () => { if (confirm('Descartar este treino? Nada será salvo.')) { fimTmp(); S.active = null; saveNow(); stopRest(); wake(false); go({ name: 'home' }); } },
  'sheet-close': () => closeSheet(),
  settings: () => openSettings(),
  session: t => go({ name: 'session', id: t.dataset.id }),
};

document.addEventListener('input', e => {
  const c = e.target;
  if (c.matches('.cell')) {
    const row = c.closest('.row'); const k = row.dataset.k, i = +row.dataset.i;
    if (S.active && S.active.w !== view.w) return; // outro treino em andamento: não mistura
    if (!S.active) {
      startWorkout(view.w);
      const btn = app.querySelector('[data-act="start"]');
      if (btn) { btn.outerHTML = '<button class="btn-out" data-act="finish">✓ Finalizar</button>'; app.querySelector('.ttl small').textContent = 'Treino de hoje'; }
    }
    ensureSets(view.w);
    S.active.sets[k][i][c.dataset.f] = c.value.replace(',', '.');
    save();
  } else if (c.matches('textarea[data-note]')) {
    S.notes[c.dataset.note] = c.value; save();
    c.style.height = 'auto'; c.style.height = c.scrollHeight + 'px';
  }
});

/* ---------------- finalizar ---------------- */
function finishWorkout() {
  const a = S.active; if (!a) return;
  const w = a.w; const entries = {}; let nsets = 0;
  for (const id of exercisesOf(w)) {
    const k = exKey(w, id);
    const done = (a.sets[k] || []).map((x, i) => ({ ...x, set: i + 1 })).filter(x => x.done)
      .map(x => ({ set: x.set, kg: x.kg === '' ? null : +x.kg, reps: x.reps === '' ? null : +x.reps }));
    if (done.length) { entries[id] = done; nsets += done.length; }
  }
  if (!nsets) { if (confirm('Nenhuma série marcada. Descartar o treino?')) { fimTmp(); S.active = null; saveNow(); stopRest(); go({ name: 'home' }); } return; }
  const [d, t] = progress(w);
  if (d < t && !confirm(`Você fez ${d} de ${t} exercícios. Finalizar mesmo assim?`)) return;
  // séries feitas viram o "anterior" da próxima vez; as não feitas mantêm o valor antigo
  for (const id in entries) {
    const k = exKey(w, id); const old = getPrev(w, id); const rows = a.sets[k] || [];
    S.last[k] = rows.map((x, i) => x.done ? { kg: x.kg === '' ? null : +x.kg, reps: x.reps === '' ? null : +x.reps } : old[i]).filter(Boolean);
  }
  const ses = dbSaveSession({ workout: w, start: a.start, end: Date.now(), entries });
  fimTmp(); S.active = null; saveNow(); DB.flush(); stopRest(); wake(false);
  toast(`Treino salvo! ${nsets} séries · ${fmtDur(ses.end - ses.start)}`);
  go({ name: 'home' });
}

/* ---------------- histórico ---------------- */
const realSessions = () => DB.where('sessions', s => !s.baseline);
function renderHistory() {
  const list = [...realSessions()].sort((a, b) => b.start - a.start);
  app.innerHTML = `<div class="top"><div class="toprow"><button class="back" data-act="home">←</button><div class="ttl"><small>${list.length} treinos</small><h1>Histórico</h1></div></div></div>
    ${list.length ? list.map(h => `<button class="hitem" data-act="session" data-id="${h.id}"><b>${PROGRAM[h.workout]?.title || h.workout}</b><span>${new Date(h.start).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} · ${fmtDur(h.end - h.start)} · ${h.nsets} séries · ${h.vol.toLocaleString('pt-BR')} kg</span></button>`).join('') : '<div class="empty">Nenhum treino finalizado ainda.<br>Os valores “anterior” vieram das suas gravações.</div>'}`;
}
function renderSession(id) {
  const h = DB.get('sessions', id); if (!h) return go({ name: 'history' });
  const sets = DB.where('sets', r => r.sessionId === id);
  const byEx = {}; sets.forEach(r => (byEx[r.exercise] = byEx[r.exercise] || []).push(r));
  app.innerHTML = `<div class="top"><div class="toprow"><button class="back" data-act="${view.from || 'history'}">←</button><div class="ttl"><small>${new Date(h.start).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })}</small><h1>${PROGRAM[h.workout]?.title || h.workout}</h1></div></div></div>
    <p style="margin:4px 16px;color:var(--mut)">${fmtDur(h.end - h.start)} · ${h.nsets} séries · ${h.vol.toLocaleString('pt-BR')} kg de volume</p>
    ${Object.entries(byEx).map(([ex, rs]) => `<div class="hex"><b>${EXERCISES[ex]?.name || ex}</b><div>${rs.sort((a, b) => a.set - b.set).map(s => `${s.set}) ${s.kg != null && !isBW(ex) ? fmtN(s.kg) + ' kg × ' : ''}${fmtN(s.reps)}`).join(' &nbsp; ')}</div></div>`).join('')}
    <button class="discard" id="delsess">Apagar este registro</button>`;
  $('#delsess').onclick = () => { if (confirm('Apagar este treino do histórico e do progresso? (as cargas “anterior” não mudam)')) { DB.remove('sessions', x => x.id === id); DB.remove('sets', x => x.sessionId === id); DB.flush(); go({ name: 'history' }); } };
}

/* ---------------- folhas ---------------- */
function openSheet(html) { const s = $('#sheet'); s.innerHTML = '<div class="grab"></div>' + html; s.classList.remove('hidden'); $('#sheet-bg').classList.remove('hidden'); s.scrollTop = 0; }
function closeSheet() {
  const s = $('#sheet'); s.querySelectorAll('video').forEach(v => { v.pause(); if (v.dataset.url) URL.revokeObjectURL(v.dataset.url); });
  s.innerHTML = ''; s.classList.add('hidden'); $('#sheet-bg').classList.add('hidden');
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2800); }

function openRestSheet(w, bi) {
  const cur = getRest(w, bi);
  const opts = [30, 45, 60, 75, 90, 120, 150, 180];
  openSheet(`<h2>Tempo de descanso</h2><div class="en">${PROGRAM[w].blocks[bi].superset ? 'Conta depois de cada rodada da supersérie' : 'Conta depois de cada série'}</div>
    <div class="restpick">${opts.map(o => `<button data-r="${o}" class="${o === cur ? 'on' : ''}">${mmss(o)}</button>`).join('')}</div>`);
  $('#sheet').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = +b.dataset.r; ondeSalvar(w, bi, `Descanso de ${mmss(r)}`, 'rest', m => { m[blockKey(w, bi)] = r; }); });
}
/* Toda mudança de descanso ou de nº de séries pergunta: só neste treino ou também nos próximos.
   "Só neste" fica em S.tmp[w] e some quando o treino é finalizado ou descartado. */
function ondeSalvar(w, bi, oque, campo, muda) {
  const k = blockKey(w, bi), b = PROGRAM[w].blocks[bi];
  const nome = (b.superset ? b.items.map(x => x.ex) : [b.ex]).map(id => EXERCISES[id].name.split(' (')[0]).join(' + ');
  const hoje = S.active && S.active.w === w;
  const fim = () => { if (S.active) ensureSets(S.active.w); save(); closeSheet(); render(); };
  openSheet(`<h2>Salvar para quando?</h2><div class="en">${oque} · ${nome}</div>
    <button class="opt" id="ow-um">${hoje ? 'Só no treino de hoje' : `Só na próxima vez que fizer o ${PROGRAM[w].title}`}</button>
    <button class="opt" id="ow-todos">${hoje ? 'Hoje e nos próximos treinos' : `Na próxima e em todas as seguintes`}</button>`);
  $('#ow-um').onclick = () => { S.tmp = S.tmp || {}; const t = S.tmp[w] = S.tmp[w] || {}; muda(t[campo] = t[campo] || {}); fim(); };
  $('#ow-todos').onclick = () => { const t = tmpOf(w)[campo]; if (t) delete t[k]; muda(campo === 'rest' ? S.rest : S.setCount); fim(); };
}
function fimTmp() { if (S.active && S.tmp) delete S.tmp[S.active.w]; }
function openMenu(w, id, bi) {
  openSheet(`<h2>${EXERCISES[id].name}</h2><div class="en">${EXERCISES[id].en}</div>
    <button class="opt" id="m-ex">▶ Ver técnica e vídeo</button>
    <button class="opt" id="m-rest">⏱ Mudar descanso (${mmss(getRest(w, bi))})</button>
    <button class="opt" id="m-del">－ Remover última série</button>
    <button class="opt" id="m-reset">↺ Voltar nº de séries ao padrão</button>`);
  $('#m-ex').onclick = () => openExercise(id);
  $('#m-rest').onclick = () => openRestSheet(w, bi);
  $('#m-del').onclick = () => { const n = getCount(w, bi) - 1; if (n < 1) { closeSheet(); return; } ondeSalvar(w, bi, `${n} séries`, 'count', m => { m[blockKey(w, bi)] = n; }); };
  $('#m-reset').onclick = () => { const b = PROGRAM[w].blocks[bi], n = b.superset ? b.rounds : b.sets; ondeSalvar(w, bi, `Voltar ao padrão (${n} séries)`, 'count', m => { m[blockKey(w, bi)] = n; }); };
}

/* ---------------- exercício: vídeo + orientações ---------------- */
function ytId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(url.trim()) ? url.trim() : null);
}
function ytStart(url) { const m = String(url).match(/[?&](?:t|start)=(\d+)/); return m ? +m[1] : 0; }

async function openExercise(id) {
  const E = EXERCISES[id]; const v = vidOf(id);
  let player = `<div class="vid"><div class="novid">Sem vídeo ainda.<br>Cole um link do YouTube ou escolha um vídeo do celular.</div></div>`;
  if (v && v.type === 'yt') {
    const isShort = /shorts\//.test(v.url);
    player = `<div class="vid ${isShort ? 'portrait' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${ytId(v.url)}?playsinline=1&rel=0&modestbranding=1${ytStart(v.url) ? '&start=' + ytStart(v.url) : ''}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  } else if (v && v.type === 'file') {
    player = `<div class="vid" id="vidbox"><div class="novid">Carregando vídeo…</div></div>`;
  }
  const q = encodeURIComponent(`${E.en.replace(/\(.*?\)/g, '')} Jeremy Ethier Built With Science`);
  openSheet(`<h2>${E.name}</h2><div class="en">${E.en}</div>
    ${exFigHTML(id)}
    ${player}${v && v.padrao ? `<div class="vautor">Vídeo: ${E.ytAutor}</div>` : ''}
    <div class="vbtns">
      <button class="pri" id="v-link">🔗 ${v ? 'Trocar vídeo (link)' : 'Colar link do YouTube'}</button>
      <button id="v-file">📁 Vídeo do celular</button>
      <button id="v-search">🔎 Buscar no YouTube</button>
      ${S.videos[id] ? `<button id="v-del">🗑 ${E.yt ? 'Voltar ao vídeo padrão' : 'Remover vídeo'}</button>` : ''}
    </div>
    <div class="meta"><span>${repsLabel(id)}</span><span>${E.unit === 'bw' ? 'Peso corporal' : E.unit === 'add' ? 'Peso corporal + carga extra' : 'Carga em kg'}</span></div>
    <div class="meta"><span>🎯 ${E.muscles}</span></div>
    <h3>Execução</h3><ol>${E.cues.map(c => `<li>${c}</li>`).join('')}</ol>
    <h3>Evite</h3><ul>${E.mistakes.map(c => `<li>${c}</li>`).join('')}</ul>
    <div class="src">Resumo de execução (texto próprio). Para a explicação completa, veja o vídeo do exercício.</div>`);
  if (v && v.type === 'file') {
    const blob = await idbGet(id);
    const box = $('#vidbox');
    if (box) {
      if (blob) { const url = URL.createObjectURL(blob); box.innerHTML = `<video src="${url}" data-url="${url}" controls playsinline loop autoplay muted></video>`; }
      else box.innerHTML = '<div class="novid">Vídeo não encontrado neste aparelho.</div>';
    }
  }
  $('#v-link').onclick = () => {
    const url = prompt('Cole o link do YouTube (vídeo ou shorts):', v && v.type === 'yt' ? v.url : '');
    if (url === null) return;
    if (!ytId(url)) { toast('Link do YouTube não reconhecido'); return; }
    S.videos[id] = { type: 'yt', url: url.trim() }; saveNow(); openExercise(id); if (view.name === 'workout') render();
  };
  $('#v-file').onclick = () => { const f = $('#file-video'); f.value = ''; f.onchange = async () => { const file = f.files[0]; if (!file) return; try { await idbPut(id, file); S.videos[id] = { type: 'file', name: file.name }; saveNow(); toast('Vídeo salvo no aparelho (funciona offline)'); openExercise(id); if (view.name === 'workout') render(); } catch (err) { toast('Não consegui salvar o vídeo: ' + err.message); } }; f.click(); };
  $('#v-search').onclick = () => window.open(`https://www.youtube.com/results?search_query=${q}`, '_blank');
  const del = $('#v-del'); if (del) del.onclick = async () => { if (!confirm('Remover o vídeo deste exercício?')) return; if (v.type === 'file') await idbDel(id); delete S.videos[id]; saveNow(); openExercise(id); if (view.name === 'workout') render(); };
}

/* ---------------- IndexedDB (vídeos locais) ---------------- */
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('treino-videos', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbOp(mode, fn) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('v', mode); const st = tx.objectStore('v'); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); }
const idbPut = (k, v) => idbOp('readwrite', st => st.put(v, k));
const idbGet = k => idbOp('readonly', st => st.get(k));
const idbDel = k => idbOp('readwrite', st => st.delete(k));

/* ---------------- ajustes / backup ---------------- */
function openSettings() {
  openSheet(`<h2>Backup e ajustes</h2><div class="en">Os dados ficam só neste aparelho. Faça backup de vez em quando.</div>
    <button class="opt" id="s-bk">💾 Área de backup (salvar no Drive / restaurar)</button>
    <button class="opt" id="s-links">🔗 Exportar só os links de vídeo</button>
    <h3>Dias de treino</h3>
    <div id="s-days"></div>
    ${S.prog ? '<button class="opt" id="s-prog">↺ Voltar ao programa de treinos original</button>' : ''}
    <button class="opt red" id="s-reset">Apagar tudo e voltar ao início</button>
    <div class="src">Vídeos escolhidos do celular não entram no backup (ficam guardados no aparelho). Links do YouTube entram.</div>`);
  const days = [1, 2, 3, 4, 5, 6, 0];
  $('#s-days').innerHTML = days.map(d => `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 2px;border-bottom:1px solid var(--line)"><span>${DOW[d]}</span><select data-d="${d}" class="field" style="width:auto;margin:0;padding:6px 10px">${['', ...Object.keys(PROGRAM)].map(o => `<option value="${o}" ${S.schedule[d] === o || (!S.schedule[d] && !o) ? 'selected' : ''}>${o ? 'Treino ' + o + (o === 'D' ? ' (extra)' : '') : 'Descanso'}</option>`).join('')}</select></div>`).join('');
  $('#s-days').querySelectorAll('select').forEach(sel => sel.onchange = () => { const d = sel.dataset.d; if (sel.value) S.schedule[d] = sel.value; else delete S.schedule[d]; S.schedule = { ...S.schedule }; saveNow(); render(); });
  $('#s-bk').onclick = () => { closeSheet(); go({ name: 'backup' }); };
  $('#s-links').onclick = () => download('treino-videos.json', JSON.stringify(Object.fromEntries(Object.entries(S.videos).filter(([, v]) => v.type === 'yt')), null, 1));
  if ($('#s-prog')) $('#s-prog').onclick = () => voltaProgOriginal();
  $('#s-reset').onclick = () => { if (confirm('Apagar histórico, progresso, corpo, aeróbico, notas e cargas? Isso não pode ser desfeito.')) { S = blank(); applyProg(); saveNow(); DB.reset(); dbSeed(); closeSheet(); go({ name: 'home' }); } };
}
function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------- início ---------------- */

/* ---------------- instalar no celular ---------------- */
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function homeInstallCard() {
  if (isInstalled() || localStorage.getItem('treino.instalar') === '0') return '';
  return `<div class="wcard inst-card" data-act="instalar" role="button"><div class="wletter"><img src="icons/icon-192.png" alt=""></div><div class="info"><b>Instale o app no celular</b><span>Não ocupa espaço · abre em tela cheia</span></div><button class="inst-x" data-act="instalar-x" aria-label="Dispensar">✕</button></div>`;
}
ACTIONS.instalar = () => openSheet(`<h3 class="inst-h">Instalar no celular</h3>
  <p class="inst-nota">Não ocupa espaço: é um atalho para o site, mas abre como app, em tela cheia e sem internet.</p>
  <div class="inst-sec">iPhone (Safari)</div>
  <ol class="inst-ol"><li>Abra este endereço no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (quadrado com a seta para cima).</li><li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li><li>Abra pelo ícone novo.</li></ol>
  <div class="inst-sec">Android (Chrome)</div>
  <ol class="inst-ol"><li>Toque no menu <b>⋮</b>.</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li></ol>`);
ACTIONS['instalar-x'] = () => { localStorage.setItem('treino.instalar', '0'); render(); };

/* ---------------- arrastar da borda esquerda para voltar (como nos apps do iPhone) ---------------- */
(() => {
  let sx = 0, sy = 0, on = false, dx = 0;
  const ind = document.createElement('div'); ind.className = 'swipe-back'; ind.textContent = '‹'; document.body.appendChild(ind);
  const alvo = () => {
    if (!$('#sheet').classList.contains('hidden')) return () => closeSheet();
    const b = app.querySelector('.top .back'); return b ? () => b.click() : null;
  };
  const reset = () => { on = false; ind.style.transform = ''; ind.style.opacity = 0; };
  document.addEventListener('touchstart', e => {
    const t = e.touches[0]; if (e.touches.length !== 1 || t.clientX > 28 || e.target.closest?.('[data-swipe]') || !alvo()) return;
    sx = t.clientX; sy = t.clientY; dx = 0; on = true;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!on) return; const t = e.touches[0]; dx = t.clientX - sx; const dy = Math.abs(t.clientY - sy);
    if (dy > 40 && dy > dx) return reset();
    if (dx > 10) { e.preventDefault(); const p = Math.min(dx, 120); ind.style.opacity = Math.min(1, p / 80); ind.style.transform = `translate(${p * .6}px,-50%)`; ind.classList.toggle('pronto', dx > 80); }
  }, { passive: false });
  document.addEventListener('touchend', () => { if (!on) return; const fn = dx > 80 ? alvo() : null; reset(); if (fn) fn(); }, { passive: true });
  document.addEventListener('touchcancel', reset, { passive: true });
})();
