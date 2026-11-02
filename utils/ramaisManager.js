const dbAdapter = require('./dbAdapter');
const path = require('path');

const RAMAIS_PATH = path.join(__dirname, '..', 'data', 'telefonia.json');

const DEFAULT_RAMAIS = [
  { id: 'ramal-6629', ramal: '6629', setor: 'TECNOLOGIA DA INFORMAÇÃO (TI)', responsavel: 'Coordenação e Suporte de TI', localizacao: 'Prédio Administrativo - Sala TI', categoria: 'TI', ativo: true },
  { id: 'ramal-761', ramal: '761', setor: 'Tecnologia da Informação - Coordenação', responsavel: 'Coordenação de TI', localizacao: 'Prédio Administrativo - Sala TI', categoria: 'TI', ativo: true },
  { id: 'ramal-762', ramal: '762', setor: 'Tecnologia da Informação - Suporte Técnico', responsavel: 'Plantão Técnico TI', localizacao: 'Prédio Administrativo - Sala TI', categoria: 'TI', ativo: true },
  { id: 'ramal-701', ramal: '701', setor: 'Diretoria Geral', responsavel: 'Diretoria Executiva', localizacao: 'Gabinete Diretoria', categoria: 'Diretoria', ativo: true },
  { id: 'ramal-702', ramal: '702', setor: 'Diretoria Técnica & Assistencial', responsavel: 'Diretoria Técnica', localizacao: 'Gabinete Diretoria', categoria: 'Diretoria', ativo: true },
  { id: 'ramal-705', ramal: '705', setor: 'Assessoria de Diretoria', responsavel: 'Secretaria Executiva', localizacao: 'Gabinete Diretoria', categoria: 'Diretoria', ativo: true },
  { id: 'ramal-710', ramal: '710', setor: 'Recursos Humanos (DP / RH)', responsavel: 'Coordenação de RH', localizacao: 'Prédio Administrativo', categoria: 'Administrativo', ativo: true },
  { id: 'ramal-720', ramal: '720', setor: 'Núcleo de Qualidade & Segurança (NQSP)', responsavel: 'Coordenação NQSP', localizacao: 'Prédio Administrativo', categoria: 'Qualidade', ativo: true },
  { id: 'ramal-730', ramal: '730', setor: 'Centro Cirúrgico (Coordenação)', responsavel: 'Enfermagem CC', localizacao: 'Bloco Cirúrgico', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-735', ramal: '735', setor: 'Central de Material e Esterilização (CME)', responsavel: 'Supervisão CME', localizacao: 'CME', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-740', ramal: '740', setor: 'Farmácia Central / Dispensação', responsavel: 'Farmacêutico Plantonista', localizacao: 'Térreo Central', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-750', ramal: '750', setor: 'Núcleo de Educação Permanente (NEP)', responsavel: 'Coordenação NEP', localizacao: 'Treinamentos', categoria: 'Educação', ativo: true },
  { id: 'ramal-755', ramal: '755', setor: 'Serviço de Nutrição e Dietética (SND / Refeitório)', responsavel: 'Nutrição Hospitalar', localizacao: 'Refeitório', categoria: 'Apoio', ativo: true },
  { id: 'ramal-770', ramal: '770', setor: 'Núcleo Interno de Regulação (NIR)', responsavel: 'Regulação de Leitos', localizacao: 'Recepção / NIR', categoria: 'Regulação', ativo: true },
  { id: 'ramal-780', ramal: '780', setor: 'Serviço de Atendimento ao Usuário (SAU)', responsavel: 'Ouvidoria / SAU', localizacao: 'Hall Principal', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-790', ramal: '790', setor: 'Manutenção Predial & Engenharia Clínica', responsavel: 'Plantão Manutenção', localizacao: 'Apoio Operacional', categoria: 'Infraestrutura', ativo: true }
];

function getRamais() {
  let list = dbAdapter.readJSON(RAMAIS_PATH, []);
  if (!Array.isArray(list) || list.length === 0) {
    list = DEFAULT_RAMAIS;
    dbAdapter.writeJSON(RAMAIS_PATH, list);
  } else if (!list.some(r => String(r.ramal) === '6629')) {
    list.unshift(DEFAULT_RAMAIS[0]);
    dbAdapter.writeJSON(RAMAIS_PATH, list);
  }
  return list;
}

function buscarRamais(query = '') {
  const ramais = getRamais();
  const q = String(query || '').trim().toLowerCase();
  if (!q) return ramais;
  return ramais.filter(r => {
    const setor = (r.setor || '').toLowerCase();
    const num = String(r.ramal || '');
    const resp = (r.responsavel || '').toLowerCase();
    const loc = (r.localizacao || '').toLowerCase();
    return setor.includes(q) || num.includes(q) || resp.includes(q) || loc.includes(q);
  });
}

function salvarRamal(dados) {
  const ramais = getRamais();
  const id = dados.id || `ramal-${dados.ramal || Date.now()}`;
  const idx = ramais.findIndex(r => r.id === id);

  const ramalObj = {
    id,
    ramal: String(dados.ramal || '').trim(),
    setor: String(dados.setor || '').trim(),
    responsavel: String(dados.responsavel || '').trim(),
    localizacao: String(dados.localizacao || '').trim(),
    categoria: String(dados.categoria || 'Geral').trim(),
    ativo: dados.ativo !== false && dados.ativo !== 'false'
  };

  if (idx >= 0) {
    ramais[idx] = { ...ramais[idx], ...ramalObj };
  } else {
    ramais.push(ramalObj);
  }

  dbAdapter.writeJSON(RAMAIS_PATH, ramais);
  return ramalObj;
}

function deletarRamal(id) {
  let ramais = getRamais();
  ramais = ramais.filter(r => r.id !== id);
  dbAdapter.writeJSON(RAMAIS_PATH, ramais);
  return true;
}

module.exports = {
  getRamais,
  buscarRamais,
  salvarRamal,
  deletarRamal
};
