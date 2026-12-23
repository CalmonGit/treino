'use strict';
/* =====================================================================
   Aba Alimentação: metas diárias e semanais calculadas a partir de
   - composição corporal (aba Corpo: último peso e % de gordura)
   - treino real das últimas 4 semanas (sessões, duração, aeróbico)
   - perfil (sexo, idade, altura, rotina fora do treino, objetivo)
   Referências no fim do arquivo / da tela.
   ===================================================================== */

const NUTRI_DEFAULT = { sex: 'M', age: '', height: '', activity: 'leve', goal: 'leanbulk' };
const ACT = { sentado: { f: 1.2, l: 'Sentado a maior parte do dia' }, leve: { f: 1.35, l: 'Leve (anda um pouco, em pé às vezes)' }, ativo: { f: 1.5, l: 'Ativo (em pé / caminha bastante)' } };
// Objetivos: faixas de consenso (Iraki et al. 2019; Helms et al. 2014; Garthe et al. 2011/2013),
// as mesmas que o Jeremy Ethier (Built With Science) costuma recomendar nos vídeos de bulk/cut.
const GOALS = {
  bulk: { l: 'Bulking', ico: '📈', kcal: 1.15, rate: 0.005, txt: 'superávit de ~15%', pace: 'ganho de ~0,5% do peso por semana', who: 'Ganha mais rápido, mas leva mais gordura junto. Faz sentido para quem está magro (homens <12%, mulheres <20%) ou é bem iniciante.' },
  leanbulk: { l: 'Lean bulk', ico: '🌱', kcal: 1.075, rate: 0.0025, txt: 'superávit de ~5–10% (+200–300 kcal)', pace: 'ganho de ~0,25% do peso por semana (~1 kg/mês a cada 100 kg)', who: 'Ganho de músculo com pouca gordura. É o padrão para quem já treina e está com gordura baixa ou média (homens 10–18%, mulheres 18–26%).' },
  maintain: { l: 'Manter / recomposição', ico: '⚖️', kcal: 1.0, rate: 0, txt: 'manutenção', pace: 'peso estável; perde gordura e ganha músculo devagar', who: 'Bom para iniciantes, para quem volta de uma pausa ou está numa faixa intermediária de gordura. Exige proteína alta e progressão no treino.' },
  cut: { l: 'Cutting', ico: '🔥', kcal: 0.80, rate: -0.0075, txt: 'déficit de ~20%', pace: 'perda de ~0,5–1% do peso por semana', who: 'Para baixar gordura, com prioridade para quem está acima de ~20% (homens) ou ~30% (mulheres). Mantenha o treino pesado para preservar o músculo.' },
};
function suggestGoal(bf, sex) {
  if (bf == null) return null; const o = sex === 'F' ? 8 : 0;
  if (bf > 20 + o) return 'cut'; if (bf > 15 + o) return 'maintain'; if (bf >= 10 + o) return 'leanbulk'; return 'bulk';
}
// MET do Compêndio de Atividades Físicas (Ainsworth/Herrmann 2024); usa-se MET−1 (gasto acima do repouso)
const MET = { musculacao: 5.0, corrida: 9.0, natacao: 7.0, bicicleta: 7.5, outro: 6.0 };

function nutriProfile() { const p = Object.assign({}, NUTRI_DEFAULT, S.profile || {}); if (!GOALS[p.goal]) p.goal = p.goal === 'recomp' ? 'maintain' : 'leanbulk'; return p; }

/* média semanal de treino real (últimas 4 semanas); sem dados, usa o plano */
function trainingLoad() {
  const start = Date.now() - 28 * DAY;
  const ses = realSessions(); const sesP = ses.filter(s => s.start >= start);
  const car = DB.all('cardio'); const carP = car.filter(r => parseYmd(r.date) >= start);
  const firstS = ses.length ? Math.min(...ses.map(s => s.start)) : null;
  const firstC = car.length ? Math.min(...car.map(r => parseYmd(r.date))) : null;
  const est = !ses.length;
  const wS = spanWeeks(start, firstS), wC = spanWeeks(start, firstC);
  const perWeek = est ? 3 : sesP.length / wS;
  const durH = est ? 65 / 60 : (sesP.length ? sesP.reduce((a, s) => a + (s.end - s.start), 0) / sesP.length / 3600e3 : 0);
  const cardioByType = { corrida: 0, natacao: 0, bicicleta: 0, outro: 0 };
  let carEst = !car.length;
  if (carEst) cardioByType.outro = 90; // plano: 3 × 30 min
  else carP.forEach(r => { const t = r.types && r.types.length ? r.types : ['outro']; t.forEach(k => cardioByType[k] += (+r.minutes || 0) / t.length / wC); });
  const cardioMin = Object.values(cardioByType).reduce((a, b) => a + b, 0);
  return { perWeek, durH: Math.min(durH, 2.5), cardioByType, cardioMin, est, carEst };
}

