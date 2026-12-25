'use strict';
/* =====================================================================
   Dieta › Diário de refeições + leitura do prato por foto (IA).
   Tabela: data/alimentos.json (TACO 4ª ed. + rótulos), por 100 g:
   [nome, grupo, kcal, prot, carb, gord, fibra]. medidas: [regex, rótulo, g].
   Guarda em S.food (entra no backup): dias[AAAA-MM-DD] = { ref: { cafe: [{n,q,k,p,c,g,f}] }, agua, creatina }
   A chave de IA fica só neste aparelho (localStorage 'treino.ia'), fora do backup,
   e a foto vai direto do celular para o provedor escolhido (não passa por servidor nosso).
   ===================================================================== */

let ALIM = null;
fetch('data/alimentos.json?v=1').then(r => r.json()).then(j => { ALIM = j; if (view.name === 'food') render(); }).catch(() => {});
const REFS = [['cafe', 'Café da manhã', '☕'], ['almoco', 'Almoço', '🍽️'], ['lanche', 'Lanche', '🥪'], ['jantar', 'Jantar', '🌙'], ['ceia', 'Ceia e extras', '🍌']];
const FC = { p: '#f0714f', c: '#f2c14e', g: '#4c8dff', f: '#3fb56b' }; // cores dos macros (paleta do app)
const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fnum = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; };
const fr0 = v => Math.round(v).toLocaleString('pt-BR');
const fr1 = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const hojeK = () => ymd(Date.now());

function F() { S.food = Object.assign({ dias: {}, meus: [], rec: [], metaKcal: '' }, S.food || {}); return S.food; }
const diaL = d => F().dias[d] || { ref: {}, agua: 0, creatina: false };
function diaW(d) { const f = F(); return f.dias[d] || (f.dias[d] = { ref: {}, agua: 0, creatina: false }); }
let foodDia = null; const fDia = () => foodDia || hojeK();
function totais(d) {
  const t = { k: 0, p: 0, c: 0, g: 0, f: 0, n: 0 }; const r = diaL(d).ref;
  for (const m in r) for (const i of r[m]) { t.k += i.k; t.p += i.p; t.c += i.c; t.g += i.g; t.f += i.f || 0; t.n++; }
  return t;
}
function metasDia() {
  const c = nutriCalc(); const manual = +F().metaKcal || 0;
  if (c.missing) { const k = manual || 2200; return { kcal: k, prot: k * .25 / 4, carb: k * .5 / 4, fat: k * .25 / 9, fiber: 30, agua: 2500, falta: c.missing }; }
  if (manual) { const fat = Math.max(manual * .25 / 9, .6 * c.W); return { kcal: manual, prot: c.prot, fat, carb: Math.max(0, (manual - c.prot * 4 - fat * 9) / 4), fiber: c.fiber, agua: c.waterAvg * 1000, creat: c.creat, manual: true }; }
  return { kcal: c.kcal, prot: c.prot, carb: c.carb, fat: c.fat, fiber: c.fiber, agua: c.waterAvg * 1000, creat: c.creat };
}
const dietaChips = on => `<div class="chips dchips"><button class="${on === 'food' ? 'on' : ''}" data-act="tab" data-v="food">Diário</button><button class="${on === 'nutri' ? 'on' : ''}" data-act="tab" data-v="nutri">Metas e cálculo</button><button data-act="fcalc">Calculadora</button></div>`;

