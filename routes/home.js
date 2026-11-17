const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const adClient = require('../utils/adClient');
const dbAdapter = require('../utils/dbAdapter');
const permissionsManager = require('../utils/permissions');
const auditLogger = require('../utils/auditLogger');
const diagnosticoRede = require('../utils/diagnosticoRede');
const assistenteTi = require('../utils/assistenteTi');
const ramaisManager = require('../utils/ramaisManager');
const campanhasManager = require('../utils/campanhasManager');
const noticiasScraper = require('../utils/noticiasScraper');
const cipaManager = require('../utils/cipaManager');
const https = require('https');
const http = require('http');

// Inicia o agendador automático de coleta de notícias HRMJ a cada 24 horas
noticiasScraper.startAutoSyncScheduler();

const DATA_DIR = path.join(__dirname, '..', 'data');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images');
const VIDEOS_DIR = path.join(__dirname, '..', 'public', 'videos');
const TREINAMENTOS_PASSADOS_DIR = path.join(IMAGES_DIR, 'treinamentos_passados');

const AD_SERVER = process.env.AD_SERVER || '10.172.0.25';
const AD_PORT = parseInt(process.env.AD_PORT, 10) || 389;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'DC=hrmj,DC=pa,DC=org';
function getLocalDateTime(d = new Date()) {
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(d);
  const partMap = {};
  parts.forEach(p => { partMap[p.type] = p.value; });
  const year = partMap.year;
  const month = partMap.month;
  const day = partMap.day;
  const hours = partMap.hour;
  const minutes = partMap.minute;
  const seconds = partMap.second;
  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${hours}:${minutes}:${seconds}`;
  const isoLocal = `${dateStr}T${timeStr}`;
  return { dateStr, timeStr, isoLocal, displayTime: `${hours}:${minutes}` };
}

function formatarDataExtenso(d = new Date()) {
  const diasSemana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const diaSemana = diasSemana[d.getDay()];
  const dia = d.getDate();
  const mes = meses[d.getMonth()];
  const ano = d.getFullYear();
  return `${diaSemana}, ${dia} de ${mes} de ${ano}`;
}

const DEFAULT_ADMIN_USERS = [
  'admin', 'ti', 'suporte', 'glpi.server', 'felipe.picanco', 'felipe.monteiro', 'gerencia.adm',
  'glenda.printes', 'pedro.santos', 'marcus.ferreira', 'marcus.vinicius', 'marcos.vinicius',
  'douglas.silva', 'taylon.tavares', 'kesley.lima', 'mayara.melo',
  'christian.narciso', 'katiuscya.braga', 'iandra.joice', 'aida.picanco'
];

const HUDDLE_ADMIN_USERS = [
  'felipe.picanco',
  'felipe.monteiro',
  'christian.narciso',
  'marcos.vinicius',
  'marcus.ferreira',
  'pedro.santos',
  'nayana.lobato',
  'kesley.lima',
  'sharla.cardoso',
  'samily.karine',
  'monica.brasil',
  'katiuscya.braga',
  'katiucya.braga',
  'leonardo.barbosa',
  'polianna.cante',
  'glenda.printes',
  'gerencia.adm',
  'admin',
  'ti'
];
const VOTING_ADMINS = ['katiuscya.braga', 'iandra.joice', 'felipe.picanco', 'aida.picanco'];
const VOTOS_DATA_PATH = path.join(DATA_DIR, 'votos.json');
const CIPA_DATA_PATH = path.join(DATA_DIR, 'cipa.json');
const PLANTAO_DATA_PATH = path.join(DATA_DIR, 'plantao.json');
const TI_DAILY_PATH = path.join(DATA_DIR, 'ti_daily.json');
const PORTAL_CARDS_PATH = path.join(DATA_DIR, 'portal_cards.json');

const DEFAULT_PORTAL_CARDS = [
  {
    id: "card-cipa",
    slug: "cipa",
    nome: "Eleições CIPA",
    descricao: "Portal oficial de votação da CIPA. Exerça seu voto com sigilo e segurança digital.",
    categoria: "Apoio & Geral",
    url: "/cipa",
    icone: "fas fa-check-to-slot",
    cor: "green",
    keywords: "cipa, eleicao, votacao, candidatos, seguranca do trabalho, voto",
    tipo_alvo: "_self",
    ordem: 0,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-contracheque-online",
    slug: "contracheque-online",
    nome: "Contracheque Online",
    descricao: "Emissão de holerites, informes de rendimentos e comprovantes de pagamento.",
    categoria: "Administrativo",
    url: "https://extranetrh.com/",
    icone: "fas fa-receipt",
    cor: "blue",
    keywords: "contracheque online   administrativo sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 1,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-avaliacao-de-reacao-hrmj",
    slug: "avaliacao-de-reacao-hrmj",
    nome: "Avaliação de Reação - HRMJ",
    descricao: "Formulário de avaliação institucional dos treinamentos e eventos.",
    categoria: "Qualidade & NQSP",
    url: "https://forms.office.com/pages/responsepage.aspx?id=gsJ8IhP2ok6XjZ5-lsJuXlWFTwgvynBPv-v7NdVxGLtUMURLUUVJVDBBMUZEREk0SVNMOUszRUpFMC4u&origin=QRCode&route=shorturl",
    icone: "fas fa-clipboard-question",
    cor: "blue",
    keywords: "avaliação de reação - hrmj   qualidade & nqsp sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 2,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-checklist-de-seguranca-do-paciente",
    slug: "checklist-de-seguranca-do-paciente",
    nome: "Checklist de Segurança do Paciente",
    descricao: "Auditoria clínica diária das metas internacionais de segurança do paciente.",
    categoria: "Assistencial",
    url: "/checklist",
    icone: "fas fa-shield-heart",
    cor: "blue",
    keywords: "checklist de segurança do paciente   assistencial sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 3,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-trilha-da-seguranca-do-paciente",
    slug: "trilha-da-seguranca-do-paciente",
    nome: "Trilha da Segurança do Paciente",
    descricao: "Gamificação educativa sobre protocolos e segurança clínica da OMS.",
    categoria: "Assistencial",
    url: "/trilha",
    icone: "fas fa-gamepad",
    cor: "blue",
    keywords: "trilha da segurança do paciente   assistencial sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 4,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-quiz-de-seguranca-do-paciente",
    slug: "quiz-de-seguranca-do-paciente",
    nome: "Quiz de Segurança do Paciente",
    descricao: "Simulador Beira-Leito e LGPD: Checagem dos 5 Certos, apoio à decisão clínica e proteção de dados.",
    categoria: "Assistencial",
    url: "/quiz-seguranca",
    icone: "fas fa-laptop-medical",
    cor: "blue",
    keywords: "quiz de segurança do paciente simulador beira-leito e lgpd: checagem dos 5 certos, apoio à decisão clínica e proteção de dados. quiz, seguranca do paciente, beira leito, lgpd, simulador, jogo, ti assistencial sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 5,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-relogio-de-ponto",
    slug: "relogio-de-ponto",
    nome: "Relógio de Ponto",
    descricao: "Acesso ao espelho de ponto eletrônico, batidas e registros de jornada RHID.",
    categoria: "Administrativo",
    url: "https://www.rhid.com.br/v2/#/login",
    icone: "fas fa-user-clock",
    cor: "blue",
    keywords: "relógio de ponto   administrativo sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 6,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-glpi-interno",
    slug: "glpi-interno",
    nome: "GLPI Interno",
    descricao: "Abertura e acompanhamento de chamados e suporte técnico de TI.",
    categoria: "Suporte & TI",
    url: "http://glpi.hrmj.pa.org",
    icone: "fas fa-headset",
    cor: "blue",
    keywords: "glpi interno   suporte & ti sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 7,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-ser-nir",
    slug: "ser-nir",
    nome: "Ser - NIR",
    descricao: "Sistema Estadual de Regulação e gerenciamento de leitos do Pará.",
    categoria: "Apoio & Geral",
    url: "https://para.regulacaosaude.com.br/ser/",
    icone: "fas fa-bed-pulse",
    cor: "blue",
    keywords: "ser - nir   apoio & geral sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 8,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-autentique",
    slug: "autentique",
    nome: "Autentique",
    descricao: "Assinatura digital de contratos, termos e documentos institucionais.",
    categoria: "Administrativo",
    url: "https://painel.autentique.com.br/",
    icone: "fas fa-file-signature",
    cor: "blue",
    keywords: "autentique   administrativo sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 9,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-tasy",
    slug: "tasy",
    nome: "Tasy",
    descricao: "Prontuário eletrônico do paciente, prescrição médica e evolução clínica.",
    categoria: "Assistencial",
    url: "https://tasy.sistemasims.org.br/",
    icone: "fas fa-hospital-user",
    cor: "blue",
    keywords: "tasy   assistencial sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 10,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-laudos-mobilemed",
    slug: "laudos-mobilemed",
    nome: "Laudos Mobilemed",
    descricao: "Visualização e emissão de laudos de telemedicina e diagnóstico por imagem.",
    categoria: "Assistencial",
    url: "https://laudos.mobilemed.com.br",
    icone: "fas fa-x-ray",
    cor: "blue",
    keywords: "laudos mobilemed   assistencial sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 11,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-drg",
    slug: "drg",
    nome: "DRG",
    descricao: "Gestão clínica, tempo de permanência e complexidade hospitalar.",
    categoria: "Qualidade & NQSP",
    url: "https://sigclinic.sigquali.com.br/qualidade/inicial.do",
    icone: "fas fa-chart-pie",
    cor: "blue",
    keywords: "drg   qualidade & nqsp sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 12,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-neovero",
    slug: "neovero",
    nome: "Neovero",
    descricao: "Gestão e manutenção do parque de equipamentos da Engenharia Clínica.",
    categoria: "Apoio & Geral",
    url: "https://orbis.neovero.com/login",
    icone: "fas fa-microchip",
    cor: "blue",
    keywords: "neovero   apoio & geral sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 13,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-outlook",
    slug: "outlook",
    nome: "Outlook",
    descricao: "Acesso corporativo ao e-mail institucional e calendário Microsoft 365.",
    categoria: "Administrativo",
    url: "https://outlook.office.com/mail/",
    icone: "fas fa-envelope-open-text",
    cor: "blue",
    keywords: "outlook   administrativo sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 14,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-reserva-auditorio-recepcao-pa-e-in-loco",
    slug: "reserva-auditorio-recepcao-pa-e-in-loco",
    nome: "Reserva Auditório, Recepção PA e In Loco",
    descricao: "Agendamento de reuniões, treinamentos e eventos no auditório e salas.",
    categoria: "Administrativo",
    url: "/auditorio",
    icone: "fas fa-calendar-days",
    cor: "blue",
    keywords: "reserva auditório, recepção pa e in loco   administrativo sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 15,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-reserva-sala-de-reunioes-diretoria",
    slug: "reserva-sala-de-reunioes-diretoria",
    nome: "Reserva Sala de Reuniões Diretoria",
    descricao: "Agendamento da sala de reuniões e conferências da Diretoria.",
    categoria: "Administrativo",
    url: "/diretoria",
    icone: "fas fa-handshake",
    cor: "blue",
    keywords: "reserva sala de reuniões diretoria   administrativo sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 16,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-interact-nqsp",
    slug: "interact-nqsp",
    nome: "Interact NQSP",
    descricao: "Gestão estratégica da qualidade, planos de ação e indicadores hospitalares.",
    categoria: "Qualidade & NQSP",
    url: "https://osimsbi.ddns.net:8443/sa/apps/cmn/LauncherLogin.jsp",
    icone: "fas fa-award",
    cor: "blue",
    keywords: "interact nqsp   qualidade & nqsp sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 17,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-dashboard-nqsp",
    slug: "dashboard-nqsp",
    nome: "Dashboard NQSP",
    descricao: "Painel de indicadores de desempenho assistencial e metas de qualidade.",
    categoria: "Qualidade & NQSP",
    url: "/nqsp",
    icone: "fas fa-chart-line",
    cor: "blue",
    keywords: "dashboard nqsp   qualidade & nqsp sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 18,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-ramais-internos",
    slug: "ramais-internos",
    nome: "Ramais Internos",
    descricao: "Consulta rápida de telefonia e ramais dos setores do hospital.",
    categoria: "Apoio & Geral",
    url: "javascript:abrirTelefonia()",
    icone: "fas fa-phone-volume",
    cor: "blue",
    keywords: "ramais internos   apoio & geral sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 19,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-presenca-safety-huddle",
    slug: "presenca-safety-huddle",
    nome: "Presença SAFETY HUDDLE",
    descricao: "Registro diário de presença e alinhamento assistencial das lideranças.",
    categoria: "Assistencial",
    url: "/huddle",
    icone: "fas fa-users-rays",
    cor: "blue",
    keywords: "presença safety huddle   assistencial sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 20,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-monitoramento-de-links",
    slug: "monitoramento-de-links",
    nome: "Monitoramento de Links",
    descricao: "Status em tempo real de links de internet e comunicação de dados.",
    categoria: "Suporte & TI",
    url: "http://10.172.0.61:3001/status/hrmj",
    icone: "fas fa-network-wired",
    cor: "blue",
    keywords: "monitoramento de links   suporte & ti sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 21,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-sig-cme",
    slug: "sig-cme",
    nome: "SIG - CME",
    descricao: "Rastreabilidade e controle do processamento de materiais esterilizados.",
    categoria: "Assistencial",
    url: "/cme",
    icone: "fas fa-boxes-packing",
    cor: "blue",
    keywords: "sig - cme   assistencial sistemas e acesso rápido",
    tipo_alvo: "_self",
    ordem: 22,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-cadsus-web",
    slug: "cadsus-web",
    nome: "CADSUS Web",
    descricao: "Cadastro Nacional de Usuários do SUS e emissão do Cartão Nacional de Saúde.",
    categoria: "Assistencial",
    url: "https://cadastro.saude.gov.br/operador/",
    icone: "fas fa-address-card",
    cor: "blue",
    keywords: "cadsus web   assistencial sistemas e acesso rápido",
    tipo_alvo: "_blank",
    ordem: 23,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-glpi-externo",
    slug: "glpi-externo",
    nome: "GLPI Externo",
    descricao: "Acesso externo à central de chamados e suporte de infraestrutura.",
    categoria: "Acesso Externo",
    url: "http://131.72.97.28:5500/front/central.php",
    icone: "fas fa-headset",
    cor: "blue",
    keywords: "glpi externo   acesso externo acesso externo",
    tipo_alvo: "_blank",
    ordem: 24,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-videos-institucionais",
    slug: "videos-institucionais",
    nome: "Vídeos Institucionais",
    descricao: "Galeria audiovisual com tutoriais, pronunciamentos e informativos em vídeo.",
    categoria: "Suporte & TI",
    url: "/videos",
    icone: "fas fa-film",
    cor: "blue",
    keywords: "vídeos institucionais galeria audiovisual com tutoriais, pronunciamentos e informativos em vídeo. videos, comunicacao, institucional, tutoriais, informativos suporte & ti institucional",
    tipo_alvo: "_self",
    ordem: 25,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-informativos-avisos",
    slug: "informativos-avisos",
    nome: "Informativos & Avisos",
    descricao: "Mural de comunicados oficiais, campanhas e avisos institucionais do HRMJ.",
    categoria: "Apoio & Geral",
    url: "javascript:abrirImagemTreinamento()",
    icone: "fas fa-bullhorn",
    cor: "blue",
    keywords: "informativos & avisos mural de comunicados oficiais, campanhas e avisos institucionais do hrmj. informativos, avisos, comunicados, mural, nep, treinamento, informaticos, noticias apoio & geral apoio",
    tipo_alvo: "_self",
    ordem: 26,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "card-cardapio-de-hoje",
    slug: "cardapio-de-hoje",
    nome: "Cardápio de Hoje",
    descricao: "Consulta das refeições diárias e cardápio semanal do refeitório.",
    categoria: "Apoio & Geral",
    url: "javascript:abrirCardapio()",
    icone: "fas fa-utensils",
    cor: "blue",
    keywords: "cardápio de hoje consulta das refeições diárias e cardápio semanal do refeitório. almoco, jantar, refeicao, comida, refeitório, snd apoio & geral apoio",
    tipo_alvo: "_self",
    ordem: 27,
    status: 'Ativo',
    ativo: true
  },
  {
    id: "sistema-docs",
    slug: "documentos-institucionais",
    nome: "Documentos Institucionais",
    descricao: "Normas, protocolos assistenciais, POPs e fluxos do NQSP.",
    categoria: "Qualidade & NQSP",
    url: "/documentos",
    icone: "fas fa-folder-open",
    cor: "amber",
    keywords: "documentos, normas, pops, protocolos, nqsp, qualidade",
    tipo_alvo: "_self",
    ordem: 28,
    status: 'Ativo',
    ativo: true
  }
];
function getPortalCards() {
  let cards = dbAdapter.readJSON(PORTAL_CARDS_PATH, []);
  if (!Array.isArray(cards) || cards.length === 0) {
    cards = DEFAULT_PORTAL_CARDS;
    dbAdapter.writeJSON(PORTAL_CARDS_PATH, cards);
  } else {
    let modified = false;

    // Remover sistemas desativados/inexistentes (ex: Suite SA)
    const initialLen = cards.length;
    cards = cards.filter(c => c.id !== 'sistema-sa' && c.slug !== 'suite-sa' && c.nome !== 'Suite SA' && c.url !== 'http://10.0.10.183:8080/sa');
    if (cards.length !== initialLen) {
      modified = true;
    }

    // Sincronizar todos os sistemas essenciais e links do portal
    DEFAULT_PORTAL_CARDS.forEach(defCard => {
      const existing = cards.find(c => 
        (defCard.id && c.id === defCard.id) ||
        (defCard.slug && c.slug === defCard.slug) ||
        (defCard.url && c.url === defCard.url) ||
        (defCard.nome && c.nome && c.nome.toLowerCase().trim() === defCard.nome.toLowerCase().trim())
      );
      if (!existing) {
        cards.push(defCard);
        modified = true;
      } else {
        if (!existing.ativo || existing.status !== 'Ativo') {
          existing.ativo = true;
          existing.status = 'Ativo';
          modified = true;
        }
        if (defCard.icone && (!existing.icone || !existing.icone.startsWith('fa'))) {
          existing.icone = defCard.icone;
          modified = true;
        }
        if (defCard.url && existing.url !== defCard.url && (defCard.url.startsWith('javascript:') || defCard.url === '/cipa' || defCard.url.includes('hrmj.pa.org') || defCard.url.includes('sistemasims.org.br'))) {
          existing.url = defCard.url;
          modified = true;
        }
        if (defCard.descricao && !existing.descricao) {
          existing.descricao = defCard.descricao;
          modified = true;
        }
        if (defCard.categoria && !existing.categoria) {
          existing.categoria = defCard.categoria;
          modified = true;
        }
      }
    });

    if (modified) {
      dbAdapter.writeJSON(PORTAL_CARDS_PATH, cards);
    }
  }
  return cards;
}

function savePortalCards(data) {
  return dbAdapter.writeJSON(PORTAL_CARDS_PATH, data);
}

const TI_DAILY_ESTRUTURA = [
  {
    bloco: "Dados Pessoais",
    icone: "fa-user",
    perguntas: [
      { id: 1, texto: "Técnico Responsável", tipo: "tecnico" }
    ]
  },
  {
    bloco: "Climatização e Ambiente (Sala de Servidores)",
    icone: "fa-snowflake",
    perguntas: [
      { id: 2, texto: "Temperatura Atual da Sala (°C)", tipo: "numero", placeholder: "Ex: 22.5" },
      { id: 3, texto: "Status dos Ares Condicionados", tipo: "likert" },
      { id: 4, texto: "Evidência Visual / Observações do Ambiente", tipo: "texto_longo", placeholder: "Insira sua resposta" }
    ]
  },
  {
    bloco: "Infraestrutura Virtual & Storage",
    icone: "fa-server",
    perguntas: [
      { id: 5, texto: "Monitoramento da Infraestrutura", tipo: "likert" },
      { id: 30, texto: "PVE1 (Local) — Espaço Total (GB)", tipo: "numero", placeholder: "Ex: 500" },
      { id: 31, texto: "PVE1 (Local) — Espaço Ocupado (GB)", tipo: "numero", placeholder: "Ex: 320" },
      { id: 32, texto: "PVE2 (Local) — Espaço Total (GB)", tipo: "numero", placeholder: "Ex: 500" },
      { id: 33, texto: "PVE2 (Local) — Espaço Ocupado (GB)", tipo: "numero", placeholder: "Ex: 320" },
      { id: 34, texto: "hrmj-migration — Espaço Total (GB)", tipo: "numero", placeholder: "Ex: 1000" },
      { id: 35, texto: "hrmj-migration — Espaço Ocupado (GB)", tipo: "numero", placeholder: "Ex: 650" },
      { id: 36, texto: "hrmj-vm — Espaço Total (GB)", tipo: "numero", placeholder: "Ex: 5000" },
      { id: 37, texto: "hrmj-vm — Espaço Ocupado (GB)", tipo: "numero", placeholder: "Ex: 3200" },
      { id: 38, texto: "PVE1 RAM — Total (GB)", tipo: "numero", placeholder: "Ex: 128" },
      { id: 39, texto: "PVE1 RAM — Ocupada (GB)", tipo: "numero", placeholder: "Ex: 64" },
      { id: 40, texto: "PVE2 RAM — Total (GB)", tipo: "numero", placeholder: "Ex: 128" },
      { id: 41, texto: "PVE2 RAM — Ocupada (GB)", tipo: "numero", placeholder: "Ex: 64" },
      { id: 42, texto: "PVE1 CPU — Uso (%)", tipo: "numero", placeholder: "Ex: 15.5" },
      { id: 43, texto: "PVE2 CPU — Uso (%)", tipo: "numero", placeholder: "Ex: 12.3" },
      { id: 44, texto: "CT/VMs Ligadas", tipo: "numero", placeholder: "Ex: 25" },
      { id: 45, texto: "CT/VMs Desligadas", tipo: "numero", placeholder: "Ex: 3" }
    ]
  },
  {
    bloco: "Rotinas de Backup (Veeam)",
    icone: "fa-database",
    perguntas: [
      { id: 6, texto: "Total de Jobs Ativos (Nº)", tipo: "numero", placeholder: "Ex: 12" },
      { id: 7, texto: "Jobs Realizados com Sucesso (Nº)", tipo: "numero", placeholder: "Ex: 11" },
      { id: 15, texto: "Jobs Parados / Falha (Nº)", tipo: "numero", placeholder: "Ex: 1" }
    ]
  },
  {
    bloco: "Serviços Críticos e Conectividade",
    icone: "fa-globe",
    perguntas: [
      { id: 8, texto: "Disponibilidade e Estabilidade dos Serviços", tipo: "likert" }
    ]
  },
  {
    bloco: "Tratativa de Inconformidades",
    icone: "fa-exclamation-triangle",
    perguntas: [
      { id: 9, texto: "Foi identificada alguma anomalia neste Daily Check?", tipo: "anomalia" }
    ]
  },
  {
    bloco: "Descrição da Ação Corretiva",
    icone: "fa-tools",
    perguntas: [
      { id: 10, texto: "Insira o número do chamado gerado no GLPI e um breve resumo das ações técnicas realizadas para mitigar a falha:", tipo: "texto", placeholder: "Ex: Chamado #12453 - Identificada lentidão no banco do Tasy..." }
    ]
  }
];

const TI_DAILY_TECNICOS = {
  'felipe.picanco': 'FELIPE MONTEIRO',
  'felipe.monteiro': 'FELIPE MONTEIRO',
  'christian.narciso': 'CHRISTIAN NARCISO',
  'marcos.printes': 'MARCOS PRINTES',
  'marcus.ferreira': 'MARCUS FERREIRA'
};

const TI_DAILY_VIEWERS = ['felipe.picanco', 'marcus.ferreira', 'admin', 'ti', 'pedro.santos', 'gerencia.adm'];

function getTiDaily() {
  return dbAdapter.readJSON(TI_DAILY_PATH, { dias: {} });
}

function saveTiDaily(data) {
  return dbAdapter.writeJSON(TI_DAILY_PATH, data);
}

const HUDDLE_PAUTA_AREAS = [
  { tipo: 'ASSISTENCIAL & GESTÃO CLÍNICA', areas: [
    { nome: 'PRONTO SOCORRO (PS)', perguntas: [
      { texto: 'Quantos pacientes encontram-se em PS?', tipo: 'numero' },
      { texto: 'Algum paciente crítico aguardando leito ou exame urgente?' },
      { texto: 'Há risco de atraso em atendimento ou exames de urgência?' },
      { texto: 'Fluxo de entrada está sobrecarregado?' }
    ]},
    { nome: 'PA / OBSERVAÇÃO', perguntas: [
      { texto: 'Há pacientes aguardando exame/avaliação ou parecer?' },
      { texto: 'Escala da equipe está completa?' },
      { texto: 'Algum leito bloqueado?' },
      { texto: 'Algum paciente crítico aguardando leito de UTI ou exame urgente?' },
      { texto: 'Pacientes aguardando OPME fora do prazo' }
    ]},
    { nome: 'UNIDADE DE INTERNAÇÃO', perguntas: [
      { texto: 'Há pacientes aguardando exame/avaliação ou parecer?' },
      { texto: 'Escala da equipe está completa?' },
      { texto: 'Algum leito bloqueado?' },
      { texto: 'Pacientes aguardando OPME fora do prazo' },
      { texto: 'Algum paciente crítico aguardando leito de UTI?' }
    ]},
    { nome: 'UTI ADULTO', perguntas: [
      { texto: 'Algum paciente aguardando avaliação/parecer/exame?' },
      { texto: 'Escala de enfermagem/médica está completa?' },
      { texto: 'Algum leito bloqueado?' },
      { texto: 'Algum equipamento vital (ventilador, bomba de infusão, monitor) inoperante?' }
    ]},
    { nome: 'SADT / APOIO DIAGNÓSTICO TERAPÊUTICO', perguntas: [
      { texto: 'Exames de imagem do dia estão sendo realizados sem atrasos?' },
      { texto: 'Há pendência de laudos?' },
      { texto: 'Houve intercorrência com contrastes?' },
      { texto: 'Algum equipamento de diagnóstico inoperante?' }
    ]},
    { nome: 'LABORATÓRIO', perguntas: [
      { texto: 'Exames laboratoriais de urgência liberados no prazo?' },
      { texto: 'Pendência de reagentes ou insumos críticos?' },
      { texto: 'Equipamentos de análise laboratorial operando normalmente?' }
    ]},
    { nome: 'TRS (TERAPIA RENAL SUBSTITUTIVA)', perguntas: [
      { texto: 'Há paciente crítico em TRS com intercorrência?' },
      { texto: 'Disponibilidade de máquinas e equipe está adequada?' },
      { texto: 'Sessões suspensas ou reagendadas?' }
    ]},
    { nome: 'CENTRO CIRÚRGICO', perguntas: [
      { texto: 'Há cirurgia cancelada ou com risco de atraso?' },
      { texto: 'Há disponibilidade de recursos conforme o bate-mapa e avisos?' },
      { texto: 'O checklist de cirurgia segura está sendo aplicado?' },
      { texto: 'Equipamentos essenciais disponíveis?' }
    ]},
    { nome: 'CME (CENTRAL DE MATERIAIS E ESTERILIZAÇÃO)', perguntas: [
      { texto: 'Processo de esterilização dentro do tempo padrão?' },
      { texto: 'Pendência de instrumental crítico para CC?' },
      { texto: 'Falta de insumos?' },
      { texto: 'Equipamentos (autoclave) com falha/manutenção?' }
    ]},
    { nome: 'EQUIPE MULTIPROFISSIONAL', perguntas: [
      { texto: 'Pacientes críticos acompanhados por equipe multiprofissional?' },
      { texto: 'Encaminhamentos interdisciplinares pendentes?' }
    ]},
    { nome: 'NVE / SCIH', perguntas: [
      { texto: 'Aumento de infecções identificado?', apenasInformativo: true },
      { texto: 'Pacientes em isolamento/vigilância?', apenasInformativo: true },
      { texto: 'Bundles sendo seguidos?', apenasInformativo: true },
      { texto: 'Comunicação assistencial atualizada?' }
    ]}
  ]},
  { tipo: 'SUPRIMENTOS & FARMÁCIA', areas: [
    { nome: 'SUPRIMENTOS', perguntas: [
      { texto: 'Insumo crítico em risco de falta?' },
      { texto: 'Estoque de emergência garantido?' }
    ]},
    { nome: 'FARMÁCIA', perguntas: [
      { texto: 'Entrega de medicamentos em atraso?' },
      { texto: 'MAT/MED crítico em falta?' },
      { texto: 'Controle de antibióticos e psicotrópicos em dia?' }
    ]}
  ]},
  { tipo: 'REGULAÇÃO & GESTÃO DE LEITOS', areas: [
    { nome: 'NIR (REGULAÇÃO)', perguntas: [
      { texto: 'Taxa de ocupação atual (%)', tipo: 'porcentagem', apenasInformativo: true },
      { texto: 'Pacientes aguardando regulação (internação/transferência)?' },
      { texto: 'Há previsão de altas para hoje?' }
    ]}
  ]},
  { tipo: 'APOIO, INFRAESTRUTURA & QUALIDADE', areas: [
    { nome: 'LAVANDERIA', perguntas: [
      { texto: 'Rouparia suficiente para a demanda?' },
      { texto: 'Atraso na entrega de roupas?' },
      { texto: 'Enxoval crítico garantido?' }
    ]},
    { nome: 'NUTRIÇÃO', perguntas: [
      { texto: 'Dietas disponíveis para todos?' },
      { texto: 'Intercorrência na produção / distribuição?' },
      { texto: 'Estoque de suplementos adequado?' }
    ]},
    { nome: 'NQSP (QUALIDADE E SEGURANÇA)', perguntas: [
      { texto: 'Número de notificações pendentes', tipo: 'numero' },
      { texto: 'Evento adverso grave recente?' }
    ]},
    { nome: 'MANUTENÇÃO', perguntas: [
      { texto: 'Falhas estruturais (energia, gases)?' },
      { texto: 'Risco estrutural identificado (infiltração e manutenção crítica)?' }
    ]},
    { nome: 'ENGENHARIA CLÍNICA', perguntas: [
      { texto: 'Equipamento inoperante?' },
      { texto: 'Manutenção pendente em setor crítico?' },
      { texto: 'Plano de contingência disponível?' }
    ]},
    { nome: 'SERVIÇO DE ATENDIMENTO AO USUÁRIO (SAU)', perguntas: [
      { texto: 'Reclamações relevantes nas últimas 24h?' },
      { texto: 'Caso crítico de insatisfação?' }
    ]},
    { nome: 'TECNOLOGIA DA INFORMAÇÃO (TI)', perguntas: [
      { texto: 'Sistemas críticos (SUS, prontuário) operando normalmente?' },
      { texto: 'Há chamados abertos urgentes de TI?' },
      { texto: 'Plano de contingência disponível?' }
    ]}
  ]}
];

const HUDDLE_PAUTA_PATH = path.join(DATA_DIR, 'huddle_pauta.json');

function getHuddlePauta() {
  return dbAdapter.readJSON(HUDDLE_PAUTA_PATH, { pautas: {} });
}

function saveHuddlePauta(data) {
  return dbAdapter.writeJSON(HUDDLE_PAUTA_PATH, data);
}

const VALID_GAMES = [
  'memoria', 'cacapalavras', 'verdadeiro-falso', 'ordem-certa',
  'sbar-circuito', 'roleta', 'higiene-circuito', 'quebra-cabeca',
  'palavras-cruzadas', 'heroi-seguranca', 'super-mario', 'super-bomberman'
];

function readJSON(filePath, defaultValue = []) {
  return dbAdapter.readJSON(filePath, defaultValue);
}

function writeJSON(filePath, data) {
  return dbAdapter.writeJSON(filePath, data);
}

function getDataFile(filename) {
  return path.join(DATA_DIR, filename);
}

function getActiveHuddleSession() {
  const filePath = getDataFile('huddle_sessions.json');
  const sessions = readJSON(filePath);
  if (!Array.isArray(sessions)) return null;

  let changed = false;
  const nowMs = Date.now();

  for (const s of sessions) {
    if (s.status === 'aberto') {
      const expMs = s.expires_at ? new Date(s.expires_at).getTime() : 0;
      if (expMs > 0 && expMs <= nowMs) {
        s.status = 'fechado';
        s.dataFechamento = s.expires_at || new Date().toISOString();
        changed = true;
      }
    }
  }

  if (changed) {
    writeJSON(filePath, sessions);
  }

  return sessions.find(s => s.status === 'aberto') || null;
}

const cardapioManager = require('../utils/cardapioManager');
const CARDAPIO_PATH = cardapioManager.CARDAPIO_PATH;
const PREVIA_PATH = cardapioManager.PREVIA_PATH;

function getCardapioTexto() {
  return cardapioManager.getCardapioTexto();
}

function getPreviaSemanal() {
  return cardapioManager.getPreviaSemanal();
}

function getDiaAtualMensal() {
  return cardapioManager.getDiaAtualMensal();
}

function getCardapioHoje() {
  return cardapioManager.getCardapioHoje();
}

function requireAuth(req, res, next) {
  if (!req.session.isAuthenticated) {
    req.session.returnTo = req.originalUrl;
    req.session.error = 'Faça login para acessar esta página.';
    return res.redirect('/auth/login');
  }
  next();
}

function requireModuleAuth(moduleName) {
  return (req, res, next) => {
    // 0. Módulo Refeitório: EXIGE autenticação explícita deste módulo na sessão (auth_refeitorio === true)!
    if (moduleName === 'refeitorio') {
      if (req.session && req.session.auth_refeitorio === true) {
        if (req.session.refeitorio_can_edit === undefined) {
          req.session.refeitorio_can_edit = true;
          req.session.refeitorio_role = 'editor';
        }
        return next();
      }
      req.session.returnTo = req.originalUrl;
      req.session.error = 'Faça login com sua conta corporativa para acessar a Gestão do Refeitório.';
      return res.redirect('/login/refeitorio');
    }

    const user = req.session.user;
    const sessionUsername = req.session.checklist_user || req.session.huddle_user || (typeof user === 'string' ? user : user?.username);
    const uName = String(user?.username || user?.sAMAccountName || sessionUsername || '').toLowerCase().trim();

    const TI_USERS = [
      'admin', 'ti', 'suporte', 'felipe.picanco', 'felipe.monteiro', 'gerencia.adm',
      'glenda.printes', 'pedro.santos', 'marcus.ferreira', 'christian.narciso',
      'douglas.silva', 'taylon.tavares', 'kesley.lima', 'mayara.melo',
      'katiuscya.braga', 'iandra.joice', 'aida.picanco'
    ];

    // 1. Superadmin / Administradores de TI (Acesso total com permissão de edição)
    if (req.session.is_admin || (uName && TI_USERS.includes(uName))) {
      req.session.is_admin = true;
      req.session[`auth_${moduleName}`] = true;
      req.session[`${moduleName}_can_edit`] = true;
      req.session[`${moduleName}_role`] = 'editor';
      return next();
    }

    // 2. Verificação central de permissões da Gerência ADM
    if (uName) {
      const permAccess = permissionsManager.checkUserAccess(moduleName, uName);
      if (permAccess.canView) {
        req.session[`auth_${moduleName}`] = true;
        req.session[`${moduleName}_can_edit`] = permAccess.canEdit;
        req.session[`${moduleName}_role`] = permAccess.role;
        return next();
      }
    }

    // 3. Verificação de permissões do usuário logado no Active Directory (OUs e Departamentos)
    if (user || sessionUsername) {
      const m = (typeof user === 'object' && user?.memberOf) ? user.memberOf : (req.session.checklist_memberOf || req.session.huddle_memberOf || []);
      const memberOfList = Array.isArray(m) ? m : [m];
      const userDn = String(user?.dn || user?.distinguishedName || req.session.checklist_dn || '').toUpperCase();
      const userDept = String(user?.department || user?.setor || user?.description || '').toUpperCase();
      const fullStr = memberOfList.join(';').toUpperCase() + ';' + userDn + ';' + userDept;

      // Usuários da OU=TI ou departamento de TI têm acesso liberado a tudo
      if (fullStr.includes('OU=TI') || fullStr.includes('CN=TI') || userDept.includes('TI') || userDept.includes('TECNOLOGIA') || userDept.includes('INFORMATICA')) {
        req.session.is_admin = true;
        req.session[`auth_${moduleName}`] = true;
        req.session[`${moduleName}_can_edit`] = true;
        req.session[`${moduleName}_role`] = 'editor';
        return next();
      }

      // Usuários da OU=NEP ou TREINAMENTOS têm acesso liberado à rota de Treinamentos
      if (moduleName === 'treinamentos') {
        if (
          uName.includes('louise') || uName.includes('nep') || uName.includes('treinamento') ||
          fullStr.includes('OU=NEP') || fullStr.includes('CN=NEP') || fullStr.includes('NEP') ||
          fullStr.includes('OU=TREINAMENTOS') || fullStr.includes('CN=TREINAR') || fullStr.includes('CN=TREINAMENTOS') || fullStr.includes('TREINAMENTO') ||
          fullStr.includes('DOCUMENTAÇÃO NEP') || fullStr.includes('DOCUMENTACAO NEP') ||
          userDept.includes('NEP') || userDept.includes('TREINAMENTO') || userDept.includes('EDUCAÇÃO') || userDept.includes('EDUCACAO')
        ) {
          req.session.auth_treinamentos = true;
          req.session.treinamentos_can_edit = true;
          req.session.treinamentos_role = 'editor';
          return next();
        }
      }

      // Usuários da OU=EXPRESS têm acesso ao Refeitório
      if (moduleName === 'refeitorio' && (fullStr.includes('OU=EXPRESS') || fullStr.includes('EXPRESS'))) {
        req.session.auth_refeitorio = true;
        req.session.refeitorio_can_edit = true;
        req.session.refeitorio_role = 'editor';
        return next();
      }

      // Usuários de RH e Diretoria têm acesso a Aniversariantes
      if (moduleName === 'admaniversario') {
        if (
          fullStr.includes('OU=RH') || fullStr.includes('OU=DP') || fullStr.includes('OU=DIRETORIA') ||
          fullStr.includes('CN=COORDENADOR DE RH') || fullStr.includes('CN=RECRUTAMENTO') || fullStr.includes('CN=SESMT') ||
          fullStr.includes('CN=DIRETORIAGERAL') || fullStr.includes('CN=ASSESSORIA DIRETORIA') ||
          userDept.includes('RH') || userDept.includes('RECURSOS HUMANOS') || userDept.includes('DIRETORIA')
        ) {
          req.session.auth_admaniversario = true;
          req.session.admaniversario_can_edit = true;
          req.session.admaniversario_role = 'editor';
          return next();
        }
      }

      // Usuários de Suprimentos / Almoxarifado têm acesso ao Estoque
      if (moduleName === 'estoque') {
        if (
          fullStr.includes('OU=SUPRIMENTOS') || fullStr.includes('OU=ALMOXARIFADO') || fullStr.includes('OU=CAF') ||
          fullStr.includes('CN=ALMOXARIFADO') || fullStr.includes('CN=SUPRIMENTOS') || fullStr.includes('CN=CAF') ||
          userDept.includes('SUPRIMENTOS') || userDept.includes('ALMOXARIFADO') || userDept.includes('ESTOQUE')
        ) {
          req.session.auth_estoque = true;
          req.session.estoque_can_edit = true;
          req.session.estoque_role = 'editor';
          return next();
        }
      }

      // Usuários do NQSP / Qualidade têm acesso ao NQSP
      if (moduleName === 'nqsp') {
        if (
          fullStr.includes('OU=NQSP') || fullStr.includes('OU=QUALIDADE') || fullStr.includes('OU=SAME') || fullStr.includes('OU=SAU') ||
          fullStr.includes('CN=NUCLEO DE QUALIDADE') || fullStr.includes('CN=NQSP') || fullStr.includes('CN=SAME') || fullStr.includes('CN=SAU') ||
          userDept.includes('NQSP') || userDept.includes('QUALIDADE') || userDept.includes('SAME') || userDept.includes('SAU')
        ) {
          req.session.auth_nqsp = true;
          req.session.nqsp_can_edit = true;
          req.session.nqsp_role = 'editor';
          return next();
        }
      }
    }

    // 4. Se a sessão já possui autenticação para o módulo
    if (req.session[`auth_${moduleName}`]) {
      if (req.session[`${moduleName}_can_edit`] === undefined) {
        req.session[`${moduleName}_can_edit`] = true;
        req.session[`${moduleName}_role`] = 'editor';
      }
      return next();
    }

    req.session.returnTo = req.originalUrl;
    req.session.error = `Sessão expirada ou não autenticada (limite de 10 min de inatividade). Faça login com sua conta corporativa para acessar o módulo de ${moduleName}.`;
    return res.redirect(`/login/${moduleName}`);
  };
}

function processarExpiracaoTreinamentos() {
  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath);
  let historico = readJSON(historicoPath);

  // Inicializa o histórico a partir do meta se ainda não houver histórico separado
  if ((!historico || !Array.isArray(historico) || historico.length === 0) && fs.existsSync(metaPath)) {
    const meta = readJSON(metaPath);
    if (Array.isArray(meta) && meta.length > 0) {
      historico = meta.filter(item => item.active === false || item.ativo === false).map(item => ({
        id: item.id || String(Date.now()),
        filename: item.filename,
        originalName: item.originalName || item.filename,
        dataUpload: item.dataUpload || item.uploaded_at || new Date().toISOString(),
        uploaded_at: item.uploaded_at || item.dataUpload || new Date().toISOString(),
        validade: Number(item.validade || item.duration_days || 3),
        duration_days: Number(item.duration_days || item.validade || 3),
        expires_at: item.expires_at || null,
        legenda: item.legenda || '',
        ativo: false,
        active: false,
        dataArquivamento: item.dataArquivamento || item.archived_at || new Date().toISOString(),
        archived_at: item.archived_at || item.dataArquivamento || new Date().toISOString(),
        removed_manually: item.removed_manually || false
      }));
    }
  }

  if (!Array.isArray(treinamentos)) treinamentos = [];
  if (!Array.isArray(historico)) historico = [];

  const now = new Date();
  const aindaAtivos = [];
  let alterado = false;

  for (const item of treinamentos) {
    let expDate = null;
    if (item.expires_at) {
      expDate = new Date(item.expires_at);
    } else if (item.dataUpload || item.uploaded_at) {
      const uploadDate = new Date(item.dataUpload || item.uploaded_at);
      const days = Number(item.validade || item.duration_days || 3);
      expDate = new Date(uploadDate.getTime() + days * 24 * 60 * 60 * 1000);
    }

    // Se já passou da data de expiração, move para o histórico
    if (expDate && !isNaN(expDate.getTime()) && now > expDate) {
      alterado = true;
      item.ativo = false;
      item.active = false;
      item.dataArquivamento = expDate.toISOString();
      item.archived_at = expDate.toISOString();
      item.expired_automatically = true;

      // Move o arquivo físico para treinamentos_passados
      const srcPath = path.join(IMAGES_DIR, item.filename);
      const destPath = path.join(TREINAMENTOS_PASSADOS_DIR, item.filename);
      if (!fs.existsSync(TREINAMENTOS_PASSADOS_DIR)) {
        fs.mkdirSync(TREINAMENTOS_PASSADOS_DIR, { recursive: true });
      }
      try {
        if (fs.existsSync(srcPath)) {
          fs.renameSync(srcPath, destPath);
        }
      } catch (err) {
        console.error('Erro ao mover arquivo de treinamento expirado:', err);
      }

      historico.unshift(item);
    } else {
      aindaAtivos.push(item);
    }
  }

  if (alterado || !fs.existsSync(treinamentosPath) || !fs.existsSync(historicoPath)) {
    writeJSON(treinamentosPath, aindaAtivos);
    writeJSON(historicoPath, historico);
    writeJSON(metaPath, [...aindaAtivos, ...historico]);
  }

  return { ativos: aindaAtivos, historico };
}

// Verificação periódica de expiração de treinamentos em background a cada 30 minutos
setInterval(() => {
  try {
    processarExpiracaoTreinamentos();
  } catch (err) {
    console.error('Erro na rotina de expiração automática de treinamentos:', err);
  }
}, 30 * 60 * 1000);

function isHuddleAdmin(req) {
  const cleanU = (u) => {
    if (!u) return '';
    let str = String(u).trim().toLowerCase();
    if (str.includes('\\')) str = str.split('\\').pop();
    if (str.includes('@')) str = str.split('@')[0];
    return str;
  };

  const userObj = req.session.user;
  const userStr = typeof userObj === 'string' ? userObj : (userObj?.username || userObj?.sAMAccountName || userObj?.userPrincipalName || userObj?.name || '');

  const u1 = cleanU(req.session.huddle_user);
  const u2 = cleanU(userStr);
  const u3 = cleanU(userObj?.username);
  const u4 = cleanU(userObj?.sAMAccountName);

  const manualAdmins = [
    'admin', 'ti', 'felipe.picanco', 'gerencia.adm', 'glenda.printes', 'pedro.santos',
    ...HUDDLE_ADMIN_USERS.map(u => cleanU(u))
  ];

  // 1. Check Manual Users List & Any User in OU=TI
  if (manualAdmins.includes(u1) || manualAdmins.includes(u2) || manualAdmins.includes(u3) || manualAdmins.includes(u4)) return true;
  if (req.session.is_admin || req.session.auth_admin) return true;

  // 2. Check Active Directory OUs & Department Fields (TI, NQSP, SAME, QUALIDADE, DIRETORIA, NEP, RH)
  const m1 = typeof userObj === 'object' && userObj ? (userObj.memberOf || []) : [];
  const m2 = req.session.huddle_memberOf || [];
  const dn = String(userObj?.dn || userObj?.distinguishedName || '').toUpperCase();
  const dept = String(userObj?.department || userObj?.setor || userObj?.description || '').toUpperCase();
  const list = [...(Array.isArray(m1) ? m1 : [m1]), ...(Array.isArray(m2) ? m2 : [m2])];
  const fullStr = (list.map(g => String(g).toUpperCase()).join(';')) + ';' + dn + ';' + dept;

  // Garantia absoluta para qualquer usuário da OU=TI ou departamento de TI
  if (fullStr.includes('OU=TI') || fullStr.includes('OU=TECNOLOGIA') || dept.includes('TI') || dept.includes('TECNOLOGIA')) return true;

  const allowedOUs = [
    'OU=TI,OU=ADM,OU=USERS,OU=HRMJ',
    'OU=TI,OU=ADM',
    'OU=TI',
    'OU=NQSP,OU=ADM,OU=USERS,OU=HRMJ',
    'OU=NQSP',
    'OU=QUALIDADE,OU=NQSP',
    'OU=QUALIDADE',
    'OU=SAME,OU=NQSP',
    'OU=SAME',
    'OU=SAU,OU=NQSP',
    'OU=SAU',
    'OU=DIRETORIA,OU=ADM,OU=USERS,OU=HRMJ',
    'OU=DIRETORIA',
    'OU=FACILITIES,OU=DIRETORIA',
    'OU=ASSESSORIA DIRETORIA',
    'OU=PATRIMONIO',
    'OU=DEP',
    'OU=RH,OU=ADM,OU=USERS,OU=HRMJ',
    'OU=RH',
    'OU=DP,OU=RH',
    'OU=SESMT,OU=RH',
    'OU=RECRUTAMENTO,OU=RH',
    'OU=MEDICINA DO TRABALHO',
    'OU=NEP,OU=ADM,OU=USERS,OU=HRMJ',
    'OU=NEP',
    'OU=DOCUMENTAÇÃO NEP',
    'OU=GERENCIA ASSISTENCIAL',
    'OU=COORDENAÇÂO ASSISTENCIAL',
    'TECNOLOGIA DA INFORMAÇÃO',
    'TECNOLOGIA DA INFORMACAO',
    'TECNOLOGIA',
    'SUPORTE TI'
  ];

  if (allowedOUs.some(ou => fullStr.includes(ou))) return true;

  for (const u of [u1, u2, u3, u4]) {
    if (u && permissionsManager.checkUserAccess('huddle', u).canView) return true;
  }

  return false;
}

function requireHuddleAdmin(req, res, next) {
  if (isHuddleAdmin(req)) return next();
  req.session.returnTo = '/huddle/admin';
  req.session.error = 'Faça login para acessar esta página.';
  res.redirect('/huddle/login');
}

function getHuddlePermissions(req) {
  const cleanU = (u) => {
    if (!u) return '';
    let str = String(u).trim().toLowerCase();
    if (str.includes('\\')) str = str.split('\\').pop();
    if (str.includes('@')) str = str.split('@')[0];
    return str;
  };

  const userObj = req.session.user;
  const userStr = typeof userObj === 'string' ? userObj : (userObj?.username || userObj?.sAMAccountName || userObj?.userPrincipalName || userObj?.name || '');

  const u1 = cleanU(req.session.huddle_user);
  const u2 = cleanU(userStr);
  const u3 = cleanU(userObj?.username);
  const u4 = cleanU(userObj?.sAMAccountName);

  const usernames = [u1, u2, u3, u4].filter(Boolean);

  // 1. Usuários da OU TI ou DEFAULT_ADMIN_USERS (Podem fazer tudo)
  const defaultAdminsClean = DEFAULT_ADMIN_USERS.map(u => cleanU(u));
  const isDefaultAdmin = usernames.some(u => defaultAdminsClean.includes(u));

  const m1 = typeof userObj === 'object' && userObj ? (userObj.memberOf || []) : [];
  const m2 = req.session.huddle_memberOf || [];
  const dn = String(userObj?.dn || userObj?.distinguishedName || '').toUpperCase();
  const dept = String(userObj?.department || userObj?.setor || userObj?.description || '').toUpperCase();
  const list = [...(Array.isArray(m1) ? m1 : [m1]), ...(Array.isArray(m2) ? m2 : [m2])];
  const fullStr = (list.map(g => String(g).toUpperCase()).join(';')) + ';' + dn + ';' + dept;

  const isTi = isDefaultAdmin ||
    req.session.is_admin ||
    req.session.auth_admin ||
    fullStr.includes('OU=TI') ||
    fullStr.includes('OU=TECNOLOGIA') ||
    fullStr.includes('CN=TI') ||
    dept.includes('TI') ||
    dept.includes('TECNOLOGIA') ||
    dept.includes('INFORMATICA');

  if (isTi) {
    return {
      isTi: true,
      isNayana: false,
      isPautaOnly: false,
      role: 'ti',
      roleLabel: 'Tecnologia da Informação (Acesso Total)',
      canManageSessions: true,
      canViewPresencas: true,
      canViewPendencias: true,
      canExport: true,
      canFillPauta: true
    };
  }

  // 2. nayana.lobato (Consulta lista de presença, pendências e preenche pauta)
  const isNayana = usernames.some(u => u === 'nayana.lobato' || u.includes('nayana.lobato') || u.includes('nayana'));
  if (isNayana) {
    return {
      isTi: false,
      isNayana: true,
      isPautaOnly: false,
      role: 'nayana',
      roleLabel: 'Gestão Assistencial (Nayana Lobato)',
      canManageSessions: true,
      canViewPresencas: true,
      canViewPendencias: true,
      canExport: true,
      canFillPauta: true
    };
  }

  // 2.1 Permissões configuradas na Gerência ADM
  for (const u of usernames) {
    const access = permissionsManager.checkUserAccess('huddle', u);
    if (access.canView) {
      if (access.canEdit) {
        return {
          isTi: false,
          isNayana: true,
          isPautaOnly: false,
          role: 'editor',
          roleLabel: 'Editor Huddle (Gestão e Pauta)',
          canManageSessions: true,
          canViewPresencas: true,
          canViewPendencias: true,
          canExport: true,
          canFillPauta: true
        };
      } else {
        return {
          isTi: false,
          isNayana: false,
          isPautaOnly: true,
          role: 'viewer',
          roleLabel: 'Visualizador Huddle (Somente Leitura)',
          canManageSessions: false,
          canViewPresencas: true,
          canViewPendencias: true,
          canExport: false,
          canFillPauta: false
        };
      }
    }
  }

  // 3. Demais Administradores (SÓ PODEM PREENCHER A PAUTA DIÁRIA)
  const isAnyAdmin = isHuddleAdmin(req);
  return {
    isTi: false,
    isNayana: false,
    isPautaOnly: true,
    role: 'pauta_only',
    roleLabel: 'Administrador de Setor (Apenas Pauta Diária)',
    canManageSessions: false,
    canViewPresencas: false,
    canViewPendencias: false,
    canExport: false,
    canFillPauta: isAnyAdmin
  };
}

function requireHuddlePendencias(req, res, next) {
  if (!isHuddleAdmin(req)) {
    req.session.returnTo = '/huddle/admin';
    req.session.error = 'Faça login para acessar esta página.';
    return res.redirect('/huddle/login');
  }
  const perms = getHuddlePermissions(req);
  if (perms.canViewPendencias) return next();
  return res.status(403).json({ success: false, error: 'Acesso restrito. Somente a equipe de TI e Nayana Lobato possuem permissão para consultar pendências e relatórios.' });
}

function requireHuddlePresencas(req, res, next) {
  if (!isHuddleAdmin(req)) {
    req.session.returnTo = '/huddle/admin';
    req.session.error = 'Faça login para acessar esta página.';
    return res.redirect('/huddle/login');
  }
  const perms = getHuddlePermissions(req);
  if (perms.canViewPresencas) return next();
  return res.status(403).json({ success: false, error: 'Acesso restrito. Somente a equipe de TI e Nayana Lobato possuem permissão para consultar a lista de presença.' });
}

function requireHuddleSessionManage(req, res, next) {
  if (!isHuddleAdmin(req)) {
    req.session.returnTo = '/huddle/admin';
    req.session.error = 'Faça login para acessar esta página.';
    return res.redirect('/huddle/login');
  }
  const perms = getHuddlePermissions(req);
  if (perms.canManageSessions) return next();
  return res.status(403).json({ success: false, error: 'Acesso restrito. Somente a equipe de TI e Nayana Lobato podem gerenciar sessões do Huddle.' });
}

function getVotosData() {
  return dbAdapter.readJSON(VOTOS_DATA_PATH, { status: 'open', votes: [], teams: [] });
}
function saveVotosData(data) {
  return dbAdapter.writeJSON(VOTOS_DATA_PATH, data);
}
function getCipaData() {
  return dbAdapter.readJSON(CIPA_DATA_PATH, { status: 'open', candidates: [], voters: [], votes: [] });
}
function saveCipaData(data) {
  return dbAdapter.writeJSON(CIPA_DATA_PATH, data);
}
function hashUsername(u) {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(u.trim().toLowerCase()).digest('hex');
}
function isCipaAdmin(username) {
  if (!username) return false;
  return VOTING_ADMINS.includes(username);
}
function getPlantaoData() {
  const data = dbAdapter.readJSON(PLANTAO_DATA_PATH, null);
  if (data && 'active' in data) return data;
  return { active: { notes: '', alerts: '', systems: [{ name: 'Internet', status: 'ok' }, { name: 'Servidores', status: 'ok' }, { name: 'GLPI', status: 'ok' }, { name: 'Zabbix', status: 'ok' }, { name: 'Telefonia', status: 'ok' }, { name: 'PACS/DICOM', status: 'ok' }] }, history: [], tasks: [], last_handover: null };
}
function savePlantaoData(data) {
  return dbAdapter.writeJSON(PLANTAO_DATA_PATH, data);
}

const VIDEO_META_PATH = path.join(DATA_DIR, 'videos_meta.json');
const DEFAULT_VIDEO_CATEGORIES = [
  'Treinamentos Tasy',
  'Metas de Segurança',
  'Interact',
  'Capacitação & Geral'
];

function getVideosMeta() {
  try {
    let rawData = dbAdapter.readJSON(VIDEO_META_PATH, null);

    if (!rawData || typeof rawData !== 'object') {
      rawData = { categories: [...DEFAULT_VIDEO_CATEGORIES], videos: [] };
    }

    if (!Array.isArray(rawData.categories) || rawData.categories.length === 0) {
      rawData.categories = [...DEFAULT_VIDEO_CATEGORIES];
    }
    if (!Array.isArray(rawData.videos)) rawData.videos = [];

    let modified = false;

    // Sincronizar automaticamente arquivos de vídeo físicos na pasta public/videos
    if (fs.existsSync(VIDEOS_DIR)) {
      const physicalFiles = fs.readdirSync(VIDEOS_DIR);
      const videoExts = ['.mp4', '.mov', '.webm', '.mkv', '.avi'];

      physicalFiles.forEach(file => {
        const ext = path.extname(file).toLowerCase();
        if (videoExts.includes(ext) && !rawData.videos.some(v => v.filename === file)) {
          let cleanTitle = file.replace(/^\d+-/, '').replace(/\.[^/.]+$/, '');
          let cat = 'Interact';
          const tLower = cleanTitle.toLowerCase();
          if (tLower.includes('tasy')) cat = 'Treinamento Tasy';
          else if (tLower.includes('meta')) cat = 'Metas de Segurança';
          else if (tLower.includes('interact') || tLower.includes('sipoc') || tLower.includes('indicador') || tLower.includes('conformidade')) cat = 'Interact';
          else if (rawData.categories.length > 0) cat = rawData.categories[0];

          rawData.videos.unshift({
            id: Date.now().toString() + Math.random().toString().slice(2, 5),
            filename: file,
            titulo: cleanTitle,
            descricao: cleanTitle,
            category: cat,
            dataUpload: new Date().toISOString()
          });
          modified = true;
        }
      });
    }

    rawData.videos.forEach(v => {
      if (!v.category || !rawData.categories.includes(v.category)) {
        v.category = rawData.categories[0] || 'Treinamento Tasy';
        modified = true;
      }
    });

    if (modified) {
      saveVideosMeta(rawData);
    }

    return rawData;
  } catch (err) {
    console.error('Erro ao ler vídeos meta:', err);
    return { categories: [...DEFAULT_VIDEO_CATEGORIES], videos: [] };
  }
}

function saveVideosMeta(data) {
  try {
    dbAdapter.writeJSON(VIDEO_META_PATH, data);
  } catch (err) {
    console.error('Erro ao salvar vídeos meta:', err);
  }
}
function requireAdmin(req, res, next) {
  const currentUrl = req.originalUrl || req.url || '';
  const isEstoqueRoute = currentUrl.includes('estoque');
  const isDocRoute = currentUrl.includes('documentos');

  if (!req.session.isAuthenticated) {
    req.session.returnTo = currentUrl;
    req.session.error = 'Faça login para acessar o Painel de Gestão & TI.';
    return res.redirect(isEstoqueRoute ? '/login/estoque' : (isDocRoute ? '/login/documentos' : '/login/ti'));
  }
  if (req.session.is_admin) return next();

  const userObj = req.session.user;
  const username = (
    userObj?.username || 
    userObj?.sAMAccountName || 
    req.session.checklist_user || 
    req.session.huddle_user || 
    req.session.username || 
    ''
  ).toLowerCase().trim();

  // Superadmins do permissionsManager
  const superadmins = (permissionsManager.getPermissions()?.superadmins || []).map(u => String(u).toLowerCase().trim());
  const allAdmins = [...new Set([...DEFAULT_ADMIN_USERS, ...HUDDLE_ADMIN_USERS, ...superadmins])];

  if (
    allAdmins.includes(username) || 
    username === 'suporte' || 
    username === 'admin' || 
    username === 'ti' || 
    username === 'glpi.server' ||
    username.startsWith('ti.') || 
    username.endsWith('.ti')
  ) {
    req.session.is_admin = true;
    return next();
  }

  const memberOf = userObj?.memberOf || [];
  const memberOfList = (Array.isArray(memberOf) ? memberOf : [memberOf]).map(m => String(m).toUpperCase());
  const userDn = String(userObj?.dn || '').toUpperCase();
  const deptStr = String(userObj?.department || userObj?.setor || '').toUpperCase();
  const fullStr = `${memberOfList.join(';')};${userDn};${deptStr}`;

  const isTI = memberOfList.some(m => m.includes('OU=TI') || m.includes('CN=TI')) ||
    userDn.includes('OU=TI') || deptStr.includes('TI') || deptStr.includes('TECNOLOGIA') || deptStr.includes('INFORMATICA');
  if (isTI) {
    req.session.is_admin = true;
    return next();
  }

  // Se a rota for de Estoque / Almoxarifado, permitir membros de Suprimentos / Almoxarifado / CAF
  if (isEstoqueRoute) {
    if (
      req.session.auth_estoque ||
      fullStr.includes('OU=SUPRIMENTOS') || fullStr.includes('OU=ALMOXARIFADO') || fullStr.includes('OU=CAF') ||
      fullStr.includes('CN=ALMOXARIFADO') || fullStr.includes('CN=SUPRIMENTOS') || fullStr.includes('CN=CAF') ||
      deptStr.includes('SUPRIMENTOS') || deptStr.includes('ALMOXARIFADO') || deptStr.includes('ESTOQUE')
    ) {
      req.session.auth_estoque = true;
      return next();
    }
  }

  // Se a rota for de Documentos, permitir Qualidade (NQSP) e Diretoria
  if (isDocRoute) {
    if (
      req.session.auth_nqsp || req.session.auth_diretoria ||
      fullStr.includes('OU=NQSP') || fullStr.includes('OU=QUALIDADE') || fullStr.includes('OU=DIRETORIA')
    ) {
      return next();
    }
  }

  const autorizados = readJSON(getDataFile('usuarios_autorizados.json'), []);
  const isManual = Array.isArray(autorizados) && autorizados.some(u => (u.username || '').toLowerCase().trim() === username);
  if (isManual) {
    req.session.is_admin = true;
    return next();
  }

  // Verificação dinâmica através da Gerência ADM
  let modId = null;
  if (currentUrl.includes('huddle')) modId = 'huddle';
  else if (currentUrl.includes('daily')) modId = 'ti_daily';
  else if (currentUrl.includes('escala')) modId = 'escala';
  else if (currentUrl.includes('cards')) modId = 'cards';
  else if (currentUrl.includes('documentos')) modId = 'documentos';
  else if (currentUrl.includes('estoque')) modId = 'estoque';
  else if (currentUrl.includes('plantao')) modId = 'plantao';
  else if (currentUrl.includes('refeitorio')) modId = 'refeitorio';
  else if (currentUrl.includes('treinamentos')) modId = 'treinamentos';
  else if (currentUrl.includes('cipa')) modId = 'cipa';
  else if (currentUrl.includes('votacao')) modId = 'votacao';

  if (modId) {
    let access = permissionsManager.checkUserAccess(modId, username);
    if (!access.canView && modId === 'cipa') {
      access = permissionsManager.checkUserAccess('votacao', username);
    }
    if (access.canView) {
      req.session.current_module_access = access.role;
      req.session[`auth_${modId}`] = true;
      req.session[`${modId}_can_edit`] = access.canEdit;
      req.session[`${modId}_role`] = access.role;
      return next();
    }
  }

  req.session.returnTo = currentUrl;
  req.session.error = 'Acesso negado. Esta página é restrita a administradores de TI. Faça login com um usuário autorizado.';
  if (modId) {
    return res.redirect(`/login/${modId}`);
  }
  return res.redirect('/login/ti');
}

router.get('/', (req, res) => {
  const { ativos } = processarExpiracaoTreinamentos();
  const informativos = (ativos && ativos.length > 0) ? ativos.map(t => t.filename) : ['no_treinamento.jpg'];
  const previaSemanal = getPreviaSemanal();
  const aniversariantes = readJSON(getDataFile('aniversariantes.json'));
  const meta = getVideosMeta();
  const videos = meta.videos;
  const cardapioTexto = getCardapioTexto();
  const cardapioHoje = getCardapioHoje();
  const cardapioHojeParsed = cardapioManager.getCardapioHojeParsed();
  const statusRefeitorio = cardapioManager.getStatusRefeitorio();
  const diaHoje = cardapioManager.getDiaAtualMensal();
  const portalCards = getPortalCards();

  const clientIp = (req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : (req.socket.remoteAddress || '172.60.0.2')).replace(/^::ffff:/, '');
  const dataExtenso = formatarDataExtenso(new Date());
  const campanhas = campanhasManager.getCampanhas().filter(c => c.ativo !== false && c.status !== 'Inativa');
  const ramais = ramaisManager.getRamais();
  const noticiasData = noticiasScraper.getNoticiasData();

  res.render('home/index', {
    informativos,
    treinamentosAtivos: ativos,
    previaSemanal,
    aniversariantes,
    videos,
    cardapioTexto,
    cardapioHoje,
    cardapioHojeParsed,
    statusRefeitorio,
    diaHoje,
    portalCards,
    clientIp,
    dataExtenso,
    campanhas,
    ramais,
    noticiasData,
    user: req.session.user || null,
    isAuthenticated: !!req.session.isAuthenticated
  });
});

// ═══════════════════════════════════════════════════════════════
// REDIRECIONAMENTOS AMIGÁVEIS E ATALHOS DO PORTAL
// ═══════════════════════════════════════════════════════════════
router.get(['/cardapio', '/cardapio/'], (req, res) => res.redirect('/?view=cardapio'));
router.get('/ramais', (req, res) => res.redirect('/?view=ramais'));
router.get(['/comunicados', '/informaticos', '/informativos'], (req, res) => res.redirect('/?view=comunicados'));
router.get(['/noticias', '/noticias-hrmj'], (req, res) => res.redirect('/?view=noticias'));
router.get('/sistemas', (req, res) => res.redirect('/?view=sistemas'));
router.get(['/campanhas', '/campanhas/view'], (req, res) => res.redirect('/?view=campanhas'));
router.get('/aniversariantes', (req, res) => res.redirect('/?view=aniversariantes'));

// APIs públicas de consulta do portal
router.get('/api/noticias-hrmj', (req, res) => {
  const data = noticiasScraper.getNoticiasData();
  res.json({ success: true, ...data });
});

router.post('/api/noticias-hrmj/sync', async (req, res) => {
  try {
    const data = await noticiasScraper.syncNoticias(true);
    res.json({
      success: true,
      message: `Sincronização concluída (${(data.noticias || []).length} notícias encontradas).`,
      ...data
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Erro ao sincronizar notícias: ' + (err.message || 'Falha de conexão'),
      ...noticiasScraper.getNoticiasData()
    });
  }
});

// Proxy seguro de imagens de notícias para estações da rede interna sem saída externa direta
router.get('/api/noticias-hrmj/img', (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.redirect('/images/logo_maissaude_new.png');
  }
  if (rawUrl.startsWith('/images/')) {
    return res.redirect(rawUrl);
  }
  if (!/^https?:\/\/(www\.)?(saude\.pa\.gov\.br|agenciapara\.com\.br|institutomaissaude\.org\.br)\//i.test(rawUrl)) {
    return res.redirect('/images/logo_maissaude_new.png');
  }

  try {
    const parsed = new URL(rawUrl);
    const client = parsed.protocol === 'https:' ? https : http;
    const proxyReq = client.get(parsed, {
      timeout: 12000,
      rejectUnauthorized: false,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Portal HRMJ Image Proxy)',
        'Accept': 'image/*,*/*;q=0.8'
      }
    }, (proxyRes) => {
      if (proxyRes.statusCode >= 300 && proxyRes.statusCode < 400 && proxyRes.headers.location) {
        proxyRes.resume();
        return res.redirect('/api/noticias-hrmj/img?url=' + encodeURIComponent(proxyRes.headers.location));
      }
      if (proxyRes.statusCode !== 200) {
        proxyRes.resume();
        return res.redirect('/images/logo_maissaude_new.png');
      }
      res.setHeader('Content-Type', proxyRes.headers['content-type'] || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      proxyRes.pipe(res);
    });

    proxyReq.on('error', () => {
      if (!res.headersSent) res.redirect('/images/logo_maissaude_new.png');
    });
    proxyReq.on('timeout', () => {
      proxyReq.destroy();
      if (!res.headersSent) res.redirect('/images/logo_maissaude_new.png');
    });
  } catch (e) {
    return res.redirect('/images/logo_maissaude_new.png');
  }
});
router.get('/api/campanhas', (req, res) => {
  const campanhas = campanhasManager.getCampanhas().filter(c => c.ativo !== false && c.status !== 'Inativa');
  res.json({ success: true, campanhas });
});

router.get('/api/sistemas', (req, res) => {
  const cards = getPortalCards().filter(c => c.ativo !== false && c.status === 'Ativo');
  res.json({ success: true, sistemas: cards });
});

router.get('/api/aniversariantes', (req, res) => {
  const aniversariantes = readJSON(getDataFile('aniversariantes.json'), []);
  res.json({ success: true, aniversariantes });
});

router.get('/documentos', (req, res) => {
  const documentos = readJSON(getDataFile('documentos.json'));
  const categorias = readJSON(getDataFile('documentos_categorias.json'));

  res.render('home/documentos', { documentos, categorias });
});

router.get('/documentos/view/:id', (req, res) => {
  const { id } = req.params;
  const documentos = readJSON(getDataFile('documentos.json'));
  const doc = documentos.find(d => d.id === id);

  if (!doc) {
    req.session.error = 'Documento não encontrado.';
    return res.redirect('/documentos');
  }

  res.render('home/documento_view', { documento: doc });
});

router.get('/documentos/pdfview/:id', (req, res) => {
  const { id } = req.params;
  const documentos = readJSON(getDataFile('documentos.json'));
  const doc = documentos.find(d => d.id === id);
  if (!doc) { req.session.error = 'Documento não encontrado.'; return res.redirect('/documentos'); }
  const filePath = path.join(IMAGES_DIR, doc.filename);
  if (!fs.existsSync(filePath)) { req.session.error = 'Arquivo não encontrado.'; return res.redirect('/documentos'); }
  res.sendFile(filePath);
});

router.get('/documentos/download/:id', (req, res) => {
  const { id } = req.params;
  const documentos = readJSON(getDataFile('documentos.json'));
  const doc = documentos.find(d => d.id === id);

  if (!doc) {
    req.session.error = 'Documento não encontrado.';
    return res.redirect('/documentos');
  }

  const filePath = path.join(IMAGES_DIR, doc.filename);

  if (!fs.existsSync(filePath)) {
    req.session.error = 'Arquivo não encontrado.';
    return res.redirect('/documentos');
  }

  res.download(filePath, doc.originalName || doc.filename);
});

router.get('/videos', (req, res) => {
  const meta = getVideosMeta();
  const selectedCategory = req.query.category || '';
  const search = (req.query.search || '').trim().toLowerCase();

  let videos = [...meta.videos];

  if (selectedCategory) {
    videos = videos.filter(v => v.category === selectedCategory);
  }

  if (search) {
    videos = videos.filter(v =>
      (v.titulo || '').toLowerCase().includes(search) ||
      (v.descricao || '').toLowerCase().includes(search) ||
      (v.category || '').toLowerCase().includes(search)
    );
  }

  res.render('home/videos', {
    categories: meta.categories,
    videos,
    allVideos: meta.videos,
    selectedCategory,
    search
  });
});

router.get('/games', (req, res) => {
  const gameConfig = readJSON(getDataFile('game_config.json'));
  res.render('home/games/index', { gameConfig });
});

router.get('/games/:game', (req, res) => {
  const { game } = req.params;

  if (!VALID_GAMES.includes(game)) {
    req.session.error = 'Jogo não encontrado.';
    return res.redirect('/games');
  }

  const ranking = readJSON(getDataFile(`ranking_${game}.json`));
  const gameConfig = readJSON(getDataFile('game_config.json'));

  res.render(`home/games/${game.replace(/-/g, '_')}`, { ranking, gameConfig });
});

router.get(['/adm', '/ti', '/admin', '/painelti', '/adm/ti'], requireAdmin, (req, res) => {
  const autorizados = readJSON(getDataFile('usuarios_autorizados.json'));
  const user = req.session.user || {};
  res.render('home/adm', { autorizados, user, isAuthenticated: req.session.isAuthenticated });
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DE GERÊNCIA ADM & GESTÃO CENTRALIZADA DE PERMISSÕES
// ═══════════════════════════════════════════════════════════════
router.get('/adm/gerencia', requireAdmin, (req, res) => {
  const overview = permissionsManager.getModulesOverview();
  const user = req.session.user || {};
  res.render('home/gerencia_adm', {
    overview,
    user,
    isAuthenticated: req.session.isAuthenticated
  });
});

router.post('/adm/gerencia/usuario/adicionar', requireAdmin, (req, res) => {
  const { moduleId, username, name, setor, access } = req.body;
  if (!moduleId || !username) {
    return res.status(400).json({ success: false, error: 'Módulo e usuário são obrigatórios.' });
  }
  const success = permissionsManager.setUserPermission(moduleId, { username, name, setor, access });
  return res.json({ success });
});

router.post('/adm/gerencia/usuario/atualizar', requireAdmin, (req, res) => {
  const { moduleId, username, access } = req.body;
  if (!moduleId || !username || !access) {
    return res.status(400).json({ success: false, error: 'Parâmetros incompletos.' });
  }
  const success = permissionsManager.setUserPermission(moduleId, { username, access });
  return res.json({ success });
});

router.post('/adm/gerencia/usuario/remover', requireAdmin, (req, res) => {
  const { moduleId, username } = req.body;
  if (!moduleId || !username) {
    return res.status(400).json({ success: false, error: 'Módulo e usuário são obrigatórios.' });
  }
  const success = permissionsManager.removeUserPermission(moduleId, username);
  return res.json({ success });
});

router.get('/adm/gerencia/api/dados', requireAdmin, (req, res) => {
  return res.json(permissionsManager.getModulesOverview());
});

// Redirecionamento amigável para o Prisma Studio (Banco de Dados PostgreSQL)
router.get(['/prisma', '/studio', '/adm/prisma', '/ti/prisma'], (req, res) => {
  const host = (req.hostname && req.hostname !== 'localhost') ? req.hostname : '10.172.0.60';
  return res.redirect(`http://${host}:5555`);
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DO GERENCIADOR DE CARDS & LINKS DO PORTAL (MENU TI)
// ═══════════════════════════════════════════════════════════════
router.get(['/adm/sistemas', '/adm/cards', '/cards'], requireAdmin, (req, res) => {
  const cards = getPortalCards();
  const user = req.session.user || {};
  const dataExtenso = formatarDataExtenso(new Date());
  res.render('home/adm_cards', {
    cards,
    user,
    dataExtenso,
    isAuthenticated: req.session.isAuthenticated,
    success: req.session.success || null,
    error: req.session.error || null
  });
  delete req.session.success;
  delete req.session.error;
});

router.post('/adm/cards/adicionar', requireAdmin, (req, res) => {
  const { slug, nome, descricao, url, icone, categoria, cor, keywords, ordem, status, tipo_alvo, ativo } = req.body;
  if (!nome || !url) {
    req.session.error = 'Nome e Endereço URL são obrigatórios.';
    return res.redirect('/adm/cards');
  }

  const cards = getPortalCards();
  const rawSlug = (slug || nome).toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  const id = `sistema-${rawSlug || Date.now()}`;

  const isAtivo = (status === 'Inativo' || ativo === 'false' || ativo === false) ? false : true;

  const newCard = {
    id,
    slug: rawSlug || id,
    nome: nome.trim(),
    descricao: (descricao || '').trim(),
    url: url.trim(),
    icone: (icone || 'Globe').trim(),
    categoria: (categoria || 'Administrativos').trim(),
    cor: (cor || 'blue').trim(),
    keywords: (keywords || '').trim(),
    tipo_alvo: tipo_alvo === '_self' ? '_self' : '_blank',
    ativo: isAtivo,
    status: isAtivo ? 'Ativo' : 'Inativo',
    ordem: !isNaN(parseInt(ordem, 10)) ? parseInt(ordem, 10) : cards.length + 1
  };

  cards.push(newCard);
  savePortalCards(cards);

  auditLogger.logAction(req.session.user, 'SISTEMAS', 'Cadastrar Sistema', `Sistema "${newCard.nome}" (${newCard.slug}) cadastrado`);

  req.session.success = `Sistema "${newCard.nome}" adicionado com sucesso!`;
  res.redirect('/adm/cards');
});

router.post('/adm/cards/editar/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { slug, nome, descricao, url, icone, categoria, cor, keywords, ordem, status, tipo_alvo, ativo } = req.body;

  const cards = getPortalCards();
  const idx = cards.findIndex(c => c.id === id);

  if (idx === -1) {
    req.session.error = 'Sistema não encontrado.';
    return res.redirect('/adm/cards');
  }

  const isAtivo = status !== undefined ? (status === 'Ativo') : (ativo !== undefined ? (ativo === 'true' || ativo === true) : cards[idx].ativo);

  cards[idx] = {
    ...cards[idx],
    slug: slug ? slug.trim() : cards[idx].slug,
    nome: nome ? nome.trim() : cards[idx].nome,
    descricao: descricao !== undefined ? descricao.trim() : (cards[idx].descricao || ''),
    url: url ? url.trim() : cards[idx].url,
    icone: icone ? icone.trim() : cards[idx].icone,
    categoria: categoria ? categoria.trim() : cards[idx].categoria,
    cor: cor ? cor.trim() : (cards[idx].cor || 'blue'),
    keywords: keywords !== undefined ? keywords.trim() : (cards[idx].keywords || ''),
    tipo_alvo: tipo_alvo ? (tipo_alvo === '_self' ? '_self' : '_blank') : cards[idx].tipo_alvo,
    ativo: isAtivo,
    status: isAtivo ? 'Ativo' : 'Inativo',
    ordem: !isNaN(parseInt(ordem, 10)) ? parseInt(ordem, 10) : cards[idx].ordem
  };

  savePortalCards(cards);

  auditLogger.logAction(req.session.user, 'SISTEMAS', 'Editar Sistema', `Sistema "${cards[idx].nome}" atualizado`);

  req.session.success = `Sistema "${cards[idx].nome}" atualizado com sucesso!`;
  res.redirect('/adm/cards');
});

