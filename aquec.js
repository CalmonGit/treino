/* =====================================================================
   Aquecimento: cartão no topo de cada treino, antes dos exercícios.
   Cada item é marcado com um toque. Não conta nas séries nem no mapa do corpo.
   As marcas valem para o dia (no dia seguinte começa zerado).
   ===================================================================== */
const AQUECIMENTO = [
  { n: 'Giro de braços', r: '20 para a frente e 20 para trás', d: 'Braços esticados para os lados, círculos grandes.' },
  { n: 'Giro de ombro com bastão', r: '20x', d: 'Segure uma barra ou vara com os braços esticados e passe por cima da cabeça, para a frente e para trás.' },
  { n: 'Manguito rotador', r: '20x', d: 'Cotovelo colado ao corpo a 90°, gire o antebraço para fora.' },
  { n: 'Abertura na polia com braço esticado', r: '20x cada braço', d: 'Como o manguito, mas com o braço esticado: leve da frente do peito de volta para o lado da polia.' },
  { n: 'Rotação de ombro com 3 kg', r: '20x', d: 'Braço a 90°, cotovelo na altura do ombro, gire o antebraço para a frente e para cima.' },
  { n: 'Rotação torácica em 4 apoios', r: '20x cada lado', d: 'De 4 apoios, gire uma mão para cima abrindo o peito e acompanhe com a cabeça, olhando para a mão.' },
  { n: 'Elevação de cabeça com as escápulas', r: '20x', d: 'Deitado de bruços, só as mãos apoiadas no chão: junte as escápulas e levante a cabeça e o peito, sem forçar o pescoço.' },
  { n: 'Balanço de perna para o lado', r: '20x cada perna', d: 'Apoiado em algo, balance a perna para os lados.' },
  { n: 'Balanço de perna para a frente e para trás', r: '20x cada perna', d: 'Apoiado em algo, balance a perna para a frente e para trás.' },
  { n: 'Perdigueiro invertido', r: '20x', d: 'Deitado de costas, braços e pernas para cima: estenda braço e perna opostos devagar, com a lombar apoiada no chão.' },
  { n: 'Agachamento com peso', r: '20x', d: 'Carga leve, só para aquecer as pernas.' },
];

function aqHoje() {
  const hoje = ymd(new Date());
  if (!S.aq || S.aq.dia !== hoje) S.aq = { dia: hoje, feito: [], aberto: true };
  return S.aq;
}
function aquecHTML() {
  const a = aqHoje(), n = a.feito.length, tot = AQUECIMENTO.length, ok = n === tot;
  const aberto = a.aberto;
  return `<div class="aq-card ${ok ? 'done' : ''} ${aberto ? '' : 'fechado'}">
    <button class="aq-head" data-act="aq-abre"><span class="aq-ico">🔥</span><div class="aq-tt"><b>Aquecimento</b><span>${ok ? '✓ Feito' : `${tot} exercícios · 20x cada · ~8 min`}</span></div><span class="aq-cnt">${n}/${tot}</span><em>${aberto ? '⌃' : '⌄'}</em></button>
    ${aberto ? `<div class="aq-list">${AQUECIMENTO.map((x, i) => `<button class="aq-it ${a.feito.includes(i) ? 'on' : ''}" data-act="aq-marca" data-i="${i}"><span class="aq-n">${i + 1}</span><div class="aq-tx"><b>${x.n}</b><span class="aq-r">${x.r}</span><span class="aq-d">${x.d}</span></div><span class="aq-ck">${a.feito.includes(i) ? '✓' : ''}</span></button>`).join('')}</div>` : ''}
  </div>`;
}
Object.assign(ACTIONS, {
  'aq-abre': () => { const a = aqHoje(); a.aberto = !a.aberto; save(); const y = scrollY; render(); scrollTo(0, y); },
  'aq-marca': t => { const a = aqHoje(), i = +t.dataset.i; a.feito = a.feito.includes(i) ? a.feito.filter(x => x !== i) : [...a.feito, i]; if (a.feito.length === AQUECIMENTO.length) { a.aberto = false; toast('Aquecimento feito 🔥'); } save(); const y = scrollY; render(); scrollTo(0, y); },
});