function renderFood() {
  const d = fDia(), ehHoje = d === hojeK(); const D = diaL(d), t = totais(d), m = metasDia();
  const dt = new Date(parseYmd(d)); const resto = m.kcal - t.k; const pct = Math.min(1, t.k / m.kcal);
  const C = 2 * Math.PI * 52;
  const barra = (l, v, meta, cor) => `<div class="macro"><div class="m-top"><span>${l}</span><em>${fr0(v)} / ${fr0(meta)} g</em></div><div class="m-bar"><i style="width:${Math.min(100, v / meta * 100)}%;background:${cor}"></i></div></div>`;
  const temOntem = totais(ymd(parseYmd(d) - 864e5)).n > 0;
  const refs = REFS.map(([k, l, ico]) => {
    const its = D.ref[k] || []; const kc = its.reduce((a, i) => a + i.k, 0);
    return `<div class="panel refc"><div class="ref-h"><span class="ref-i">${ico}</span><div><b>${l}</b><span>${its.length ? `${fr0(kc)} kcal · ${fr0(its.reduce((a, i) => a + i.p, 0))} g de proteína` : 'vazio'}</span></div><button class="ref-add" data-act="fadd" data-r="${k}" aria-label="Adicionar em ${l}">＋</button></div>
      ${its.map((i, x) => `<button class="ref-it" data-act="fedit" data-r="${k}" data-i="${x}"><span>${esc(i.n)}</span><em>${fr0(i.q)} g</em><b>${fr0(i.k)}</b></button>`).join('')}</div>`;
  }).join('');
  app.innerHTML = `
    <div class="home-h"><div><small>${ehHoje ? 'hoje' : dt.toLocaleDateString('pt-BR', { weekday: 'long' })} · ${dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</small><h1>Dieta</h1></div>
      <div class="dnav"><button data-act="fdia" data-d="-1" aria-label="Dia anterior">‹</button>${ehHoje ? '' : '<button data-act="fdia" data-d="0" class="hj">Hoje</button>'}<button data-act="fdia" data-d="1" aria-label="Próximo dia" ${ehHoje ? 'disabled' : ''}>›</button></div></div>
    ${dietaChips('food')}
    <div class="panel kring">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="t"/><circle cx="60" cy="60" r="52" class="p ${resto < 0 ? 'over' : ''}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 60 60)"/>
        <text x="60" y="60" class="n">${fr0(Math.abs(resto))}</text><text x="60" y="78" class="l">${resto >= 0 ? 'kcal restantes' : 'kcal acima'}</text></svg>
      <div class="kside"><div><b>${fr0(t.k)}</b><span>consumidas</span></div><div><b>${fr0(m.kcal)}</b><span>meta${m.manual ? ' (sua)' : ''}</span></div>
        ${m.falta ? `<button class="mini-link" data-act="tab" data-v="${m.falta === 'peso' ? 'body' : 'nutri'}">Meta provisória: informe ${m.falta === 'peso' ? 'seu peso' : 'altura e idade'}</button>` : ''}</div>
    </div>
    <div class="panel">${barra('🥩 Proteína', t.p, m.prot, FC.p)}${barra('🍚 Carboidrato', t.c, m.carb, FC.c)}${barra('🥑 Gordura', t.g, m.fat, FC.g)}${barra('🥦 Fibra', t.f, m.fiber, FC.f)}</div>
    <div class="panel agua"><div class="m-top"><span>💧 Água</span><em>${fr1(D.agua / 1000)} / ${fr1(m.agua / 1000)} L</em></div><div class="m-bar"><i style="width:${Math.min(100, D.agua / m.agua * 100)}%"></i></div>
      <div class="agua-b"><button data-act="fagua" data-v="200">+200 ml</button><button data-act="fagua" data-v="300">+300</button><button data-act="fagua" data-v="500">+500</button><button data-act="fagua" data-v="-200">−</button>
      <label class="crea"><input type="checkbox" id="f-crea" ${D.creatina ? 'checked' : ''}> creatina${m.creat ? ` ${m.creat} g` : ''}</label></div></div>
    <button class="go foto-b" data-act="ffoto">📷 Fotografar o prato</button>
    ${refs}
    ${!t.n && temOntem ? `<button class="wide-out" data-act="fcopia">Repetir as refeições de ${ehHoje ? 'ontem' : 'um dia antes'}</button>` : ''}
    <button class="wide-out" data-act="fia">⚙️ IA da foto${iaPropria() ? ' · ' + IA_PROV[iaPropria().p].l : ' · configurar'}</button>
    <p class="foot">Valores da tabela TACO (UNICAMP) e rótulos médios. A foto dá uma estimativa: confira as porções. Pese a comida quando puder: a olho, a porção costuma ser subestimada.</p>`;
  $('#f-crea').onchange = e => { diaW(d).creatina = e.target.checked; saveNow(); };
}
ACTIONS.fdia = t => { const v = +t.dataset.d; foodDia = v === 0 ? null : ymd(parseYmd(fDia()) + v * 864e5); if (foodDia >= hojeK()) foodDia = null; render(); };
ACTIONS.fagua = t => { const D = diaW(fDia()); D.agua = Math.max(0, D.agua + (+t.dataset.v)); saveNow(); render(); };
ACTIONS.fcopia = () => { const d = fDia(), o = diaL(ymd(parseYmd(d) - 864e5)); diaW(d).ref = JSON.parse(JSON.stringify(o.ref)); saveNow(); toast('Refeições copiadas: ajuste o que mudou'); render(); };
ACTIONS.fadd = t => foodBusca(t.dataset.r);
ACTIONS.fcalc = () => foodBusca(null);
ACTIONS.fedit = t => { const k = t.dataset.r, i = +t.dataset.i; const it = diaL(fDia()).ref[k][i]; const q = it.q || 100; foodPorcao([it.n, -1, it.k / q * 100, it.p / q * 100, it.c / q * 100, it.g / q * 100, (it.f || 0) / q * 100], k, i); };