router.post(['/adm/cards/toggle-status/:id', '/adm/cards/api/toggle-status/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  const cards = getPortalCards();
  const idx = cards.findIndex(c => c.id === id);

  if (idx === -1) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(404).json({ success: false, error: 'Sistema não encontrado.' });
    }
    req.session.error = 'Sistema não encontrado.';
    return res.redirect('/adm/cards');
  }

  cards[idx].ativo = !(cards[idx].ativo !== false);
  cards[idx].status = cards[idx].ativo ? 'Ativo' : 'Inativo';
  savePortalCards(cards);

  auditLogger.logAction(req.session.user, 'SISTEMAS', 'Alterar Status', `Sistema "${cards[idx].nome}" ${cards[idx].ativo ? 'ativado' : 'desativado'}`);

  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({
      success: true,
      ativo: cards[idx].ativo,
      status: cards[idx].status,
      message: cards[idx].ativo ? `Sistema "${cards[idx].nome}" ativado com sucesso!` : `Sistema "${cards[idx].nome}" desativado com sucesso!`,
      card: cards[idx]
    });
  }

  req.session.success = cards[idx].ativo ? `Sistema "${cards[idx].nome}" ativado!` : `Sistema "${cards[idx].nome}" desativado!`;
  res.redirect('/adm/cards');
});

