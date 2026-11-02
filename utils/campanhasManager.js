const dbAdapter = require('./dbAdapter');
const path = require('path');

const CAMPANHAS_PATH = path.join(__dirname, '..', 'data', 'campanhas_institucionais.json');

const DEFAULT_CAMPANHAS = [
  { id: 'camp-1', titulo: 'Meta 1 — Identificação Correta do Paciente', imagem: '/images/campanhas/meta1.svg', status: 'Ativa', ativo: true, ordem: 1, criadoEm: '2026-10-15T08:00:00.000Z' },
  { id: 'camp-2', titulo: 'Meta 2 — Comunicação Efetiva entre Equipes', imagem: '/images/campanhas/meta2.svg', status: 'Ativa', ativo: true, ordem: 2, criadoEm: '2026-10-16T08:00:00.000Z' },
  { id: 'camp-3', titulo: 'Meta 3 — Segurança na Prescrição e Administração de Medicamentos', imagem: '/images/campanhas/meta3.svg', status: 'Ativa', ativo: true, ordem: 3, criadoEm: '2026-10-17T08:00:00.000Z' },
  { id: 'camp-4', titulo: 'Meta 4 — Cirurgia Segura e Timeout Cirúrgico', imagem: '/images/campanhas/meta4.svg', status: 'Ativa', ativo: true, ordem: 4, criadoEm: '2026-10-18T08:00:00.000Z' },
  { id: 'camp-5', titulo: 'Meta 5 — Práticas de Higiene das Mãos', imagem: '/images/campanhas/meta5.svg', status: 'Ativa', ativo: true, ordem: 5, criadoEm: '2026-10-19T08:00:00.000Z' },
  { id: 'camp-6', titulo: 'Meta 6 — Prevenção de Quedas e Lesão por Pressão', imagem: '/images/campanhas/meta6.svg', status: 'Ativa', ativo: true, ordem: 6, criadoEm: '2026-10-20T08:00:00.000Z' }
];

function getCampanhas() {
  let list = dbAdapter.readJSON(CAMPANHAS_PATH, []);
  if (!Array.isArray(list) || list.length === 0) {
    list = DEFAULT_CAMPANHAS;
    dbAdapter.writeJSON(CAMPANHAS_PATH, list);
  }

  let modified = false;
  list.forEach((c, idx) => {
    if (typeof c.ordem !== 'number' || isNaN(c.ordem)) {
      c.ordem = idx + 1;
      modified = true;
    }
  });

  if (modified) {
    dbAdapter.writeJSON(CAMPANHAS_PATH, list);
  }

  return list.sort((a, b) => (Number(a.ordem) || 999) - (Number(b.ordem) || 999));
}

function getCampanhaById(id) {
  const campanhas = getCampanhas();
  return campanhas.find(c => String(c.id) === String(id)) || null;
}

function salvarCampanha(dados) {
  const campanhas = getCampanhas();
  const id = dados.id || `camp-${Date.now()}`;
  const idx = campanhas.findIndex(c => String(c.id) === String(id));
  const existing = idx >= 0 ? campanhas[idx] : null;

  const campObj = {
    id,
    titulo: String(dados.titulo !== undefined ? dados.titulo : (existing ? existing.titulo : '')).trim(),
    imagem: (dados.imagem && String(dados.imagem).trim()) ? String(dados.imagem).trim() : (existing ? existing.imagem : '/images/hrmj.png'),
    status: (dados.ativo !== false && dados.status !== 'Inativa') ? 'Ativa' : 'Inativa',
    ativo: (dados.ativo !== false && dados.status !== 'Inativa'),
    ordem: (dados.ordem !== undefined && !isNaN(Number(dados.ordem)))
      ? Number(dados.ordem)
      : (existing && typeof existing.ordem === 'number' ? existing.ordem : (campanhas.length + 1)),
    criadoEm: existing ? (existing.criadoEm || new Date().toISOString()) : (dados.criadoEm || new Date().toISOString()),
    atualizadoEm: new Date().toISOString()
  };

  if (idx >= 0) {
    campanhas[idx] = { ...existing, ...campObj };
  } else {
    campanhas.push(campObj);
  }

  // Re-normalizar ordem se houver duplicatas ou após adição
  campanhas.sort((a, b) => (Number(a.ordem) || 999) - (Number(b.ordem) || 999));
  dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
  return campObj;
}

function moverCampanha(id, direcao) {
  const campanhas = getCampanhas();
  const index = campanhas.findIndex(c => String(c.id) === String(id));
  if (index === -1) return null;

  const targetIndex = (direcao === 'up' || direcao === -1) ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= campanhas.length) return campanhas;

  // Troca ordem entre o elemento atual e o vizinho
  const tempOrdem = campanhas[index].ordem || (index + 1);
  campanhas[index].ordem = campanhas[targetIndex].ordem || (targetIndex + 1);
  campanhas[targetIndex].ordem = tempOrdem;

  campanhas[index].atualizadoEm = new Date().toISOString();
  campanhas[targetIndex].atualizadoEm = new Date().toISOString();

  campanhas.sort((a, b) => (Number(a.ordem) || 999) - (Number(b.ordem) || 999));
  // Reatribui ordenação sequencial 1..N para manter integridade
  campanhas.forEach((c, i) => { c.ordem = i + 1; });

  dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
  return campanhas;
}

function reordenarCampanhas(ordemIds) {
  if (!Array.isArray(ordemIds) || !ordemIds.length) return getCampanhas();
  const campanhas = getCampanhas();
  const map = new Map(campanhas.map(c => [String(c.id), c]));

  const reordenadas = [];
  ordemIds.forEach((id, idx) => {
    const c = map.get(String(id));
    if (c) {
      c.ordem = idx + 1;
      c.atualizadoEm = new Date().toISOString();
      reordenadas.push(c);
      map.delete(String(id));
    }
  });

  // Acrescenta os remanescentes no fim
  map.forEach((c) => {
    c.ordem = reordenadas.length + 1;
    reordenadas.push(c);
  });

  dbAdapter.writeJSON(CAMPANHAS_PATH, reordenadas);
  return reordenadas;
}

function toggleStatusCampanha(id) {
  const campanhas = getCampanhas();
  const camp = campanhas.find(c => String(c.id) === String(id));
  if (camp) {
    camp.ativo = !camp.ativo;
    camp.status = camp.ativo ? 'Ativa' : 'Inativa';
    camp.atualizadoEm = new Date().toISOString();
    dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
    return camp;
  }
  return null;
}

function deletarCampanha(id) {
  let campanhas = getCampanhas();
  campanhas = campanhas.filter(c => String(c.id) !== String(id));
  campanhas.forEach((c, idx) => { c.ordem = idx + 1; });
  dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
  return true;
}

module.exports = {
  getCampanhas,
  getCampanhaById,
  salvarCampanha,
  moverCampanha,
  reordenarCampanhas,
  toggleStatusCampanha,
  deletarCampanha
};