/* a tela de metas ganha as abas do diário e a meta própria */
const renderNutri0 = renderNutri;
renderNutri = function () {
  renderNutri0();
  const h = app.querySelector('.home-h');
  if (h) h.insertAdjacentHTML('afterend', `${dietaChips('nutri')}
    <div class="panel form"><label>Meta de calorias própria (opcional)<input id="n-manual" class="field" inputmode="numeric" value="${F().metaKcal || ''}" placeholder="vazio = usar a calculada abaixo"></label></div>`);
  const i = $('#n-manual'); if (i) i.onchange = () => { F().metaKcal = fnum(i.value) || ''; saveNow(); toast(F().metaKcal ? 'Meta própria salva' : 'Usando a meta calculada'); };
};

/* ---------- busca, porção e alimento próprio ---------- */
function listaAlimentos() { return [...F().meus, ...(ALIM ? ALIM.itens : [])]; }
function foodBusca(ref, q0 = '') {
  const nome = ref ? REFS.find(r => r[0] === ref)[1] : null;
  openSheet(`<h2>${ref ? 'Adicionar em ' + nome : 'Calculadora de calorias'}</h2><div class="en">${ref ? 'Busque o alimento e informe a porção' : 'Consulte qualquer alimento sem lançar no diário'}</div>
    ${ref ? `<button class="wide-out sh" data-act="ffoto" data-r="${ref}">📷 Ler pela foto do prato</button>` : ''}
    <input id="fb-q" class="field" placeholder="Buscar: arroz, frango, ovo, whey…" autocomplete="off" value="${esc(q0)}">
    <div id="fb-l" class="fb-l"></div>
    <button class="wide-out sh" id="fb-novo">＋ Cadastrar alimento ou receita própria</button>`);
  const lista = () => {
    const q = semAcento($('#fb-q').value.trim()); const todos = listaAlimentos(); let res;
    if (!q) { const rec = F().rec.map(n => todos.find(a => a[0] === n)).filter(Boolean); res = rec.length ? rec : todos.filter(a => /^(Arroz, tipo 1, cozido|Feijão, carioca, cozido|Frango, peito, sem pele, grelhado|Ovo, de galinha, inteiro, cozido|Banana, prata, crua|Pão, trigo, francês|Whey)/.test(a[0])); }
    else {
      const tk = q.split(/\s+/); const raro = /coracao|figado|moela|com pele|miudo|lingua|sobrecoxa|asa/;
      res = todos.map(a => [a, semAcento(a[0])]).filter(([, n]) => tk.every(x => n.includes(x)))
        .sort((x, y) => (y[1].startsWith(tk[0]) - x[1].startsWith(tk[0])) || (raro.test(x[1]) - raro.test(y[1])) || x[1].length - y[1].length).slice(0, 40).map(x => x[0]);
    }
    $('#fb-l').innerHTML = (!q && res.length ? `<div class="fb-t">${F().rec.length ? 'Recentes' : 'Sugestões'}</div>` : '') + (res.length ? res.map(a => `<button class="fb-i" data-n="${esc(a[0])}"><div><b>${esc(a[0])}</b><span>${a[1] === -1 ? 'meu alimento' : ALIM ? ALIM.grupos[a[1]] : ''}</span></div><em>${fr0(a[2])}<small>kcal/100 g</small></em></button>`).join('')
      : `<p class="note">${ALIM ? 'Nada encontrado. Tente outro nome ou cadastre abaixo.' : 'Carregando a tabela de alimentos…'}</p>`);
  };
  $('#fb-q').oninput = lista; lista();
  $('#fb-l').onclick = e => { const b = e.target.closest('.fb-i'); if (!b) return; const a = listaAlimentos().find(x => x[0] === b.dataset.n); if (a) foodPorcao(a, ref, null, $('#fb-q').value); };
  $('#fb-novo').onclick = () => foodNovo(ref, $('#fb-q').value);
}
function medidasDe(nome) {
  const n = nome.toLowerCase(); const out = [];
  if (ALIM && ALIM.medidas) for (const [re, rot, g] of ALIM.medidas) { try { if (new RegExp(re, 'i').test(n) && !out.find(o => o[0] === rot)) out.push([rot, g]); } catch (e) {} }
  return out.slice(0, 4);
}
function foodPorcao(a, ref, idx, q0 = '') {
  const editando = idx != null; const atual = editando ? diaL(fDia()).ref[ref][idx] : null;
  const med = medidasDe(a[0]); const ini = atual ? atual.q : med.length ? med[0][1] : 100;
  const meu = a[1] === -1 && F().meus.includes(a);
  openSheet(`<h2>${esc(a[0])}</h2><div class="en">${fr0(a[2])} kcal · P ${fr1(a[3])} g · C ${fr1(a[4])} g · G ${fr1(a[5])} g por 100 g</div>
    <label>Quantidade (g ou ml)<input id="fp-q" class="field big" inputmode="decimal" value="${fmtN(Math.round(ini))}"></label>
    <div class="quick wrap" id="fp-m">${med.map(([l, g]) => `<button data-g="${g}">1 ${l} · ${g} g</button><button data-g="${g * 2}">2 · ${g * 2} g</button>`).join('')}${[50, 100, 150, 200].map(g => `<button data-g="${g}">${g} g</button>`).join('')}</div>
    <div class="fp-res" id="fp-r"></div>
    ${ref || editando ? `<button class="go" id="fp-ok">${editando ? 'Salvar' : 'Adicionar'}</button>` : `<div class="quick wrap" id="fp-ref">${REFS.map(([k, l]) => `<button data-r="${k}">＋ ${l}</button>`).join('')}</div>`}
    ${editando ? '<button class="discard" id="fp-del">Remover do diário</button>' : `<button class="wide-out sh" id="fp-volta">← Voltar à busca</button>`}
    ${meu ? '<button class="discard" id="fp-apaga">Apagar este alimento cadastrado</button>' : ''}`);
  const calc = () => { const q = fnum($('#fp-q').value); const f = q / 100; return { n: a[0], q, k: a[2] * f, p: a[3] * f, c: a[4] * f, g: a[5] * f, f: (a[6] || 0) * f }; };
  const show = () => { const x = calc(); $('#fp-r').innerHTML = resHTML(x.k, x.p, x.c, x.g); };
  $('#fp-q').oninput = show; show();
  $('#fp-m').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#fp-q').value = b.dataset.g; show(); };
  const gravar = r => {
    const x = calc(); if (!x.q) return toast('Informe a quantidade');
    const D = diaW(fDia()); D.ref[r] = D.ref[r] || [];
    if (editando) D.ref[r][idx] = x; else { D.ref[r].push(x); const f = F(); f.rec = [a[0], ...f.rec.filter(n => n !== a[0])].slice(0, 12); }
    saveNow(); render();
    if (editando) closeSheet(); else { toast(`${a[0].split(',')[0]} adicionado · ${fr0(x.k)} kcal`); foodBusca(r); }
  };
  const ok = $('#fp-ok'); if (ok) ok.onclick = () => gravar(ref);
  const rf = $('#fp-ref'); if (rf) rf.onclick = e => { const b = e.target.closest('button'); if (b) gravar(b.dataset.r); };
  const del = $('#fp-del'); if (del) del.onclick = () => { diaW(fDia()).ref[ref].splice(idx, 1); saveNow(); closeSheet(); render(); };
  const vt = $('#fp-volta'); if (vt) vt.onclick = () => foodBusca(ref, q0);
  const ap = $('#fp-apaga'); if (ap) ap.onclick = () => { if (confirm('Apagar este alimento da sua lista? (o que já foi lançado no diário fica)')) { const f = F(); f.meus = f.meus.filter(x => x !== a); f.rec = f.rec.filter(n => n !== a[0]); saveNow(); foodBusca(ref); } };
}
const resHTML = (k, p, c, g) => `<div class="big"><b>${fr0(k)}</b><span>kcal</span></div><div><b style="color:${FC.p}">${fr1(p)} g</b><span>proteína</span></div><div><b style="color:${FC.c}">${fr1(c)} g</b><span>carbo</span></div><div><b style="color:${FC.g}">${fr1(g)} g</b><span>gordura</span></div>`;
function foodNovo(ref, nome = '') {
  openSheet(`<h2>Alimento próprio</h2><div class="en">Copie do rótulo. Se o rótulo traz por porção, informe o tamanho da porção.</div>
    <label>Nome<input id="fn-n" class="field" value="${esc(nome)}" placeholder="ex. Iogurte proteico da marca X"></label>
    <label>Os valores abaixo são para quantos gramas (ou ml)?<input id="fn-b" class="field" inputmode="decimal" value="100"></label>
    <div class="frow two"><label>Calorias (kcal)<input id="fn-k" class="field" inputmode="decimal"></label><label>Proteína (g)<input id="fn-p" class="field" inputmode="decimal"></label></div>
    <div class="frow two"><label>Carboidrato (g)<input id="fn-c" class="field" inputmode="decimal"></label><label>Gordura (g)<input id="fn-g" class="field" inputmode="decimal"></label></div>
    <label>Fibra (g) · opcional<input id="fn-f" class="field" inputmode="decimal"></label>
    <button class="go" id="fn-ok">Salvar alimento</button><button class="wide-out sh" id="fn-v">← Voltar à busca</button>`);
  $('#fn-v').onclick = () => foodBusca(ref);
  $('#fn-ok').onclick = () => {
    const n = $('#fn-n').value.trim().slice(0, 60), b = fnum($('#fn-b').value) || 100; const v = id => fnum($(id).value) / b * 100;
    let k = v('#fn-k'); const p = v('#fn-p'), c = v('#fn-c'), g = v('#fn-g');
    if (!n) return toast('Dê um nome ao alimento');
    if (!k && !(p || c || g)) return toast('Informe as calorias ou os macros');
    if (!k) k = p * 4 + c * 4 + g * 9;
    const f = F(); f.meus = f.meus.filter(x => x[0] !== n); const a = [n, -1, k, p, c, g, v('#fn-f')]; f.meus.unshift(a); saveNow(); foodPorcao(a, ref, null);
  };
}