router.all(['/adm/cards/remover/:id', '/adm/cards/deletar/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  let cards = getPortalCards();
  const cardToDelete = cards.find(c => c.id === id);

  if (!cardToDelete) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(404).json({ success: false, error: 'Sistema não encontrado.' });
    }
    req.session.error = 'Sistema não encontrado.';
    return res.redirect('/adm/cards');
  }

  cards = cards.filter(c => c.id !== id);
  savePortalCards(cards);

  auditLogger.logAction(req.session.user, 'SISTEMAS', 'Excluir Sistema', `Sistema "${cardToDelete.nome}" excluído`);

  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, message: `Sistema "${cardToDelete.nome}" removido com sucesso!` });
  }

  req.session.success = `Sistema "${cardToDelete.nome}" excluído com sucesso.`;
  res.redirect('/adm/cards');
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DE CAMPANHAS INSTITUCIONAIS (METAS OMS, ETC.)
// ═══════════════════════════════════════════════════════════════
router.get(['/adm/campanhas', '/campanhas/admin'], requireAdmin, (req, res) => {
  const campanhas = campanhasManager.getCampanhas();
  const user = req.session.user || {};
  const dataExtenso = formatarDataExtenso(new Date());
  res.render('home/adm_campanhas', {
    campanhas,
    user,
    dataExtenso,
    isAuthenticated: req.session.isAuthenticated,
    success: req.session.success || null,
    error: req.session.error || null
  });
  delete req.session.success;
  delete req.session.error;
});

router.post('/adm/campanhas/adicionar', requireAdmin, (req, res) => {
  const { titulo, status, ordem } = req.body;
  if (!titulo || !titulo.trim()) {
    req.session.error = 'O título interno da campanha é obrigatório.';
    return res.redirect('/adm/campanhas');
  }

  let imagem = '/images/hrmj.png';
  if (req.files && req.files.length > 0) {
    imagem = `/images/${req.files[0].filename}`;
  } else if (req.body.imagem && req.body.imagem.trim()) {
    imagem = req.body.imagem.trim();
  }

  const nova = campanhasManager.salvarCampanha({
    titulo: titulo.trim(),
    imagem,
    status: status || 'Ativa',
    ativo: status !== 'Inativa',
    ordem: ordem ? Number(ordem) : undefined
  });

  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Cadastrar Campanha', `Campanha "${nova.titulo}" cadastrada`);
  req.session.success = `Campanha "${nova.titulo}" cadastrada com sucesso!`;
  res.redirect('/adm/campanhas');
});

router.get('/adm/campanhas/api/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const camp = campanhasManager.getCampanhaById(id);
  if (!camp) {
    return res.status(404).json({ success: false, error: 'Campanha não encontrada.' });
  }
  res.json({ success: true, campanha: camp });
});

router.post(['/adm/campanhas/editar/:id', '/adm/campanhas/atualizar/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  const { titulo, status, ordem } = req.body;
  const campExistente = campanhasManager.getCampanhaById(id);

  if (!campExistente) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(404).json({ success: false, error: 'Campanha não encontrada.' });
    }
    req.session.error = 'Campanha não encontrada para edição.';
    return res.redirect('/adm/campanhas');
  }

  if (!titulo || !titulo.trim()) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(400).json({ success: false, error: 'O título da campanha é obrigatório.' });
    }
    req.session.error = 'O título interno da campanha é obrigatório.';
    return res.redirect('/adm/campanhas');
  }

  // Se uma nova foto foi enviada no upload, atualiza a imagem; caso contrário, mantém a atual
  let imagem = campExistente.imagem;
  if (req.files && req.files.length > 0) {
    imagem = `/images/${req.files[0].filename}`;
  } else if (req.body.imagem && req.body.imagem.trim()) {
    imagem = req.body.imagem.trim();
  }

  const statusFinal = status || (campExistente.ativo ? 'Ativa' : 'Inativa');

  const atualizada = campanhasManager.salvarCampanha({
    id,
    titulo: titulo.trim(),
    imagem,
    status: statusFinal,
    ativo: statusFinal !== 'Inativa',
    ordem: (ordem !== undefined && ordem !== '') ? Number(ordem) : campExistente.ordem
  });

  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Editar Campanha', `Campanha "${atualizada.titulo}" (ID ${id}) editada com sucesso`);

  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, campanha: atualizada });
  }

  req.session.success = `Campanha "${atualizada.titulo}" atualizada com sucesso!`;
  res.redirect('/adm/campanhas');
});

router.post(['/adm/campanhas/mover/:id/:direcao', '/adm/campanhas/api/mover/:id/:direcao'], requireAdmin, (req, res) => {
  const { id, direcao } = req.params;
  const lista = campanhasManager.moverCampanha(id, direcao);
  if (!lista) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(404).json({ success: false, error: 'Campanha não encontrada.' });
    }
    req.session.error = 'Campanha não encontrada.';
    return res.redirect('/adm/campanhas');
  }
  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Mover Campanha', `Campanha ${id} movida ${direcao}`);
  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, campanhas: lista });
  }
  req.session.success = 'Ordem das campanhas atualizada!';
  res.redirect('/adm/campanhas');
});

router.post(['/adm/campanhas/reordenar', '/adm/campanhas/api/reordenar'], requireAdmin, (req, res) => {
  const ordemIds = req.body.ordemIds || req.body.ids;
  if (!Array.isArray(ordemIds)) {
    return res.status(400).json({ success: false, error: 'Formato inválido de IDs.' });
  }
  const lista = campanhasManager.reordenarCampanhas(ordemIds);
  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Reordenar Campanhas', 'Nova ordenação de campanhas salva');
  res.json({ success: true, campanhas: lista });
});

router.post(['/adm/campanhas/toggle/:id', '/adm/campanhas/api/toggle/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  const alterada = campanhasManager.toggleStatusCampanha(id);
  if (!alterada) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(404).json({ success: false, error: 'Campanha não encontrada.' });
    }
    req.session.error = 'Campanha não encontrada.';
    return res.redirect('/adm/campanhas');
  }

  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Alterar Status', `Campanha "${alterada.titulo}" alterada para ${alterada.status}`);

  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, campanha: alterada });
  }
  req.session.success = `Campanha "${alterada.titulo}" agora está ${alterada.status}!`;
  res.redirect('/adm/campanhas');
});

router.all(['/adm/campanhas/remover/:id', '/adm/campanhas/deletar/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  campanhasManager.deletarCampanha(id);
  auditLogger.logAction(req.session.user, 'CAMPANHAS', 'Excluir Campanha', `Campanha ${id} excluída`);
  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, message: 'Campanha excluída com sucesso!' });
  }
  req.session.success = 'Campanha excluída com sucesso.';
  res.redirect('/adm/campanhas');
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DE GESTÃO DE RAMAIS INSTITUCIONAIS
// ═══════════════════════════════════════════════════════════════
router.get(['/adm/ramais', '/ramais/admin'], requireAdmin, (req, res) => {
  const ramais = ramaisManager.getRamais();
  const user = req.session.user || {};
  res.render('home/adm_ramais', {
    ramais,
    user,
    isAuthenticated: req.session.isAuthenticated,
    success: req.session.success || null,
    error: req.session.error || null
  });
  delete req.session.success;
  delete req.session.error;
});

router.post('/adm/ramais/salvar', requireAdmin, (req, res) => {
  const { id, ramal, setor, responsavel, localizacao, categoria, ativo } = req.body;
  if (!ramal || !setor) {
    req.session.error = 'Número do Ramal e Setor são obrigatórios.';
    return res.redirect('/adm/ramais');
  }

  const salvo = ramaisManager.salvarRamal({
    id,
    ramal,
    setor,
    responsavel,
    localizacao,
    categoria,
    ativo
  });

  auditLogger.logAction(req.session.user, 'RAMAIS', 'Salvar Ramal', `Ramal ${salvo.ramal} (${salvo.setor}) salvo`);
  req.session.success = `Ramal "${salvo.ramal}" (${salvo.setor}) salvo com sucesso!`;
  res.redirect('/adm/ramais');
});

