'use strict';
/* =====================================================================
   Figura de cada exercício (miniatura no treino e figura na ficha)
   e gesto de arrastar a folha para baixo para fechar.
   Usa a sua figura (img/eu/) com os músculos do exercício pintados: principal em vermelho, secundário em laranja.
   Se existir img/ex/<id>.webp (imagens do Nano Banana), ela entra no lugar.
   ===================================================================== */

const EX_IMG = new Set(['barbell_back_squat_progression', 'low_incline_barbell_press', 'flat_db_press', 'seated_db_shoulder_press', 'barbell_hip_thrust', 'db_chest_supported_row', 'db_preacher_curl', 'cable_pushdown', 'barbell_deadlift', 'seated_leg_curl', 'barbell_back_squat', 'low_incline_db_press', 'lat_pulldown', 'seated_leg_extension',
  'hanging_leg_raise', 'cable_lateral_raise', 'leg_press_calf_raise', 'db_romanian_deadlift', 'decline_db_press',
  'bulgarian_split_squat', 'barbell_bench_press', 'chest_supported_machine_row', 'behind_body_cable_curl', 'seated_cable_row',
  'bird_dog', 'pull_up', 'dead_bug', 'reverse_crunch', 'hyperextension', 'single_leg_calf_raise', 'sissy_squat', 'lu_raise',
  'cable_fly_mid', 'lying_leg_curl']);
// ids com imagem própria em img/ex/<id>.webp (ficha) e <id>-t.webp (miniatura)
const EX_V = 24; // muda quando alguma imagem é trocada
const EX_IMG_ALIAS = { squat_progression: 'barbell_back_squat' };
const exImg = id => { const k = EX_IMG_ALIAS[id] || id; return EX_IMG.has(k) ? k : null; };

const exCol = w => w >= 1 ? ['#f5502a', .78] : ['#ffb347', .62];

/* você, estilizado com IA (img/eu/frente.webp e costas.webp, 584×1200), com uma máscara por músculo
   (img/eu/<vista>-<músculo>.png). Caixas de cada músculo em EU.vistas[v].caixas. */
const EU = { alt: 1200, vistas: {
  frente: { larg: 584, caixas: { chest: [180, 234, 402, 358], shoulders: [134, 226, 448, 334], biceps: [132, 312, 452, 442], abs: [240, 354, 342, 570], quads: [184, 604, 398, 842] } },
  costas: { larg: 584, caixas: { upperback: [188, 190, 386, 424], shoulders: [124, 264, 450, 348], triceps: [92, 336, 484, 458], lats: [182, 370, 394, 534], lowerback: [234, 454, 340, 546], glutes: [192, 564, 384, 708], hamstrings: [186, 684, 390, 890], calves: [172, 870, 404, 1122] } },
} };
const SIDE_W = { frente: { shoulders: .8 }, costas: { shoulders: .3 } };
function exSide(id) {
  const map = MG[id] || {}; const sum = v => Object.keys(EU.vistas[v].caixas).reduce((a, m) => a + (map[m] || 0) * (SIDE_W[v][m] ?? 1), 0);
  return sum('costas') > sum('frente') ? 'costas' : 'frente';
}
// camadas: a imagem + um bloco colorido recortado pela máscara de cada músculo trabalhado
function euLayers(id, v) {
  const map = MG[id] || {};
  return `<img src="img/eu/${v}.webp" alt="" loading="lazy">` + Object.keys(EU.vistas[v].caixas).filter(m => map[m]).map(m => { const [c, o] = exCol(map[m]); return `<i style="--mk:url(img/eu/${v}-${m}.png);background:${c};opacity:${o}"></i>`; }).join('');
}
// recorte quadrado em volta dos músculos principais
function exBox(id, v) {
  const map = MG[id] || {}; const V = EU.vistas[v], W = V.larg, H = EU.alt;
  let ms = Object.keys(map).filter(m => map[m] >= 1 && V.caixas[m]);
  if (!ms.length) ms = Object.keys(map).filter(m => V.caixas[m]);
  if (!ms.length) return [0, 0, W, W];
  let [x0, y0, x1, y1] = [1e9, 1e9, -1, -1];
  ms.forEach(m => { const b = V.caixas[m]; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
  const size = Math.min(W, Math.max(300, (x1 - x0) * 1.3, (y1 - y0) * 1.3));
  const x = Math.min(Math.max((x0 + x1) / 2 - size / 2, 0), W - size);
  const y = Math.min(Math.max((y0 + y1) / 2 - size / 2, 0), H - size);
  return [x, y, size];
}
function exThumbSVG(id) {
  const k = exImg(id); if (k) return `<img src="img/ex/${k}-t.webp?v=${EX_V}" alt="" loading="lazy">`;
  const v = exSide(id); const [x, y, s] = exBox(id, v); const V = EU.vistas[v];
  return `<span class="eu" style="width:${V.larg / s * 100}%;height:${EU.alt / s * 100}%;left:${-x / s * 100}%;top:${-y / s * 100}%">${euLayers(id, v)}</span>`;
}
function exFigHTML(id) {
  const map = MG[id] || {};
  const prim = Object.keys(map).filter(m => map[m] >= 1).map(m => MUSCLES[m]);
  const sec = Object.keys(map).filter(m => map[m] < 1).map(m => MUSCLES[m]);
  const k = exImg(id); const img = k ? `<img class="exf-img" src="img/ex/${k}.webp?v=${EX_V}" alt="">` : '';
  const fig = v => `<span class="eu-full"><span class="eu">${euLayers(id, v)}</span></span>`;
  return `<div class="exfig${img ? ' com-img' : ''}">${img || `<div class="exf-b">${fig('frente')}${fig('costas')}</div>`}
    <div class="exf-l">${prim.length ? `<div><i style="background:#f5502a"></i><span><b>Principal</b>${prim.join(', ')}</span></div>` : ''}${sec.length ? `<div><i style="background:#ffb347"></i><span><b>Ajuda</b>${sec.join(', ')}</span></div>` : ''}</div></div>`;
}

/* ---------- arrastar a folha para baixo para fechar ---------- */
(function () {
  const s = $('#sheet'); let y0 = null, dy = 0, t0 = 0, drag = false;
  s.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const onGrab = e.target.closest('.grab') || e.touches[0].clientY - s.getBoundingClientRect().top < 44;
    if (s.scrollTop > 0 && !onGrab) { y0 = null; return; }
    if (e.target.closest('input,textarea,select,iframe,video')) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); drag = false;
  }, { passive: true });
  s.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (!drag && dy > 8 && s.scrollTop <= 0) { drag = true; s.style.transition = 'none'; }
    if (drag) { if (e.cancelable) e.preventDefault(); s.style.transform = `translateY(${Math.max(0, dy)}px)`; $('#sheet-bg').style.opacity = String(Math.max(.2, 1 - dy / 400)); }
  }, { passive: false });
  const end = () => {
    if (y0 == null) return; y0 = null;
    if (!drag) return;
    const fast = dy > 40 && dy / Math.max(1, Date.now() - t0) > .5;
    s.style.transition = 'transform .2s ease'; $('#sheet-bg').style.opacity = '';
    if (dy > 110 || fast) { s.style.transform = 'translateY(100%)'; setTimeout(() => { s.style.transform = ''; s.style.transition = ''; closeSheet(); }, 180); }
    else { s.style.transform = ''; setTimeout(() => { s.style.transition = ''; }, 200); }
    drag = false;
  };
  s.addEventListener('touchend', end); s.addEventListener('touchcancel', end);
})();