/* ---------- foto do prato: a IA estima, você confere e lança ---------- */
const IA_PROV = {
  gemini: { l: 'Google Gemini', free: true, onde: 'aistudio.google.com › Get API key (grátis, só precisa da conta Google)', ph: 'AIza…' },
  claude: { l: 'Claude (Anthropic)', onde: 'console.anthropic.com › API keys (pago por uso)', ph: 'sk-ant-…' },
  openai: { l: 'OpenAI (ChatGPT)', onde: 'platform.openai.com › API keys (pago por uso)', ph: 'sk-…' },
};
function iaPropria() { try { const x = JSON.parse(localStorage.getItem('treino.ia') || 'null'); return x && x.k && IA_PROV[x.p] ? x : null; } catch (e) { return null; } }
ACTIONS.fia = () => iaConfig();
function iaConfig(depois) {
  const x = iaPropria();
  openSheet(`<h2>IA para ler o prato</h2><div class="en">A foto vai direto do seu celular para a IA escolhida. A chave fica guardada só neste aparelho (não entra no backup).</div>
    <label>Provedor<select id="ia-p" class="field">${Object.entries(IA_PROV).map(([k, p]) => `<option value="${k}" ${(x ? x.p : 'gemini') === k ? 'selected' : ''}>${p.l}${p.free ? ' · grátis' : ''}</option>`).join('')}</select></label>
    <label>Chave da API<input id="ia-k" class="field" type="password" autocomplete="off" placeholder="${x ? '•••• ' + x.k.slice(-4) + ' (salva)' : IA_PROV.gemini.ph}"></label>
    <p class="note" id="ia-onde">Onde criar: ${IA_PROV[x ? x.p : 'gemini'].onde}</p>
    <button class="go" id="ia-ok">Salvar chave</button>
    ${x ? '<button class="discard" id="ia-del">Remover chave deste aparelho</button>' : ''}
    <p class="note">O Gemini tem cota grátis diária, suficiente para fotografar todas as refeições. Nos outros, o custo de cada foto vai para a conta dona da chave.</p>`);
  $('#ia-p').onchange = e => { $('#ia-onde').textContent = 'Onde criar: ' + IA_PROV[e.target.value].onde; $('#ia-k').placeholder = IA_PROV[e.target.value].ph; };
  $('#ia-ok').onclick = () => {
    const p = $('#ia-p').value; let k = $('#ia-k').value.trim();
    if (!k && x) k = x.k;
    if (!/^[\w.-]{20,300}$/.test(k)) return toast('Cole a chave inteira');
    localStorage.setItem('treino.ia', JSON.stringify({ p, k })); toast('Chave salva neste aparelho');
    if (depois) depois(); else { closeSheet(); render(); }
  };
  const del = $('#ia-del'); if (del) del.onclick = () => { localStorage.removeItem('treino.ia'); toast('Chave removida'); closeSheet(); render(); };
}