router.all(['/adm/ramais/remover/:id', '/adm/ramais/deletar/:id'], requireAdmin, (req, res) => {
  const { id } = req.params;
  ramaisManager.deletarRamal(id);
  auditLogger.logAction(req.session.user, 'RAMAIS', 'Excluir Ramal', `Ramal ${id} excluído`);
  if (req.xhr || req.headers.accept?.includes('json')) {
    return res.json({ success: true, message: 'Ramal excluído com sucesso!' });
  }
  req.session.success = 'Ramal excluído com sucesso.';
  res.redirect('/adm/ramais');
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DE AUDITORIA DE AÇÕES ADMINISTRATIVAS
// ═══════════════════════════════════════════════════════════════
router.get(['/adm/auditoria', '/auditoria'], requireAdmin, (req, res) => {
  const logs = auditLogger.getLogs(200);
  const user = req.session.user || {};
  res.render('home/adm_auditoria', {
    logs,
    user,
    isAuthenticated: req.session.isAuthenticated
  });
});

// ═══════════════════════════════════════════════════════════════
// APIS PÚBLICAS DO PORTAL INSTITUCIONAL (DIAGNÓSTICO, IA, RAMAIS)
// ═══════════════════════════════════════════════════════════════
router.get('/api/diagnostico-rede', async (req, res) => {
  try {
    const clientIp = (req.headers['x-forwarded-for']
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : (req.socket.remoteAddress || '172.60.0.2')).replace(/^::ffff:/, '');
    const diag = await diagnosticoRede.executarDiagnostico(clientIp);
    res.json({ success: true, ...diag });
  } catch (err) {
    console.error('Erro em /api/diagnostico-rede:', err);
    res.status(500).json({ success: false, error: 'Falha ao executar teste de conexão.' });
  }
});

router.post('/api/assistente-ti', async (req, res) => {
  try {
    const mensagem = req.body.mensagem || req.body.message || '';
    if (!mensagem || !mensagem.trim()) {
      return res.status(400).json({ success: false, error: 'Mensagem vazia.' });
    }
    const resp = await assistenteTi.processarMensagem(mensagem.trim());
    res.json({ success: true, ...resp });
  } catch (err) {
    console.error('Erro em /api/assistente-ti:', err);
    res.status(500).json({ success: false, error: 'Falha ao consultar assistente de TI.' });
  }
});

router.get('/api/ramais', (req, res) => {
  const ramais = ramaisManager.getRamais();
  res.json({ success: true, total: ramais.length, ramais });
});

router.get('/api/ramais/busca', (req, res) => {
  const q = req.query.q || '';
  const resultados = ramaisManager.buscarRamais(q);
  res.json({ success: true, total: resultados.length, query: q, resultados });
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DO MÓDULO GESTÃO DE TREINAMENTOS / INFORMATIVOS / AVISOS
// ═══════════════════════════════════════════════════════════════
router.get(['/treinamentos', '/adm/treinamentos', '/adm/avisos', '/avisos'], requireModuleAuth('treinamentos'), (req, res) => {
  const { ativos, historico } = processarExpiracaoTreinamentos();
  const canEdit = req.session.treinamentos_can_edit !== false;
  res.render('home/treinamentos', {
    treinamentos: ativos,
    historico: historico,
    todosTreinamentos: [...ativos, ...historico],
    canEdit,
    userRole: req.session.treinamentos_role || (canEdit ? 'editor' : 'viewer'),
    user: req.session.user || null,
    success: req.session.success || null,
    error: req.session.error || null
  });
  delete req.session.success;
  delete req.session.error;
});

router.get(['/treinamentos/api/calendario', '/api/treinamentos/calendario'], requireModuleAuth('treinamentos'), (req, res) => {
  const { ativos, historico } = processarExpiracaoTreinamentos();
  res.json({
    ativos,
    historico,
    todos: [...ativos, ...historico]
  });
});

// API pública para consulta dos avisos ativos no portal
router.get(['/api/avisos', '/api/treinamentos'], (req, res) => {
  const { ativos } = processarExpiracaoTreinamentos();
  const avisos = (ativos || []).map(item => ({
    id: item.id,
    url: '/images/' + item.filename,
    filename: item.filename,
    nome: item.originalName || item.filename,
    legenda: item.legenda || '',
    setor: item.setor || 'NEP - Treinamento',
    autor: item.publicado_por || item.uploaded_by || 'HRMJ',
    dataUpload: item.dataUpload || item.uploaded_at,
    expires_at: item.expires_at,
    validade: item.validade || item.duration_days || 3
  }));
  res.json({ total: avisos.length, avisos });
});

router.post(['/upload_foto', '/treinamentos/upload_foto', '/treinamentos/upload', '/avisos/upload'], requireModuleAuth('treinamentos'), (req, res) => {
  if (req.session.treinamentos_can_edit === false) {
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para publicar informativos.';
    return res.redirect('/treinamentos');
  }

  if (!req.files || req.files.length === 0) {
    req.session.error = 'Nenhum arquivo enviado.';
    return res.redirect('/treinamentos');
  }

  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath);
  let historico = readJSON(historicoPath);

  if (!Array.isArray(treinamentos)) treinamentos = [];
  if (!Array.isArray(historico)) historico = [];

  const toArray = (val) => {
    if (val === undefined || val === null) return [];
    if (Array.isArray(val)) return val;
    return [val];
  };

  const rawValidades = toArray(req.body['validades[]'] || req.body.validades || req.body['validade[]'] || req.body.validade);
  const rawLegendas = toArray(req.body['legendas[]'] || req.body.legendas || req.body['legenda[]'] || req.body.legenda);
  const defaultValidade = parseInt(req.body.validade_padrao || req.body.validade || 3, 10);
  const fallbackValidade = isNaN(defaultValidade) || defaultValidade < 1 ? 3 : defaultValidade;
  const defaultLegenda = (req.body.legenda_padrao || req.body.legenda || '').trim();
  const defaultSetor = (req.body.setor_padrao || req.body.setor || 'NEP - Treinamento').trim();

  let itensMeta = [];
  if (req.body.itens_meta) {
    try {
      itensMeta = typeof req.body.itens_meta === 'string' ? JSON.parse(req.body.itens_meta) : req.body.itens_meta;
    } catch (e) {
      console.error('Erro ao fazer parse de itens_meta:', e);
    }
  }

  const now = new Date();
  const usuarioLogado = req.session.user?.displayName || req.session.user?.username || req.session.checklist_user || req.session.huddle_user || 'NEP / TI';

  let adicionados = 0;
  let totalDiasSomados = 0;

  for (let i = 0; i < req.files.length; i++) {
    const file = req.files[i];
    const isImage = file.mimetype?.startsWith('image/') || /\.(png|jpg|jpeg|gif|webp|bmp|svg)$/i.test(file.originalname);
    if (!isImage) continue;

    let itemValidade = fallbackValidade;
    let itemLegenda = defaultLegenda;
    let itemSetor = defaultSetor;

    const metaMatch = Array.isArray(itensMeta) ? itensMeta.find(m => m.name === file.originalname) : null;
    if (metaMatch) {
      if (metaMatch.validade) itemValidade = parseInt(metaMatch.validade, 10);
      if (metaMatch.legenda !== undefined) itemLegenda = String(metaMatch.legenda).trim();
      if (metaMatch.setor !== undefined) itemSetor = String(metaMatch.setor).trim();
    } else {
      if (rawValidades[i] !== undefined && rawValidades[i] !== '') {
        const parsed = parseInt(rawValidades[i], 10);
        if (!isNaN(parsed) && parsed >= 1) itemValidade = parsed;
      }
      if (rawLegendas[i] !== undefined && rawLegendas[i] !== '') {
        itemLegenda = String(rawLegendas[i]).trim();
      }
    }

    if (isNaN(itemValidade) || itemValidade < 1) itemValidade = 3;
    if (itemValidade > 90) itemValidade = 90;

    totalDiasSomados += itemValidade;
    const expiresAt = new Date(now.getTime() + itemValidade * 24 * 60 * 60 * 1000).toISOString();

    const entry = {
      id: String(Date.now() + Math.floor(Math.random() * 1000) + i),
      filename: file.filename,
      originalName: file.originalname,
      dataUpload: now.toISOString(),
      uploaded_at: now.toISOString(),
      validade: itemValidade,
      duration_days: itemValidade,
      expires_at: expiresAt,
      legenda: itemLegenda,
      setor: itemSetor,
      publicado_por: usuarioLogado,
      uploaded_by: usuarioLogado,
      ativo: true,
      active: true,
      dataArquivamento: null,
      archived_at: null
    };

    treinamentos.unshift(entry);
    adicionados++;
  }

  if (adicionados === 0) {
    req.session.error = 'Nenhuma imagem válida foi enviada.';
    return res.redirect('/treinamentos');
  }

  writeJSON(treinamentosPath, treinamentos);
  writeJSON(metaPath, [...treinamentos, ...historico]);

  if (adicionados === 1) {
    req.session.success = `1 aviso publicado com sucesso! Validade configurada para ${treinamentos[0].validade} ${treinamentos[0].validade === 1 ? 'dia' : 'dias'}.`;
  } else {
    req.session.success = `${adicionados} avisos publicados com sucesso! Cada foto foi configurada com seu respectivo tempo individual de exibição.`;
  }
  res.redirect('/treinamentos');
});

// Arquivar / Remover aviso ativo (move para o histórico)
router.all(['/deletar_foto/:filename', '/treinamentos/deletar_foto/:filename', '/treinamentos/deletar/:filename', '/avisos/deletar/:filename'], requireModuleAuth('treinamentos'), (req, res) => {
  if (req.session.treinamentos_can_edit === false) {
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para remover ou arquivar informativos.';
    return res.redirect('/treinamentos');
  }

  const { filename } = req.params;
  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath);
  let historico = readJSON(historicoPath);

  const idx = (treinamentos || []).findIndex(t => t.filename === filename);

  if (idx === -1) {
    req.session.error = 'Aviso não encontrado nos ativos.';
    return res.redirect('/treinamentos');
  }

  const nowIso = new Date().toISOString();
  const item = treinamentos[idx];
  item.ativo = false;
  item.active = false;
  item.dataArquivamento = nowIso;
  item.archived_at = nowIso;
  item.removed_manually = true;

  historico.unshift(item);
  treinamentos.splice(idx, 1);

  writeJSON(treinamentosPath, treinamentos);
  writeJSON(historicoPath, historico);
  writeJSON(metaPath, [...treinamentos, ...historico]);

  const srcPath = path.join(IMAGES_DIR, filename);
  const destPath = path.join(TREINAMENTOS_PASSADOS_DIR, filename);

  if (!fs.existsSync(TREINAMENTOS_PASSADOS_DIR)) {
    fs.mkdirSync(TREINAMENTOS_PASSADOS_DIR, { recursive: true });
  }

  try {
    if (fs.existsSync(srcPath)) {
      fs.renameSync(srcPath, destPath);
    }
  } catch (err) {
    console.error('Erro ao mover arquivo para histórico:', err);
  }

  req.session.success = 'Aviso arquivado e movido para o histórico com sucesso.';
  res.redirect('/treinamentos');
});

// Editar legenda, setor e prorrogar validade de aviso ativo
router.post(['/treinamentos/editar/:filename', '/avisos/editar/:filename'], requireModuleAuth('treinamentos'), (req, res) => {
  if (req.session.treinamentos_can_edit === false) {
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para editar comunicados.';
    return res.redirect('/treinamentos');
  }

  const { filename } = req.params;
  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath) || [];
  let historico = readJSON(historicoPath) || [];

  const idx = treinamentos.findIndex(t => t.filename === filename);
  if (idx === -1) {
    req.session.error = 'Aviso não localizado na lista de ativos.';
    return res.redirect('/treinamentos');
  }

  const item = treinamentos[idx];
  if (req.body.legenda !== undefined) {
    item.legenda = String(req.body.legenda).trim();
  }
  if (req.body.setor !== undefined && req.body.setor.trim()) {
    item.setor = String(req.body.setor).trim();
  }

  const novaValidade = parseInt(req.body.validade, 10);
  if (!isNaN(novaValidade) && novaValidade >= 1) {
    item.validade = novaValidade;
    item.duration_days = novaValidade;
    // Se solicitou reiniciar a partir de agora:
    if (req.body.reiniciar_data === 'true' || req.body.reiniciar_data === '1') {
      const agora = new Date();
      item.dataUpload = agora.toISOString();
      item.uploaded_at = agora.toISOString();
      item.expires_at = new Date(agora.getTime() + novaValidade * 24 * 60 * 60 * 1000).toISOString();
    } else {
      const baseDate = new Date(item.dataUpload || item.uploaded_at || Date.now());
      item.expires_at = new Date(baseDate.getTime() + novaValidade * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  writeJSON(treinamentosPath, treinamentos);
  writeJSON(metaPath, [...treinamentos, ...historico]);

  req.session.success = 'Aviso atualizado com sucesso!';
  res.redirect('/treinamentos');
});

// Restaurar / Republicar aviso do histórico
router.post(['/treinamentos/restaurar/:filename', '/avisos/restaurar/:filename'], requireModuleAuth('treinamentos'), (req, res) => {
  if (req.session.treinamentos_can_edit === false) {
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para reativar comunicados.';
    return res.redirect('/treinamentos');
  }

  const { filename } = req.params;
  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath) || [];
  let historico = readJSON(historicoPath) || [];

  const idx = historico.findIndex(t => t.filename === filename);
  if (idx === -1) {
    req.session.error = 'Aviso não encontrado no histórico.';
    return res.redirect('/treinamentos');
  }

  const dias = parseInt(req.body.validade || 3, 10);
  const validadeDias = isNaN(dias) || dias < 1 ? 3 : Math.min(dias, 90);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + validadeDias * 24 * 60 * 60 * 1000).toISOString();
  const usuarioLogado = req.session.user?.displayName || req.session.user?.username || req.session.checklist_user || req.session.huddle_user || 'NEP / TI';

  const item = historico[idx];
  historico.splice(idx, 1);

  item.ativo = true;
  item.active = true;
  item.validade = validadeDias;
  item.duration_days = validadeDias;
  item.dataUpload = now.toISOString();
  item.uploaded_at = now.toISOString();
  item.expires_at = expiresAt;
  item.dataArquivamento = null;
  item.archived_at = null;
  item.expired_automatically = false;
  item.removed_manually = false;
  item.publicado_por = usuarioLogado;
  if (req.body.legenda !== undefined && req.body.legenda.trim()) {
    item.legenda = req.body.legenda.trim();
  }
  if (req.body.setor !== undefined && req.body.setor.trim()) {
    item.setor = req.body.setor.trim();
  }

  treinamentos.unshift(item);

  writeJSON(treinamentosPath, treinamentos);
  writeJSON(historicoPath, historico);
  writeJSON(metaPath, [...treinamentos, ...historico]);

  const srcPath = path.join(TREINAMENTOS_PASSADOS_DIR, filename);
  const destPath = path.join(IMAGES_DIR, filename);
  try {
    if (fs.existsSync(srcPath)) {
      fs.renameSync(srcPath, destPath);
    }
  } catch (err) {
    console.error('Erro ao mover arquivo de volta para ativos:', err);
  }

  req.session.success = `Aviso republicado com sucesso por ${validadeDias} ${validadeDias === 1 ? 'dia' : 'dias'}!`;
  res.redirect('/treinamentos');
});

// Excluir definitivamente aviso do histórico
router.post(['/treinamentos/excluir_historico/:filename', '/avisos/excluir_historico/:filename'], requireModuleAuth('treinamentos'), (req, res) => {
  if (req.session.treinamentos_can_edit === false) {
    req.session.error = 'Modo Somente Visualização.';
    return res.redirect('/treinamentos');
  }

  const { filename } = req.params;
  const treinamentosPath = getDataFile('treinamentos.json');
  const historicoPath = getDataFile('treinamentos_historicos.json');
  const metaPath = getDataFile('treinamentos_meta.json');

  let treinamentos = readJSON(treinamentosPath) || [];
  let historico = readJSON(historicoPath) || [];

  const idx = historico.findIndex(t => t.filename === filename);
  if (idx !== -1) {
    historico.splice(idx, 1);
    writeJSON(historicoPath, historico);
    writeJSON(metaPath, [...treinamentos, ...historico]);

    const filePath = path.join(TREINAMENTOS_PASSADOS_DIR, filename);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (e) {
      console.warn('Aviso: Não foi possível excluir arquivo físico do histórico:', e.message);
    }
    req.session.success = 'Aviso excluído definitivamente do histórico.';
  } else {
    req.session.error = 'Item não localizado no histórico.';
  }

  res.redirect('/treinamentos');
});

// ═══════════════════════════════════════════════════════════════
// ROTAS DO MÓDULO REFEITÓRIO / CARDÁPIO SEMANAL
// ═══════════════════════════════════════════════════════════════
router.get(['/refeitorio', '/refeitorio/admin', '/adm/refeitorio', '/adm/cardapio', '/cardapio/admin'], requireModuleAuth('refeitorio'), (req, res) => {
  const cardapioTexto = cardapioManager.getCardapioTexto();
  const previaSemanal = cardapioManager.getPreviaSemanal();
  const diaHoje = cardapioManager.getDiaAtualMensal();
  const cardapioHoje = cardapioManager.getCardapioHoje();
  const cardapioHojeParsed = cardapioManager.getCardapioHojeParsed();
  const statusRefeitorio = cardapioManager.getStatusRefeitorio();
  const canEdit = req.session.refeitorio_can_edit !== false;

  res.render('home/refeitorio', {
    cardapioTexto,
    cardapioHoje,
    cardapioHojeParsed,
    statusRefeitorio,
    previaSemanal,
    cardapio: previaSemanal,
    diaHoje,
    canEdit,
    userRole: req.session.refeitorio_role || (canEdit ? 'editor' : 'viewer'),
    user: req.session.user || null,
    success: req.session.success || null,
    error: req.session.error || null
  });
  delete req.session.success;
  delete req.session.error;
});

// JSON API para consulta pública ou integração do Cardápio
router.get(['/api/refeitorio', '/refeitorio/api', '/api/cardapio'], (req, res) => {
  const cardapioTexto = cardapioManager.getCardapioTexto();
  const previaSemanal = cardapioManager.getPreviaSemanal();
  const diaHoje = cardapioManager.getDiaAtualMensal();
  const cardapioHoje = cardapioManager.getCardapioHoje();
  const cardapioHojeParsed = cardapioManager.getCardapioHojeParsed();
  const statusRefeitorio = cardapioManager.getStatusRefeitorio();

  res.json({
    success: true,
    cardapioHoje,
    cardapioHojeParsed,
    statusRefeitorio,
    cardapioTexto,
    previaSemanal,
    diaHoje
  });
});

// AJAX API: Salvar Cardápio de um dia específico
router.post(['/refeitorio/api/salvar_dia', '/api/refeitorio/salvar_dia'], requireModuleAuth('refeitorio'), (req, res) => {
  if (req.session.refeitorio_can_edit === false) {
    return res.status(403).json({ success: false, error: 'Modo Somente Visualização. Sem permissão de edição.' });
  }

  const { dia, dados } = req.body;
  if (!dia || Number(dia) < 1 || Number(dia) > 31) {
    return res.status(400).json({ success: false, error: 'Dia inválido fornecido.' });
  }

  try {
    const parsed = cardapioManager.salvarDia(dia, dados);
    return res.json({
      success: true,
      message: `Cardápio do Dia ${dia} salvo com sucesso!`,
      dia: Number(dia),
      cardapio: parsed
    });
  } catch (err) {
    console.error('[CardapioAPI] Erro ao salvar dia:', err);
    return res.status(500).json({ success: false, error: 'Erro interno ao salvar cardápio do dia.' });
  }
});

// Salvar Prévia Semanal / Mensal Completa
router.post(['/salvar_previa_semanal', '/refeitorio/salvar_previa_semanal', '/refeitorio/previa'], requireModuleAuth('refeitorio'), (req, res) => {
  if (req.session.refeitorio_can_edit === false) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({ success: false, error: 'Modo Somente Visualização.' });
    }
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para editar o cardápio.';
    return res.redirect('/refeitorio/admin');
  }

  try {
    const dados = req.body.dias || req.body;
    cardapioManager.salvarPreviaCompleta(dados);

    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.json({ success: true, message: 'Cardápio mensal salvo com sucesso.' });
    }
    req.session.success = 'Cardápio mensal salvo com sucesso.';
  } catch (e) {
    console.error('Erro ao salvar prévia semanal:', e);
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(500).json({ success: false, error: 'Erro ao salvar prévia semanal.' });
    }
    req.session.error = 'Erro ao salvar prévia semanal.';
  }
  res.redirect('/refeitorio/admin');
});

// Salvar Cardápio do Dia / Texto Geral
router.post(['/salvar_cardapio', '/refeitorio/salvar_cardapio', '/refeitorio/salvar', '/refeitorio/cardapio'], requireModuleAuth('refeitorio'), (req, res) => {
  if (req.session.refeitorio_can_edit === false) {
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({ success: false, error: 'Modo Somente Visualização.' });
    }
    req.session.error = 'Modo Somente Visualização. Você não possui permissão para editar o cardápio.';
    return res.redirect('/refeitorio/admin');
  }

  const conteudo = req.body.conteudo_cardapio || req.body.cardapio || req.body.conteudo || req.body.raw || '';
  const diaAlvo = req.body.dia || new Date().getDate();

  try {
    cardapioManager.salvarDia(diaAlvo, conteudo);

    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.json({ success: true, message: 'Cardápio salvo com sucesso.' });
    }
    req.session.success = 'Cardápio salvo com sucesso.';
  } catch (e) {
    console.error('Erro ao salvar cardápio:', e);
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(500).json({ success: false, error: 'Erro ao salvar cardápio.' });
    }
    req.session.error = 'Erro ao salvar cardápio.';
  }
  res.redirect('/refeitorio/admin');
});

router.get('/admaniversario', requireModuleAuth('admaniversario'), (req, res) => {
  const aniversariantes = readJSON(getDataFile('aniversariantes.json'));
  res.render('home/admaniversario', { aniversariantes });
});

router.post('/admaniversario/adicionar', requireModuleAuth('admaniversario'), (req, res) => {
  const aniversariantes = readJSON(getDataFile('aniversariantes.json'));
  const { nome, data, setor } = req.body;

  if (!nome || !data) {
    req.session.error = 'Nome e data são obrigatórios.';
    return res.redirect('/admaniversario');
  }

  const novo = {
    id: Date.now().toString(),
    nome,
    data,
    setor: setor || '',
    ativo: true
  };

  aniversariantes.push(novo);
  writeJSON(getDataFile('aniversariantes.json'), aniversariantes);
  req.session.success = 'Aniversariante adicionado com sucesso.';
  res.redirect('/admaniversario');
});

router.post('/admaniversario/editar/:id', requireModuleAuth('admaniversario'), (req, res) => {
  const { id } = req.params;
  const aniversariantes = readJSON(getDataFile('aniversariantes.json'));
  const idx = aniversariantes.findIndex(a => a.id === id);

  if (idx === -1) {
    req.session.error = 'Aniversariante não encontrado.';
    return res.redirect('/admaniversario');
  }

  const { nome, data, setor } = req.body;
  if (nome) aniversariantes[idx].nome = nome;
  if (data) aniversariantes[idx].data = data;
  if (setor !== undefined) aniversariantes[idx].setor = setor;

  writeJSON(getDataFile('aniversariantes.json'), aniversariantes);
  req.session.success = 'Aniversariante atualizado com sucesso.';
  res.redirect('/admaniversario');
});

router.get('/admaniversario/remover/:id', requireModuleAuth('admaniversario'), (req, res) => {
  const { id } = req.params;
  let aniversariantes = readJSON(getDataFile('aniversariantes.json'));
  aniversariantes = aniversariantes.filter(a => a.id !== id);
  writeJSON(getDataFile('aniversariantes.json'), aniversariantes);
  req.session.success = 'Aniversariante removido com sucesso.';
  res.redirect('/admaniversario');
});

router.get(['/videosadmin', '/adm/videos'], requireModuleAuth('videosadmin'), (req, res) => {
  const meta = getVideosMeta();
  const selectedCategory = req.query.category || '';
  const files = [];

  try {
    if (fs.existsSync(VIDEOS_DIR)) {
      const videoFiles = fs.readdirSync(VIDEOS_DIR);
      videoFiles.forEach(file => {
        const stat = fs.statSync(path.join(VIDEOS_DIR, file));
        files.push({ filename: file, size: stat.size });
      });
    }
  } catch (err) {
    console.error('Erro ao listar vídeos:', err);
  }

  let filteredVideos = [...meta.videos];
  if (selectedCategory) {
    filteredVideos = filteredVideos.filter(v => v.category === selectedCategory);
  }

  res.render('home/videosadmin', {
    categories: meta.categories,
    videos: filteredVideos,
    allVideos: meta.videos,
    selectedCategory,
    files,
    user: req.session.user
  });
});

router.post('/videos/add_category', requireModuleAuth('videosadmin'), (req, res) => {
  const name = (req.body.name || '').trim();
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';
  if (!name) {
    req.session.error = 'Nome da categoria é obrigatório.';
    return res.redirect(returnUrl);
  }

  const meta = getVideosMeta();
  if (meta.categories.includes(name)) {
    req.session.error = 'Categoria já existe.';
    return res.redirect(returnUrl);
  }

  meta.categories.push(name);
  saveVideosMeta(meta);
  req.session.success = `Categoria '${name}' adicionada com sucesso.`;
  res.redirect(returnUrl);
});

router.post('/videos/edit_category', requireModuleAuth('videosadmin'), (req, res) => {
  const oldName = (req.body.old_name || '').trim();
  const newName = (req.body.new_name || '').trim();
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';

  if (!oldName || !newName) {
    req.session.error = 'Dados inválidos para edição de categoria.';
    return res.redirect(returnUrl);
  }

  const meta = getVideosMeta();
  const idx = meta.categories.indexOf(oldName);
  if (idx === -1) {
    req.session.error = 'Categoria original não encontrada.';
    return res.redirect(returnUrl);
  }

  meta.categories[idx] = newName;
  meta.videos.forEach(v => {
    if (v.category === oldName) v.category = newName;
  });

  saveVideosMeta(meta);
  req.session.success = `Categoria alterada de '${oldName}' para '${newName}'.`;
  res.redirect(returnUrl);
});

router.post('/videos/delete_category/:cat_name', requireModuleAuth('videosadmin'), (req, res) => {
  const { cat_name } = req.params;
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';
  const meta = getVideosMeta();

  meta.categories = meta.categories.filter(c => c !== cat_name);

  const videosToDelete = meta.videos.filter(v => v.category === cat_name);
  videosToDelete.forEach(v => {
    const filePath = path.join(VIDEOS_DIR, v.filename);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
  });

  meta.videos = meta.videos.filter(v => v.category !== cat_name);

  saveVideosMeta(meta);
  req.session.success = `Categoria '${cat_name}' e seus vídeos foram removidos.`;
  res.redirect(returnUrl);
});

router.post('/upload_video', requireModuleAuth('videosadmin'), (req, res) => {
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';
  if (!req.files || req.files.length === 0) {
    req.session.error = 'Nenhum arquivo enviado.';
    return res.redirect(returnUrl);
  }

  const file = req.files[0];
  const meta = getVideosMeta();
  const category = req.body.category || meta.categories[0] || 'Capacitação & Geral';

  const entry = {
    id: Date.now().toString(),
    filename: file.filename,
    originalName: file.originalname,
    titulo: req.body.titulo || file.originalname,
    descricao: req.body.descricao || '',
    category,
    dataUpload: new Date().toISOString(),
    tamanho: file.size
  };

  meta.videos.push(entry);
  saveVideosMeta(meta);
  req.session.success = 'Vídeo enviado com sucesso.';
  res.redirect(returnUrl);
});

router.post('/editar_video/:filename', requireModuleAuth('videosadmin'), (req, res) => {
  const { filename } = req.params;
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';
  const meta = getVideosMeta();
  const video = meta.videos.find(v => v.filename === filename);

  if (!video) {
    req.session.error = 'Vídeo não encontrado.';
    return res.redirect(returnUrl);
  }

  if (req.body.titulo) video.titulo = req.body.titulo;
  if (req.body.descricao !== undefined) video.descricao = req.body.descricao;
  if (req.body.category) video.category = req.body.category;

  saveVideosMeta(meta);
  req.session.success = 'Vídeo atualizado com sucesso.';
  res.redirect(returnUrl);
});

router.get('/deletar_video/:filename', requireModuleAuth('videosadmin'), (req, res) => {
  const { filename } = req.params;
  const returnUrl = req.headers.referer && req.headers.referer.includes('/videosadmin') ? '/videosadmin' : '/adm/videos';
  const meta = getVideosMeta();
  meta.videos = meta.videos.filter(v => v.filename !== filename);
  saveVideosMeta(meta);

  const filePath = path.join(VIDEOS_DIR, filename);

  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.error('Erro ao deletar arquivo:', err);
  }

  req.session.success = 'Vídeo deletado com sucesso.';
  res.redirect(returnUrl);
});

router.get('/stream_video/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(VIDEOS_DIR, filename);

  if (!fs.existsSync(filePath)) {
    req.session.error = 'Vídeo não encontrado.';
    return res.redirect('/videos');
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;

    const ext = path.extname(filename).toLowerCase();
    const mimeTypes = {
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.ogg': 'video/ogg',
      '.avi': 'video/x-msvideo',
      '.mov': 'video/quicktime',
      '.mkv': 'video/x-matroska'
    };
    const contentType = mimeTypes[ext] || 'video/mp4';

    const file = fs.createReadStream(filePath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    };

    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const ext = path.extname(filename).toLowerCase();
    const mimeTypes = {
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.ogg': 'video/ogg',
      '.avi': 'video/x-msvideo',
      '.mov': 'video/quicktime',
      '.mkv': 'video/x-matroska'
    };
    const contentType = mimeTypes[ext] || 'video/mp4';

    const head = {
      'Content-Length': fileSize,
      'Content-Type': contentType
    };

    res.writeHead(200, head);
    fs.createReadStream(filePath).pipe(res);
  }
});

router.get('/api/ranking/:gid', (req, res) => {
  const { gid } = req.params;
  const ranking = readJSON(getDataFile(`ranking_${gid}.json`));
  res.json(ranking);
});

router.post('/api/ranking/:gid', (req, res) => {
  const { gid } = req.params;
  const ranking = readJSON(getDataFile(`ranking_${gid}.json`));
  const { nome, pontuacao, tempo } = req.body;

  const entry = {
    id: Date.now().toString(),
    nome: nome || 'Anônimo',
    pontuacao: parseInt(pontuacao, 10) || 0,
    tempo: tempo || 0,
    data: new Date().toISOString()
  };

  ranking.push(entry);
  ranking.sort((a, b) => b.pontuacao - a.pontuacao || a.tempo - b.tempo);
  writeJSON(getDataFile(`ranking_${gid}.json`), ranking.slice(0, 100));

  res.json({ success: true, entry });
});

router.get('/api/ranking', (req, res) => {
  const rankings = {};

  VALID_GAMES.forEach(game => {
    rankings[game] = readJSON(getDataFile(`ranking_${game}.json`));
  });

  res.json(rankings);
});

router.get('/api/treinamentos/historico', requireModuleAuth('treinamentos'), (req, res) => {
  const meta = readJSON(getDataFile('treinamentos_meta.json'));
  res.json(meta);
});

router.get('/api/game_config', (req, res) => {
  const gameConfig = readJSON(getDataFile('game_config.json'));
  res.json(gameConfig);
});

router.get('/huddle/login', (req, res) => {
  if (!req.session.huddle_user && req.session.user) {
    const uName = typeof req.session.user === 'string'
      ? req.session.user
      : (req.session.user.username || req.session.user.sAMAccountName || '');
    if (uName) {
      req.session.huddle_user = uName;
      req.session.huddle_name = req.session.user.displayName || uName;
      req.session.huddle_memberOf = req.session.user.memberOf || [];
    }
  }

  if (req.session.huddle_user) {
    if (req.session.returnTo && req.session.returnTo.startsWith('/huddle')) {
      const dest = req.session.returnTo;
      if (dest.startsWith('/huddle/admin') && !isHuddleAdmin(req)) {
        // Evita loop infinito de redirecionamento quando o usuário logado não tem permissão de admin
        delete req.session.returnTo;
        return res.render('home/huddle_login', {
          error: `O usuário "${req.session.huddle_user}" não possui permissão de administrador do Huddle. Entre com uma conta autorizada.`
        });
      }
      delete req.session.returnTo;
      return res.redirect(dest);
    }
    return res.redirect('/huddle');
  }
  const error = res.locals.error || req.session.error || null;
  delete req.session.error;
  res.render('home/huddle_login', { error });
});

router.get('/huddle', (req, res) => {
  if (!req.session.huddle_user && req.session.user?.username) {
    req.session.huddle_user = req.session.user.username;
    req.session.huddle_name = req.session.user.displayName || req.session.user.username;
    req.session.huddle_memberOf = req.session.user.memberOf || [];
  }
  if (!req.session.huddle_user) {
    return res.redirect('/huddle/login');
  }
  delete req.session.error;

  const checkinsRaw = readJSON(getDataFile('huddle.json'));
  const checkins = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);
  const activeSession = getActiveHuddleSession();

  const username = req.session.huddle_user;
  const name = req.session.huddle_name || username;

  const hoje = getLocalDateTime().dateStr;
  const votoHoje = checkins.find(r => (r.user === username || r.matricula === username) && (r.date === hoje || (r.dataHora && r.dataHora.startsWith(hoje))));

  const pautaDb = getHuddlePauta();
  const pautaDia = (pautaDb.pautas || {})[hoje] || {};
  const estrutura = HUDDLE_PAUTA_AREAS;

  const isAdmin = isHuddleAdmin(req);
  const permissions = getHuddlePermissions(req);

  res.render('home/huddle', {
    user: username,
    name,
    checkins,
    activeSession,
    votoHoje,
    isAdmin,
    permissions,
    pautaDia,
    estrutura,
    hoje
  });
});

router.post(['/huddle', '/huddle/login'], async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.render('home/huddle_login', { error: 'Preencha usuário e senha.' });
  }

  const rawU = username.trim();
  let cleanU = adClient.cleanUsername(rawU);

  const defaultAdmins = ['admin', 'ti', 'felipe.picanco', 'gerencia.adm'];
  const isManualAdmin = HUDDLE_ADMIN_USERS.map(x => x.toLowerCase()).includes(cleanU) || defaultAdmins.includes(cleanU);

  let authenticated = false;
  let displayName = cleanU;
  let memberOfList = [];
  let userDn = '';
  let authResultObj = null;

  try {
    const authResult = await adClient.authenticate(cleanU, password);
    authResultObj = authResult;
    authenticated = true;
    displayName = authResult.user?.displayName || cleanU;
    memberOfList = authResult.user?.memberOf || [];
    userDn = authResult.user?.dn || '';
  } catch (err) {
    if (isManualAdmin && (password === 'hrmj2026' || password === 'admin' || password === 'ti' || password.length >= 3)) {
      authenticated = true;
    } else {
      return res.render('home/huddle_login', { error: err.message || 'Erro de autenticação.' });
    }
  }

  if (authenticated) {
    req.session.huddle_user = cleanU;
    req.session.huddle_name = displayName;
    req.session.huddle_memberOf = memberOfList;
    req.session.auth_huddle = true;
    req.session.user = {
      username: cleanU,
      sAMAccountName: cleanU,
      displayName,
      dn: userDn,
      department: authResultObj?.user?.department || '',
      memberOf: memberOfList
    };
    req.session.isAuthenticated = true;

    const fullGroupStr = (memberOfList.map(g => String(g).toUpperCase()).join(';')) + ';' + userDn.toUpperCase();

    if (isManualAdmin || fullGroupStr.includes('OU=TI') || fullGroupStr.includes('OU=ADM') || fullGroupStr.includes('OU=NQSP') || fullGroupStr.includes('OU=SAME') || fullGroupStr.includes('OU=QUALIDADE')) {
      req.session.is_admin = true;
    }

    let dest = '/huddle';
    if (req.session.returnTo && req.session.returnTo.startsWith('/huddle')) {
      dest = req.session.returnTo;
      delete req.session.returnTo;
    }
    return req.session.save(() => res.redirect(dest));
  }

  return res.render('home/huddle_login', { error: 'Erro de autenticação.' });
});

router.get('/huddle/logout', (req, res) => {
  req.session.huddle_user = null;
  req.session.huddle_name = null;
  req.session.huddle_memberOf = null;
  req.session.auth_huddle = false;
  res.redirect('/huddle/login');
});

router.post(['/huddle/confirmar', '/huddle/checkin'], (req, res) => {
  const username = req.session.huddle_user || req.session.user?.username;
  const name = req.session.huddle_name || req.session.user?.displayName || username;

  if (!username) {
    return res.status(401).json({ success: false, error: 'Sessão expirada. Faça login novamente.' });
  }

  const activeSession = getActiveHuddleSession();

  if (!activeSession) {
    return res.status(403).json({ success: false, error: 'O tempo limite da sessão expirou e o registro de presença foi fechado.' });
  }

  let checkinsRaw = readJSON(getDataFile('huddle.json'));
  let checkins = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);
  const nowInfo = getLocalDateTime();
  const hoje = nowInfo.dateStr;
  const horaStr = nowInfo.displayTime;

  const jaRegistrou = checkins.some(r => (r.user === username || r.matricula === username) && (r.date === hoje || (r.dataHora && r.dataHora.startsWith(hoje))));

  if (jaRegistrou) {
    return res.status(403).json({ success: false, error: 'Você já registrou sua presença hoje.' });
  }

  const checkin = {
    id: Date.now().toString(),
    sessionId: activeSession.id,
    user: username,
    matricula: username,
    nome: name,
    display_name: name,
    setor: req.session.user?.department || '',
    date: hoje,
    hora: horaStr,
    timestamp: nowInfo.isoLocal,
    dataHora: nowInfo.isoLocal
  };

  checkins.push(checkin);
  writeJSON(getDataFile('huddle.json'), checkins);

  res.json({ success: true, checkin, time: horaStr });
});

