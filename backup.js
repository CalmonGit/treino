/* ================= ÁREA DE BACKUP =================
   Os dados ficam no aparelho (localStorage). Aqui o usuário gera um arquivo .json e,
   pelo menu de compartilhar do iPhone, salva no Google Drive / iCloud / WhatsApp.
   Para levar a outro celular: instala o app lá e restaura o arquivo. */
const BK_KEY = 'treino.backup.v1'; // { last: timestamp do último backup salvo, undo: cópia antes da última restauração }
const bkInfo = () => { try { return JSON.parse(localStorage.getItem(BK_KEY)) || {}; } catch (e) { return {}; } };
const bkSet = patch => localStorage.setItem(BK_KEY, JSON.stringify({ ...bkInfo(), ...patch }));

function bkPayload() { return { format: 'treino-backup-2', exportedAt: Date.now(), app: S, db: DB.dump() }; }
function bkCounts(db) {
  return {
    treinos: (db.sessions || []).filter(s => !s.baseline).length,
    series: (db.sets || []).filter(s => !(db.sessions || []).find(x => x.id === s.sessionId && x.baseline)).length,
    corpo: (db.body || []).length,
    cardio: (db.cardio || []).length,
  };
}
const bkCountTxt = c => `${c.treinos} treino${c.treinos === 1 ? '' : 's'} · ${c.series} séries · ${c.corpo} pesage${c.corpo === 1 ? 'm' : 'ns'} · ${c.cardio} aeróbico${c.cardio === 1 ? '' : 's'}`;
function bkAge() { const l = bkInfo().last; return l ? Math.floor((Date.now() - l) / 864e5) : null; }
function bkAgeTxt(d) { return d === null ? 'nunca' : d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; }
function bkLevel() { const d = bkAge(); return d === null ? 'bad' : d <= 7 ? 'ok' : d <= 14 ? 'warn' : 'bad'; }

/* lembrete na tela inicial: aparece se já há treinos e o backup está velho */
function homeBackupCard() {
  if (!realSessions().length || bkLevel() === 'ok') return '';
  const d = bkAge();
  return `<button class="wcard bk-remind" data-act="backup"><div class="wletter">💾</div><div class="info"><b>Hora de fazer backup</b><span>Último backup: ${bkAgeTxt(d)} · toque para salvar no Drive</span></div><div class="chev">›</div></button>`;
}

function renderBackup() {
  const c = bkCounts(DB.dump()); const d = bkAge(); const lv = bkLevel();
  const size = Math.max(1, Math.round(JSON.stringify(bkPayload()).length / 1024));
  const undo = bkInfo().undo;
  app.innerHTML = `<div class="top"><div class="toprow"><button class="back" data-act="home">←</button><div class="ttl"><small>Seus dados</small><h1>Backup</h1></div></div></div>
    <div class="bk-status ${lv}">
      <div class="bk-ico">${lv === 'ok' ? '✓' : '!'}</div>
      <div><b>Último backup: ${bkAgeTxt(d)}</b><span>${bkCountTxt(c)} · ~${size} KB</span></div>
    </div>
    <div class="panel">
      <button class="bk-btn main" data-act="bk-save">💾 Salvar backup</button>
      <p class="note">Abre o menu de compartilhar. Escolha <b>Salvar em Arquivos → Google Drive</b> (ou iCloud Drive). Também dá para mandar por WhatsApp ou e-mail para você mesmo.</p>
      <button class="bk-btn" data-act="bk-restore">📂 Restaurar de um arquivo</button>
      <p class="note">Escolha o arquivo <code>treino-backup-….json</code> no Drive ou em Arquivos. Os dados atuais deste aparelho são substituídos.</p>
      ${undo ? `<button class="bk-btn ghost" data-act="bk-undo">↩︎ Desfazer a última restauração <small>(${new Date(undo.at).toLocaleDateString('pt-BR')})</small></button>` : ''}
    </div>

    <div class="sec">Levar para outro celular</div>
    <div class="panel adv bk-steps">
      <p><b>1.</b> Neste celular: <b>Salvar backup → Salvar em Arquivos → Google Drive</b>.</p>
      <p><b>2.</b> No celular novo: abra o endereço do app no Safari e use <b>Compartilhar → Adicionar à Tela de Início</b>.</p>
      <p><b>3.</b> Abra o app pelo ícone, vá em <b>Backup → Restaurar de um arquivo</b> e escolha o arquivo no Google Drive.</p>
      <p class="note">No iPhone, o app aberto pelo ícone guarda os dados separado do Safari. Restaure sempre pelo ícone.</p>
    </div>

    <div class="sec">O que entra no backup</div>
    <div class="panel adv">
      <p>Histórico de treinos e séries, cargas e notas, peso e % de gordura, aeróbicos, perfil e objetivo da dieta, dias de treino e links do YouTube.</p>
      <p class="note">Vídeos escolhidos da galeria do celular não entram (ficam só no aparelho). Links do YouTube entram.</p>
    </div>

    <div class="sec">Planilhas</div>
    <div class="panel">
      <button class="bk-btn ghost" data-act="bk-csv">📊 Exportar planilhas (CSV)</button>
      <p class="note">Séries, sessões, corpo e aeróbico, para abrir no Excel ou Google Planilhas. Servem para análise, não para restaurar.</p>
    </div>`;
}

