const path = require('path');
const fs = require('fs');
const dbAdapter = require('./dbAdapter');

const CARDAPIO_PATH = path.join(__dirname, '..', 'public', 'cardapio', 'cardapio.txt');
const PREVIA_PATH = path.join(__dirname, '..', 'data', 'previa_semanal.json');

const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DIAS_SEMANA_SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

/**
 * Normaliza um item para evitar itens vazios ou repetidos
 */
function cleanItem(text) {
  if (!text) return '';
  return text.replace(/^[•\-\*➡️🟢🟡]\s*/, '').trim();
}

/**
 * Converte qualquer formato (texto bruto ou objeto) em um objeto estruturado padrão
 */
function parseCardapio(raw) {
  if (!raw) return createEmptyCardapio();

  // Se já for um objeto estruturado com almoco/jantar
  if (typeof raw === 'object' && raw !== null && (raw.almoco || raw.jantar)) {
    return {
      almoco: {
        prato_principal: toArray(raw.almoco?.prato_principal),
        acompanhamento: toArray(raw.almoco?.acompanhamento),
        salada: toArray(raw.almoco?.salada),
        sobremesa: toArray(raw.almoco?.sobremesa),
        suco: toArray(raw.almoco?.suco)
      },
      jantar: {
        prato_principal: toArray(raw.jantar?.prato_principal),
        acompanhamento: toArray(raw.jantar?.acompanhamento),
        salada: toArray(raw.jantar?.salada),
        sobremesa: toArray(raw.jantar?.sobremesa),
        suco: toArray(raw.jantar?.suco)
      },
      observacoes: toArray(raw.observacoes),
      horarios: raw.horarios || { almoco: '12:00 às 14:00', jantar: '19:00 às 20:30' },
      raw: raw.raw || serializeCardapio(raw)
    };
  }

  // Se for string bruta (como cardapio.txt ou mensagem colada do WhatsApp)
  const text = String(raw).trim();
  if (!text) return createEmptyCardapio();

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let currentRefeicao = 'almoco';
  let currentSecao = 'prato_principal';

  const result = {
    almoco: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
    jantar: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
    observacoes: [],
    horarios: { almoco: '12:00 às 14:00', jantar: '19:00 às 20:30' },
    raw: text
  };

  for (let line of lines) {
    // Remove emojis ou marcadores no início para facilitar a detecção
    const cleanRaw = line.replace(/^[^a-zA-Z0-9áéíóúÁÉÍÓÚâêîôûÂÊÎÔÛãõÃÕçÇ#]+\s*/, '').trim();
    if (!cleanRaw) continue;
    const lower = cleanRaw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // Header de refeição
    if (/^almoco:?$/i.test(lower)) {
      currentRefeicao = 'almoco';
      currentSecao = 'prato_principal';
      continue;
    }
    if (/^jantar:?$/i.test(lower)) {
      currentRefeicao = 'jantar';
      currentSecao = 'prato_principal';
      continue;
    }
    if (/^(observacoes|observacao|avisos?|regras?):?$/i.test(lower)) {
      currentRefeicao = 'observacoes';
      continue;
    }
    if (/^horarios?:?$/i.test(lower)) {
      currentRefeicao = 'observacoes';
      continue;
    }

    if (currentRefeicao === 'observacoes') {
      result.observacoes.push(cleanRaw);
      continue;
    }

    // Header de seção
    if (/^(prato principal|proteina|carnes?):?$/i.test(lower)) {
      currentSecao = 'prato_principal';
      continue;
    }
    if (/^(acompanhamento|acompanhamentos|guarnicao|guarnicoes):?$/i.test(lower)) {
      currentSecao = 'acompanhamento';
      continue;
    }
    if (/^(salada|saladas):?$/i.test(lower)) {
      currentSecao = 'salada';
      continue;
    }
    if (/^(sobremesa|sobremesas):?$/i.test(lower)) {
      currentSecao = 'sobremesa';
      continue;
    }
    if (/^(suco|sucos|bebida|bebidas):?$/i.test(lower)) {
      currentSecao = 'suco';
      continue;
    }

    // Identificação inline de tipo de alimento caso venha fora de cabeçalho
    if (lower.startsWith('salada crua') || lower.startsWith('salada cozida') || lower.startsWith('salada de') || lower.startsWith('salada:')) {
      result[currentRefeicao].salada.push(cleanRaw);
    } else if (lower.startsWith('suco -') || lower.startsWith('suco de') || lower.startsWith('suco:')) {
      result[currentRefeicao].suco.push(cleanRaw.replace(/^suco:?\s*-?\s*/i, ''));
    } else if (lower.startsWith('sobremesa:') || lower.startsWith('sobremesa -')) {
      result[currentRefeicao].sobremesa.push(cleanRaw.replace(/^sobremesa:?\s*-?\s*/i, ''));
    } else {
      result[currentRefeicao][currentSecao].push(cleanRaw);
    }
  }

  // Preenche observações padrão caso não venha nenhuma
  if (!result.observacoes.length) {
    result.observacoes = [
      'Assinar a lista de refeição antes de se servir.',
      'Almoço: 12h00 às 14h00 | Jantar: 19h00 às 20h30'
    ];
  }

  return result;
}

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(cleanItem).filter(Boolean);
  if (typeof val === 'string') {
    return val.split(/\r?\n/).map(cleanItem).filter(Boolean);
  }
  return [];
}

function createEmptyCardapio() {
  return {
    almoco: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
    jantar: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
    observacoes: [
      'Assinar a lista de refeição antes de se servir.',
      'Horários: Almoço 12h00 às 14h00 · Jantar 19h00 às 20h30'
    ],
    horarios: { almoco: '12:00 às 14:00', jantar: '19:00 às 20:30' },
    raw: ''
  };
}

/**
 * Converte o objeto estruturado em texto formatado para o cardapio.txt tradicional
 */
function serializeCardapio(data) {
  if (!data) return '';
  if (typeof data === 'string') return data.trim();

  let out = 'ALMOÇO\n\n';

  if (data.almoco) {
    if (data.almoco.prato_principal && data.almoco.prato_principal.length) {
      out += 'PRATO PRINCIPAL:\n' + data.almoco.prato_principal.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.almoco.acompanhamento && data.almoco.acompanhamento.length) {
      out += 'ACOMPANHAMENTO:\n' + data.almoco.acompanhamento.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.almoco.salada && data.almoco.salada.length) {
      out += 'SALADA:\n' + data.almoco.salada.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.almoco.sobremesa && data.almoco.sobremesa.length) {
      out += 'SOBREMESA:\n' + data.almoco.sobremesa.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.almoco.suco && data.almoco.suco.length) {
      out += 'SUCO:\n' + data.almoco.suco.map(p => `•${p}`).join('\n') + '\n\n';
    }
  }

  out += '➡️ Jantar\n\n';

  if (data.jantar) {
    if (data.jantar.prato_principal && data.jantar.prato_principal.length) {
      out += 'PRATO PRINCIPAL:\n' + data.jantar.prato_principal.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.jantar.acompanhamento && data.jantar.acompanhamento.length) {
      out += 'ACOMPANHAMENTO:\n' + data.jantar.acompanhamento.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.jantar.salada && data.jantar.salada.length) {
      out += 'SALADA:\n' + data.jantar.salada.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.jantar.sobremesa && data.jantar.sobremesa.length) {
      out += 'SOBREMESA:\n' + data.jantar.sobremesa.map(p => `•${p}`).join('\n') + '\n\n';
    }
    if (data.jantar.suco && data.jantar.suco.length) {
      out += 'SUCO:\n' + data.jantar.suco.map(p => `•${p}`).join('\n') + '\n\n';
    }
  }

  if (data.observacoes && data.observacoes.length) {
    out += 'Observações:\n' + data.observacoes.map(p => `•${p}`).join('\n') + '\n';
  }

  return out.trim();
}

/**
 * Retorna os dados do dia atual do mês
 */
function getDiaAtualMensal(data = new Date()) {
  const dia = data.getDate();
  const mes = data.getMonth();
  const ano = data.getFullYear();
  const diaSemana = DIAS_SEMANA[data.getDay()];
  const diaSemanaSigla = DIAS_SEMANA_SIGLAS[data.getDay()];

  return {
    dia,
    mes: mes + 1,
    ano,
    mesNome: NOMES_MESES[mes],
    json_key: String(dia),
    nome: `${diaSemana}, ${dia}/${String(mes + 1).padStart(2, '0')}`,
    sigla: `DIA ${dia}`,
    diaSemana,
    diaSemanaSigla
  };
}

/**
 * Lê o arquivo cardapio.txt legado
 */
function getCardapioTexto() {
  try {
    return fs.readFileSync(CARDAPIO_PATH, 'utf8');
  } catch (err) {
    return '';
  }
}

/**
 * Lê a prévia semanal/mensal armazenada
 */
function getPreviaSemanal() {
  try {
    return dbAdapter.readJSON(PREVIA_PATH, {});
  } catch (err) {
    return {};
  }
}

/**
 * Obtém o cardápio de hoje (string ou objeto estruturado)
 */
function getCardapioHoje(data = new Date()) {
  const diaAtual = getDiaAtualMensal(data);
  const previa = getPreviaSemanal();
  const item = previa[diaAtual.json_key];

  if (item) {
    if (typeof item === 'string' && item.trim()) return item.trim();
    if (typeof item === 'object') return item;
  }

  return getCardapioTexto();
}

/**
 * Obtém o cardápio de hoje já normalizado e estruturado
 */
function getCardapioHojeParsed(data = new Date()) {
  const hoje = getCardapioHoje(data);
  return parseCardapio(hoje);
}

/**
 * Retorna o status de atendimento do refeitório em tempo real
 */
function getStatusRefeitorio(now = new Date()) {
  const hora = now.getHours();
  const min = now.getMinutes();
  const totalMin = hora * 60 + min;

  // 11h30 às 14h00 = Almoço aberto
  if (totalMin >= 11 * 60 + 30 && totalMin <= 14 * 60) {
    return {
      status: 'almoco_aberto',
      label: 'Servindo Almoço agora',
      horario: '12h00 às 14h00',
      badge: 'Almoço Aberto',
      badgeClass: 'status-aberto',
      cor: '#16a34a',
      refeicaoAtiva: 'almoco'
    };
  }

  // 14h01 às 18h59 = Aguardando Jantar
  if (totalMin > 14 * 60 && totalMin < 19 * 60) {
    return {
      status: 'aguardando_jantar',
      label: 'Próxima Refeição: Jantar',
      horario: 'Inicia às 19h00 (até 20h30)',
      badge: 'Jantar às 19h',
      badgeClass: 'status-aguardando',
      cor: '#d97706',
      refeicaoAtiva: 'jantar'
    };
  }

  // 19h00 às 20h30 = Jantar aberto
  if (totalMin >= 19 * 60 && totalMin <= 20 * 60 + 30) {
    return {
      status: 'jantar_aberto',
      label: 'Servindo Jantar agora',
      horario: '19h00 às 20h30',
      badge: 'Jantar Aberto',
      badgeClass: 'status-aberto',
      cor: '#16a34a',
      refeicaoAtiva: 'jantar'
    };
  }

  // 20h31 às 23h59 e 00h00 às 11h29 = Fechado
  return {
    status: 'fechado',
    label: 'Refeitório Encerrado',
    horario: 'Almoço hoje a partir das 12h00',
    badge: 'Fechado',
    badgeClass: 'status-fechado',
    cor: '#64748b',
    refeicaoAtiva: 'almoco'
  };
}

/**
 * Salva o cardápio de um dia específico
 */
function salvarDia(diaNum, dados) {
  const previa = getPreviaSemanal();
  const parsed = parseCardapio(dados);
  const key = String(diaNum);

  previa[key] = parsed;
  dbAdapter.writeJSON(PREVIA_PATH, previa);

  try {
    const dir = path.dirname(PREVIA_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PREVIA_PATH, JSON.stringify(previa, null, 2), 'utf8');
  } catch (e) {
    console.error('[CardapioManager] Erro ao gravar previa_semanal.json no disco:', e);
  }

  // Se o dia for o dia de hoje, sincroniza também no cardapio.txt legado
  const hojeDia = new Date().getDate();
  if (Number(diaNum) === hojeDia) {
    try {
      const texto = serializeCardapio(parsed);
      const dir = path.dirname(CARDAPIO_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CARDAPIO_PATH, texto, 'utf8');
    } catch (err) {
      console.error('[CardapioManager] Erro ao sincronizar cardapio.txt:', err);
    }
  }

  return parsed;
}

/**
 * Salva todos os dias da prévia mensal
 */
function salvarPreviaCompleta(dadosMap) {
  const previa = {};

  for (let i = 1; i <= 31; i++) {
    const rawVal = dadosMap[String(i)] || dadosMap[`dia_${i}`] || '';
    if (typeof rawVal === 'string' && rawVal.trim()) {
      previa[String(i)] = parseCardapio(rawVal.trim());
    } else if (typeof rawVal === 'object' && rawVal !== null) {
      previa[String(i)] = parseCardapio(rawVal);
    }
  }

  dbAdapter.writeJSON(PREVIA_PATH, previa);

  try {
    const dir = path.dirname(PREVIA_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(PREVIA_PATH, JSON.stringify(previa, null, 2), 'utf8');
  } catch (e) {
    console.error('[CardapioManager] Erro ao gravar previa_semanal.json no disco:', e);
  }

  // Sincroniza cardapio.txt de hoje
  const hojeDia = new Date().getDate();
  if (previa[String(hojeDia)]) {
    try {
      const texto = serializeCardapio(previa[String(hojeDia)]);
      const dir = path.dirname(CARDAPIO_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CARDAPIO_PATH, texto, 'utf8');
    } catch (err) {
      console.error('[CardapioManager] Erro ao sincronizar cardapio.txt:', err);
    }
  }

  return previa;
}

module.exports = {
  parseCardapio,
  serializeCardapio,
  getDiaAtualMensal,
  getCardapioTexto,
  getPreviaSemanal,
  getCardapioHoje,
  getCardapioHojeParsed,
  getStatusRefeitorio,
  salvarDia,
  salvarPreviaCompleta,
  NOMES_MESES,
  DIAS_SEMANA,
  DIAS_SEMANA_SIGLAS,
  CARDAPIO_PATH,
  PREVIA_PATH
};