function nutriCalc() {
  const p = nutriProfile();
  const body = [...DB.all('body')].sort((a, b) => a.date < b.date ? -1 : 1);
  const lw = [...body].reverse().find(r => r.weight); const lf = [...body].reverse().find(r => r.bf);
  const W = lw ? lw.weight : null; const BF = lf ? lf.bf : null;
  if (!W) return { missing: 'peso' };
  const FFM = BF != null ? W * (1 - BF / 100) : null;
  const age = +p.age, H = +p.height;
  let bmr, bmrEq;
  if (FFM) { bmr = 370 + 21.6 * FFM; bmrEq = 'Katch-McArdle (usa massa magra)'; }
  else if (age && H) { bmr = 10 * W + 6.25 * H - 5 * age + (p.sex === 'F' ? -161 : 5); bmrEq = 'Mifflin-St Jeor'; }
  else return { missing: 'perfil', W };
  const L = trainingLoad();
  const exWeek = (MET.musculacao - 1) * W * L.durH * L.perWeek
    + Object.entries(L.cardioByType).reduce((a, [k, min]) => a + (MET[k] - 1) * W * min / 60, 0);
  const tdee = bmr * ACT[p.activity].f + exWeek / 7;
  const kcal = Math.round(tdee * GOALS[p.goal].kcal / 10) * 10;

  // proteína
  let prot, protTxt;
  if (FFM) { const f = p.goal === 'cut' ? 2.6 : 2.2; prot = f * FFM; protTxt = `${f} g/kg de massa magra`; }
  else { const f = p.goal === 'cut' ? 2.2 : 1.8; prot = f * W; protTxt = `${f} g/kg de peso`; }
  // gordura: 25% das kcal, mínimo 0,6 g/kg
  const fat = Math.max(kcal * 0.25 / 9, 0.6 * W);
  // carboidrato: o restante
  const carb = Math.max(0, (kcal - prot * 4 - fat * 9) / 4);
  const fiber = Math.max(p.sex === 'F' ? 25 : 30, 14 * kcal / 1000);
  // água: ~35 ml/kg/dia + reposição do exercício (0,4–0,8 L/h → 0,6 L/h)
  const exH = L.perWeek * L.durH + L.cardioMin / 60;
  const waterRest = 0.035 * W;
  const waterTrain = waterRest + 0.6 * (L.durH + (L.cardioMin / 60) / 3);
  const waterAvg = waterRest + 0.6 * exH / 7;
  // creatina monoidratada
  const creat = W >= 90 ? 5 : W < 60 ? 3 : 5;
  const load = Math.round(0.3 * W);
  return { p, W, BF, FFM, bmr, bmrEq, L, exWeek, tdee, kcal, prot, protTxt, fat, carb, fiber, waterRest, waterTrain, waterAvg, creat, load, exH };
}

