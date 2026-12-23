'use strict';
/* =====================================================================
   Banco de dados local (tabelas em localStorage, chave 'treino.db.v1')
   Todas as abas leem daqui.

   sessions : { id, workout, start, end, nsets, vol, baseline? }
   sets     : { id, sessionId, date, workout, exercise, set, kg, reps, e1rm, baseline? }
              (uma linha por série feita: é a base de toda análise de progresso)
   body     : { id, date 'AAAA-MM-DD', weight, bf, note }
   cardio   : { id, date 'AAAA-MM-DD', minutes, types:['corrida'|'natacao'|'bicicleta'|'outro'], other, note }
   ===================================================================== */

const DB_KEY = 'treino.db.v1';
const TABLES = ['sessions', 'sets', 'body', 'cardio'];
const BASE_DATE = new Date(2026, 11, 15, 12).getTime(); // ponto de partida = cargas das gravações (dez/2026)

const DB = (() => {
  let d = read();
  function read() {
    try { const o = JSON.parse(localStorage.getItem(DB_KEY)); if (o) { TABLES.forEach(t => o[t] = o[t] || []); o.meta = o.meta || {}; return o; } } catch (e) {}
    const o = { meta: {} }; TABLES.forEach(t => o[t] = []); return o;
  }
  let t;
  const persist = () => { clearTimeout(t); t = setTimeout(flush, 100); };
  const flush = () => { clearTimeout(t); localStorage.setItem(DB_KEY, JSON.stringify(d)); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  return {
    all: tbl => d[tbl],
    where: (tbl, fn) => d[tbl].filter(fn),
    get: (tbl, id) => d[tbl].find(r => r.id === id),
    insert(tbl, row) { const r = { id: uid(), ...row }; d[tbl].push(r); persist(); return r; },
    insertMany(tbl, rows) { rows.forEach(row => d[tbl].push({ id: uid(), ...row })); persist(); },
    update(tbl, id, patch) { const r = d[tbl].find(x => x.id === id); if (r) Object.assign(r, patch); persist(); return r; },
    remove(tbl, fn) { d[tbl] = d[tbl].filter(r => !fn(r)); persist(); },
    meta: () => d.meta,
    flush,
    dump: () => JSON.parse(JSON.stringify(d)),
    load(o) { d = { meta: o.meta || {} }; TABLES.forEach(x => d[x] = o[x] || []); flush(); },
    reset() { d = { meta: {} }; TABLES.forEach(x => d[x] = []); flush(); },
    csv(tbl) {
      const rows = d[tbl]; if (!rows.length) return '';
      const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
      const cell = v => { if (v == null) return ''; if (Array.isArray(v)) v = v.join('|'); v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      return [cols.join(';'), ...rows.map(r => cols.map(c => cell(c === 'date' || c === 'start' || c === 'end' ? fmtCsvDate(r[c]) : r[c])).join(';'))].join('\n');
    },
  };
})();
function fmtCsvDate(v) { if (typeof v !== 'number') return v; const x = new Date(v); return x.toISOString().slice(0, 16).replace('T', ' '); }

/* força estimada (Epley). Para exercício de peso corporal usa as repetições. */
function e1rm(kg, reps) { if (!reps) return 0; if (!kg) return 0; return Math.round(kg * (1 + reps / 30) * 10) / 10; }

/* grava uma sessão finalizada: 1 linha em sessions + 1 linha por série em sets */
function dbSaveSession({ workout, start, end, entries, baseline }) {
  let nsets = 0, vol = 0;
  for (const ex in entries) entries[ex].forEach(s => { nsets++; vol += (s.kg || 0) * (s.reps || 0); });
  const ses = DB.insert('sessions', { workout, start, end, nsets, vol: Math.round(vol), ...(baseline ? { baseline: true } : {}) });
  const rows = [];
  for (const ex in entries) entries[ex].forEach((s, i) => rows.push({
    sessionId: ses.id, date: start, workout, exercise: ex, set: s.set ?? i + 1,
    kg: s.kg, reps: s.reps, e1rm: e1rm(s.kg, s.reps), ...(baseline ? { baseline: true } : {}),
  }));
  DB.insertMany('sets', rows);
  return ses;
}

/* primeira abertura: grava as cargas das gravações como ponto de partida */
function dbSeed() {
  const m = DB.meta();
  if (!m.seeded) {
    Object.keys(PROGRAM).forEach((w, wi) => {
      const entries = {};
      PROGRAM[w].blocks.forEach(b => (b.superset ? b.items : [b]).forEach(it => {
        if (it.prev && it.prev.length) entries[it.ex] = it.prev.map((p, i) => ({ kg: p.kg, reps: p.reps, set: i + 1 }));
      }));
      dbSaveSession({ workout: w, start: BASE_DATE + wi * 3600e3, end: BASE_DATE + wi * 3600e3, entries, baseline: true });
    });
    m.seeded = true; DB.flush();
  }
  // migra o histórico da versão anterior (ficava dentro do estado do app)
  try {
    const old = JSON.parse(localStorage.getItem('treino.v1'));
    if (old && old.history && old.history.length && !m.migrated) {
      old.history.forEach(h => dbSaveSession({ workout: h.w, start: h.start, end: h.end, entries: h.entries }));
      m.migrated = true; DB.flush();
    }
  } catch (e) {}
}