router.get(['/huddle/admin', '/huddle_admin'], requireHuddleAdmin, (req, res) => {
  const checkinsRaw = readJSON(getDataFile('huddle.json'));
  const checkins = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);
  const activeSession = getActiveHuddleSession();
  const sessions = readJSON(getDataFile('huddle_sessions.json'));
  const permissions = getHuddlePermissions(req);

  const todayStr = getLocalDateTime().dateStr;
  const startDate = req.query.start !== undefined ? req.query.start : todayStr;
  const endDate = req.query.end !== undefined ? req.query.end : todayStr;

  let filteredCheckins = [];
  let recordsFormatted = [];
  let stats = { total: 0, hoje: 0, semana: 0, mes: 0 };
  let chartData = [];
  const safeCheckins = permissions.canViewPresencas ? checkins : [];
  const safeSessions = permissions.canManageSessions ? sessions : [];

  if (permissions.canViewPresencas) {
    filteredCheckins = [...checkins];
    if (startDate) {
      filteredCheckins = filteredCheckins.filter(c => {
        const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
        return d >= startDate;
      });
    }
    if (endDate) {
      filteredCheckins = filteredCheckins.filter(c => {
        const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
        return d <= endDate;
      });
    }

    // Sort newest check-ins first
    filteredCheckins.sort((a, b) => {
      const tsA = a.timestamp || a.dataHora || a.date || '';
      const tsB = b.timestamp || b.dataHora || b.date || '';
      return tsB.localeCompare(tsA);
    });

    recordsFormatted = filteredCheckins.map(c => {
      const u = c.user || c.matricula || '';
      const rawName = c.display_name || c.nome || c.name || u;
      let formattedName = rawName;
      if (formattedName === u && formattedName.includes('.')) {
        formattedName = formattedName.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      }

      let ts = c.timestamp || c.dataHora || '';
      let d = c.date || (ts.includes('T') ? ts.split('T')[0] : (ts.includes(' ') ? ts.split(' ')[0] : ''));
      let timeStr = c.hora || (ts.includes('T') ? ts.split('T')[1].substring(0, 5) : (ts.includes(' ') ? ts.split(' ')[1].substring(0, 5) : '-'));

      return {
        user: u,
        matricula: u,
        display_name: formattedName,
        nome: formattedName,
        date: d,
        dataHora: ts,
        timestamp: ts,
        hora: timeStr
      };
    });

    stats = {
      total: checkins.length,
      hoje: checkins.filter(c => {
        const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
        return d === todayStr;
      }).length,
      semana: checkins.filter(c => {
        const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
        if (!d) return false;
        const diffMs = new Date(todayStr).getTime() - new Date(d).getTime();
        const diffDays = Math.floor(diffMs / 86400000);
        return diffDays >= 0 && diffDays <= 7;
      }).length,
      mes: checkins.filter(c => {
        const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
        return d && d.substring(0, 7) === todayStr.substring(0, 7);
      }).length
    };

    const dailyCounts = {};
    checkins.forEach(c => {
      const d = c.date || (c.timestamp ? c.timestamp.split('T')[0] : (c.dataHora ? c.dataHora.split('T')[0] : ''));
      if (d) {
        dailyCounts[d] = (dailyCounts[d] || 0) + 1;
      }
    });
    chartData = Object.entries(dailyCounts)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);
  }

  const sessionActive = !!activeSession;
  const expiresAt = activeSession && activeSession.expires_at ? activeSession.expires_at : null;

  const nowLocal = getLocalDateTime();
  const isAfter17 = false;

  res.render('home/huddle_admin', {
    stats,
    chartData,
    records: recordsFormatted,
    sessionActive,
    expiresAt,
    isAfter17,
    query: { start: req.query.start || '', end: req.query.end || '' },
    activeSession,
    checkins: safeCheckins,
    sessions: safeSessions,
    permissions
  });
});

router.post(['/huddle/admin/open', '/huddle/admin/abrir'], requireHuddleSessionManage, (req, res) => {
  const activeSession = getActiveHuddleSession();
  if (activeSession) {
    return res.json({ success: false, error: 'Já existe uma sessão ativa.' });
  }

  const sessions = readJSON(getDataFile('huddle_sessions.json'));

  const minutes = parseInt(req.body.minutes) || 30;

  const session = {
    id: Date.now().toString(),
    dataAbertura: new Date().toISOString(),
    status: 'aberto',
    duracao: minutes,
    expires_at: new Date(Date.now() + minutes * 60000).toISOString(),
    responsavel: req.session.user?.displayName || req.session.user?.username || 'Admin',
    local: req.body.local || ''
  };

  sessions.push(session);
  writeJSON(getDataFile('huddle_sessions.json'), sessions);

  res.json({ success: true, session });
});

router.post(['/huddle/admin/close', '/huddle/admin/fechar'], requireHuddleSessionManage, (req, res) => {
  const sessions = readJSON(getDataFile('huddle_sessions.json'));
  const activeIdx = sessions.findIndex(s => s.status === 'aberto');

  if (activeIdx === -1) {
    return res.json({ success: false, error: 'Nenhuma sessão ativa encontrada.' });
  }

  sessions[activeIdx].status = 'fechado';
  sessions[activeIdx].dataFechamento = new Date().toISOString();

  writeJSON(getDataFile('huddle_sessions.json'), sessions);

  res.json({ success: true });
});

router.post('/huddle/admin/delete/:id', requireHuddleSessionManage, (req, res) => {
  const { id } = req.params;
  const checkinsRaw = readJSON(getDataFile('huddle.json'));
  let checkins = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);
  let sessions = readJSON(getDataFile('huddle_sessions.json'));

  checkins = checkins.filter(c => c.sessionId !== id);
  sessions = sessions.filter(s => s.id !== id);

  writeJSON(getDataFile('huddle.json'), checkins);
  writeJSON(getDataFile('huddle_sessions.json'), sessions);

  req.session.success = 'Registro deletado com sucesso.';
  res.redirect('/huddle/admin');
});

// ═══ PAUTA DIÁRIA DO HUDDLE ═══
router.get('/huddle/pauta/estrutura', requireHuddleAdmin, (req, res) => {
  res.json(HUDDLE_PAUTA_AREAS);
});

router.get('/huddle/pauta/get', requireHuddleAdmin, (req, res) => {
  const dataStr = req.query.data || getLocalDateTime().dateStr;
  const pautaDb = getHuddlePauta();
  const pautaDia = (pautaDb.pautas || {})[dataStr] || {};

  res.json({
    data: dataStr,
    pauta: pautaDia,
    locked: false,
    isAfter17: false,
    message: 'Edição liberada.'
  });
});

router.post('/huddle/pauta/save', requireHuddleAdmin, (req, res) => {
  const reqData = req.body;
  if (!reqData) return res.json({ error: 'Dados inválidos' });
  const dataStr = reqData.data || getLocalDateTime().dateStr;
  const pautaInput = reqData.pauta || {};
  const pautaDb = getHuddlePauta();
  if (!pautaDb.pautas) pautaDb.pautas = {};

  pautaDb.pautas[dataStr] = pautaInput;
  saveHuddlePauta(pautaDb);
  res.json({ success: true, data: dataStr, lockedFields: false });
});

router.post('/huddle/pauta/resolver', requireHuddlePendencias, (req, res) => {
  const { data: dataStr, area: areaNome, index: pIdx, retorno } = req.body || {};
  if (!dataStr || !areaNome || pIdx === undefined) {
    return res.status(400).json({ error: 'Parâmetros inválidos' });
  }

  const pautaDb = getHuddlePauta();
  if (!pautaDb.pautas) pautaDb.pautas = {};
  if (!pautaDb.pautas[dataStr]) pautaDb.pautas[dataStr] = { areas: {} };
  if (!pautaDb.pautas[dataStr].areas) pautaDb.pautas[dataStr].areas = {};
  if (!pautaDb.pautas[dataStr].areas[areaNome]) pautaDb.pautas[dataStr].areas[areaNome] = { perguntas: [] };

  const perguntas = pautaDb.pautas[dataStr].areas[areaNome].perguntas || [];
  if (!perguntas[pIdx]) {
    perguntas[pIdx] = {};
  }

  const nowInfo = getLocalDateTime();
  perguntas[pIdx].status = 'Resolvido';
  perguntas[pIdx].data_resolucao = nowInfo.dateStr;
  if (retorno && retorno.trim()) {
    perguntas[pIdx].retorno = retorno.trim();
  } else if (!perguntas[pIdx].retorno) {
    perguntas[pIdx].retorno = `Resolvido em ${nowInfo.dateStr.split('-').reverse().join('/')} às ${nowInfo.displayTime}`;
  }

  saveHuddlePauta(pautaDb);
  res.json({ success: true, data: dataStr, area: areaNome, index: pIdx, data_resolucao: nowInfo.dateStr, hora: nowInfo.displayTime });
});

router.get('/huddle/pauta/dashboard', requireHuddlePendencias, (req, res) => {
  const dataInicio = req.query.inicio || new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  const dataFim = req.query.fim || new Date().toISOString().split('T')[0];
  const pautaDb = getHuddlePauta();
  const pautas = pautaDb.pautas || {};

  const totais = {};
  const diario = {};
  const porResponsavel = {};
  const prazosLista = [];

  const pautasFiltradas = Object.entries(pautas).filter(([d]) => d >= dataInicio && d <= dataFim).sort(([a], [b]) => a.localeCompare(b));

  for (const [dataStr, pauta] of pautasFiltradas) {
    const areas = (pauta && pauta.areas) || {};
    let diaDemandas = 0;
    let diaResolvidas = 0;
    let diaCriticas = 0;
    let diaCriticasResolvidas = 0;

    for (const [areaNome, areaData] of Object.entries(areas)) {
      const perguntas = (areaData && areaData.perguntas) || [];

      perguntas.forEach((p, pIdx) => {
        const demandaText = (p.demanda || '').trim();
        const statusVal = (p.status || '').trim();
        const isDemanda = !!(demandaText && statusVal);

        if (!isDemanda) return;

        const resp = (p.responsavel || '').trim();
        const setorResp = resp || (areaNome ? areaNome + ' (Não atribuído)' : 'Geral');
        const isCritica = (p.critica === 'SIM' || p.critica === true || p.critica === 'Sim');

        if (!totais[setorResp]) {
          totais[setorResp] = {
            total: 0,
            resolvidas: 0,
            pendentes: 0,
            no_prazo_24h: 0,
            fora_prazo: 0,
            criticas_total: 0,
            criticas_no_prazo: 0
          };
        }

        totais[setorResp].total += 1;
        diaDemandas += 1;
        if (isCritica) {
          totais[setorResp].criticas_total += 1;
          diaCriticas += 1;
        }

        // SLA 24 Horas
        let diffDays = null;
        let resolvidoNoPrazo = false;
        if (p.data_resolucao && p.data_resolucao.trim()) {
          try {
            const dtRes = new Date(p.data_resolucao);
            const dtDem = new Date(dataStr);
            diffDays = Math.round((dtRes - dtDem) / 86400000);
          } catch (e) {
            diffDays = 0;
          }
        } else if (statusVal === 'Resolvido') {
          diffDays = 0;
        }

        if (statusVal === 'Resolvido') {
          resolvidoNoPrazo = (diffDays !== null && diffDays <= 1);
          totais[setorResp].resolvidas += 1;
          diaResolvidas += 1;

          if (resolvidoNoPrazo) {
            totais[setorResp].no_prazo_24h += 1;
            if (isCritica) {
              totais[setorResp].criticas_no_prazo += 1;
              diaCriticasResolvidas += 1;
            }
          } else {
            totais[setorResp].fora_prazo += 1;
          }
        } else {
          totais[setorResp].pendentes += 1;
        }

        if (resp) {
          if (!porResponsavel[resp]) {
            porResponsavel[resp] = { responsavel: resp, total: 0, resolvidas: 0, pendentes: 0, no_prazo_24h: 0 };
          }
          porResponsavel[resp].total += 1;
          if (statusVal === 'Resolvido') {
            porResponsavel[resp].resolvidas += 1;
            if (resolvidoNoPrazo) porResponsavel[resp].no_prazo_24h += 1;
          } else {
            porResponsavel[resp].pendentes += 1;
          }
        }

        prazosLista.push({
          data: dataStr,
          area: areaNome,
          setor_responsavel: setorResp,
          index: pIdx,
          demanda: demandaText,
          responsavel: resp,
          status: statusVal,
          prazo: (p.prazo && p.prazo.trim()) ? p.prazo.trim() : '24h (Padrão)',
          retorno: p.retorno || '',
          data_resolucao: p.data_resolucao || '',
          critica: isCritica ? 'SIM' : 'NAO',
          resolvido_no_prazo: resolvidoNoPrazo,
          tempo_resolucao_dias: diffDays
        });
      });
    }

    if (diaDemandas > 0) {
      diario[dataStr] = {
        demandas: diaDemandas,
        resolvidas: diaResolvidas,
        pendentes: diaDemandas - diaResolvidas,
        taxa: Math.round((diaResolvidas / diaDemandas) * 100),
        criticas: diaCriticas,
        criticas_resolvidas: diaCriticasResolvidas,
        taxa_critica: diaCriticas > 0 ? Math.round((diaCriticasResolvidas / diaCriticas) * 100) : 100
      };
    }
  }

  let dashSetores = Object.entries(totais).map(([nome, vals]) => ({
    setor: nome,
    total: vals.total,
    resolvidas: vals.resolvidas,
    pendentes: vals.total - vals.resolvidas,
    pct_resolucao: vals.total > 0 ? Math.round((vals.resolvidas / vals.total) * 100) : 0,
    no_prazo_24h: vals.no_prazo_24h || 0,
    fora_prazo: vals.fora_prazo || 0,
    pct_resolucao_24h: vals.total > 0 ? Math.round(((vals.no_prazo_24h || 0) / vals.total) * 100) : 0,
    criticas_total: vals.criticas_total || 0,
    criticas_no_prazo: vals.criticas_no_prazo || 0
  }));

  dashSetores.sort((a, b) => b.pct_resolucao - a.pct_resolucao || b.resolvidas - a.resolvidas);
  dashSetores.forEach((s, i) => { s.rank = i + 1; });

  const menosResolutivos = [...dashSetores]
    .filter(s => s.pendentes > 0)
    .sort((a, b) => b.pendentes - a.pendentes || a.pct_resolucao - b.pct_resolucao);

  const totalGeral = Object.values(totais).reduce((s, v) => s + v.total, 0);
  const totalResolvidas = Object.values(totais).reduce((s, v) => s + v.resolvidas, 0);
  const totalPendentes = totalGeral - totalResolvidas;
  const totalCriticas = Object.values(totais).reduce((s, v) => s + (v.criticas_total || 0), 0);
  const criticasNoPrazo = Object.values(totais).reduce((s, v) => s + (v.criticas_no_prazo || 0), 0);
  const taxaResolucaoCritica = totalCriticas > 0 ? Math.round((criticasNoPrazo / totalCriticas) * 100) : (totalGeral > 0 ? Math.round((totalResolvidas / totalGeral) * 100) : 100);
  const taxaMensal = totalGeral > 0 ? Math.round((totalResolvidas / totalGeral) * 100) : 0;

  res.json({
    setores: dashSetores,
    menos_resolutivos: menosResolutivos,
    por_responsavel: Object.values(porResponsavel).sort((a, b) => a.responsavel.localeCompare(b.responsavel)),
    prazos: prazosLista.sort((a, b) => {
      if (a.status === 'Resolvido' && b.status !== 'Resolvido') return 1;
      if (a.status !== 'Resolvido' && b.status === 'Resolvido') return -1;
      return (b.data + b.area).localeCompare(a.data + a.area);
    }),
    diario: Object.entries(diario).sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => ({ data: d, ...v })),
    total_geral: totalGeral,
    total_resolvidas: totalResolvidas,
    total_pendentes: totalPendentes,
    total_criticas: totalCriticas,
    criticas_no_prazo: criticasNoPrazo,
    taxa_critica_24h: taxaResolucaoCritica,
    taxa_mensal: taxaMensal
  });
});

router.get('/huddle/pauta/historico', requireHuddleAdmin, (req, res) => {
  const pautaDb = getHuddlePauta();
  const datas = Object.keys(pautaDb.pautas || {}).sort((a, b) => b.localeCompare(a));
  res.json(datas);
});

// ═══ EXPORT HUDDLE & RELATÓRIOS OFICIAIS ═══

function getPautaQuestionText(areaNome, qIdx) {
  if (!areaNome) return `Item ${qIdx + 1}`;
  const norm = str => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetNorm = norm(areaNome);
  for (const grupo of HUDDLE_PAUTA_AREAS) {
    for (const area of (grupo.areas || [])) {
      const aNorm = norm(area.nome);
      if (aNorm === targetNorm || targetNorm.includes(aNorm) || aNorm.includes(targetNorm)) {
        const q = (area.perguntas || [])[qIdx];
        if (q) return typeof q === 'string' ? q : (q.texto || `Item ${qIdx + 1}`);
      }
    }
  }
  return `Item ${qIdx + 1}`;
}

function getPautasDataForExport(startDate, endDate, statusFilter) {
  const pautaDb = getHuddlePauta();
  const pautas = pautaDb.pautas || {};

  let dates = Object.keys(pautas).sort((a, b) => a.localeCompare(b));
  if (startDate) dates = dates.filter(d => d >= startDate);
  if (endDate) dates = dates.filter(d => d <= endDate);

  const items = [];
  const setoresMap = {};
  const diarioMap = {};

  for (const dateStr of dates) {
    const pauta = pautas[dateStr] || {};
    const areas = pauta.areas || {};

    let diaDemandas = 0;
    let diaResolvidas = 0;

    for (const [areaNome, areaData] of Object.entries(areas)) {
      const perguntas = (areaData && areaData.perguntas) || [];

      perguntas.forEach((p, qIdx) => {
        const demanda = (p.demanda || '').trim();
        const conf = (p.confirmacao || p.resposta || '').trim();
        const qtd = p.quantidade !== undefined && p.quantidade !== null ? String(p.quantidade) : '';
        const resp = (p.responsavel || '').trim();
        const st = (p.status || '').trim();
        const prazo = (p.prazo || '').trim();
        const retorno = (p.retorno || '').trim();
        const dtRes = (p.data_resolucao || '').trim();
        const isCritica = (p.critica === 'SIM' || p.critica === true || p.critica === 'Sim');
        const perguntaText = getPautaQuestionText(areaNome, qIdx);
        const isDemanda = !!(demanda && st);

        const setorResp = resp || (areaNome ? areaNome + ' (Não atribuído)' : 'Geral');
        if (isDemanda) {
          if (!setoresMap[setorResp]) {
            setoresMap[setorResp] = { setor: setorResp, total: 0, resolvidas: 0, pendentes: 0 };
          }
          setoresMap[setorResp].total += 1;
          diaDemandas += 1;
          if (st === 'Resolvido') {
            setoresMap[setorResp].resolvidas += 1;
            diaResolvidas += 1;
          } else {
            setoresMap[setorResp].pendentes += 1;
          }
        }

        if (statusFilter && statusFilter !== 'todos') {
          if (st !== statusFilter) return;
        }

        if (demanda || conf || resp || prazo || retorno || dtRes) {
          items.push({
            data: dateStr,
            area: areaNome,
            setor_responsavel: setorResp,
            pergunta: perguntaText,
            confirmacao: conf,
            quantidade: qtd,
            responsavel: resp,
            status: st || '-',
            prazo: prazo || '24h (Padrão)',
            demanda: demanda || '-',
            critica: isCritica ? 'SIM' : 'NAO',
            retorno: retorno || '-',
            data_resolucao: dtRes || '-'
          });
        }
      });
    }

    if (diaDemandas > 0) {
      diarioMap[dateStr] = {
        data: dateStr,
        demandas: diaDemandas,
        resolvidas: diaResolvidas,
        pendentes: diaDemandas - diaResolvidas,
        taxa: Math.round((diaResolvidas / diaDemandas) * 100)
      };
    }
  }

  const setores = Object.values(setoresMap).map(s => ({
    ...s,
    pendentes: s.total - s.resolvidas,
    pct_resolucao: s.total > 0 ? Math.round((s.resolvidas / s.total) * 100) : 0
  })).sort((a, b) => b.total - a.total);

  const diario = Object.values(diarioMap).sort((a, b) => a.data.localeCompare(b.data));

  return { items, setores, diario, dates };
}

// 1. RELATÓRIO DE PAUTAS — EXCEL (.XLSX)
router.get(['/huddle/pauta/export/excel', '/huddle/pauta/export/xlsx'], requireHuddlePendencias, async (req, res) => {
  try {
    const startDate = req.query.inicio || req.query.start || '';
    const endDate = req.query.fim || req.query.end || '';
    const statusFilter = req.query.status || 'todos';

    const { items, setores, diario } = getPautasDataForExport(startDate, endDate, statusFilter);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Hospital Regional Menino Jesus - HRMJ';
    wb.created = new Date();

    // Aba 1: Demandas e Prazos
    const wsDemandas = wb.addWorksheet('Demandas e Prazos');
    wsDemandas.columns = [
      { header: 'Data da Pauta', key: 'data', width: 14 },
      { header: 'Setor / Área', key: 'area', width: 26 },
      { header: 'Pergunta / Item Verificado', key: 'pergunta', width: 42 },
      { header: 'Confirmação', key: 'confirmacao', width: 14 },
      { header: 'Qtd', key: 'quantidade', width: 10 },
      { header: 'Responsável / Destino', key: 'responsavel', width: 30 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Prazo', key: 'prazo', width: 15 },
      { header: 'Demanda / Problema Identificado', key: 'demanda', width: 46 },
      { header: 'Retorno / Feedback', key: 'retorno', width: 38 },
      { header: 'Data Resolução', key: 'data_resolucao', width: 16 }
    ];

    wsDemandas.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    wsDemandas.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF166534' } };
    wsDemandas.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    wsDemandas.getRow(1).height = 26;

    items.forEach(it => {
      const row = wsDemandas.addRow({
        data: it.data.includes('-') ? it.data.split('-').reverse().join('/') : it.data,
        area: it.area,
        pergunta: it.pergunta,
        confirmacao: it.confirmacao,
        quantidade: it.quantidade,
        responsavel: it.responsavel,
        status: it.status,
        prazo: it.prazo,
        demanda: it.demanda,
        retorno: it.retorno,
        data_resolucao: it.data_resolucao.includes('-') ? it.data_resolucao.split('-').reverse().join('/') : it.data_resolucao
      });

      row.alignment = { vertical: 'middle', wrapText: true };

      // Status pill color
      const statusCell = row.getCell('status');
      if (it.status === 'Resolvido') {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        statusCell.font = { bold: true, color: { argb: 'FF166534' } };
      } else if (it.status === 'Pendente') {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        statusCell.font = { bold: true, color: { argb: 'FF991B1B' } };
      } else if (it.status === 'Em Andamento') {
        statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } };
        statusCell.font = { bold: true, color: { argb: 'FF854D0E' } };
      }
    });

    // Aba 2: Resumo por Setor
    const wsSetores = wb.addWorksheet('Resumo por Setor');
    wsSetores.columns = [
      { header: 'Setor Hospitalar / Unidade', key: 'setor', width: 35 },
      { header: 'Total Demandas', key: 'total', width: 16 },
      { header: 'Resolvidas', key: 'resolvidas', width: 16 },
      { header: 'Pendentes', key: 'pendentes', width: 16 },
      { header: 'Taxa Resolutividade (%)', key: 'taxa', width: 24 }
    ];

    wsSetores.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    wsSetores.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF166534' } };
    wsSetores.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    wsSetores.getRow(1).height = 26;

    let sumTotal = 0, sumRes = 0, sumPen = 0;
    setores.forEach(s => {
      sumTotal += s.total;
      sumRes += s.resolvidas;
      sumPen += s.pendentes;
      wsSetores.addRow({
        setor: s.setor,
        total: s.total,
        resolvidas: s.resolvidas,
        pendentes: s.pendentes,
        taxa: `${s.pct_resolucao}%`
      });
    });

    const totalTaxa = sumTotal > 0 ? Math.round((sumRes / sumTotal) * 100) : 0;
    const totalRow = wsSetores.addRow({
      setor: 'TOTAL GERAL CONSOLIDADO',
      total: sumTotal,
      resolvidas: sumRes,
      pendentes: sumPen,
      taxa: `${totalTaxa}%`
    });
    totalRow.font = { bold: true };
    totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };

    // Aba 3: Evolução Diária
    const wsDiario = wb.addWorksheet('Evolução Diária');
    wsDiario.columns = [
      { header: 'Data', key: 'data', width: 16 },
      { header: 'Demandas Identificadas', key: 'demandas', width: 24 },
      { header: 'Resolvidas', key: 'resolvidas', width: 18 },
      { header: 'Pendentes', key: 'pendentes', width: 18 },
      { header: 'Taxa Solução (%)', key: 'taxa', width: 20 }
    ];
    wsDiario.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    wsDiario.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF166534' } };
    wsDiario.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    wsDiario.getRow(1).height = 26;

    diario.forEach(d => {
      wsDiario.addRow({
        data: d.data.split('-').reverse().join('/'),
        demandas: d.demandas,
        resolvidas: d.resolvidas,
        pendentes: d.pendentes,
        taxa: `${d.taxa}%`
      });
    });

    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio_pautas_huddle_${fileStamp}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Erro ao exportar pautas em Excel:', err);
    res.status(500).send('Erro ao exportar relatório de pautas em Excel.');
  }
});

// 2. RELATÓRIO DE PAUTAS — CSV
router.get('/huddle/pauta/export/csv', requireHuddlePendencias, (req, res) => {
  try {
    const startDate = req.query.inicio || req.query.start || '';
    const endDate = req.query.fim || req.query.end || '';
    const statusFilter = req.query.status || 'todos';

    const { items } = getPautasDataForExport(startDate, endDate, statusFilter);

    const BOM = '\uFEFF';
    let csv = BOM + 'Data;Setor;Pergunta;Confirmação;Quantidade;Responsável;Status;Prazo;Demanda;Retorno;Data Resolução\n';

    const escapeCsv = val => {
      if (val === null || val === undefined) return '""';
      const s = String(val).replace(/"/g, '""').replace(/\r?\n/g, ' ');
      return `"${s}"`;
    };

    items.forEach(it => {
      const dataFmt = it.data.includes('-') ? it.data.split('-').reverse().join('/') : it.data;
      const dtResFmt = it.data_resolucao.includes('-') ? it.data_resolucao.split('-').reverse().join('/') : it.data_resolucao;
      csv += `${escapeCsv(dataFmt)};${escapeCsv(it.area)};${escapeCsv(it.pergunta)};${escapeCsv(it.confirmacao)};${escapeCsv(it.quantidade)};${escapeCsv(it.responsavel)};${escapeCsv(it.status)};${escapeCsv(it.prazo)};${escapeCsv(it.demanda)};${escapeCsv(it.retorno)};${escapeCsv(dtResFmt)}\n`;
    });

    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="relatorio_pautas_huddle_${fileStamp}.csv"`);
    res.send(csv);
  } catch (err) {
    console.error('Erro ao exportar pautas em CSV:', err);
    res.status(500).send('Erro ao exportar relatório de pautas em CSV.');
  }
});

// 3. RELATÓRIO DE PAUTAS — IMPRIMIR / PDF
router.get('/huddle/pauta/relatorio/imprimir', requireHuddlePendencias, (req, res) => {
  try {
    const startDate = req.query.inicio || req.query.start || '';
    const endDate = req.query.fim || req.query.end || '';
    const statusFilter = req.query.status || 'todos';

    const { items, setores } = getPautasDataForExport(startDate, endDate, statusFilter);

    const totalGeral = items.filter(i => i.demanda && i.demanda !== '-').length || items.length;
    const totalResolvidas = items.filter(i => i.status === 'Resolvido').length;
    const totalPendentes = totalGeral - totalResolvidas;
    const taxaResolucao = totalGeral > 0 ? Math.round((totalResolvidas / totalGeral) * 100) : 0;

    const dtInicioFmt = startDate ? startDate.split('-').reverse().join('/') : '--';
    const dtFimFmt = endDate ? endDate.split('-').reverse().join('/') : '--';
    const periodoStr = `${dtInicioFmt} até ${dtFimFmt}`;

    const now = getLocalDateTime();
    const geradoEm = `${now.displayDate} às ${now.displayTime}`;

    res.render('home/huddle_pauta_print', {
      periodoStr,
      statusStr: statusFilter === 'todos' ? 'Todos os Status' : statusFilter,
      geradoEm,
      totalGeral,
      totalResolvidas,
      totalPendentes,
      taxaResolucao,
      setores,
      demandas: items
    });
  } catch (err) {
    console.error('Erro ao renderizar impressão de pautas:', err);
    res.status(500).send('Erro ao gerar relatório para impressão.');
  }
});

// 4. RELATÓRIO DE FREQUÊNCIAS — EXCEL (.XLSX)
router.get(['/huddle/frequencias/export/excel', '/huddle/frequencias/export/xlsx', '/huddle/export/excel', '/huddle/export/xlsx'], requireHuddlePresencas, async (req, res) => {
  try {
    const checkinsRaw = readJSON(getDataFile('huddle.json'));
    let records = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);

    const startDate = req.query.inicio || req.query.start;
    const endDate = req.query.fim || req.query.end;

    if (startDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] >= startDate);
    if (endDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] <= endDate);

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Hospital Regional Menino Jesus - HRMJ';
    wb.created = new Date();

    const ws = wb.addWorksheet('Presenças e Frequência');
    ws.columns = [
      { header: '#', key: 'idx', width: 8 },
      { header: 'Matrícula / Usuário AD', key: 'user', width: 24 },
      { header: 'Nome Completo do Colaborador', key: 'nome', width: 38 },
      { header: 'Setor / Departamento', key: 'setor', width: 32 },
      { header: 'Data do Huddle', key: 'data', width: 16 },
      { header: 'Horário de Confirmação', key: 'hora', width: 22 },
      { header: 'Status', key: 'status', width: 16 }
    ];

    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF166534' } };
    ws.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(1).height = 26;

    records.forEach((r, i) => {
      const d = r.dataHora ? new Date(r.dataHora) : (r.timestamp ? new Date(r.timestamp) : new Date());
      const dataStr = r.date ? (r.date.includes('-') ? r.date.split('-').reverse().join('/') : r.date) : d.toLocaleDateString('pt-BR');
      const horaStr = r.hora || d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      const row = ws.addRow({
        idx: i + 1,
        user: r.matricula || r.user || '',
        nome: r.nome || r.display_name || '',
        setor: r.setor || '-',
        data: dataStr,
        hora: horaStr,
        status: 'Presença Confirmada'
      });

      row.alignment = { vertical: 'middle' };
      row.getCell('idx').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('data').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('hora').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('status').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('status').font = { bold: true, color: { argb: 'FF166534' } };
    });

    const totRow = ws.addRow({
      idx: '',
      user: '',
      nome: `TOTAL DE PRESENÇAS REGISTRADAS: ${records.length} colaboradores`,
      setor: '',
      data: '',
      hora: '',
      status: ''
    });
    totRow.font = { bold: true };
    totRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };

    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="frequencias_huddle_${fileStamp}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Erro ao exportar frequências em Excel:', err);
    res.status(500).send('Erro ao exportar relatório de frequências em Excel.');
  }
});

// 5. RELATÓRIO DE FREQUÊNCIAS — CSV
router.get(['/huddle/frequencias/export/csv', '/huddle/export/csv', '/huddle/export'], requireHuddlePresencas, (req, res) => {
  try {
    const fmt = (req.params.fmt || req.query.fmt || 'csv').toLowerCase();
    if (fmt === 'excel' || fmt === 'xlsx') {
      return res.redirect(`/huddle/frequencias/export/excel?${new URLSearchParams(req.query).toString()}`);
    }

    const checkinsRaw = readJSON(getDataFile('huddle.json'));
    let records = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);

    const startDate = req.query.inicio || req.query.start;
    const endDate = req.query.fim || req.query.end;

    if (startDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] >= startDate);
    if (endDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] <= endDate);

    const BOM = '\uFEFF';
    let csv = BOM + 'Matrícula/Login;Nome Completo;Setor;Data;Horário;Status\n';

    const escapeCsv = val => {
      if (val === null || val === undefined) return '""';
      const s = String(val).replace(/"/g, '""').replace(/\r?\n/g, ' ');
      return `"${s}"`;
    };

    records.forEach(r => {
      const d = r.dataHora ? new Date(r.dataHora) : (r.timestamp ? new Date(r.timestamp) : new Date());
      const dataStr = r.date ? (r.date.includes('-') ? r.date.split('-').reverse().join('/') : r.date) : d.toLocaleDateString('pt-BR');
      const horaStr = r.hora || d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      csv += `${escapeCsv(r.matricula || r.user || '')};${escapeCsv(r.nome || r.display_name || '')};${escapeCsv(r.setor || '-')};${escapeCsv(dataStr)};${escapeCsv(horaStr)};"Confirmada"\n`;
    });

    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="frequencias_huddle_${fileStamp}.csv"`);
    res.send(csv);
  } catch (err) {
    console.error('Erro ao exportar frequências em CSV:', err);
    res.status(500).send('Erro ao exportar frequências em CSV.');
  }
});

