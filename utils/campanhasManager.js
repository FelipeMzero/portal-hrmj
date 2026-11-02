const dbAdapter = require('./dbAdapter');
const path = require('path');

const CAMPANHAS_PATH = path.join(__dirname, '..', 'data', 'campanhas_institucionais.json');

const DEFAULT_CAMPANHAS = [
  { id: 'camp-1', titulo: 'Meta 6 — Prevenção de Quedas e Lesão por Pressão', imagem: '/images/campanhas/meta6.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-15T08:00:00.000Z' },
  { id: 'camp-2', titulo: 'Meta 5 — Práticas de Higiene das Mãos', imagem: '/images/campanhas/meta5.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-16T08:00:00.000Z' },
  { id: 'camp-3', titulo: 'Meta 4 — Cirurgia Segura e Timeout Cirúrgico', imagem: '/images/campanhas/meta4.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-17T08:00:00.000Z' },
  { id: 'camp-4', titulo: 'Meta 3 — Segurança na Prescrição e Administração de Medicamentos', imagem: '/images/campanhas/meta3.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-18T08:00:00.000Z' },
  { id: 'camp-5', titulo: 'Meta 2 — Comunicação Efetiva entre Equipes', imagem: '/images/campanhas/meta2.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-19T08:00:00.000Z' },
  { id: 'camp-6', titulo: 'Meta 1 — Identificação Correta do Paciente', imagem: '/images/campanhas/meta1.png', status: 'Ativa', ativo: true, criadoEm: '2026-10-20T08:00:00.000Z' }
];

function getCampanhas() {
  let list = dbAdapter.readJSON(CAMPANHAS_PATH, []);
  if (!Array.isArray(list) || list.length === 0) {
    list = DEFAULT_CAMPANHAS;
    dbAdapter.writeJSON(CAMPANHAS_PATH, list);
  }
  return list;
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
    criadoEm: existing ? (existing.criadoEm || new Date().toISOString()) : (dados.criadoEm || new Date().toISOString()),
    atualizadoEm: new Date().toISOString()
  };

  if (idx >= 0) {
    campanhas[idx] = { ...existing, ...campObj };
  } else {
    campanhas.unshift(campObj);
  }

  dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
  return campanhas[idx >= 0 ? idx : 0];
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
  dbAdapter.writeJSON(CAMPANHAS_PATH, campanhas);
  return true;
}

module.exports = {
  getCampanhas,
  getCampanhaById,
  salvarCampanha,
  toggleStatusCampanha,
  deletarCampanha
};
