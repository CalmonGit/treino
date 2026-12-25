'use strict';
/* =====================================================================
   Figura de cada exercício (miniatura no treino e figura na ficha)
   e gesto de arrastar a folha para baixo para fechar.
   Usa o mesmo boneco do Painel (img/body-*.webp) com os músculos do
   exercício pintados: principal em vermelho, secundário em laranja.
   Se existir img/ex/<id>.webp (imagens do Nano Banana), ela entra no lugar.
   ===================================================================== */

const EX_IMG = new Set([]); // ids com imagem própria em img/ex/<id>.webp

const exCol = w => w >= 1 ? ['#f5502a', .9] : ['#ffb347', .75];

function exShapes(id, side) {
  const map = MG[id] || {};
  return BODY_REG[side].filter(([m]) => map[m]).map(([m, sh]) => { const [c, o] = exCol(map[m]); return `<g class="mh" style="--f:${c};--o:${o}">${sh}</g>`; }).join('');
}
const SIDE_W = { front: { shoulders: .8, calves: .3 }, back: { shoulders: .3, calves: .8 } };
function exSide(id) {
  const map = MG[id] || {}; const sum = side => Object.keys(BODY_BOX[side]).reduce((a, m) => a + (map[m] || 0) * (SIDE_W[side][m] ?? 1), 0);
  return sum('back') > sum('front') ? 'back' : 'front';
}
// recorte quadrado em volta dos músculos principais
function exBox(id, side) {
  const map = MG[id] || {}; const box = BODY_BOX[side];
  let ms = Object.keys(map).filter(m => map[m] >= 1 && box[m]);
  if (!ms.length) ms = Object.keys(map).filter(m => box[m]);
  if (!ms.length) return [0, 0, 250, 650];
  let [x0, y0, x1, y1] = [999, 999, -1, -1];
  ms.forEach(m => { const b = box[m]; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
  const size = Math.max(150, x1 - x0, y1 - y0) + 24;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const x = Math.min(Math.max(cx - size / 2, Math.min(0, 250 - size)), Math.max(0, 250 - size));
  const y = Math.min(Math.max(cy - size / 2, 0), 650 - size);
  return [Math.round(x), Math.round(y), Math.round(size), Math.round(size)];
}
function exThumbSVG(id) {
  if (EX_IMG.has(id)) return `<img src="img/ex/${id}.webp" alt="" loading="lazy">`;
  const side = exSide(id); const [x, y, w, h] = exBox(id, side);
  return `<svg viewBox="${x} ${y} ${w} ${h}" aria-hidden="true"><image href="img/body-${side}.webp" width="250" height="650" class="bm-img"/>${exShapes(id, side)}</svg>`;
}
function exFigHTML(id) {
  const map = MG[id] || {};
  const prim = Object.keys(map).filter(m => map[m] >= 1).map(m => MUSCLES[m]);
  const sec = Object.keys(map).filter(m => map[m] < 1).map(m => MUSCLES[m]);
  const img = EX_IMG.has(id) ? `<img class="exf-img" src="img/ex/${id}.webp" alt="">` : '';
  const fig = side => `<svg viewBox="0 30 250 600"><image href="img/body-${side}.webp" width="250" height="650" class="bm-img"/>${exShapes(id, side)}</svg>`;
  return `<div class="exfig">${img || `<div class="exf-b">${fig('front')}${fig('back')}</div>`}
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