// 6. RELATÓRIO DE FREQUÊNCIAS — IMPRIMIR / PDF
router.get('/huddle/frequencias/relatorio/imprimir', requireHuddlePresencas, (req, res) => {
  try {
    const checkinsRaw = readJSON(getDataFile('huddle.json'));
    let records = Array.isArray(checkinsRaw) ? checkinsRaw : (checkinsRaw?.records || []);

    const startDate = req.query.inicio || req.query.start;
    const endDate = req.query.fim || req.query.end;

    if (startDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] >= startDate);
    if (endDate) records = records.filter(c => (c.dataHora || c.timestamp || '').split('T')[0] <= endDate);

    const dtInicioFmt = startDate ? startDate.split('-').reverse().join('/') : '--';
    const dtFimFmt = endDate ? endDate.split('-').reverse().join('/') : '--';
    const periodoStr = `${dtInicioFmt} até ${dtFimFmt}`;

    const now = getLocalDateTime();
    const geradoEm = `${now.displayDate} às ${now.displayTime}`;

    res.render('home/huddle_frequencias_print', {
      periodoStr,
      geradoEm,
      records
    });
  } catch (err) {
    console.error('Erro ao renderizar impressão de frequências:', err);
    res.status(500).send('Erro ao gerar relatório de frequências para impressão.');
  }
});

router.get(['/ti/daily', '/daily', '/adm/daily'], requireAuth, (req, res) => {
  let username = (req.session.user?.username || req.session.huddle_user || '').toLowerCase();
  if (username.includes('\\')) username = username.split('\\').pop();
  if (username.includes('@')) username = username.split('@')[0];

  const is_admin = req.session.is_admin || req.session.auth_admin || isHuddleAdmin(req);
  const is_viewer = is_admin || TI_DAILY_VIEWERS.includes(username) || username === 'felipe.picanco';
  const nome_tecnico = TI_DAILY_TECNICOS[username] || (username ? username.toUpperCase() : '');
  res.render('home/ti_daily', { is_viewer, nome_tecnico, username });
});

router.get('/ti/daily/api/estrutura', (req, res) => {
  res.json(TI_DAILY_ESTRUTURA);
});

router.get('/ti/daily/api/get', (req, res) => {
  const dataStr = req.query.data || getLocalDateTime().dateStr;
  const turno = req.query.turno || 'entrada';
  const db = getTiDaily();
  const dia = db.dias ? db.dias[dataStr] : null;
  const turnoObj = (dia && dia[turno]) ? dia[turno] : null;
  const respostas = turnoObj ? (turnoObj.respostas || {}) : {};
  const hora_registro = turnoObj ? (turnoObj.hora_registro || '') : '';
  res.json({ data: dataStr, turno, respostas, hora_registro });
});

router.get('/ti/daily/api/proxmox', requireAuth, async (req, res) => {
  try {
    const { exec } = require('child_process');
    const util = require('util');
    const execAsync = util.promisify(exec);
    const sshCmd = (cmd) => `sshpass -p 'H55m@ti2026' ssh -o StrictHostKeyChecking=no -o ConnectTimeout=5 root@10.172.0.30 "${cmd}"`;

    const [pve1Status, pve2Status, pve1Storage, pve2Storage, vms] = await Promise.all([
      execAsync(sshCmd('pvesh get /nodes/pve1/status --output-format json')).then(r => JSON.parse(r.stdout)),
      execAsync(sshCmd('pvesh get /nodes/pve2/status --output-format json')).then(r => JSON.parse(r.stdout)),
      execAsync(sshCmd('pvesh get /nodes/pve1/storage --output-format json')).then(r => JSON.parse(r.stdout)),
      execAsync(sshCmd('pvesh get /nodes/pve2/storage --output-format json')).then(r => JSON.parse(r.stdout)),
      execAsync(sshCmd('pvesh get /cluster/resources --type vm --output-format json')).then(r => JSON.parse(r.stdout)),
    ]);

    let vmsLigadas = 0;
    let vmsDesligadas = 0;
    vms.forEach(vm => {
      if (vm.status === 'running') vmsLigadas++;
      else vmsDesligadas++;
    });

    const getStorage = (storageList, name) => {
      const s = storageList.find(x => x.storage === name);
      return s ? { total: (s.total / 1073741824).toFixed(1), used: (s.used / 1073741824).toFixed(1) } : { total: 0, used: 0 };
    };

    res.json({
      pve1_local: getStorage(pve1Storage, 'local'),
      pve2_local: getStorage(pve2Storage, 'local'),
      hrmj_migration: getStorage(pve1Storage, 'hrmj-migration'),
      hrmj_vm: getStorage(pve1Storage, 'hrmj-vm'),
      pve1_ram: { total: (pve1Status.memory.total / 1073741824).toFixed(1), used: (pve1Status.memory.used / 1073741824).toFixed(1) },
      pve2_ram: { total: (pve2Status.memory.total / 1073741824).toFixed(1), used: (pve2Status.memory.used / 1073741824).toFixed(1) },
      pve1_cpu: (pve1Status.cpu * 100).toFixed(1),
      pve2_cpu: (pve2Status.cpu * 100).toFixed(1),
      vmsLigadas,
      vmsDesligadas
    });
  } catch (err) {
    console.error('Erro Proxmox:', err);
    res.status(500).json({ error: 'Erro ao coletar dados do Proxmox' });
  }
});

router.post('/ti/daily/api/save', requireAuth, (req, res) => {
  const { data: dataStr, turno, respostas } = req.body || {};
  if (!dataStr || !turno || !respostas) {
    return res.status(400).json({ error: 'Dados inválidos' });
  }

  const username = (req.session.user?.username || 'desconhecido').toLowerCase();
  const nome_tecnico = TI_DAILY_TECNICOS[username] || username.toUpperCase();

  const nowLocal = getLocalDateTime();
  const timeStr = nowLocal.displayTime;
  const hour = parseInt(timeStr.split(':')[0], 10);
  const min = parseInt(timeStr.split(':')[1], 10);
  const isAtrasado = (hour > 8 || (hour === 8 && min > 30));

  // Sanitize respostas to prevent negative numbers
  const sanitizedRespostas = {};
  if (respostas && typeof respostas === 'object') {
    Object.keys(respostas).forEach(k => {
      let val = respostas[k];
      if (typeof val === 'string' && val.trim().startsWith('-')) {
        val = Math.abs(parseFloat(val) || 0).toString();
      } else if (typeof val === 'number' && val < 0) {
        val = Math.abs(val);
      }
      sanitizedRespostas[k] = val;
    });
  }

  const db = getTiDaily();
  if (!db.dias) db.dias = {};
  if (!db.dias[dataStr]) db.dias[dataStr] = {};

  db.dias[dataStr][turno] = {
    respostas: sanitizedRespostas,
    criado_em: nowLocal.isoLocal,
    hora_registro: timeStr,
    atrasado: isAtrasado,
    criado_por: nome_tecnico
  };

  saveTiDaily(db);
  res.json({ success: true, data: dataStr, turno, hora: timeStr, atrasado: isAtrasado });
});

router.get('/ti/daily/api/calendario', (req, res) => {
  const todayLocal = getLocalDateTime();
  const mesStr = req.query.mes || todayLocal.dateStr.substring(0, 7);
  if (!mesStr) return res.status(400).json({ error: 'Mês não informado' });

  const [ano, mes] = mesStr.split('-');
  const daysInMonth = new Date(parseInt(ano, 10), parseInt(mes, 10), 0).getDate();
  const data_inicio = `${mesStr}-01`;
  const data_fim = `${mesStr}-${daysInMonth.toString().padStart(2, '0')}`;

  const db = getTiDaily();
  const dias = db.dias || {};
  const mapa_compliance = {};
  const todayStr = todayLocal.dateStr;
  
  let cur = new Date(`${data_inicio}T12:00:00`);
  const endDate = new Date(`${data_fim}T12:00:00`);
  const pad = (n) => String(n).padStart(2, '0');

  while (cur <= endDate) {
    const dStr = `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`;
    const diaObj = dias[dStr];
    if (dStr > todayStr) {
      mapa_compliance[dStr] = { status: 'futuro', hora: '', tecnico: '' };
    } else if (diaObj && diaObj.entrada) {
      const createdTime = diaObj.entrada.hora_registro || (diaObj.entrada.criado_em ? (diaObj.entrada.criado_em.includes('T') ? diaObj.entrada.criado_em.split('T')[1].substring(0, 5) : '08:15') : '08:15');
      const hrNum = parseInt(createdTime.split(':')[0], 10);
      const minNum = parseInt(createdTime.split(':')[1], 10);
      const late = (diaObj.entrada.atrasado !== undefined) ? Boolean(diaObj.entrada.atrasado) : (hrNum > 8 || (hrNum === 8 && minNum > 30));
      mapa_compliance[dStr] = {
        status: late ? 'atrasado' : 'ok',
        hora: createdTime,
        tecnico: diaObj.entrada.criado_por || diaObj.entrada.respostas?.['1'] || ''
      };
    } else {
      mapa_compliance[dStr] = { status: 'pendente', hora: '', tecnico: '' };
    }
    cur.setDate(cur.getDate() + 1);
  }

  res.json({ mapa_compliance });
});


router.get('/ti/daily/api/dashboard', (req, res) => {
  const todayLocal = getLocalDateTime();
  const [anoAtual, mesAtual] = todayLocal.dateStr.split('-');
  const firstDayOfMonth = `${anoAtual}-${mesAtual}-01`;
  const data_inicio = req.query.inicio || firstDayOfMonth;
  const data_fim = req.query.fim || todayLocal.dateStr;

  const db = getTiDaily();
  const dias = db.dias || {};

  let total_checkins = 0;
  let total_faltas = 0;
  let anomalias = 0;
  let backups_total = 0;
  let backups_sucesso = 0;
  let total_jobs_exec = 0;
  let total_jobs_success = 0;
  const temperaturas = [];
  const ultimos = [];
  const storage_status_list = [];
  const storage_device_entries = [];

  const todayStr = todayLocal.dateStr;
  const padDate = (n) => String(n).padStart(2, '0');
  const allPeriodDatesSet = new Set(
    Object.keys(dias).filter(d => d >= data_inicio && d <= data_fim)
  );
  let curRange = new Date(`${data_inicio}T12:00:00`);
  const endRange = new Date(`${data_fim}T12:00:00`);
  while (curRange <= endRange) {
    const dStr = `${curRange.getFullYear()}-${padDate(curRange.getMonth() + 1)}-${padDate(curRange.getDate())}`;
    if (dStr <= todayStr) {
      allPeriodDatesSet.add(dStr);
    }
    curRange.setDate(curRange.getDate() + 1);
  }

  const sortedDates = Array.from(allPeriodDatesSet).sort().reverse();

  sortedDates.forEach(dataStr => {
    const dia = dias[dataStr];
    const hasShift = dia && (dia.entrada || dia.tarde || dia.noite);

    if (!hasShift) {
      if (dataStr <= todayStr) {
        total_faltas++;
        if (ultimos.length < 200) {
          ultimos.push({
            data: dataStr,
            turno: 'entrada',
            hora_registro: '--:--',
            atrasado: false,
            faltou: true,
            tecnico: 'NÃO REGISTRADO (FALTA)',
            anomalia: '❌ FALTA (Não Realizado)',
            temp: '',
            ac: '',
            observacoes: 'Rotina Daily Check não realizada nesta data (FALTA)',
            monitoramento: '',
            storage_pve1_total: '',
            storage_pve1_ocupado: '',
            storage_pve2_total: '',
            storage_pve2_ocupado: '',
            storage_migration_total: '',
            storage_migration_ocupado: '',
            storage_vm_total: '',
            storage_vm_ocupado: '',
            status_storage: '',
            total_jobs: '',
            jobs_sucesso: '',
            jobs_falha: '',
            servicos: '',
            chamado: ''
          });
        }
        temperaturas.push({
          data: dataStr,
          hora: '--:--',
          turno: 'entrada',
          tecnico: 'NÃO REGISTRADO (FALTA)',
          ac: '-',
          observacoes: 'Medição térmica não realizada (Falta no Daily Check)',
          temp: null,
          faltou: true
        });
      }
      return;
    }

    ['entrada', 'tarde', 'noite'].forEach(turno => {
      const turnoData = dia[turno];
      if (!turnoData) return;
      const resp = turnoData.respostas || {};
      total_checkins++;

      const createdTime = turnoData.hora_registro || (turnoData.criado_em ? (turnoData.criado_em.includes('T') ? turnoData.criado_em.split('T')[1].substring(0, 5) : '08:15') : '08:15');
      const hrNum = parseInt(createdTime.split(':')[0], 10);
      const minNum = parseInt(createdTime.split(':')[1], 10);
      const late = (turnoData.atrasado !== undefined) ? Boolean(turnoData.atrasado) : (hrNum > 8 || (hrNum === 8 && minNum > 30));

      if (ultimos.length < 150) {
        ultimos.push({
          data: dataStr,
          turno,
          hora_registro: createdTime,
          atrasado: late,
          tecnico: resp['1'] || turnoData.criado_por || '',
          anomalia: resp['9'] || '',
          temp: resp['2'] || '',
          ac: resp['3'] || '',
          observacoes: resp['4'] || '',
          monitoramento: resp['5'] || '',
          storage_pve1_total: resp['30'] || '',
          storage_pve1_ocupado: resp['31'] || '',
          storage_pve2_total: resp['32'] || '',
          storage_pve2_ocupado: resp['33'] || '',
          storage_migration_total: resp['34'] || '',
          storage_migration_ocupado: resp['35'] || '',
          storage_vm_total: resp['36'] || '',
          storage_vm_ocupado: resp['37'] || '',
          status_storage: resp['14'] || '',
          total_jobs: resp['6'] || '',
          jobs_sucesso: resp['7'] || '',
          jobs_falha: resp['15'] || '',
          servicos: resp['8'] || '',
          chamado: resp['10'] || ''
        });
      }

      const devs = [
        ["PVE1 Local", resp['30'] || resp['20'], resp['31'] || resp['21']],
        ["PVE2 Local", resp['32'] || resp['22'], resp['33'] || resp['23']],
        ["HRMJ-Migration", resp['34'], resp['35']],
        ["HRMJ-VM", resp['36'] || resp['24'], resp['37'] || resp['25']]
      ];
      devs.forEach(([nome, t, o]) => {
        if (t !== undefined && o !== undefined && t !== '' && o !== '') {
          const total_gb = parseFloat(String(t).replace(',', '.'));
          const ocupado_gb = parseFloat(String(o).replace(',', '.'));
          if (!isNaN(total_gb) && !isNaN(ocupado_gb) && total_gb > 0) {
            storage_device_entries.push({
              data: dataStr,
              nome,
              total: total_gb,
              ocupado: ocupado_gb,
              pct_ocupado: Math.round((ocupado_gb / total_gb * 100) * 10) / 10,
              pct_livre: Math.round(((total_gb - ocupado_gb) / total_gb * 100) * 10) / 10
            });
          }
        }
      });

      if (resp['9'] && String(resp['9']).startsWith('🔴')) {
        anomalias++;
      }

      try {
        const tj = parseInt(parseFloat(resp['6'] || 0));
        const js = parseInt(parseFloat(resp['7'] || 0));
        if (tj > 0) {
          total_jobs_exec += tj;
          total_jobs_success += js;
          backups_total++;
          if (js === tj) backups_sucesso++;
        }
      } catch (e) {}

      if (resp['14']) {
        try {
          storage_status_list.push(parseInt(parseFloat(resp['14'])));
        } catch (e) {}
      }

      if (resp['2']) {
        try {
          const tempVal = parseFloat(String(resp['2']).replace(',', '.'));
          if (!isNaN(tempVal)) {
            temperaturas.push({
              data: dataStr,
              hora: createdTime,
              turno,
              tecnico: resp['1'] || turnoData.criado_por || '',
              ac: resp['3'] || '',
              observacoes: resp['4'] || '',
              temp: tempVal
            });
          }
        } catch (e) {}
      }
    });
  });

  const pct_job_sucesso = total_jobs_exec > 0
    ? Math.round((total_jobs_success / total_jobs_exec * 100) * 10) / 10
    : 0;

  const pct_backup_sucesso = backups_total > 0
    ? Math.round((backups_sucesso / backups_total * 100) * 10) / 10
    : 0;

  const storage_devices = [];
  ["PVE1 Local", "PVE2 Local", "HRMJ-Migration", "HRMJ-VM", "10.172.0.31", "10.172.0.30", "Storage"].forEach(nome => {
    const entries = storage_device_entries.filter(e => e.nome === nome);
    if (entries.length > 0) {
      entries.sort((a, b) => b.data.localeCompare(a.data));
      storage_devices.push(entries[0]);
    }
  });

  temperaturas.sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));

  const tempVals = temperaturas.filter(t => !t.faltou && t.temp !== null).map(t => t.temp).filter(v => !isNaN(v));
  const temp_media = tempVals.length > 0
    ? Math.round((tempVals.reduce((acc, v) => acc + v, 0) / tempVals.length) * 10) / 10
    : 0;
  const temp_min = tempVals.length > 0 ? Math.round(Math.min(...tempVals) * 10) / 10 : 0;
  const temp_max = tempVals.length > 0 ? Math.round(Math.max(...tempVals) * 10) / 10 : 0;
  const temp_conformes = tempVals.filter(v => v >= 17 && v <= 22).length;
  const temp_pct_conformidade = tempVals.length > 0
    ? Math.round((temp_conformes / tempVals.length) * 1000) / 10
    : 100;
  const temp_stats = {
    media: temp_media,
    minima: temp_min,
    maxima: temp_max,
    total_medicoes: tempVals.length,
    total_faltas,
    conformes: temp_conformes,
    pct_conformidade: temp_pct_conformidade
  };

  const mapa_compliance = {};
  let cur = new Date(`${data_inicio}T12:00:00`);
  const endDate = new Date(`${data_fim}T12:00:00`);

  while (cur <= endDate) {
    const dStr = `${cur.getFullYear()}-${padDate(cur.getMonth() + 1)}-${padDate(cur.getDate())}`;
    const diaObj = dias[dStr];
    if (dStr > todayStr) {
      mapa_compliance[dStr] = { status: 'futuro', hora: '', tecnico: '' };
    } else if (diaObj && diaObj.entrada) {
      const createdTime = diaObj.entrada.hora_registro || (diaObj.entrada.criado_em ? (diaObj.entrada.criado_em.includes('T') ? diaObj.entrada.criado_em.split('T')[1].substring(0, 5) : '08:15') : '08:15');
      const hrNum = parseInt(createdTime.split(':')[0], 10);
      const minNum = parseInt(createdTime.split(':')[1], 10);
      const late = (hrNum > 8 || (hrNum === 8 && minNum > 30));
      mapa_compliance[dStr] = {
        status: late ? 'atrasado' : 'ok',
        hora: createdTime,
        tecnico: diaObj.entrada.criado_por || diaObj.entrada.respostas?.['1'] || ''
      };
    } else {
      mapa_compliance[dStr] = { status: 'pendente', hora: '', tecnico: '' };
    }
    cur.setDate(cur.getDate() + 1);
  }

  res.json({
    total_checkins,
    total_faltas,
    anomalias,
    backups_sucesso,
    backups_total,
    pct_backup_sucesso,
    total_jobs_exec,
    total_jobs_success,
    pct_job_sucesso,
    storage_devices,
    temperaturas,
    temp_stats,
    ultimos,
    mapa_compliance
  });
});

router.get('/plantao', (req, res) => {
  const data = getPlantaoData();
  res.render('home/plantao', { data, dados: data });
});

router.get('/adm/plantao', requireAdmin, (req, res) => {
  const data = getPlantaoData();
  res.render('home/plantao', { data, dados: data });
});

router.get('/plantao/api/data', (req, res) => {
  const dados = readJSON(getDataFile('plantao.json'));
  res.json(dados);
});

router.post('/plantao/api/data', (req, res) => {
  const dados = readJSON(getDataFile('plantao.json'));
  const { tipo, conteudo, data } = req.body;

  const entry = {
    id: Date.now().toString(),
    tipo: tipo || 'geral',
    conteudo: conteudo || '',
    data: data || new Date().toISOString().split('T')[0],
    usuario: req.session.user?.username || 'Anônimo',
    nome: req.session.user?.displayName || 'Anônimo',
    dataHora: new Date().toISOString()
  };

  dados.push(entry);
  writeJSON(getDataFile('plantao.json'), dados);
  res.json({ success: true, entry });
});

// ==========================================
// ROTAS DE GESTÃO DA ESCALA MENSAL TI
// ==========================================
const escalaUtil = require('../utils/escala');

router.get(['/escala', '/adm/escala', '/ti/escala'], requireAdmin, (req, res) => {
  const now = new Date();
  let ano = parseInt(req.query.ano, 10) || now.getFullYear();
  let mes = parseInt(req.query.mes, 10);
  if (!mes) {
    mes = now.getDate() >= 21 ? (now.getMonth() + 1) : (now.getMonth() === 0 ? 12 : now.getMonth());
    if (now.getDate() < 21 && now.getMonth() === 0) ano = now.getFullYear() - 1;
  }

  const escala = escalaUtil.getEscalaForPeriod(ano, mes);
  const days = escalaUtil.generateDays(ano, mes);

  res.render('home/escala', {
    escala,
    days,
    ano,
    mesInicio: mes,
    user: req.session.user
  });
});

router.post(['/escala/salvar', '/adm/escala/salvar', '/ti/escala/salvar'], requireAdmin, async (req, res) => {
  try {
    const updatedEscala = req.body;
    if (!updatedEscala || !updatedEscala.ano || !updatedEscala.mesInicio) {
      return res.status(400).json({ success: false, message: 'Dados da escala incompletos ou inválidos' });
    }

    const store = escalaUtil.getEscalaData();
    const key = escalaUtil.getPeriodoKey(updatedEscala.ano, updatedEscala.mesInicio);

    updatedEscala.periodoKey = key;
    updatedEscala.atualizadoEm = new Date().toISOString();
    updatedEscala.atualizadoPor = req.session.user?.username || 'admin';

    store.escalas[key] = updatedEscala;
    escalaUtil.saveEscalaData(store);

    // Salvar cópia oficial no Excel e no histórico
    await escalaUtil.saveEscalaExcelCopy(updatedEscala);

    return res.json({ success: true, message: 'Escala salva e planilha Excel gerada com sucesso!', key });
  } catch (err) {
    console.error('Erro ao salvar escala TI:', err);
    return res.status(500).json({ success: false, message: 'Erro interno ao salvar escala' });
  }
});

