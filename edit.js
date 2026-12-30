'use strict';
/* =====================================================================
   Editor de treinos (igual nos dois apps)
   - adicionar exercício (da lista ou criado na hora) no fim do treino
   - reordenar, remover, renomear o treino
   - criar treino novo (vazio ou cópia) e remover treino
   O programa editado fica em S.prog e entra no backup. Sem edição,
   vale o programa do data.js.
   ===================================================================== */
const PROG_DEFAULT = JSON.parse(JSON.stringify(PROGRAM));
const ROT_DEFAULT = [...ROT], EXTRA_DEFAULT = EXTRA;
const EX_BASE = new Set(Object.keys(EXERCISES));

function applyProg() {
  Object.keys(EXERCISES).forEach(id => { if (!EX_BASE.has(id)) { delete EXERCISES[id]; delete MG[id]; } });
  Object.keys(PROGRAM).forEach(k => delete PROGRAM[k]);
  const P = S.prog;
  if (P && P.program) {
    Object.entries(P.ex || {}).forEach(([id, e]) => { EXERCISES[id] = e; MG[id] = e.mg || {}; });
    Object.assign(PROGRAM, P.program); // mesmas referências: mexer em PROGRAM mexe em S.prog
    ROT = (P.rot || []).filter(w => PROGRAM[w]); EXTRA = PROGRAM[P.extra] ? P.extra : null;
  } else {
    Object.assign(PROGRAM, JSON.parse(JSON.stringify(PROG_DEFAULT)));
    ROT = [...ROT_DEFAULT]; EXTRA = EXTRA_DEFAULT;
  }
}
applyProg();

function progEnsure() {
  if (!S.prog) S.prog = { program: { ...PROGRAM }, rot: [...ROT], extra: EXTRA, ex: {} };
}
function progSave() {
  S.prog.program = { ...PROGRAM }; S.prog.rot = ROT.filter(w => PROGRAM[w]); S.prog.extra = PROGRAM[EXTRA] ? EXTRA : null;
  saveNow();
}
const progMudouRotina = () => ROT.join() !== ROT_DEFAULT.join() || EXTRA !== EXTRA_DEFAULT;
function progLabel(padrao) {
  if (!progMudouRotina()) return 'Programa · ' + padrao;
  return 'Programa · ' + (ROT.length ? ROT.join('') : '—') + (EXTRA ? ` + ${EXTRA} extra` : '');
}
// grava descanso / nº de séries ajustados dentro do próprio bloco antes de mudar a ordem
function bake(w) {
  PROGRAM[w].blocks.forEach((b, i) => {
    const k = blockKey(w, i); b.rest = S.rest[k] ?? b.rest; const n = S.setCount[k] ?? (b.superset ? b.rounds : b.sets);
    if (b.superset) b.rounds = n; else b.sets = n;
    delete S.rest[k]; delete S.setCount[k]; delete S.collapsed[k];
  });
  if (S.tmp) delete S.tmp[w];
}
const blockIds = b => b.superset ? b.items.map(x => x.ex) : [b.ex];
const blockName = b => blockIds(b).map(id => EXERCISES[id].name.split(' (')[0]).join(' + ');
const edNorm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const musculosDe = id => { const m = MG[id] || {}; return Object.keys(m).sort((a, b) => m[b] - m[a]).map(k => MUSCLES[k]).join(', '); };

/* ---------- barra no fim do treino ---------- */
function editBarHTML(w) {
  return `<div class="edbar"><button data-act="ed-add" data-w="${w}">＋ Adicionar exercício</button><button data-act="ed-edit" data-w="${w}">✎ Editar treino</button></div>`;
}