/* compartilha um arquivo pelo menu do sistema; sem suporte, baixa */
async function shareFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  download(name, text, type); return true;
}

ACTIONS.backup = () => go({ name: 'backup' });
ACTIONS['bk-save'] = async () => {
  const day = ymd(new Date());
  const ok = await shareFile(`treino-backup-${day}.json`, JSON.stringify(bkPayload()), 'application/json');
  if (ok) { bkSet({ last: Date.now() }); toast('Backup salvo'); render(); }
};
ACTIONS['bk-csv'] = () => {
  const day = ymd(new Date()); let n = 0;
  [['sets', 'series'], ['sessions', 'sessoes'], ['body', 'corpo'], ['cardio', 'aerobico']].forEach(([t, nm], i) => {
    const c = DB.csv(t); if (c) { n++; setTimeout(() => download(`treino-${nm}-${day}.csv`, '\ufeff' + c, 'text/csv'), i * 400); }
  });
  if (!n) toast('Ainda não há dados');
};
ACTIONS['bk-restore'] = () => {
  const f = $('#file-import'); f.value = '';
  f.onchange = async () => {
    let o; try { o = JSON.parse(await f.files[0].text()); } catch (e) { return toast('Arquivo inválido'); }
    if (o.format === 'treino-backup-2') {
      const when = o.exportedAt ? new Date(o.exportedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'data desconhecida';
      if (!confirm(`Restaurar o backup de ${when}?\n\n${bkCountTxt(bkCounts(o.db || {}))}\n\nOs dados atuais deste aparelho serão substituídos (dá para desfazer depois).`)) return;
      bkSet({ undo: { at: Date.now(), app: S, db: DB.dump() } });
      S = Object.assign(blank(), o.app); applyProg(); DB.load(o.db || {});
    } else if (o.history || o.last) { // formato antigo
      if (!confirm('Restaurar este backup antigo? Os dados atuais serão substituídos.')) return;
      bkSet({ undo: { at: Date.now(), app: S, db: DB.dump() } });
      S = Object.assign(blank(), o); applyProg(); DB.reset();
    } else if (Object.values(o).every(v => v && v.type)) { // só links de vídeo
      Object.assign(S.videos, o);
    } else return toast('Esse arquivo não é um backup do app');
    saveNow(); dbSeed(); toast('Backup restaurado'); render();
  };
  f.click();
};
ACTIONS['bk-undo'] = () => {
  const u = bkInfo().undo; if (!u) return;
  if (!confirm('Voltar aos dados de antes da última restauração?')) return;
  S = Object.assign(blank(), u.app); applyProg(); DB.load(u.db); saveNow(); bkSet({ undo: null }); toast('Restauração desfeita'); render();
};