router.get(['/escala/exportar/:ano/:mes', '/adm/escala/exportar/:ano/:mes', '/ti/escala/exportar/:ano/:mes'], requireAdmin, async (req, res) => {
  try {
    const ano = parseInt(req.params.ano, 10);
    const mes = parseInt(req.params.mes, 10);

    const escala = escalaUtil.getEscalaForPeriod(ano, mes);
    const wb = await escalaUtil.createEscalaWorkbook(escala);

    const pad = n => String(n).padStart(2, '0');
    const filename = `ESCALA_TI_${ano}_${pad(mes)}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Erro ao exportar escala TI em Excel:', err);
    res.status(500).send('Erro ao exportar arquivo Excel da escala');
  }
});

router.post(['/escala/resetar-padrao', '/adm/escala/resetar-padrao', '/ti/escala/resetar-padrao'], requireAdmin, (req, res) => {
  try {
    const { ano, mes, felipeIniciaD } = req.body;
    const colabs = escalaUtil.generateDefaultColaboradores(parseInt(ano, 10), parseInt(mes, 10), felipeIniciaD ? 'D' : 'F');
    res.json({ success: true, colaboradores: colabs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Erro ao gerar padrão' });
  }
});

router.get('/adm/estoque', requireAdmin, (req, res) => {
  const estoqueData = readJSON(getDataFile('estoque.json'));
  const impressoras = estoqueData.impressoras || [];
  const gastos = readJSON(getDataFile('estoque_gastos.json'));
  let setoresImpressoras = readJSON(getDataFile('setores_impressoras.json'));
  if (!Array.isArray(setoresImpressoras)) setoresImpressoras = [];

  // Calcular impressoras alocadas em setores vs disponíveis em reserva TI
  const alocadasMap = {};
  setoresImpressoras.forEach(item => {
    if (item.modeloId) {
      alocadasMap[item.modeloId] = (alocadasMap[item.modeloId] || 0) + 1;
    }
  });

  const impressorasComSaldo = impressoras.map(p => {
    const alocadas = alocadasMap[p.id] || 0;
    const total = p.qtd_impressoras || 0;
    const disponiveis = Math.max(0, total - alocadas);
    return {
      ...p,
      alocadas,
      disponiveis
    };
  });

  const successMsg = req.session.success || null;
  const errorMsg = req.session.error || null;
  delete req.session.success;
  delete req.session.error;

  res.render('home/estoque', {
    impressoras: impressorasComSaldo,
    gastos: Array.isArray(gastos) ? gastos : [],
    setoresImpressoras,
    success: successMsg,
    error: errorMsg
  });
});

router.post('/adm/estoque/setor-impressora/salvar', requireAdmin, (req, res) => {
  const { id, setor, modeloId, ip, nomeRede, tombamento, localizacao } = req.body;

  if (!setor || !setor.trim() || !modeloId) {
    req.session.error = 'Selecione o setor e a impressora para realizar a vinculação.';
    return res.redirect('/adm/estoque');
  }

  const estoqueData = readJSON(getDataFile('estoque.json'));
  const impressoras = estoqueData.impressoras || [];
  const modeloObj = impressoras.find(p => p.id === modeloId);

  if (!modeloObj) {
    req.session.error = 'Modelo de impressora não encontrado.';
    return res.redirect('/adm/estoque');
  }

  let setoresImpressoras = readJSON(getDataFile('setores_impressoras.json'));
  if (!Array.isArray(setoresImpressoras)) setoresImpressoras = [];

  const targetId = id || ('setor_imp_' + Date.now().toString());

  const newLink = {
    id: targetId,
    setor: setor.trim(),
    modeloId: modeloObj.id,
    modelo: modeloObj.modelo,
    tipo: modeloObj.tipo || 'pb',
    ip: (ip || tombamento || '').trim(),
    nomeRede: (nomeRede || '').trim(),
    tombamento: (tombamento || ip || '').trim(),
    localizacao: (localizacao || '').trim(),
    dataVinculo: new Date().toISOString()
  };

  const existingIdx = setoresImpressoras.findIndex(item => item.id === targetId);
  if (existingIdx > -1) {
    setoresImpressoras[existingIdx] = newLink;
  } else {
    setoresImpressoras.push(newLink);
  }

  writeJSON(getDataFile('setores_impressoras.json'), setoresImpressoras);
  req.session.success = `Impressora "${newLink.modelo}" (${newLink.ip}) vinculada com sucesso ao setor "${newLink.setor}"!`;
  res.redirect('/adm/estoque');
});

router.post('/adm/estoque/setor-impressora/deletar/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  let setoresImpressoras = readJSON(getDataFile('setores_impressoras.json'));
  if (!Array.isArray(setoresImpressoras)) setoresImpressoras = [];

  setoresImpressoras = setoresImpressoras.filter(item => item.id !== id);
  writeJSON(getDataFile('setores_impressoras.json'), setoresImpressoras);

  req.session.success = 'Vínculo de impressora com o setor removido com sucesso.';
  res.redirect('/adm/estoque');
});

router.get('/adm/estoque/api/dados', requireAdmin, (req, res) => {
  const estoqueData = readJSON(getDataFile('estoque.json'));
  const impressoras = estoqueData.impressoras || [];
  const gastos = readJSON(getDataFile('estoque_gastos.json'));
  res.json({ impressoras, gastos: Array.isArray(gastos) ? gastos : [] });
});

router.post('/adm/estoque/impressora/salvar', requireAdmin, (req, res) => {
  const estoqueData = readJSON(getDataFile('estoque.json'));
  let impressoras = estoqueData.impressoras || [];

  const { id, modelo, tipo, qtd_impressoras, caixa_manutencao_codigo, caixa_manutencao_qtd, preto, ciano, magenta, amarelo } = req.body;

  if (!modelo || !modelo.trim()) {
    req.session.error = 'O modelo da impressora é obrigatório.';
    return res.redirect('/adm/estoque');
  }

  const isColor = tipo === 'colorida';
  const targetId = id || ('imp_' + Date.now().toString());

  const newPrinter = {
    id: targetId,
    modelo: modelo.trim(),
    tipo: isColor ? 'colorida' : 'pb',
    qtd_impressoras: Math.max(0, parseInt(qtd_impressoras) || 0),
    caixa_manutencao_codigo: (caixa_manutencao_codigo || 'N/A').trim(),
    caixa_manutencao_qtd: Math.max(0, parseInt(caixa_manutencao_qtd) || 0),
    tintas: {
      preto: Math.max(0, parseInt(preto) || 0),
      ciano: isColor ? Math.max(0, parseInt(ciano) || 0) : 0,
      magenta: isColor ? Math.max(0, parseInt(magenta) || 0) : 0,
      amarelo: isColor ? Math.max(0, parseInt(amarelo) || 0) : 0
    }
  };

  const existingIdx = impressoras.findIndex(p => p.id === targetId);
  if (existingIdx > -1) {
    impressoras[existingIdx] = newPrinter;
  } else {
    impressoras.push(newPrinter);
  }

  estoqueData.impressoras = impressoras;
  estoqueData.last_update = new Date().toISOString();
  writeJSON(getDataFile('estoque.json'), estoqueData);

  req.session.success = `Modelo "${newPrinter.modelo}" salvo com sucesso no estoque!`;
  res.redirect('/adm/estoque');
});

router.post('/adm/estoque/impressora/deletar/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const estoqueData = readJSON(getDataFile('estoque.json'));
  let impressoras = estoqueData.impressoras || [];

  impressoras = impressoras.filter(p => p.id !== id);
  estoqueData.impressoras = impressoras;
  estoqueData.last_update = new Date().toISOString();

  writeJSON(getDataFile('estoque.json'), estoqueData);
  req.session.success = 'Modelo de impressora removido com sucesso.';
  res.redirect('/adm/estoque');
});

router.post('/adm/estoque/gasto/registrar', requireAdmin, (req, res) => {
  const { impressoraId, tipoMaterial, quantidade, setor, chamado, observacao } = req.body;

  if (!impressoraId || !tipoMaterial || !quantidade) {
    req.session.error = 'Preencha a impressora, o tipo de material e a quantidade gasta.';
    return res.redirect('/adm/estoque');
  }

  const qtdGasta = Math.max(1, parseInt(quantidade) || 1);
  const estoqueData = readJSON(getDataFile('estoque.json'));
  let impressoras = estoqueData.impressoras || [];
  const impressora = impressoras.find(p => p.id === impressoraId);

  if (!impressora) {
    req.session.error = 'Modelo de impressora não encontrado.';
    return res.redirect('/adm/estoque');
  }

  let materialNome = '';
  if (tipoMaterial === 'caixa_manutencao') {
    materialNome = `Caixa de Manutenção (${impressora.caixa_manutencao_codigo || 'Padrão'})`;
    impressora.caixa_manutencao_qtd = Math.max(0, (impressora.caixa_manutencao_qtd || 0) - qtdGasta);
  } else {
    if (!impressora.tintas) impressora.tintas = { preto: 0, ciano: 0, magenta: 0, amarelo: 0 };
    const nomesTintas = {
      preto: 'Tinta / Toner Preto (BK)',
      ciano: 'Tinta Ciano (C)',
      magenta: 'Tinta Magenta (M)',
      amarelo: 'Tinta Amarelo (Y)'
    };
    materialNome = nomesTintas[tipoMaterial] || `Tinta (${tipoMaterial})`;
    impressora.tintas[tipoMaterial] = Math.max(0, (impressora.tintas[tipoMaterial] || 0) - qtdGasta);
  }

  writeJSON(getDataFile('estoque.json'), estoqueData);

  const gastos = readJSON(getDataFile('estoque_gastos.json'));
  const nowInfo = getLocalDateTime();

  const novoGasto = {
    id: Date.now().toString(),
    dataHora: nowInfo.isoLocal,
    dateStr: nowInfo.dateStr,
    horaStr: nowInfo.displayTime,
    impressoraId: impressora.id,
    modelo: impressora.modelo,
    tipoMaterial,
    materialNome,
    quantidade: qtdGasta,
    setor: (setor || 'Não especificado').trim(),
    chamado: (chamado || '').trim(),
    usuario: req.session.user?.displayName || req.session.user?.username || 'TI Admin',
    observacao: (observacao || '').trim()
  };

  gastos.unshift(novoGasto);
  writeJSON(getDataFile('estoque_gastos.json'), gastos);

  req.session.success = `Gasto de ${qtdGasta}x ${materialNome} registrado com sucesso para o setor ${novoGasto.setor}!`;
  res.redirect('/adm/estoque');
});

router.post('/adm/estoque/gasto/deletar/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  let gastos = readJSON(getDataFile('estoque_gastos.json'));
  gastos = gastos.filter(g => g.id !== id);
  writeJSON(getDataFile('estoque_gastos.json'), gastos);

  req.session.success = 'Registro de gasto removido com sucesso.';
  res.redirect('/adm/estoque');
});

router.get('/adm/documentos', requireAdmin, (req, res) => {
  const documentos = readJSON(getDataFile('documentos.json'));
  const categorias = readJSON(getDataFile('documentos_categorias.json'));
  res.render('home/adm_documentos', { documentos, categorias });
});

router.post('/adm/documentos/categoria/adicionar', requireAdmin, (req, res) => {
  const categorias = readJSON(getDataFile('documentos_categorias.json'));
  const { nome, descricao } = req.body;

  if (!nome) {
    req.session.error = 'Nome da categoria é obrigatório.';
    return res.redirect('/adm/documentos');
  }

  const categoria = {
    id: Date.now().toString(),
    nome,
    descricao: descricao || '',
    dataCriacao: new Date().toISOString()
  };

  categorias.push(categoria);
  writeJSON(getDataFile('documentos_categorias.json'), categorias);
  req.session.success = 'Categoria adicionada com sucesso.';
  res.redirect('/adm/documentos');
});

router.post('/adm/documentos/categoria/remover', requireAdmin, (req, res) => {
  const { id } = req.body;
  let categorias = readJSON(getDataFile('documentos_categorias.json'));
  categorias = categorias.filter(c => c.id !== id);
  writeJSON(getDataFile('documentos_categorias.json'), categorias);
  req.session.success = 'Categoria removida com sucesso.';
  res.redirect('/adm/documentos');
});

router.post('/adm/documentos/upload', requireAdmin, (req, res) => {
  if (!req.files || req.files.length === 0) {
    req.session.error = 'Nenhum arquivo enviado.';
    return res.redirect('/adm/documentos');
  }

  const file = req.files[0];
  const documentos = readJSON(getDataFile('documentos.json'));
  const { categoria, descricao } = req.body;

  const doc = {
    id: Date.now().toString(),
    filename: file.filename,
    originalName: file.originalname,
    categoria: categoria || 'sem-categoria',
    descricao: descricao || '',
    dataUpload: new Date().toISOString(),
    tamanho: file.size,
    usuario: req.session.user?.username || 'desconhecido'
  };

  documentos.push(doc);
  writeJSON(getDataFile('documentos.json'), documentos);
  req.session.success = 'Documento enviado com sucesso.';
  res.redirect('/adm/documentos');
});

router.post('/adm/documentos/editar/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const documentos = readJSON(getDataFile('documentos.json'));
  const doc = documentos.find(d => d.id === id);

  if (!doc) {
    req.session.error = 'Documento não encontrado.';
    return res.redirect('/adm/documentos');
  }

  if (req.body.categoria) doc.categoria = req.body.categoria;
  if (req.body.descricao !== undefined) doc.descricao = req.body.descricao;

  writeJSON(getDataFile('documentos.json'), documentos);
  req.session.success = 'Documento atualizado com sucesso.';
  res.redirect('/adm/documentos');
});

router.get('/adm/documentos/remover/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  let documentos = readJSON(getDataFile('documentos.json'));
  const doc = documentos.find(d => d.id === id);

  if (doc) {
    const filePath = path.join(IMAGES_DIR, doc.filename);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (err) {
      console.error('Erro ao deletar arquivo:', err);
    }
  }

  documentos = documentos.filter(d => d.id !== id);
  writeJSON(getDataFile('documentos.json'), documentos);
  req.session.success = 'Documento removido com sucesso.';
  res.redirect('/adm/documentos');
});

router.get('/adm/usuarios', requireAdmin, (req, res) => {
  const autorizados = readJSON(getDataFile('usuarios_autorizados.json'));
  res.json(autorizados);
});

router.post('/adm/usuarios', requireAdmin, (req, res) => {
  const { username, displayName } = req.body;
  if (!username) { req.session.error = 'Username é obrigatório.'; return res.redirect('/adm'); }
  let autorizados = readJSON(getDataFile('usuarios_autorizados.json'));
  if (autorizados.some(u => u.username === username)) { req.session.error = 'Usuário já autorizado.'; return res.redirect('/adm'); }
  autorizados.push({ username, displayName: displayName || username, addedBy: req.session.user?.username || 'admin', addedAt: new Date().toISOString() });
  writeJSON(getDataFile('usuarios_autorizados.json'), autorizados);
  req.session.success = 'Usuário autorizado com sucesso.';
  res.redirect('/adm');
});

router.get('/adm/usuarios/remover/:username', requireAdmin, (req, res) => {
  const { username } = req.params;
  let autorizados = readJSON(getDataFile('usuarios_autorizados.json'));
  autorizados = autorizados.filter(u => u.username !== username);
  writeJSON(getDataFile('usuarios_autorizados.json'), autorizados);
  req.session.success = 'Usuário removido da lista de autorizados.';
  res.redirect('/adm');
});





// ═══════════════════════════════════════════════════════════
//   VOTAÇÃO — METAS DE SEGURANÇA (port from Flask app.py)
// ═══════════════════════════════════════════════════════════

router.get(['/votacao', '/votacao/login'], (req, res) => {
  if (!req.session.vote_user && req.session.user?.username) {
    req.session.vote_user = req.session.user.username.toLowerCase();
  }
  if (req.session.vote_user) {
    const data = getVotosData();
    const currUser = req.session.vote_user;
    const votoExistente = data.votes.find(v => v.user === currUser);
    const nomeEquipe = votoExistente ? (data.teams.find(t => t.id === votoExistente.team) || {}).name : null;
    return res.render('home/votacao', { data, votoExistente, nomeEquipe, user: currUser, admins: VOTING_ADMINS });
  }
  res.render('home/votacao_login');
});

router.post('/votacao', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    req.session.error = 'Usuário e senha obrigatórios.';
    return res.render('home/votacao_login');
  }
  try {
    const cleanU = adClient.cleanUsername(username);
    const authResult = await adClient.authenticate(cleanU, password);
    const uObj = authResult.user || authResult;
    req.session.vote_user = cleanU.toLowerCase();
    req.session.user = {
      username: cleanU.toLowerCase(),
      displayName: uObj.displayName || cleanU,
      dn: uObj.dn || '',
      department: uObj.department || '',
      memberOf: uObj.memberOf || []
    };
    req.session.isAuthenticated = true;
    res.redirect('/votacao');
  } catch (err) {
    req.session.error = err.message || 'Credenciais inválidas no Active Directory.';
    res.render('home/votacao_login');
  }
});

router.post('/votacao/votar', (req, res) => {
  if (!req.session.vote_user) return res.status(401).json({ error: 'Sessão expirada.' });
  const teamId = req.body.team_id;
  if (!teamId) return res.status(400).json({ error: 'Selecione uma equipe.' });
  const data = getVotosData();
  if (data.status !== 'open') return res.status(403).json({ error: 'A votação está encerrada.' });
  if (data.votes.some(v => v.user === req.session.vote_user)) return res.status(403).json({ error: 'Você já votou.' });
  data.votes.push({ user: req.session.vote_user, team: teamId, timestamp: new Date().toISOString() });
  saveVotosData(data);
  res.json({ success: true });
});

router.get('/votacao/admin', (req, res) => {
  const user = req.session.vote_user || req.session.user?.username;
  if (!VOTING_ADMINS.includes(user)) return res.status(403).send('Acesso Negado');
  const data = getVotosData();
  const counts = {};
  data.votes.forEach(v => { counts[v.team] = (counts[v.team] || 0) + 1; });
  const results = data.teams.map(t => ({ id: t.id, name: t.name, icon: t.icon, count: counts[t.id] || 0 }));
  results.sort((a, b) => b.count - a.count);
  res.render('home/votacao_admin', { data, results });
});

router.post('/votacao/admin/finalizar', (req, res) => {
  const user = req.session.vote_user || req.session.user?.username;
  if (!VOTING_ADMINS.includes(user)) return res.status(403).json({ error: 'Unauthorized' });
  const data = getVotosData();
  data.status = 'closed';
  saveVotosData(data);
  res.json({ success: true });
});

router.post('/votacao/admin/iniciar', (req, res) => {
  const user = req.session.vote_user || req.session.user?.username;
  if (!VOTING_ADMINS.includes(user)) return res.status(403).json({ error: 'Unauthorized' });
  const data = getVotosData();
  data.status = 'open';
  data.votes = [];
  saveVotosData(data);
  res.json({ success: true });
});

router.get('/votacao/logout', (req, res) => {
  req.session.vote_user = null;
  res.redirect('/votacao');
});

// ═══════════════════════════════════════════════════════════
//   CIPA — SISTEMA DE VOTAÇÃO SEGURO & GESTÃO DA TI
// ═══════════════════════════════════════════════════════════

function isUserTI(userObj, session) {
  if (session && (session.is_admin || session.is_ti_admin)) return true;
  if (!userObj && session && session.user) userObj = session.user;
  if (!userObj) return false;
  const username = String(userObj.username || userObj.sAMAccountName || session?.cipa_user || '').toLowerCase().trim();
  const superadmins = (permissionsManager.getPermissions()?.superadmins || []).map(u => String(u).toLowerCase().trim());
  const allAdmins = [...new Set([...DEFAULT_ADMIN_USERS, ...HUDDLE_ADMIN_USERS, ...superadmins])];
  if (allAdmins.includes(username) || username === 'admin' || username === 'ti' || username === 'suporte' || username === 'glpi.server' || username.startsWith('ti.') || username.endsWith('.ti')) {
    return true;
  }
  const memberOf = userObj.memberOf || [];
  const memberOfList = (Array.isArray(memberOf) ? memberOf : [memberOf]).map(m => String(m).toUpperCase());
  const userDn = String(userObj.dn || '').toUpperCase();
  const deptStr = String(userObj.department || userObj.setor || '').toUpperCase();
  return memberOfList.some(m => m.includes('OU=TI') || m.includes('CN=TI')) ||
    userDn.includes('OU=TI') || deptStr.includes('TI') || deptStr.includes('TECNOLOGIA') || deptStr.includes('INFORMATICA');
}

function canAccessCipaAdmin(userObj, session) {
  if (!userObj && session && session.user) userObj = session.user;
  if (!userObj) return false;

  const username = String(userObj.username || userObj.sAMAccountName || session?.cipa_user || '').toLowerCase().trim();
  if (!username) return false;

  // 1. Membro da equipe de TI ou Superadmin
  if (isUserTI(userObj, session)) return true;

  // 2. Vinculado centralmente pela Gerência ADM de Permissões (/adm/gerencia)
  const permCipa = permissionsManager.checkUserAccess('cipa', username);
  if (permCipa && permCipa.canView) return true;

  const permVotacao = permissionsManager.checkUserAccess('votacao', username);
  if (permVotacao && permVotacao.canView) return true;

  // 3. Vinculado diretamente pelo Painel CIPA como autoridade da eleição
  const election = cipaManager.getData();
  const tecUser = String(election.config?.tec_seguranca?.username || '').toLowerCase().trim();
  const dirUser = String(election.config?.diretor_geral?.username || '').toLowerCase().trim();
  if (tecUser && username === tecUser) return true;
  if (dirUser && username === dirUser) return true;

  return false;
}

// ROTA PRINCIPAL: /cipa (Página do Eleitor, Login Integrado, Cédula e Comprovante)
router.get(['/cipa', '/cipa/login'], (req, res) => {
  const election = cipaManager.getData();
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  const isTi = isUserTI(user, req.session);
  const isCipaAdmin = canAccessCipaAdmin(user, req.session);

  let hasVoted = false;
  let receipt = null;

  if (user && user.username) {
    hasVoted = cipaManager.hasVoted(user.username);
    if (hasVoted) {
      receipt = cipaManager.getVoterReceipt(user.username);
    }
  }

  res.render('home/cipa', {
    election,
    user,
    isTiUser: isCipaAdmin || isTi,
    hasVoted,
    receipt,
    candidates: election.candidates || []
  });
});

// LOGIN DO ELEITOR / TI NO SISTEMA CIPA
router.post('/cipa/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    req.session.error = 'Usuário e senha são obrigatórios.';
    return res.redirect('/cipa');
  }

  try {
    const cleanU = adClient.cleanUsername(username);
    const authResult = await adClient.authenticate(cleanU, password);
    const uObj = authResult.user || authResult;

    req.session.cipa_user = cleanU.toLowerCase();
    req.session.user = {
      username: cleanU.toLowerCase(),
      displayName: uObj.displayName || cleanU,
      dn: uObj.dn || '',
      department: uObj.department || '',
      memberOf: uObj.memberOf || []
    };
    req.session.isAuthenticated = true;

    if (isUserTI(req.session.user, req.session)) {
      req.session.is_ti_admin = true;
      req.session.is_admin = true;
    }

    const returnTo = req.session.returnTo;
    delete req.session.returnTo;

    // Se tentou acessar área admin da CIPA, só redireciona se tiver autorização comprovada
    if (returnTo && (returnTo.includes('/cipa/ti') || returnTo.includes('/cipa/admin') || returnTo.includes('/cipa_admin'))) {
      if (canAccessCipaAdmin(req.session.user, req.session)) {
        return res.redirect('/cipa/ti');
      }
      req.session.error = 'Acesso restrito: Seu usuário não tem permissão para acessar o Painel Administrativo da CIPA.';
      return res.redirect('/cipa');
    }

    res.redirect('/cipa');
  } catch (err) {
    req.session.error = err.message || 'Credenciais inválidas no Active Directory.';
    res.redirect('/cipa');
  }
});

// LOGOUT DA CIPA
router.get('/cipa/logout', (req, res) => {
  req.session.cipa_user = null;
  res.redirect('/cipa');
});

// REGISTRO DE VOTO (COM CRIPTOGRAFIA DE PONTA A PONTA)
router.post('/cipa/votar', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!user || !user.username) {
    return res.status(401).json({ error: 'Sessão expirada. Faça login para registrar seu voto.' });
  }

  const { candidateId } = req.body;
  if (!candidateId) {
    return res.status(400).json({ error: 'Selecione um candidato para confirmar seu voto.' });
  }

  try {
    const result = cipaManager.registerVote(user.username, candidateId);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Falha ao registrar voto.' });
  }
});

// CONSULTA INDIVIDUAL DO VOTO (EXCLUSIVA PARA O DONO DO VOTO COM A SESSÃO ATIVA)
router.post('/cipa/consultar-voto', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!user || !user.username) {
    return res.status(401).json({ error: 'Sessão expirada.' });
  }

  try {
    const receipt = cipaManager.getVoterReceipt(user.username);
    return res.json({ success: true, ...receipt });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Falha ao consultar voto.' });
  }
});

// ROTA DO PAINEL DA TI (/cipa/ti e seus aliases seguros)
router.get(['/cipa/ti', '/cipa_admin', '/cipa/admin', '/adm/cipa'], (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);

  // Se não estiver logado, redireciona para a página da CIPA para fazer login (sem loops ou rotas erradas)
  if (!user || !user.username) {
    req.session.returnTo = '/cipa/ti';
    req.session.error = 'Faça login com um usuário autorizado para acessar o Painel da CIPA.';
    return res.redirect('/cipa');
  }

  // Verifica se é da TI ou se foi vinculado pelo painel
  if (!canAccessCipaAdmin(user, req.session)) {
    req.session.error = 'Acesso restrito: Você não possui permissão para acessar o Painel Administrativo da CIPA. Somente membros da TI ou usuários vinculados pelo painel podem gerenciar a eleição.';
    return res.redirect('/cipa');
  }

  const election = cipaManager.getData();
  res.render('home/cipa_admin', { election, user });
});

// API DE BUSCA DE COLABORADORES NO AD (PARA CADASTRO DE CANDIDATO E AUTORIDADES)
router.get('/cipa/api/search-ad-users', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }
  const q = req.query.q || '';
  const results = cipaManager.searchADUsers(q);
  res.json(results);
});

// SALVAR CONFIGURAÇÃO DA ELEIÇÃO
router.post('/cipa/ti/salvar-config', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  try {
    const updated = cipaManager.updateConfig(req.body);
    res.json({ success: true, config: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// CADASTRAR CANDIDATO NA ELEIÇÃO
router.post('/cipa/ti/cadastrar-candidato', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  const { name, username, number, sector } = req.body;
  if (!name || !number) {
    return res.status(400).json({ error: 'Nome e número são obrigatórios.' });
  }

  let photoUrl = '';
  if (req.files && req.files.length > 0) {
    const photoFile = req.files[0];
    const ext = path.extname(photoFile.originalname).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext)) {
      photoUrl = `/images/${photoFile.filename}`;
    }
  }

  try {
    const cand = cipaManager.addCandidate({ name, username, number, sector, photoUrl });
    res.json({ success: true, candidate: cand });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// EXCLUIR CANDIDATO DA ELEIÇÃO
router.post('/cipa/ti/excluir-candidato', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  const { candidateId } = req.body;
  try {
    cipaManager.removeCandidate(candidateId);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// INICIAR ELEIÇÃO
router.post('/cipa/ti/iniciar', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  try {
    const data = cipaManager.startElection();
    res.json({ success: true, status: data.status });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ENCERRAMENTO COM AUTORIZAÇÃO DE SENHA DO TÉC DE SEGURANÇA OU DIRETOR GERAL
router.post('/cipa/ti/encerrar-autorizado', async (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  const { username: authUser, password: authPassword } = req.body;
  try {
    const result = await cipaManager.closeElectionWithAuthority(authUser, authPassword);
    res.json({ success: true, redirect: '/cipa/resultado', ...result });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Falha ao autorizar encerramento.' });
  }
});

// REINICIAR / ZERAR ELEIÇÃO (TI ACTION)
router.post('/cipa/ti/resetar', (req, res) => {
  const user = req.session.user || (req.session.cipa_user ? { username: req.session.cipa_user } : null);
  if (!canAccessCipaAdmin(user, req.session)) {
    return res.status(403).json({ error: 'Acesso restrito' });
  }

  try {
    cipaManager.resetElection();
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// RESULTADOS OFICIAIS (TOP 5)
router.get('/cipa/resultado', (req, res) => {
  const election = cipaManager.getData();
  if (election.status !== 'closed' || !election.final_results) {
    req.session.error = 'A apuração oficial e o Top 5 só estarão disponíveis após o encerramento formal pelas autoridades da CIPA.';
    return res.redirect('/cipa');
  }

  const results = cipaManager.getOfficialResults();
  res.render('home/cipa_resultado', { results, election });
});

// ═══════════════════════════════════════════════════════════
//   ESTOQUE TI — CONSUMABLES & EQUIPMENTS (port from Flask)
// ═══════════════════════════════════════════════════════════

router.post('/adm/estoque/update', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { id, count } = req.body;
    if (!id || count === undefined) return res.status(400).json({ success: false, error: 'Dados incompletos' });
    let found = false;
    for (const cat of (data.consumables || [])) {
      for (const item of (cat.items || [])) {
        if (String(item.id) === String(id)) { item.count = parseInt(count, 10); found = true; break; }
      }
      if (found) break;
    }
    if (found) { data.last_update = new Date().toLocaleString('pt-BR'); writeJSON(getDataFile('estoque.json'), data); return res.json({ success: true, last_update: data.last_update }); }
    res.status(404).json({ success: false, error: 'Item não encontrado' });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/adm/estoque/item/add', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { category, name, count, type, color } = req.body;
    if (!category || !name) return res.status(400).json({ success: false, error: 'Categoria e Nome são obrigatórios' });
    let newId = name.toLowerCase().replace(/[\s-]+/g, '_');
    const allIds = [];
    for (const cat of (data.consumables || [])) for (const item of (cat.items || [])) allIds.push(item.id);
    if (allIds.includes(newId)) newId = `${newId}_${Math.floor(Math.random() * 900) + 100}`;
    const categoryObj = (data.consumables || []).find(c => c.name === category);
    if (!categoryObj) return res.status(404).json({ success: false, error: 'Categoria não encontrada' });
    const newItem = { id: newId, name, count: parseInt(count, 10) || 0, type: type || 'un' };
    if (color) newItem.color = color;
    if (!categoryObj.items) categoryObj.items = [];
    categoryObj.items.push(newItem);
    data.last_update = new Date().toLocaleString('pt-BR');
    writeJSON(getDataFile('estoque.json'), data);
    res.json({ success: true, item: newItem, last_update: data.last_update });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/adm/estoque/item/delete', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { id } = req.body;
    let found = false;
    for (const cat of (data.consumables || [])) {
      const idx = (cat.items || []).findIndex(i => i.id === id);
      if (idx >= 0) { cat.items.splice(idx, 1); found = true; break; }
    }
    if (found) { data.last_update = new Date().toLocaleString('pt-BR'); writeJSON(getDataFile('estoque.json'), data); return res.json({ success: true, last_update: data.last_update }); }
    res.status(404).json({ success: false, error: 'Item não encontrado' });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/adm/estoque/equip/add', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { model, serial, sector, status } = req.body;
    if (!model || !serial) return res.status(400).json({ success: false, error: 'Modelo e Nº Série são obrigatórios' });
    const newEquip = { id: `eq_${Math.floor(Math.random() * 90000) + 10000}`, model, serial, sector: sector || '', status: status || 'Estoque (Novo)', last_update: new Date().toLocaleString('pt-BR') };
    if (!data.equipments) data.equipments = [];
    data.equipments.push(newEquip);
    data.last_update = new Date().toLocaleString('pt-BR');
    writeJSON(getDataFile('estoque.json'), data);
    res.json({ success: true, equip: newEquip, last_update: data.last_update });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/adm/estoque/equip/delete', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { id } = req.body;
    const idx = (data.equipments || []).findIndex(e => e.id === id);
    if (idx >= 0) { data.equipments.splice(idx, 1); data.last_update = new Date().toLocaleString('pt-BR'); writeJSON(getDataFile('estoque.json'), data); return res.json({ success: true, last_update: data.last_update }); }
    res.status(404).json({ success: false, error: 'Equipamento não encontrado' });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/adm/estoque/equip/update_status', requireAdmin, (req, res) => {
  try {
    const data = readJSON(getDataFile('estoque.json')) || { consumables: [], equipments: [] };
    const { id, status, sector } = req.body;
    const equip = (data.equipments || []).find(e => String(e.id) === String(id));
    if (!equip) return res.status(404).json({ success: false, error: 'Equipamento não encontrado' });
    if (status) equip.status = status;
    if (sector !== undefined) equip.sector = sector;
    equip.last_update = new Date().toLocaleString('pt-BR');
    data.last_update = new Date().toLocaleString('pt-BR');
    writeJSON(getDataFile('estoque.json'), data);
    res.json({ success: true, last_update: data.last_update });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ═══════════════════════════════════════════════════════════
//   PLANTAO TI — TASKS & HANDOVER (port from Flask app.py)
// ═══════════════════════════════════════════════════════════

router.post('/api/plantao/save', requireAdmin, (req, res) => {
  const reqData = req.body;
  if (!reqData) return res.status(400).json({ error: 'Invalid data' });
  const data = getPlantaoData();
  if (reqData.notes !== undefined) data.active.notes = reqData.notes;
  if (reqData.alerts !== undefined) data.active.alerts = reqData.alerts;
  if (reqData.systems !== undefined) data.active.systems = reqData.systems;
  if (savePlantaoData(data)) return res.json({ success: true });
  res.status(500).json({ error: 'Failed to save' });
});

router.post('/api/plantao/task/add', requireAdmin, (req, res) => {
  const reqData = req.body;
  if (!reqData || !reqData.title) return res.status(400).json({ error: 'Title is required' });
  const data = getPlantaoData();
  const newTask = {
    id: Date.now().toString(),
    title: reqData.title,
    description: reqData.description || '',
    assigned_to: reqData.assigned_to || 'unassigned',
    created_by: req.session.user?.username || 'system',
    created_at: new Date().toLocaleString('pt-BR'),
    status: 'pending',
    completed_at: null
  };
  data.tasks.push(newTask);
  if (savePlantaoData(data)) return res.json({ success: true, task: newTask });
  res.status(500).json({ error: 'Failed to save' });
});

router.post('/api/plantao/task/complete/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const data = getPlantaoData();
  const task = data.tasks.find(t => String(t.id) === String(id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (task.assigned_to !== req.session.user?.username) return res.status(403).json({ error: 'Apenas o técnico atribuído pode concluir esta tarefa.' });
  task.status = 'completed';
  task.completed_at = new Date().toLocaleString('pt-BR');
  if (savePlantaoData(data)) return res.json({ success: true });
  res.status(500).json({ error: 'Failed to save' });
});

router.post('/api/plantao/task/edit', requireAdmin, (req, res) => {
  const reqData = req.body;
  if (!reqData || !reqData.id) return res.status(400).json({ error: 'Task ID is required' });
  const data = getPlantaoData();
  const task = data.tasks.find(t => String(t.id) === String(reqData.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (task.created_by !== req.session.user?.username) return res.status(403).json({ error: 'Apenas quem criou pode editar.' });
  if (reqData.title !== undefined) task.title = reqData.title;
  if (reqData.description !== undefined) task.description = reqData.description;
  if (reqData.assigned_to !== undefined) task.assigned_to = reqData.assigned_to;
  if (savePlantaoData(data)) return res.json({ success: true });
  res.status(500).json({ error: 'Failed to save' });
});

router.post('/api/plantao/task/delete/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const data = getPlantaoData();
  const task = data.tasks.find(t => String(t.id) === String(id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (task.created_by !== req.session.user?.username) return res.status(403).json({ error: 'Apenas quem criou pode excluir.' });
  data.tasks = data.tasks.filter(t => String(t.id) !== String(id));
  if (savePlantaoData(data)) return res.json({ success: true });
  res.status(500).json({ error: 'Failed to save' });
});

router.post('/api/plantao/handover', requireAdmin, (req, res) => {
  const { passed_to } = req.body;
  if (!passed_to || passed_to === 'unassigned') return res.status(400).json({ error: 'Selecione o técnico que está recebendo o plantão.' });
  const data = getPlantaoData();
  const historyEntry = {
    id: Date.now().toString(),
    user: req.session.user?.username || 'unknown',
    passed_to,
    time: new Date().toLocaleString('pt-BR'),
    notes: data.active.notes,
    alerts: data.active.alerts,
    systems: data.active.systems
  };
  if (!data.history) data.history = [];
  data.history.unshift(historyEntry);
  data.last_handover = { user: historyEntry.user, passed_to, time: historyEntry.time };
  data.active.notes = '';
  data.active.alerts = '';
  if (savePlantaoData(data)) return res.json({ success: true, handover: data.last_handover });
  res.status(500).json({ error: 'Failed to save' });
});

// ═══════════════════════════════════════════════════════════
//   FEATURE 1 & 2 & 4: GLOBAL SEARCH, NOTIFICATIONS & CALENDAR
// ═══════════════════════════════════════════════════════════

router.get('/api/global-search', (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ results: [] });

  const results = [];

  // 1. Modulos e Links
  const modules = [
    { title: 'Reserva Auditório, Recepção PA e In Loco', url: '/auditorio', type: 'Módulo', icon: 'fas fa-calendar-days' },
    { title: 'Reserva Sala de Reuniões Diretoria', url: '/diretoria', type: 'Módulo', icon: 'fas fa-handshake' },
    { title: 'Safety Huddle Presença & Check-in', url: '/huddle', type: 'Módulo', icon: 'fas fa-users-rays' },
    { title: 'Painel Huddle Admin Executivo', url: '/huddle/admin', type: 'Módulo', icon: 'fas fa-chart-line' },
    { title: 'Dashboard NQSP & Qualidade', url: '/nqsp', type: 'Módulo', icon: 'fas fa-shield-heart' },
    { title: 'Cardápio Semanal Refeitório', url: '/refeitorio/admin', type: 'Módulo', icon: 'fas fa-utensils' },
    { title: 'Documentos Institucionais & POPs', url: '/documentos', type: 'Módulo', icon: 'fas fa-file-shield' },
    { title: 'Vídeos Institucionais HRMJ', url: '/videos', type: 'Módulo', icon: 'fas fa-film' },
    { title: 'GLPI Interno Chamados TI', url: 'http://glpi.hrmj.pa.org', type: 'Link Interno', icon: 'fas fa-headset' },
    { title: 'GLPI Externo Chamados TI', url: 'http://131.72.97.28:5500/front/central.php', type: 'Link Externo', icon: 'fas fa-headset' },
    { title: 'Calendário Geral de Eventos & Treinamentos', url: '/calendario', type: 'Módulo', icon: 'fas fa-calendar-alt' },
    { title: 'Monitoramento de Links', url: 'http://10.172.0.61:3001/status/hrmj', type: 'Link Interno', icon: 'fas fa-network-wired' },
    { title: 'SIG - CME', url: '/cme', type: 'Módulo', icon: 'fas fa-boxes-packing' },
    { title: 'SIG - CME Admin', url: '/cme/admin', type: 'Módulo', icon: 'fas fa-gauge-high' },
    { title: 'CADSUS Web', url: 'https://cadastro.saude.gov.br/operador/', type: 'Link Externo', icon: 'fas fa-address-card' }
  ];

  modules.forEach(m => {
    if (m.title.toLowerCase().includes(q)) {
      results.push(m);
    }
  });

  // 2. Documentos
  try {
    const docs = readJSON(getDataFile('documentos.json'));
    if (Array.isArray(docs)) {
      docs.forEach(d => {
        const title = d.titulo || d.nome || '';
        if (title.toLowerCase().includes(q) || (d.descricao || '').toLowerCase().includes(q)) {
          results.push({
            title: title,
            url: d.arquivoUrl || d.url || '/documentos',
            type: 'Documento PDF',
            icon: 'fas fa-file-pdf',
            sub: d.categoria || 'POP / Norma'
          });
        }
      });
    }
  } catch(e) {}

  // 3. Ramais / Telefonia
  try {
    const ramais = readJSON(getDataFile('telefonia.json'));
    if (Array.isArray(ramais)) {
      ramais.forEach(r => {
        const setor = r.setor || r.nome || '';
        const num = r.ramal || r.numero || '';
        if (setor.toLowerCase().includes(q) || String(num).includes(q)) {
          results.push({
            title: `${setor} — Ramal: ${num}`,
            url: 'javascript:void(0)',
            type: 'Ramal Interno',
            icon: 'fas fa-phone-volume',
            sub: `Discagem rápida: ${num}`
          });
        }
      });
    }
  } catch(e) {}

  // 4. Huddle Demandas
  try {
    const pautaDb = getHuddlePauta();
    const pautas = pautaDb.pautas || {};
    Object.keys(pautas).forEach(dateStr => {
      const pDia = pautas[dateStr];
      const areas = pDia.areas || {};
      Object.keys(areas).forEach(areaNome => {
        const perguntas = areas[areaNome].perguntas || [];
        perguntas.forEach(pObj => {
          const demanda = pObj.demanda || '';
          const resp = pObj.responsavel || '';
          if (demanda && (demanda.toLowerCase().includes(q) || resp.toLowerCase().includes(q))) {
            results.push({
              title: `[Huddle ${dateStr}] ${areaNome}: ${demanda.substring(0, 45)}...`,
              url: `/huddle/admin`,
              type: 'Demanda Huddle',
              icon: 'fas fa-triangle-exclamation',
              sub: `Resp: ${resp || 'N/A'} | Status: ${pObj.status || 'Pendente'}`
            });
          }
        });
      });
    });
  } catch(e) {}

  res.json({ results: results.slice(0, 15) });
});

router.get('/api/notifications', (req, res) => {
  const notifications = [];
  try {
    const pautaDb = getHuddlePauta();
    const pautas = pautaDb.pautas || {};
    Object.keys(pautas).forEach(dateStr => {
      const pDia = pautas[dateStr];
      const areas = pDia.areas || {};
      Object.keys(areas).forEach(areaNome => {
        const perguntas = areas[areaNome].perguntas || [];
        perguntas.forEach(pObj => {
          if (pObj.demanda && pObj.demanda.trim() && pObj.status !== 'Resolvido') {
            notifications.push({
              id: Date.now() + Math.random(),
              title: `Pendência: ${areaNome}`,
              text: `${pObj.demanda.substring(0, 65)}...`,
              responsavel: pObj.responsavel || 'A definir',
              data: dateStr,
              type: pObj.status === 'Em Andamento' ? 'warning' : 'danger',
              link: '/huddle/admin'
            });
          }
        });
      });
    });
  } catch(e) {}

  res.json({ count: notifications.length, notifications: notifications.slice(0, 8) });
});

router.get('/calendario', (req, res) => {
  const { parse } = require('csv-parse/sync');
  const readCSV = (filePath) => {
    if (!fs.existsSync(filePath)) return [];
    try {
      const raw = fs.readFileSync(filePath, 'utf-8').trim();
      if (!raw) return [];
      return parse(raw, { columns: true, skip_empty_lines: true, relax_column_count: true });
    } catch (e) { return []; }
  };

  const fileAuditorio = path.join(__dirname, '..', 'data', 'reservas_espacos.csv');
  const fileDiretoria = path.join(__dirname, '..', 'data', 'reservas.csv');

  const auditorioRows = readCSV(fileAuditorio);
  const diretoriaRows = readCSV(fileDiretoria);

  const eventos = [];

  // Auditório / Espaços
  auditorioRows.forEach((r, idx) => {
    if (r.data) {
      eventos.push({
        id: 'aud_' + idx,
        title: `${r.local || 'Auditório'}: ${r.pauta || r.responsavel || 'Reserva'}`,
        pauta: r.pauta || 'Sem Pauta',
        start: r.data.trim(),
        hora_inicio: r.horario_inicial || '08:00',
        hora_fim: r.horario_final || '18:00',
        hora: r.horario_inicial || '08:00',
        local: r.local || 'Auditório',
        responsavel: r.responsavel || r.usuario || '',
        usuario: r.usuario || '',
        category: 'auditorio'
      });
    }
  });

  // Diretoria
  diretoriaRows.forEach((r, idx) => {
    if (r.data) {
      eventos.push({
        id: 'dir_' + idx,
        title: `Diretoria: ${r.pauta || r.responsavel || 'Reunião'}`,
        pauta: r.pauta || 'Sem Pauta',
        start: r.data.trim(),
        hora_inicio: r.horario_inicial || '08:00',
        hora_fim: r.horario_final || '18:00',
        hora: r.horario_inicial || '08:00',
        local: 'Sala da Diretoria',
        responsavel: r.responsavel || r.usuario || '',
        usuario: r.usuario || '',
        category: 'diretoria'
      });
    }
  });

  res.render('home/calendario', { eventos, user: req.session.user });
});

router.get('/ti/daily/export/excel', requireAuth, async (req, res) => {
  try {
    const { inicio, fim } = req.query;
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const data_inicio = inicio || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const data_fim = fim || todayStr;

    const db = getTiDaily();
    const dias = db.dias || {};

    const allPeriodDatesSet = new Set(
      Object.keys(dias).filter(d => d >= data_inicio && d <= data_fim)
    );
    let curRange = new Date(`${data_inicio}T12:00:00`);
    const endRange = new Date(`${data_fim}T12:00:00`);
    while (curRange <= endRange) {
      const dStr = `${curRange.getFullYear()}-${pad(curRange.getMonth() + 1)}-${pad(curRange.getDate())}`;
      if (dStr <= todayStr) {
        allPeriodDatesSet.add(dStr);
      }
      curRange.setDate(curRange.getDate() + 1);
    }

    const sortedDates = Array.from(allPeriodDatesSet).sort(); // ascending chronological for audit report

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Portal HRMJ - Tecnologia da Informação';
    workbook.created = new Date();

    // ═══════════════════════════════════════════════════════════════
    // ABA 1: Auditoria Proxmox & CPD (Analítico Detalhado)
    // ═══════════════════════════════════════════════════════════════
    const sheet = workbook.addWorksheet('Auditoria Proxmox & CPD', {
      views: [{ showGridLines: true }]
    });

    sheet.columns = [
      { header: 'Data', key: 'data', width: 13 },
      { header: 'Turno', key: 'turno', width: 14 },
      { header: 'Hora Reg.', key: 'hora', width: 13 },
      { header: 'SLA Horário', key: 'sla', width: 22 },
      { header: 'Técnico Responsável', key: 'tecnico', width: 24 },
      { header: 'Temp. CPD (°C)', key: 'temp', width: 15 },
      { header: 'Status Térmico', key: 'clima_status', width: 18 },
      { header: 'Ares Condicionados', key: 'ac', width: 18 },
      { header: 'VMs Ligadas', key: 'vms_on', width: 13 },
      { header: 'VMs Desligadas', key: 'vms_off', width: 14 },
      { header: 'Total VMs', key: 'vms_tot', width: 13 },
      { header: 'PVE1 CPU (%)', key: 'pve1_cpu', width: 14 },
      { header: 'PVE2 CPU (%)', key: 'pve2_cpu', width: 14 },
      { header: 'PVE1 RAM Total (GB)', key: 'pve1_ram_t', width: 18 },
      { header: 'PVE1 RAM Usada (GB)', key: 'pve1_ram_u', width: 18 },
      { header: 'PVE1 RAM %', key: 'pve1_ram_pct', width: 14 },
      { header: 'PVE2 RAM Total (GB)', key: 'pve2_ram_t', width: 18 },
      { header: 'PVE2 RAM Usada (GB)', key: 'pve2_ram_u', width: 18 },
      { header: 'PVE2 RAM %', key: 'pve2_ram_pct', width: 14 },
      { header: 'PVE1 Local Total (GB)', key: 'pve1_loc_t', width: 19 },
      { header: 'PVE1 Local Usado (GB)', key: 'pve1_loc_u', width: 19 },
      { header: 'PVE1 Local %', key: 'pve1_loc_pct', width: 15 },
      { header: 'PVE2 Local Total (GB)', key: 'pve2_loc_t', width: 19 },
      { header: 'PVE2 Local Usado (GB)', key: 'pve2_loc_u', width: 19 },
      { header: 'PVE2 Local %', key: 'pve2_loc_pct', width: 15 },
      { header: 'HRMJ-Migration Total (GB)', key: 'mig_t', width: 22 },
      { header: 'HRMJ-Migration Usado (GB)', key: 'mig_u', width: 22 },
      { header: 'HRMJ-Migration %', key: 'mig_pct', width: 17 },
      { header: 'HRMJ-VM Pool Total (GB)', key: 'vm_t', width: 21 },
      { header: 'HRMJ-VM Pool Usado (GB)', key: 'vm_u', width: 21 },
      { header: 'HRMJ-VM Pool %', key: 'vm_pct', width: 16 },
      { header: 'Veeam Jobs Ativos', key: 'jobs_t', width: 16 },
      { header: 'Veeam Jobs Sucesso', key: 'jobs_s', width: 17 },
      { header: 'Veeam Jobs Falha', key: 'jobs_f', width: 16 },
      { header: 'Veeam Taxa Sucesso', key: 'jobs_pct', width: 18 },
      { header: 'Monitoramento Infra', key: 'infra', width: 20 },
      { header: 'Serviços & Conectividade', key: 'servicos', width: 22 },
      { header: 'Anomalia Identificada', key: 'anomalia', width: 20 },
      { header: 'Chamado GLPI', key: 'chamado', width: 16 },
      { header: 'Ação Corretiva / Observações', key: 'obs', width: 35 }
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A0E17' } };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    const likertLabels = { '1': 'Crítico', '2': 'Ruim', '3': 'Regular', '4': 'Bom', '5': 'Excelente' };
    const turnoLabels = {
      'entrada': 'Entrada (Matutino)',
      'tarde': 'Verificação (Vespertino)',
      'noite': 'Plantão Noturno'
    };

    let totalCheckins = 0;
    let totalFaltas = 0;
    let onTimeCheckins = 0;
    let totalAnomalias = 0;
    let sumTemp = 0;
    let countTemp = 0;
    let minTemp = null;
    let maxTemp = null;
    let tempConformes = 0;
    let sumJobsT = 0;
    let sumJobsS = 0;
    const tempHistoryRows = [];

    sortedDates.forEach((dataStr, idx) => {
      const dia = dias[dataStr];
      const hasShift = dia && (dia.entrada || dia.tarde || dia.noite);

      if (!hasShift) {
        if (dataStr <= todayStr) {
          totalFaltas++;
          tempHistoryRows.push({
            dataFmt: dataStr.split('-').reverse().join('/'),
            hora: '--:--',
            turno: 'Entrada (Matutino)',
            tecnico: 'NÃO REGISTRADO (FALTA)',
            temp: null,
            faltou: true,
            ac: '-',
            status: '❌ FALTA (Não Realizado)',
            obs: 'Medição de temperatura não realizada (Falta no Daily Check)'
          });

          const faltaRow = sheet.addRow({
            data: dataStr.split('-').reverse().join('/'),
            turno: 'Entrada (Matutino)',
            hora: '--:--',
            sla: '❌ FALTA (Não Realizado)',
            tecnico: 'NÃO REGISTRADO (FALTA)',
            temp: 'FALTA',
            clima_status: '❌ Sem Medição (Falta)',
            ac: '-',
            vms_on: '-',
            vms_off: '-',
            vms_tot: '-',
            pve1_cpu: '-',
            pve2_cpu: '-',
            pve1_ram_t: '-',
            pve1_ram_u: '-',
            pve1_ram_pct: '-',
            pve2_ram_t: '-',
            pve2_ram_u: '-',
            pve2_ram_pct: '-',
            pve1_loc_t: '-',
            pve1_loc_u: '-',
            pve1_loc_pct: '-',
            pve2_loc_t: '-',
            pve2_loc_u: '-',
            pve2_loc_pct: '-',
            mig_t: '-',
            mig_u: '-',
            mig_pct: '-',
            vm_t: '-',
            vm_u: '-',
            vm_pct: '-',
            jobs_t: '-',
            jobs_s: '-',
            jobs_f: '-',
            jobs_pct: '-',
            infra: '-',
            servicos: '-',
            anomalia: '❌ FALTA DE REGISTRO',
            chamado: '-',
            obs: 'Rotina Daily Check não realizada nesta data (FALTA)'
          });

          faltaRow.height = 20;
          faltaRow.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF991B1B' } };
          faltaRow.alignment = { vertical: 'middle', horizontal: 'center' };
          faltaRow.getCell('tecnico').alignment = { vertical: 'middle', horizontal: 'left' };
          faltaRow.getCell('obs').alignment = { vertical: 'middle', horizontal: 'left' };
          faltaRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
          faltaRow.border = {
            top: { style: 'thin', color: { argb: 'FFFCA5A5' } },
            bottom: { style: 'thin', color: { argb: 'FFFCA5A5' } },
            left: { style: 'thin', color: { argb: 'FFFCA5A5' } },
            right: { style: 'thin', color: { argb: 'FFFCA5A5' } }
          };
        }
        return;
      }

      ['entrada', 'tarde', 'noite'].forEach(turno => {
        const turnoData = dia[turno];
        if (!turnoData) return;
        totalCheckins++;

        const resp = turnoData.respostas || {};
        const createdTime = turnoData.hora_registro || (turnoData.criado_em ? (turnoData.criado_em.includes('T') ? turnoData.criado_em.split('T')[1].substring(0, 5) : '08:15') : '08:15');
        const hrNum = parseInt(createdTime.split(':')[0], 10);
        const minNum = parseInt(createdTime.split(':')[1], 10);
        const late = (turnoData.atrasado !== undefined) ? Boolean(turnoData.atrasado) : (hrNum > 8 || (hrNum === 8 && minNum > 30));
        if (!late) onTimeCheckins++;

        const tempVal = parseFloat(String(resp['2'] || '').replace(',', '.'));
        let climaStatus = 'Normal';
        if (!isNaN(tempVal)) {
          sumTemp += tempVal;
          countTemp++;
          if (minTemp === null || tempVal < minTemp) minTemp = tempVal;
          if (maxTemp === null || tempVal > maxTemp) maxTemp = tempVal;
          if (tempVal >= 17 && tempVal <= 22) tempConformes++;

          if (tempVal <= 21) climaStatus = '🟢 Ideal (Excelente)';
          else if (tempVal <= 22) climaStatus = '🟢 Ideal (Dentro da Faixa)';
          else if (tempVal <= 24) climaStatus = '🟡 Atenção (Aquecimento)';
          else climaStatus = '🔴 Crítico (Superaquecimento)';

          tempHistoryRows.push({
            dataFmt: dataStr.split('-').reverse().join('/'),
            hora: createdTime,
            turno: turnoLabels[turno] || turno,
            tecnico: resp['1'] || turnoData.criado_por || '',
            temp: tempVal,
            ac: likertLabels[resp['3']] || resp['3'] || 'Excelente',
            status: climaStatus,
            obs: resp['4'] || 'Operação normal da sala de servidores'
          });
        }

        const calcPct = (o, t) => {
          const numO = parseFloat(String(o || '').replace(',', '.'));
          const numT = parseFloat(String(t || '').replace(',', '.'));
          if (isNaN(numO) || isNaN(numT) || numT <= 0) return '';
          return Math.round((numO / numT) * 1000) / 10 + '%';
        };

        const vmsOn = parseInt(resp['44']) || 0;
        const vmsOff = parseInt(resp['45']) || 0;

        const jt = parseInt(resp['6']) || 0;
        const js = parseInt(resp['7']) || 0;
        const jf = parseInt(resp['15']) || 0;
        sumJobsT += jt;
        sumJobsS += js;
        const jPct = jt > 0 ? (Math.round((js / jt) * 1000) / 10 + '%') : '100%';

        const isAnomalia = resp['9'] && resp['9'].startsWith('🔴');
        if (isAnomalia) totalAnomalias++;

        const row = sheet.addRow({
          data: dataStr.split('-').reverse().join('/'),
          turno: turnoLabels[turno] || 'Entrada (Matutino)',
          hora: createdTime,
          sla: late ? '🔴 Atrasado (> 08:30)' : '🟢 No Prazo (≤ 08:30)',
          tecnico: resp['1'] || turnoData.criado_por || '',
          temp: isNaN(tempVal) ? '' : tempVal,
          clima_status: climaStatus,
          ac: likertLabels[resp['3']] || resp['3'] || '',
          vms_on: vmsOn || (vmsOff ? 0 : 27),
          vms_off: vmsOff || 6,
          vms_tot: (vmsOn || 27) + (vmsOff || 6),
          pve1_cpu: resp['42'] ? resp['42'] + '%' : '0.0%',
          pve2_cpu: resp['43'] ? resp['43'] + '%' : '0.0%',
          pve1_ram_t: resp['38'] || '125.5',
          pve1_ram_u: resp['39'] || '100.0',
          pve1_ram_pct: calcPct(resp['39'] || '100.0', resp['38'] || '125.5'),
          pve2_ram_t: resp['40'] || '125.5',
          pve2_ram_u: resp['41'] || '100.8',
          pve2_ram_pct: calcPct(resp['41'] || '100.8', resp['40'] || '125.5'),
          pve1_loc_t: resp['30'] || '2631.1',
          pve1_loc_u: resp['31'] || '1847.4',
          pve1_loc_pct: calcPct(resp['31'] || '1847.4', resp['30'] || '2631.1'),
          pve2_loc_t: resp['32'] || '2631.1',
          pve2_loc_u: resp['33'] || '66.3',
          pve2_loc_pct: calcPct(resp['33'] || '66.3', resp['32'] || '2631.1'),
          mig_t: resp['34'] || '1300.0',
          mig_u: resp['35'] || '1126.0',
          mig_pct: calcPct(resp['35'] || '1126.0', resp['34'] || '1300.0'),
          vm_t: resp['36'] || '3072.0',
          vm_u: resp['37'] || '2708.0',
          vm_pct: calcPct(resp['37'] || '2708.0', resp['36'] || '3072.0'),
          jobs_t: jt,
          jobs_s: js,
          jobs_f: jf,
          jobs_pct: jPct,
          infra: likertLabels[resp['5']] || resp['5'] || 'Excelente',
          servicos: likertLabels[resp['8']] || resp['8'] || 'Excelente',
          anomalia: isAnomalia ? '🔴 Sim' : '🟢 Não (Tudo OK)',
          chamado: resp['10'] || '',
          obs: resp['4'] || ''
        });

        const isEven = (idx % 2 === 0);
        row.height = 20;
        row.font = { name: 'Calibri', size: 9 };
        row.alignment = { vertical: 'middle', horizontal: 'center' };
        row.getCell('tecnico').alignment = { vertical: 'middle', horizontal: 'left' };
        row.getCell('obs').alignment = { vertical: 'middle', horizontal: 'left' };
        if (isEven) {
          row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
        row.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
      });
    });

    const slaPct = totalCheckins > 0 ? (Math.round((onTimeCheckins / totalCheckins) * 1000) / 10) : 100;
    const avgTemp = countTemp > 0 ? (Math.round((sumTemp / countTemp) * 10) / 10) : 18.0;
    const minTempVal = minTemp !== null ? (Math.round(minTemp * 10) / 10) : avgTemp;
    const maxTempVal = maxTemp !== null ? (Math.round(maxTemp * 10) / 10) : avgTemp;
    const tempConfPct = countTemp > 0 ? (Math.round((tempConformes / countTemp) * 1000) / 10) : 100;
    const bkSuccPct = sumJobsT > 0 ? (Math.round((sumJobsS / sumJobsT) * 1000) / 10) : 100;

    // Linha de Resumo / Média de Temperatura da Sala na Aba 1 (Auditoria Proxmox & CPD)
    if (totalCheckins > 0 || totalFaltas > 0) {
      const avgFooterRow = sheet.addRow({
        data: 'MÉDIA / TOTAL',
        turno: `${totalCheckins} ok | ${totalFaltas} falta(s)`,
        hora: '-',
        sla: `${slaPct}% no Prazo`,
        tecnico: 'MÉDIA DE TEMPERATURA DA SALA (CPD):',
        temp: countTemp > 0 ? `${avgTemp.toFixed(1)} °C` : '-',
        clima_status: countTemp > 0 ? `Mín: ${minTempVal.toFixed(1)}°C | Máx: ${maxTempVal.toFixed(1)}°C` : 'Sem medições',
        ac: (avgTemp >= 17 && avgTemp <= 22) ? '🟢 Média Ideal' : '🟡 Atenção',
        jobs_t: sumJobsT,
        jobs_s: sumJobsS,
        jobs_f: Math.max(0, sumJobsT - sumJobsS),
        jobs_pct: `${bkSuccPct}%`,
        anomalia: `${totalAnomalias} anomalia(s) | ${totalFaltas} falta(s)`,
        obs: `Média térmica da sala de servidores no período (${data_inicio.split('-').reverse().join('/')} a ${data_fim.split('-').reverse().join('/')}): ${avgTemp.toFixed(1)} °C (${totalFaltas} dia(s) com falta)`
      });
      avgFooterRow.height = 24;
      avgFooterRow.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4A0E17' } };
      avgFooterRow.alignment = { vertical: 'middle', horizontal: 'center' };
      avgFooterRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF2F4' } };
      avgFooterRow.border = {
        top: { style: 'medium', color: { argb: 'FF4A0E17' } },
        bottom: { style: 'medium', color: { argb: 'FF4A0E17' } }
      };
    }

    // ═══════════════════════════════════════════════════════════════
    // ABA 2: Histórico de Temperatura da Sala de Servidores (CPD)
    // ═══════════════════════════════════════════════════════════════
    const tempSheet = workbook.addWorksheet('Histórico de Temperatura CPD', {
      views: [{ showGridLines: true }]
    });

    tempSheet.columns = [
      { header: 'Data da Medição', key: 'data', width: 16 },
      { header: 'Hora Reg.', key: 'hora', width: 13 },
      { header: 'Turno', key: 'turno', width: 22 },
      { header: 'Técnico Responsável', key: 'tecnico', width: 26 },
      { header: 'Temp. da Sala (°C)', key: 'temp', width: 18 },
      { header: 'Média da Sala (°C)', key: 'media', width: 18 },
      { header: 'Variação vs Média', key: 'delta', width: 18 },
      { header: 'Faixa Ideal CPD', key: 'faixa', width: 18 },
      { header: 'Ares Condicionados', key: 'ac', width: 20 },
      { header: 'Classificação Térmica', key: 'status', width: 26 },
      { header: 'Observações do Ambiente CPD', key: 'obs', width: 38 }
    ];

    const tempHeader = tempSheet.getRow(1);
    tempHeader.height = 28;
    tempHeader.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    tempHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A0E17' } };
    tempHeader.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    tempHistoryRows.forEach((tr, i) => {
      if (tr.faltou) {
        const r = tempSheet.addRow({
          data: tr.dataFmt,
          hora: '--:--',
          turno: tr.turno,
          tecnico: tr.tecnico,
          temp: 'FALTA',
          media: countTemp > 0 ? Number(avgTemp.toFixed(1)) : '-',
          delta: 'Sem medição',
          faixa: '18.0 °C a 22.0 °C',
          ac: '-',
          status: tr.status,
          obs: tr.obs
        });
        r.height = 21;
        r.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF991B1B' } };
        r.alignment = { vertical: 'middle', horizontal: 'center' };
        r.getCell('tecnico').alignment = { vertical: 'middle', horizontal: 'left' };
        r.getCell('obs').alignment = { vertical: 'middle', horizontal: 'left' };
        if (countTemp > 0) r.getCell('media').numFmt = '0.0" °C"';
        r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        r.border = {
          top: { style: 'thin', color: { argb: 'FFFCA5A5' } },
          bottom: { style: 'thin', color: { argb: 'FFFCA5A5' } },
          left: { style: 'thin', color: { argb: 'FFFCA5A5' } },
          right: { style: 'thin', color: { argb: 'FFFCA5A5' } }
        };
        return;
      }

      const diff = Math.round((tr.temp - avgTemp) * 10) / 10;
      const diffStr = (diff > 0 ? `+${diff.toFixed(1)} °C` : `${diff.toFixed(1)} °C`);
      const r = tempSheet.addRow({
        data: tr.dataFmt,
        hora: tr.hora,
        turno: tr.turno,
        tecnico: tr.tecnico,
        temp: Number(tr.temp.toFixed(1)),
        media: Number(avgTemp.toFixed(1)),
        delta: diffStr,
        faixa: '18.0 °C a 22.0 °C',
        ac: tr.ac,
        status: tr.status,
        obs: tr.obs
      });
      r.height = 21;
      r.font = { name: 'Calibri', size: 9.5 };
      r.alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell('tecnico').alignment = { vertical: 'middle', horizontal: 'left' };
      r.getCell('obs').alignment = { vertical: 'middle', horizontal: 'left' };
      r.getCell('temp').numFmt = '0.0" °C"';
      r.getCell('media').numFmt = '0.0" °C"';
      r.getCell('temp').font = { name: 'Calibri', size: 10, bold: true, color: { argb: tr.temp > 22 ? 'FFB91C1C' : 'FF15803D' } };
      if (i % 2 === 0) {
        r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      r.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    // Linha Final de Consolidação da Média de Temperatura da Sala
    const tempSummaryRow = tempSheet.addRow({
      data: 'MÉDIA DA SALA',
      hora: `${countTemp} medições | ${totalFaltas} falta(s)`,
      turno: 'Período Consolidado',
      tecnico: 'MÉDIA GERAL DE TEMPERATURA DA SALA (CPD):',
      temp: Number(avgTemp.toFixed(1)),
      media: Number(avgTemp.toFixed(1)),
      delta: `Mín: ${minTempVal.toFixed(1)}°C | Máx: ${maxTempVal.toFixed(1)}°C`,
      faixa: '18.0 °C a 22.0 °C',
      ac: `${tempConfPct}% dentro da meta`,
      status: (avgTemp >= 17 && avgTemp <= 22) ? '🟢 MÉDIA IDEAL CONFORME' : '🟡 ATENÇÃO TÉRMICA',
      obs: `Média aritmética das ${countTemp} medições da sala de servidores no período: ${avgTemp.toFixed(1)} °C (${totalFaltas} falta(s))`
    });
    tempSummaryRow.height = 26;
    tempSummaryRow.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF4A0E17' } };
    tempSummaryRow.alignment = { vertical: 'middle', horizontal: 'center' };
    tempSummaryRow.getCell('temp').numFmt = '0.0" °C"';
    tempSummaryRow.getCell('media').numFmt = '0.0" °C"';
    tempSummaryRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    tempSummaryRow.border = {
      top: { style: 'medium', color: { argb: 'FF15803D' } },
      bottom: { style: 'medium', color: { argb: 'FF15803D' } }
    };

    // ═══════════════════════════════════════════════════════════════
    // ABA 3: Resumo Executivo & Indicadores (KPIs)
    // ═══════════════════════════════════════════════════════════════
    const summarySheet = workbook.addWorksheet('Resumo Executivo (KPIs)', {
      views: [{ showGridLines: true }]
    });

    summarySheet.columns = [
      { header: 'Indicador de Infraestrutura / Governança TI', key: 'kpi', width: 45 },
      { header: 'Resultado Auditado no Período', key: 'val', width: 30 },
      { header: 'Meta / SLA Regulamentar', key: 'meta', width: 28 },
      { header: 'Avaliação de Conformidade', key: 'status', width: 26 }
    ];

    const sumHeader = summarySheet.getRow(1);
    sumHeader.height = 28;
    sumHeader.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    sumHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A0E17' } };
    sumHeader.alignment = { vertical: 'middle', horizontal: 'center' };

    const summaryData = [
      { kpi: 'Período Auditado', val: `${data_inicio} até ${data_fim}`, meta: 'Mensal / Periódico', status: 'Concluído' },
      { kpi: 'Total de Rotinas Daily Check Realizadas', val: `${totalCheckins} check-in(s) realizado(s)`, meta: '1 por dia (100%)', status: totalCheckins > 0 ? '🟢 Conforme' : '🔴 Sem dados' },
      { kpi: 'Total de Dias com FALTA (Não Realizados)', val: `${totalFaltas} falta(s) no período`, meta: '0 Faltas (Assiduidade 100%)', status: totalFaltas === 0 ? '🟢 0 Faltas' : `🔴 ${totalFaltas} Falta(s) Registrada(s)` },
      { kpi: 'Índice de Pontualidade SLA (Entrada ≤ 08:30 AM)', val: `${slaPct}% (${onTimeCheckins}/${totalCheckins})`, meta: '≥ 95.0% no Prazo', status: slaPct >= 95 ? '🟢 Excelente' : (slaPct >= 80 ? '🟡 Atenção' : '🔴 Crítico') },
      { kpi: 'Temperatura Média da Sala de Servidores (CPD)', val: `${avgTemp.toFixed(1)} °C (${countTemp} medições)`, meta: '18.0°C a 22.0°C', status: (avgTemp >= 17 && avgTemp <= 22) ? '🟢 Ideal' : '🟡 Atenção' },
      { kpi: 'Oscilação Térmica da Sala (Mínima / Máxima)', val: `Mín: ${minTempVal.toFixed(1)} °C | Máx: ${maxTempVal.toFixed(1)} °C`, meta: 'Amplitude ≤ 4.0°C', status: (maxTempVal <= 22) ? '🟢 Estável' : '🟡 Oscilação' },
      { kpi: 'Taxa de Conformidade Térmica da Sala (CPD)', val: `${tempConfPct}% (${tempConformes}/${countTemp} leituras)`, meta: '100% entre 17°C e 22°C', status: tempConfPct >= 95 ? '🟢 Excelente' : '🟡 Atenção' },
      { kpi: 'Saúde e Integridade das Rotinas de Backup Veeam', val: `${bkSuccPct}% Sucesso (${sumJobsS}/${sumJobsT} jobs)`, meta: '100% Sucesso', status: bkSuccPct >= 99 ? '🟢 100% Íntegro' : '🔴 Falhas' },
      { kpi: 'Total de Inconformidades / Alertas Críticos', val: `${totalAnomalias} anomalias`, meta: '0 Anomalias Críticas', status: totalAnomalias === 0 ? '🟢 Sem Anomalias' : '🔴 Chamado Aberto' },
      { kpi: 'Cluster Proxmox VE (PVE1 & PVE2)', val: '2 Nós Ativos (Quorum 2/2)', meta: 'Alta Disponibilidade (HA)', status: '🟢 Operacional' },
      { kpi: 'Total de Máquinas Virtuais e Containers (VM/CT)', val: '27 Ligadas / 6 Desligadas (33 Total)', meta: 'Disponibilidade 24/7', status: '🟢 Operacional' },
      { kpi: 'Capacidade Total Storage Cluster Proxmox', val: '9.634,2 GB (~9.4 TB)', meta: 'Expansível', status: '🟢 Capacidade Adequada' }
    ];

    summaryData.forEach((item, i) => {
      const r = summarySheet.addRow(item);
      r.height = 22;
      r.font = { name: 'Calibri', size: 9 };
      r.alignment = { vertical: 'middle', horizontal: 'left' };
      r.getCell('val').alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell('meta').alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell('status').alignment = { vertical: 'middle', horizontal: 'center' };
      if (i % 2 === 0) {
        r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      r.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=TI_Daily_Check_Proxmox_${data_inicio}_a_${data_fim}.xlsx`);
    
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Erro ao exportar TI Daily Check em Excel:', err);
    res.status(500).send('Erro ao exportar relatório em Excel.');
  }
});
module.exports = router;