/* ---------- adicionar exercício ---------- */
function openAddEx(w) {
  const used = new Set(exercisesOf(w));
  const ids = Object.keys(EXERCISES).filter(id => !used.has(id)).sort((a, b) => EXERCISES[a].name.localeCompare(EXERCISES[b].name, 'pt'));
  const opts = (arr, sel, fmt) => arr.map(v => `<option value="${v}" ${v === sel ? 'selected' : ''}>${fmt(v)}</option>`).join('');
  openSheet(`<h2>Adicionar exercício</h2><div class="en">Entra no fim do ${esc(PROGRAM[w].title)}</div>
    <div class="ed-cfg"><label>Séries<select id="ed-n" class="field">${opts([1, 2, 3, 4, 5, 6], 3, v => v)}</select></label>
      <label>Descanso<select id="ed-r" class="field">${opts([30, 45, 60, 75, 90, 120, 150, 180], 90, v => mmss(v))}</select></label></div>
    <input class="field" id="ed-q" placeholder="🔎 Buscar exercício…" autocomplete="off">
    <div id="ed-list">${ids.map(id => `<button class="ed-ex" data-id="${id}" data-q="${esc(edNorm(EXERCISES[id].name + ' ' + musculosDe(id)))}"><span class="thumb fig">${exThumbSVG(id)}</span><span class="ed-tx"><b>${esc(EXERCISES[id].name)}</b><small>${esc(musculosDe(id) || '—')}</small></span><i>＋</i></button>`).join('') || '<p class="note">Todos os exercícios da lista já estão neste treino.</p>'}</div>
    <button class="opt" id="ed-new">✚ Criar um exercício que não está na lista</button>`);
  $('#ed-q').oninput = e => { const q = edNorm(e.target.value.trim()); document.querySelectorAll('#ed-list .ed-ex').forEach(b => b.style.display = !q || b.dataset.q.includes(q) ? '' : 'none'); };
  document.querySelectorAll('#ed-list .ed-ex').forEach(b => b.onclick = () => addBlock(w, b.dataset.id, +$('#ed-n').value, +$('#ed-r').value));
  $('#ed-new').onclick = () => openNewEx(w, +$('#ed-n').value, +$('#ed-r').value);
}
function addBlock(w, id, sets, rest) {
  progEnsure();
  PROGRAM[w].blocks.push({ ex: id, sets, rest, prev: [] });
  progSave(); if (S.active && S.active.w === w) ensureSets(w);
  closeSheet(); render(); toast(`${EXERCISES[id].name.split(' (')[0]} adicionado`);
  setTimeout(() => { const c = app.querySelector(`.card[data-block="${PROGRAM[w].blocks.length - 1}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
}
function openNewEx(w, sets, rest) {
  const mus = Object.keys(MUSCLES).map(m => `<option value="${m}">${MUSCLES[m]}</option>`).join('');
  openSheet(`<h2>Novo exercício</h2><div class="en">Vai para a lista e para o fim do ${esc(PROGRAM[w].title)}</div>
    <label class="ed-l">Nome</label><input class="field" id="nx-nome" placeholder="Ex.: Crucifixo inverso na máquina">
    <label class="ed-l">Tipo</label><select class="field" id="nx-unit"><option value="kg">Com carga (kg)</option><option value="bw">Peso do corpo</option><option value="add">Peso do corpo + carga extra</option></select>
    <label class="ed-l">Repetições</label><input class="field" id="nx-reps" value="8-12" inputmode="text">
    <label class="ed-l">Músculo principal</label><select class="field" id="nx-m1">${mus}</select>
    <label class="ed-l">Músculo que ajuda (opcional)</label><select class="field" id="nx-m2"><option value="">—</option>${mus}</select>
    <div class="vbtns" style="margin-top:12px"><button class="pri" id="nx-ok">Criar e adicionar</button><button id="nx-volta">Voltar</button></div>`);
  $('#nx-volta').onclick = () => openAddEx(w);
  $('#nx-ok').onclick = () => {
    const name = $('#nx-nome').value.trim(); if (!name) { toast('Dê um nome ao exercício'); return; }
    const m1 = $('#nx-m1').value, m2 = $('#nx-m2').value;
    const mg = { [m1]: 1 }; if (m2 && m2 !== m1) mg[m2] = .5;
    const reps = ($('#nx-reps').value.trim().replace(/\s/g, '') || '8-12');
    const id = 'cx_' + Date.now().toString(36);
    const e = { name, en: 'Exercício criado por você', reps, unit: $('#nx-unit').value, muscles: Object.keys(mg).map(k => MUSCLES[k]).join(', '), cues: [], mistakes: [], mg, custom: true };
    progEnsure(); S.prog.ex = S.prog.ex || {}; S.prog.ex[id] = e; EXERCISES[id] = e; MG[id] = mg;
    addBlock(w, id, sets, rest);
  };
}

/* ---------- editar treino ---------- */
function openEditW(w) {
  const P = PROGRAM[w]; if (!P) return;
  const papel = w === EXTRA ? 'extra' : ROT.includes(w) ? 'rot' : 'fora';
  openSheet(`<h2>Editar treino ${w}</h2><div class="en">As mudanças valem na hora. O histórico não muda.</div>
    <label class="ed-l">Nome</label><input class="field" id="ew-t" value="${esc(P.title)}">
    <label class="ed-l">Descrição</label><input class="field" id="ew-s" value="${esc(P.subtitle || '')}">
    <h3>Exercícios · ordem</h3>
    <div class="ed-rows">${P.blocks.map((b, i) => `<div class="ed-row"><span class="ed-num">${i + 1}</span><span class="ed-nm">${b.superset ? '🔗 ' : ''}${esc(blockName(b))}</span>
      <button data-mv="-1" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button data-mv="1" data-i="${i}" ${i === P.blocks.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button><button class="ed-rm" data-rm="${i}" aria-label="Remover">✕</button></div>`).join('') || '<p class="note">Nenhum exercício ainda.</p>'}</div>
    <button class="opt" id="ew-add">＋ Adicionar exercício</button>
    <h3>Na semana</h3>
    <div class="chips ed-papel"><button data-papel="rot" class="${papel === 'rot' ? 'on' : ''}">No rodízio</button><button data-papel="extra" class="${papel === 'extra' ? 'on' : ''}">Extra (opcional)</button></div>
    <p class="note" style="margin:4px 2px">Rodízio: ${ROT.join(' → ') || '—'}${EXTRA ? ` · extra: ${EXTRA}` : ''}</p>
    <button class="opt red" id="ew-del">🗑 Remover este treino</button>
    <div class="vbtns" style="margin-top:10px"><button class="pri" id="ew-ok">Pronto</button></div>`);
  const salvaNome = () => { const t = $('#ew-t').value.trim(), s = $('#ew-s').value.trim(); if ((t && t !== P.title) || s !== (P.subtitle || '')) { progEnsure(); if (t) P.title = t; P.subtitle = s; progSave(); render(); } };
  $('#ew-t').onchange = salvaNome; $('#ew-s').onchange = salvaNome;
  document.querySelectorAll('.ed-row [data-mv]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, j = i + +b.dataset.mv; if (j < 0 || j >= P.blocks.length) return;
    salvaNome(); progEnsure(); bake(w); [P.blocks[i], P.blocks[j]] = [P.blocks[j], P.blocks[i]]; progSave(); render(); openEditW(w);
  });
  document.querySelectorAll('.ed-row [data-rm]').forEach(b => b.onclick = () => {
    const i = +b.dataset.rm; if (!confirm(`Tirar ${blockName(P.blocks[i])} deste treino? O histórico dele continua salvo.`)) return;
    salvaNome(); progEnsure(); bake(w);
    if (S.active && S.active.w === w) blockIds(P.blocks[i]).forEach(id => delete S.active.sets[exKey(w, id)]);
    P.blocks.splice(i, 1); progSave(); render(); openEditW(w);
  });
  document.querySelectorAll('.ed-papel [data-papel]').forEach(b => b.onclick = () => {
    salvaNome(); progEnsure(); const p = b.dataset.papel;
    if (p === 'extra' && EXTRA !== w) {
      if (EXTRA && PROGRAM[EXTRA] && !ROT.includes(EXTRA)) ROT.push(EXTRA);
      ROT = ROT.filter(x => x !== w); EXTRA = w;
    } else if (p === 'rot' && !ROT.includes(w)) { ROT.push(w); if (EXTRA === w) EXTRA = null; }
    progSave(); render(); openEditW(w);
  });
  $('#ew-add').onclick = () => { salvaNome(); openAddEx(w); };
  $('#ew-ok').onclick = () => { salvaNome(); closeSheet(); };
  $('#ew-del').onclick = () => removeW(w);
}
function removeW(w) {
  if (S.active && S.active.w === w) { toast('Finalize ou descarte o treino em andamento antes'); return; }
  if (Object.keys(PROGRAM).length <= 1) { toast('Precisa ficar pelo menos um treino'); return; }
  if (!confirm(`Remover o ${PROGRAM[w].title}? O histórico dele continua salvo.`)) return;
  progEnsure(); delete PROGRAM[w]; ROT = ROT.filter(x => x !== w); if (EXTRA === w) EXTRA = null;
  const sub = ROT[0] || Object.keys(PROGRAM)[0];
  Object.keys(S.schedule).forEach(d => { if (S.schedule[d] === w) S.schedule[d] = sub; });
  S.schedule = { ...S.schedule }; progSave(); closeSheet(); go({ name: 'home' }); toast('Treino removido');
}

/* ---------- treino novo ---------- */
function openNewW() {
  const letra = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(l => !PROGRAM[l]);
  if (!letra) { toast('Limite de treinos atingido'); return; }
  openSheet(`<h2>Novo treino ${letra}</h2><div class="en">Depois é só adicionar os exercícios.</div>
    <label class="ed-l">Nome</label><input class="field" id="nw-t" value="Treino ${letra}">
    <label class="ed-l">Descrição</label><input class="field" id="nw-s" placeholder="Ex.: Superiores · 45 min">
    <label class="ed-l">Começar</label><select class="field" id="nw-base"><option value="">Vazio</option>${Object.keys(PROGRAM).map(k => `<option value="${k}">Cópia do ${esc(PROGRAM[k].title)}</option>`).join('')}</select>
    <h3>Na semana</h3>
    <div class="chips ed-papel"><button data-papel="rot" class="on">No rodízio</button><button data-papel="extra">Extra (opcional)</button></div>
    <div class="vbtns" style="margin-top:12px"><button class="pri" id="nw-ok">Criar treino</button></div>`);
  let papel = 'rot';
  document.querySelectorAll('.ed-papel [data-papel]').forEach(b => b.onclick = () => { papel = b.dataset.papel; document.querySelectorAll('.ed-papel button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#nw-ok').onclick = () => {
    const base = $('#nw-base').value; progEnsure();
    if (base) bake(base);
    PROGRAM[letra] = { title: $('#nw-t').value.trim() || `Treino ${letra}`, subtitle: $('#nw-s').value.trim(), blocks: base ? JSON.parse(JSON.stringify(PROGRAM[base].blocks)) : [] };
    if (papel === 'extra') { if (EXTRA && PROGRAM[EXTRA]) ROT.push(EXTRA); EXTRA = letra; } else ROT.push(letra);
    progSave(); closeSheet(); go({ name: 'workout', w: letra });
    if (!base) setTimeout(() => openAddEx(letra), 250);
  };
}
function voltaProgOriginal() {
  if (!confirm('Voltar ao programa original? Os treinos e exercícios que você criou ou mudou somem do programa (o histórico continua).')) return;
  if (S.active && !PROG_DEFAULT[S.active.w]) { toast('Finalize o treino em andamento antes'); return; }
  S.prog = null; applyProg(); S.rest = {}; S.setCount = {}; S.collapsed = {}; saveNow(); closeSheet(); go({ name: 'home' }); toast('Programa original de volta');
}

Object.assign(ACTIONS, {
  'ed-add': t => openAddEx(t.dataset.w),
  'ed-edit': t => openEditW(t.dataset.w),
  'ed-neww': () => openNewW(),
});