function refDaHora() { const h = new Date().getHours(); return h < 10 ? 'cafe' : h < 15 ? 'almoco' : h < 18 ? 'lanche' : h < 22 ? 'jantar' : 'ceia'; }
function fotoEncolher(arq) {
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(arq), img = new Image();
    img.onload = () => {
      const e = Math.min(1, 1280 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * e); c.height = Math.round(img.height * e); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('imagem')); };
    img.src = url;
  });
}

const IA_PROMPT = `Você é nutricionista. Analise a foto de uma refeição (comida brasileira comum) e estime cada alimento visível.
Responda SOMENTE com JSON, sem texto fora dele, no formato:
{"comida": true|false, "obs": "observação curta em português (ex.: molho ou óleo não visível pode somar calorias)", "itens": [{"nome": "nome do alimento em português, com o preparo (ex.: Arroz branco cozido)", "gramas": número, "kcal": número, "prot": número, "carb": número, "gord": número, "fibra": número, "certeza": "alta"|"media"|"baixa"}]}
Regras: estime a porção em gramas pelo tamanho do prato, talheres e mãos; use valores da tabela TACO para o total daquela porção (não por 100 g); separe os alimentos (arroz, feijão, carne, salada...); se não houver comida, "comida": false e "itens": [].`;

async function iaLer(b64) {
  const x = iaPropria(); if (!x) throw Object.assign(new Error('sem chave'), { code: 'nokey' });
  let r, txt;
  if (x.p === 'gemini') {
    // tenta modelos em ordem: se um estiver sobrecarregado (503), sem cota (429) ou aposentado (404), passa ao próximo
    const body = JSON.stringify({ contents: [{ parts: [{ text: IA_PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: { responseMimeType: 'application/json', temperature: .2 } });
    let err = null;
    for (const model of ['gemini-flash-latest', 'gemini-3.5-flash', 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite']) {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': x.k }, body });
      if (r.ok) { const j = await r.json(); txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); if (txt) { err = null; break; } err = Object.assign(new Error('json'), { code: 'json' }); continue; }
      err = Object.assign(new Error('http'), { code: r.status, body: await r.text().catch(() => '') });
      if (![404, 429, 500, 503].includes(r.status)) break;
    }
    if (err) throw err;
  } else if (x.p === 'claude') {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': x.k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1500, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text: IA_PROMPT }] }] }),
    });
    if (!r.ok) throw Object.assign(new Error('http'), { code: r.status, body: await r.text().catch(() => '') });
    const j = await r.json(); txt = (j.content || []).map(c => c.text || '').join('');
  } else {
    r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + x.k },
      body: JSON.stringify({ model: 'gpt-4o-mini', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: IA_PROMPT }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64 } }] }] }),
    });
    if (!r.ok) throw Object.assign(new Error('http'), { code: r.status, body: await r.text().catch(() => '') });
    const j = await r.json(); txt = j.choices?.[0]?.message?.content || '';
  }
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw Object.assign(new Error('json'), { code: 'json' });
  const d = JSON.parse(m[0]);
  d.itens = (Array.isArray(d.itens) ? d.itens : []).map(i => ({ nome: String(i.nome || 'Alimento').slice(0, 60), gramas: Math.max(1, +i.gramas || 100), kcal: +i.kcal || 0, prot: +i.prot || 0, carb: +i.carb || 0, gord: +i.gord || 0, fibra: +i.fibra || 0, certeza: i.certeza }));
  return d;
}
function iaErro(e) {
  const c = e.code;
  if (!navigator.onLine) return 'Sem internet: a leitura por foto precisa de conexão';
  if (c === 400 && /API_KEY|api key/i.test(e.body || '')) return 'A chave foi recusada: confira em ⚙️ IA da foto';
  return { 401: 'A chave foi recusada: confira em ⚙️ IA da foto', 403: 'A chave não tem permissão: confira em ⚙️ IA da foto', 402: 'A conta da IA está sem crédito', 429: 'Limite da IA atingido por agora. Tente daqui a pouco.', 413: 'Foto grande demais', json: 'A IA respondeu fora do formato. Tente de novo.' }[c] || 'Não consegui ler a foto agora. Tente de novo.';
}
function foodFoto(ref) {
  if (!iaPropria()) return iaConfig(() => foodFoto(ref));
  let inp = $('#file-foto');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'file-foto'; inp.accept = 'image/*'; inp.hidden = true; document.body.appendChild(inp); }
  inp.value = '';
  inp.onchange = async () => {
    const arq = inp.files[0]; if (!arq) return;
    let dataUrl; try { dataUrl = await fotoEncolher(arq); } catch (e) { return toast('Não consegui abrir essa imagem'); }
    openSheet(`<h2>Lendo o prato…</h2><div class="en">Identificando os alimentos e estimando as porções</div>
      <div class="foto-prev lendo"><img src="${dataUrl}" alt=""><i></i></div>`);
    try {
      const d = await iaLer(dataUrl.split(',')[1]);
      if (!d.comida && !d.itens.length) { toast('Não achei comida nessa foto. Tente de novo, mais de perto.'); return foodBusca(ref || refDaHora()); }
      fotoRevisar(d, ref || refDaHora(), dataUrl);
    } catch (e) { toast(iaErro(e)); if (e.code === 'nokey') iaConfig(); else foodBusca(ref || refDaHora()); }
  };
  inp.click();
}
function fotoRevisar(d, ref, dataUrl) {
  // cada linha guarda os valores por grama para reescalar quando a quantidade muda
  const L = d.itens.map(i => ({ n: i.nome, q: i.gramas, por: [i.kcal, i.prot, i.carb, i.gord, i.fibra].map(v => v / i.gramas), c: i.certeza }));
  let alvo = ref;
  const v = (l, j) => l.por[j] * l.q;
  const desenha = () => {
    const t = L.reduce((a, l) => [a[0] + v(l, 0), a[1] + v(l, 1), a[2] + v(l, 2), a[3] + v(l, 3)], [0, 0, 0, 0]);
    openSheet(`<h2>Confira o prato</h2><div class="en">Estimativa pela foto: ajuste nome, quantidade ou calorias antes de lançar</div>
      <div class="foto-prev"><img src="${dataUrl}" alt=""></div>
      ${d.obs ? `<p class="note">${esc(d.obs)}</p>` : ''}
      <div class="ft-l">${L.map((l, i) => `<div class="ft-i ${l.c === 'baixa' ? 'duv' : ''}" data-i="${i}">
        <input class="ft-n" value="${esc(l.n)}" aria-label="Alimento">
        <label><input class="ft-q" inputmode="decimal" value="${Math.round(l.q)}"><span>g</span></label>
        <label><input class="ft-k" inputmode="decimal" value="${Math.round(v(l, 0))}"><span>kcal</span></label>
        <button class="ft-x" aria-label="Remover">×</button>
        <small>P ${fr1(v(l, 1))} · C ${fr1(v(l, 2))} · G ${fr1(v(l, 3))} g${l.c === 'baixa' ? ' · confira este' : ''}</small></div>`).join('') || '<p class="note">Nenhum item. Adicione pela busca.</p>'}</div>
      <div class="fp-res">${resHTML(t[0], t[1], t[2], t[3])}</div>
      <h3>Lançar em</h3>
      <div class="quick wrap" id="ft-ref">${REFS.map(([k, l]) => `<button data-r="${k}" class="${k === alvo ? 'on' : ''}">${l}</button>`).join('')}</div>
      <button class="go" id="ft-ok" ${L.length ? '' : 'disabled'}>Lançar no diário</button>
      <button class="wide-out sh" id="ft-outra">Tirar outra foto</button>`);
    const s = $('#sheet');
    s.querySelectorAll('.ft-i').forEach(el => {
      const l = L[+el.dataset.i];
      el.querySelector('.ft-n').onchange = e => { l.n = e.target.value.trim() || l.n; };
      el.querySelector('.ft-q').onchange = e => { const q = fnum(e.target.value); if (q > 0) l.q = q; desenha(); };
      el.querySelector('.ft-k').onchange = e => { const k = fnum(e.target.value); if (k >= 0 && v(l, 0) > 0) { const f = k / v(l, 0); l.por = l.por.map(x => x * f); } else if (k > 0) l.por[0] = k / l.q; desenha(); };
      el.querySelector('.ft-x').onclick = () => { L.splice(+el.dataset.i, 1); desenha(); };
    });
    $('#ft-ref').onclick = e => { const b = e.target.closest('button'); if (b) { alvo = b.dataset.r; desenha(); } };
    $('#ft-outra').onclick = () => foodFoto(alvo);
    $('#ft-ok').onclick = () => {
      const D = diaW(fDia()); D.ref[alvo] = D.ref[alvo] || [];
      for (const l of L) D.ref[alvo].push({ n: l.n, q: l.q, k: v(l, 0), p: v(l, 1), c: v(l, 2), g: v(l, 3), f: v(l, 4) });
      saveNow(); closeSheet(); render(); toast(`${L.length} ${L.length === 1 ? 'item lançado' : 'itens lançados'} · ${fr0(L.reduce((a, l) => a + v(l, 0), 0))} kcal`);
    };
  };
  desenha();
}
ACTIONS.ffoto = t => foodFoto(t.dataset.r || null);
