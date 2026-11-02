const dbAdapter = require('./dbAdapter');
const path = require('path');

const RAMAIS_PATH = path.join(__dirname, '..', 'data', 'telefonia.json');

const OFFICIAL_HRMJ_RAMAIS = [
  { id: 'ramal-6601', ramal: '6601', setor: 'DIRETORIA HOSPITALAR', responsavel: 'Diretoria Geral / Técnica', localizacao: 'Gabinete Diretoria', categoria: 'Diretoria', ativo: true },
  { id: 'ramal-6602', ramal: '6602', setor: 'ASSESSORIA', responsavel: 'Assessoria de Diretoria', localizacao: 'Gabinete Diretoria', categoria: 'Diretoria', ativo: true },
  { id: 'ramal-6603', ramal: '6603', setor: 'DEPARTAMENTO PESSOAL / RH', responsavel: 'Gestão de Pessoas / RH', localizacao: 'Prédio Administrativo', categoria: 'Administrativo', ativo: true },
  { id: 'ramal-6604', ramal: '6604', setor: 'POSTO DE ENFERMAGEM UI', responsavel: 'Posto de Enfermagem', localizacao: 'Unidade de Internação (UI)', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6605', ramal: '6605', setor: 'POSTO DE ENFERMAGEM UTI', responsavel: 'Posto de Enfermagem', localizacao: 'Unidade de Terapia Intensiva (UTI)', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6606', ramal: '6606', setor: 'POSTO DE ENFERMAGEM PRONTO ATENDIMENTO', responsavel: 'Posto de Enfermagem', localizacao: 'Pronto Atendimento', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6607', ramal: '6607', setor: 'POSTO DE ENFERMAGEM CENTRO CIRURGICO', responsavel: 'Posto de Enfermagem', localizacao: 'Centro Cirúrgico', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6608', ramal: '6608', setor: 'FARMÁCIA SATELITE UTI', responsavel: 'Farmácia Satélite', localizacao: 'UTI Geral', categoria: 'Farmácia', ativo: true },
  { id: 'ramal-6609', ramal: '6609', setor: 'FARMÁCIA SATELITE UI', responsavel: 'Farmácia Satélite', localizacao: 'Unidade de Internação', categoria: 'Farmácia', ativo: true },
  { id: 'ramal-6610', ramal: '6610', setor: 'FARMÁCIA SATELITE CENTRO CIRURGICO', responsavel: 'Farmácia Satélite', localizacao: 'Centro Cirúrgico', categoria: 'Farmácia', ativo: true },
  { id: 'ramal-6611', ramal: '6611', setor: 'FARMÁCIA SATELITE PRONTO ATENDIMENTO', responsavel: 'Farmácia Satélite', localizacao: 'Pronto Atendimento', categoria: 'Farmácia', ativo: true },
  { id: 'ramal-6612', ramal: '6612', setor: 'SHL', responsavel: 'Serviço de Higiene e Limpeza', localizacao: 'Apoio Hospitalar', categoria: 'Apoio', ativo: true },
  { id: 'ramal-6613', ramal: '6613', setor: 'LAVANDERIA', responsavel: 'Processamento e Higienização de Roupas', localizacao: 'Setor Lavanderia', categoria: 'Apoio', ativo: true },
  { id: 'ramal-6614', ramal: '6614', setor: 'CME', responsavel: 'Central de Material e Esterilização', localizacao: 'CME', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6615', ramal: '6615', setor: 'SADT', responsavel: 'Serviço de Apoio Diagnóstico e Terapêutico', localizacao: 'Setor de Exames / SADT', categoria: 'Apoio Diagnóstico', ativo: true },
  { id: 'ramal-6616', ramal: '6616', setor: 'RECEPÇÃO DA UTI / EQUIPE MULTIPROFISSIONAL', responsavel: 'Recepção e Equipe Multiprofissional', localizacao: 'Recepção UTI', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-6617', ramal: '6617', setor: 'ALMOXARIFADO', responsavel: 'Suprimentos e Armazenamento', localizacao: 'Almoxarifado Central', categoria: 'Logística', ativo: true },
  { id: 'ramal-6618', ramal: '6618', setor: 'LABORATÓRIO', responsavel: 'Análises Clínicas', localizacao: 'Laboratório', categoria: 'Apoio Diagnóstico', ativo: true },
  { id: 'ramal-6619', ramal: '6619', setor: 'RECEPÇÕES UI', responsavel: 'Recepção de Internação', localizacao: 'Recepção UI', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-6620', ramal: '6620', setor: 'RECEPÇÃO AMBULATÓRIO', responsavel: 'Atendimento Ambulatorial', localizacao: 'Ambulatório', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-6621', ramal: '6621', setor: 'RECEPÇÕES PRONTO ATENDIMENTO', responsavel: 'Recepção de Urgência e Emergência', localizacao: 'Pronto Atendimento', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-6622', ramal: '6622', setor: 'SAU/OUVIDORIA', responsavel: 'Serviço de Atendimento ao Usuário / Ouvidoria', localizacao: 'Hall Principal', categoria: 'Atendimento', ativo: true },
  { id: 'ramal-6623', ramal: '6623', setor: 'SERVIÇO SOCIAL', responsavel: 'Assistência Social', localizacao: 'Ambulatório / Serviço Social', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6624', ramal: '6624', setor: 'NÚCLEO INTERNO DE REGULAÇÃO (NIR)', responsavel: 'Regulação de Leitos e Transferências', localizacao: 'NIR', categoria: 'Regulação', ativo: true },
  { id: 'ramal-6625', ramal: '6625', setor: 'COMUNICAÇÃO', responsavel: 'Assessoria de Comunicação e Marketing', localizacao: 'Prédio Administrativo', categoria: 'Administrativo', ativo: true },
  { id: 'ramal-6626', ramal: '6626', setor: 'CONTRATOS', responsavel: 'Gestão de Contratos e Convênios', localizacao: 'Prédio Administrativo', categoria: 'Administrativo', ativo: true },
  { id: 'ramal-6627', ramal: '6627', setor: 'AGÊNCIA TRANSFUSIONAL', responsavel: 'Hemoterapia e Agência Transfusional', localizacao: 'Agência Transfusional', categoria: 'Assistencial', ativo: true },
  { id: 'ramal-6628', ramal: '6628', setor: 'SND (NUTRIÇÃO)', responsavel: 'Serviço de Nutrição e Dietética', localizacao: 'Refeitório / Cozinha', categoria: 'Apoio', ativo: true },
  { id: 'ramal-6629', ramal: '6629', setor: 'TECNOLOGIA DA INFORMAÇÃO (TI)', responsavel: 'Coordenação e Suporte de TI', localizacao: 'Prédio Administrativo - Sala TI', categoria: 'TI', ativo: true },
  { id: 'ramal-6630', ramal: '6630', setor: 'CAF (CENTRAL DE ABASTECIMENTO FARMACÊTICO)', responsavel: 'Abastecimento Farmacêutico', localizacao: 'CAF Central', categoria: 'Farmácia', ativo: true },
  { id: 'ramal-6631', ramal: '6631', setor: 'PORTARIA', responsavel: 'Controle de Acesso Principal', localizacao: 'Portaria Principal', categoria: 'Segurança', ativo: true },
  { id: 'ramal-6632', ramal: '6632', setor: 'SAME', responsavel: 'Arquivo Médico e Estatística', localizacao: 'Arquivo SAME', categoria: 'Apoio', ativo: true },
  { id: 'ramal-6633', ramal: '6633', setor: 'GUARITA', responsavel: 'Segurança e Vigilância', localizacao: 'Guarita de Entrada', categoria: 'Segurança', ativo: true },
  { id: 'ramal-6634', ramal: '6634', setor: 'TRIAGEM AMBULATÓRIO', responsavel: 'Classificação de Risco e Triagem', localizacao: 'Ambulatório', categoria: 'Atendimento', ativo: true }
];

function getRamais() {
  let list = dbAdapter.readJSON(RAMAIS_PATH, []);
  // Se estiver vazio ou contiver ramais legados (ex: 701/761 sem 6601), substitui/sincroniza com a lista oficial
  const temListaOficial = Array.isArray(list) && list.some(r => String(r.ramal) === '6601');
  if (!temListaOficial) {
    list = OFFICIAL_HRMJ_RAMAIS;
    dbAdapter.writeJSON(RAMAIS_PATH, list);
  } else {
    // Garante que todos os 34 ramais oficiais estejam presentes
    let modificado = false;
    for (const oficial of OFFICIAL_HRMJ_RAMAIS) {
      if (!list.some(r => String(r.ramal) === String(oficial.ramal))) {
        list.push(oficial);
        modificado = true;
      }
    }
    if (modificado) {
      list.sort((a, b) => parseInt(a.ramal, 10) - parseInt(b.ramal, 10));
      dbAdapter.writeJSON(RAMAIS_PATH, list);
    }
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
    const cat = (r.categoria || '').toLowerCase();
    return setor.includes(q) || num.includes(q) || resp.includes(q) || loc.includes(q) || cat.includes(q);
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