function renderNutri() {
  const p = nutriProfile(); const c = nutriCalc();
  const lastBf = ([...DB.all('body')].sort((a, b) => a.date < b.date ? 1 : -1).find(r => r.bf) || {}).bf ?? null;
  const sug = suggestGoal(lastBf, p.sex);
  const r0 = v => Math.round(v); const r1 = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
  const profileForm = `
    <div class="panel form">
      <div class="frow two">
        <label>Sexo<select id="n-sex" class="field"><option value="M" ${p.sex === 'M' ? 'selected' : ''}>Masculino</option><option value="F" ${p.sex === 'F' ? 'selected' : ''}>Feminino</option></select></label>
        <label>Idade<input id="n-age" class="field" inputmode="numeric" value="${p.age}" placeholder="anos"></label>
      </div>
      <label>Altura (cm)<input id="n-h" class="field" inputmode="numeric" value="${p.height}" placeholder="ex. 178"></label>
      <label>Rotina fora do treino<select id="n-act" class="field">${Object.entries(ACT).map(([k, a]) => `<option value="${k}" ${p.activity === k ? 'selected' : ''}>${a.l}</option>`).join('')}</select></label>
    </div>
    <div class="sec">Objetivo</div>
    <div class="goals">${Object.entries(GOALS).map(([k, g]) => `<button class="goal ${p.goal === k ? 'on' : ''}" data-goal="${k}"><span class="g-ico">${g.ico}</span><b>${g.l}</b><small>${g.txt}</small>${sug === k ? '<em>sugerido</em>' : ''}</button>`).join('')}</div>
    <div class="panel adv"><p><b>${GOALS[p.goal].l}:</b> ${GOALS[p.goal].pace}${c.W && GOALS[p.goal].rate ? ` → <b>${(GOALS[p.goal].rate > 0 ? '+' : '') + (Math.round(GOALS[p.goal].rate * c.W * 100) / 100).toLocaleString('pt-BR')} kg/semana</b> para você` : ''}.</p><p>${GOALS[p.goal].who}</p>${sug ? `<p style="color:var(--mut)">Pelo seu % de gordura (${(Math.round(lastBf * 10) / 10).toLocaleString('pt-BR')}%), a sugestão é <b>${GOALS[sug].l}</b>.</p>` : '<p style="color:var(--mut)">Registre o % de gordura na aba Corpo para receber uma sugestão de objetivo.</p>'}</div>`;
  let body;
  if (c.missing === 'peso') body = `<div class="panel"><p class="note" style="font-size:14px">Registre seu <b>peso</b> (e de preferência o <b>% de gordura</b>) na aba <b>Corpo</b> para calcular as metas.</p><button class="go" data-act="tab" data-v="body">Ir para Corpo</button></div>`;
  else if (c.missing === 'perfil') body = `<div class="panel"><p class="note" style="font-size:14px">Sem % de gordura registrado: preencha <b>idade</b> e <b>altura</b> acima para estimar o gasto (ou registre o % de gordura na aba Corpo, que deixa o cálculo mais preciso).</p></div>`;
  else {
    const macro = (ico, name, g, kcalM, perKg, ref) => `<div class="macro"><div class="m-top"><span>${ico} ${name}</span><b>${r0(g)} g</b></div><div class="m-bar"><i style="width:${Math.min(100, kcalM / c.kcal * 100)}%"></i></div><div class="m-sub"><span>${r0(kcalM / c.kcal * 100)}% das kcal · ${r1(perKg)} g/kg</span><span>${r0(g * 7).toLocaleString('pt-BR')} g/sem</span></div>${ref ? `<div class="m-ref">${ref}</div>` : ''}</div>`;
    const carbKg = c.carb / c.W;
    const carbRef = carbKg < 3 ? '⚠ Abaixo de 3 g/kg, referência para treino moderado: o rendimento pode cair.' : 'Referência para treino moderado: 3–5 g/kg/dia.';
    body = `
      <div class="kcal-hero">
        <small>META DIÁRIA · ${GOALS[c.p.goal].l.toUpperCase()}</small>
        <b>${c.kcal.toLocaleString('pt-BR')} <span>kcal/dia</span></b>
        <div>${(c.kcal * 7).toLocaleString('pt-BR')} kcal por semana · gasto estimado ${r0(c.tdee).toLocaleString('pt-BR')} kcal/dia</div>
      </div>
      <div class="panel">
        ${macro('🥩', 'Proteína', c.prot, c.prot * 4, c.prot / c.W, `Base: ${c.protTxt}. Divida em 3–5 refeições (~0,4 g/kg cada).`)}
        ${macro('🍚', 'Carboidrato', c.carb, c.carb * 4, carbKg, carbRef)}
        ${macro('🥑', 'Gordura', c.fat, c.fat * 9, c.fat / c.W, '20–35% das kcal; aqui 25% (mínimo 0,6 g/kg).')}
        <div class="macro"><div class="m-top"><span>🥦 Fibra</span><b>${r0(c.fiber)} g</b></div><div class="m-sub"><span>14 g a cada 1.000 kcal</span><span>${r0(c.fiber * 7)} g/sem</span></div></div>
      </div>

      <div class="kpis">
        <div class="kpi"><div class="k-ico">💧</div><b>${r1(c.waterAvg)} L</b><span>água por dia (média)</span><small>treino: ${r1(c.waterTrain)} L · descanso: ${r1(c.waterRest)} L</small></div>
        <div class="kpi"><div class="k-ico">⚡</div><b>${c.creat} g</b><span>creatina por dia</span><small>monoidratada, todo dia</small></div>
      </div>

      <div class="sec">Água</div>
      <div class="panel adv">
        <p>Base de ~35 ml por kg de peso (${r1(c.waterRest)} L), mais ~0,6 L por hora de treino ou aeróbico. Em média são <b>${r1(c.waterAvg)} L/dia</b> (${r1(c.waterAvg * 7)} L/semana), incluindo a água dos alimentos (~20%) e de outras bebidas.</p>
        <p>Um jeito prático de conferir: urina clara a amarelo-palha. Em dia quente ou de muito suor, aumente.</p>
      </div>

      <div class="sec">Creatina</div>
      <div class="panel adv">
        <p><b>Manutenção: ${c.creat} g/dia</b> de creatina monoidratada, todos os dias (inclusive no descanso), em qualquer horário. Junto de uma refeição costuma cair melhor.</p>
        <p><b>Saturação (opcional):</b> ${c.load} g/dia (0,3 g/kg) divididos em 4 doses por 5–7 dias. Satura mais rápido, mas sem saturação o efeito chega igual em ~3–4 semanas.</p>
        <p>É o suplemento mais estudado para força e massa muscular, e é seguro em pessoas saudáveis. Pode subir 1–2 kg na balança no começo por causa da água retida dentro do músculo. Isso não é gordura.</p>
      </div>

      <div class="sec">De onde vêm os números</div>
      <div class="panel calc">
        <div><span>Peso / % gordura</span><b>${r1(c.W)} kg${c.BF != null ? ' · ' + r1(c.BF) + '%' : ''}</b></div>
        ${c.FFM ? `<div><span>Massa magra</span><b>${r1(c.FFM)} kg</b></div>` : ''}
        <div><span>Metabolismo basal (${c.bmrEq})</span><b>${r0(c.bmr)} kcal</b></div>
        <div><span>× rotina fora do treino</span><b>${ACT[c.p.activity].f}</b></div>
        <div><span>Musculação ${c.L.est ? '(plano)' : '(últimas 4 sem.)'}</span><b>${r1(c.L.perWeek)}×/sem · ${r0(c.L.durH * 60)} min</b></div>
        <div><span>Aeróbico ${c.L.carEst ? '(plano)' : '(últimas 4 sem.)'}</span><b>${r0(c.L.cardioMin)} min/sem</b></div>
        <div><span>Gasto com exercício</span><b>${r0(c.exWeek / 7)} kcal/dia</b></div>
        <div><span>Gasto total estimado</span><b>${r0(c.tdee)} kcal/dia</b></div>
        <div><span>Objetivo</span><b>${GOALS[c.p.goal].txt}</b></div>
      </div>
      <p class="foot">As metas se atualizam sozinhas quando você registra peso, % de gordura, treinos e aeróbico. Reavalie a cada 2–3 semanas pela tendência do peso: se o peso não está andando no ritmo esperado do objetivo (acima), ajuste ~150–200 kcal/dia para cima ou para baixo.</p>`;
  }
  app.innerHTML = `
    <div class="home-h"><div><small>metas pela composição corporal e treino</small><h1>Alimentação</h1></div></div>
    ${profileForm}
    ${body}
    <div class="sec">Referências</div>
    <div class="panel refs">
      <p>Proteína: Morton et al., <i>Br J Sports Med</i> 2018 (meta-análise; benefício até ~1,6 g/kg, IC até 2,2). Jäger et al., ISSN Position Stand 2017 (1,4–2,0 g/kg). Helms et al., <i>JISSN</i> 2014 (déficit: 2,3–3,1 g/kg de massa magra).</p>
      <p>Carboidrato e treino: Thomas, Erdman & Burke, ACSM/AND/DC Joint Position 2016 (3–5 g/kg/dia para treino moderado). Kerksick et al., ISSN Nutrient Timing 2017.</p>
      <p>Gordura: faixa de 20–35% das kcal (Institute of Medicine DRI; Dietary Guidelines for Americans 2020–2025).</p>
      <p>Fibra: 14 g/1.000 kcal (Institute of Medicine; Dietary Guidelines 2020–2025). Reynolds et al., <i>Lancet</i> 2019 (≥25–29 g/dia).</p>
      <p>Água: EFSA 2010 (2,5 L/dia homens; 2,0 L/dia mulheres, ingestão total). Sawka et al., ACSM Position Stand 2007 (0,4–0,8 L/h no exercício).</p>
      <p>Creatina: Kreider et al., ISSN Position Stand 2017. Antonio et al., <i>JISSN</i> 2021 (perguntas frequentes e segurança): 3–5 g/dia; saturação 0,3 g/kg/dia por 5–7 dias.</p>
      <p>Gasto energético: Katch-McArdle; Mifflin-St Jeor 1990; Compêndio de Atividades Físicas (Herrmann et al. 2024). Ritmo de ganho e perda: Iraki et al., <i>Sports</i> 2019; Garthe et al., <i>IJSNEM</i> 2011 e 2013; Helms et al. 2014.</p>
      <p style="color:var(--mut2)">São estimativas de consenso para adultos saudáveis. Não substituem nutricionista ou médico, principalmente se houver doença renal, diabetes ou outra condição.</p>
    </div>`;
  const saveP = (goal = p.goal) => { S.profile = { sex: $('#n-sex').value, goal, age: $('#n-age').value, height: $('#n-h').value, activity: $('#n-act').value }; saveNow(); };
  app.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { saveP(b.dataset.goal); render(); });
  ['#n-sex', '#n-act'].forEach(s => $(s).onchange = () => { saveP(); render(); });
  ['#n-age', '#n-h'].forEach(s => $(s).onchange = () => { saveP(); render(); });
}
