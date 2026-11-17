const express = require('express');
const path = require('path');
const fs = require('fs');
const ldap = require('ldapjs');
const ExcelJS = require('exceljs');
const { stringify } = require('csv-stringify/sync');
const adSearch = require('../utils/adSearch');
const adClient = require('../utils/adClient');
const dbAdapter = require('../utils/dbAdapter');
const permissionsManager = require('../utils/permissions');
const prisma = require('../utils/prisma');

// ── Constants & Configurations ────────────────────────────────────────────────
const AD_SERVER = process.env.AD_SERVER || '10.172.0.25';
const AD_PORT = parseInt(process.env.AD_PORT, 10) || 389;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const AD_REQUIRED_GROUP = 'CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org';

const DATA_DIR = path.join(__dirname, '..', 'data');

const DEFAULT_ADMIN_USERS = [
  'admin', 'ti', 'suporte', 'glpi.server', 'felipe.picanco', 'felipe.monteiro', 'gerencia.adm',
  'glenda.printes', 'pedro.santos', 'marcus.ferreira', 'marcus.vinicius', 'marcos.vinicius',
  'douglas.silva', 'taylon.tavares', 'kesley.lima', 'mayara.melo',
  'christian.narciso', 'katiuscya.braga', 'iandra.joice', 'aida.picanco'
];

const HOSPITAL_SETORES = [
  'Ambulatório',
  'Centro Cirúrgico (CC)',
  'Pronto Atendimento (PA)',
  'SADT / Exames',
  'Unidade de Internação (UI)',
  'UTI Adulto'
];

// ── Paths to data files ────────────────────────────────────────────────────────
const CHECKLIST_METAS_PATH       = path.join(DATA_DIR, 'checklist_metas.json');
const CHECKLIST_DATA_PATH        = path.join(DATA_DIR, 'checklist_seguranca.json');
const CHECKLIST_SESSIONS_PATH    = path.join(DATA_DIR, 'checklist_sessions.json');
const CHECKLIST_AUDIT_LOG_PATH   = path.join(DATA_DIR, 'checklist_audit_log.json');
const CHECKLIST_DUPLAS_PATH      = path.join(DATA_DIR, 'checklist_duplas.json');
const CHECKLIST_IP_SESSIONS_PATH = path.join(DATA_DIR, 'checklist_ip_sessions.json');

// ── Helper Functions ──────────────────────────────────────────────────────────
function readJSON(filePath, defaultValue = null) {
  return dbAdapter.readJSON(filePath, defaultValue);
}

function writeJSON(filePath, data) {
  return dbAdapter.writeJSON(filePath, data);
}

function getChecklistMetas()        { return readJSON(CHECKLIST_METAS_PATH, []); }
function saveChecklistMetas(metas) {
  if (!Array.isArray(metas)) return false;
  let globalNum = 1;
  metas.forEach(m => {
    m.perguntas = Array.isArray(m.perguntas) ? m.perguntas : [];
    m.perguntas.forEach((p, idx) => {
      p.numero = idx + 1;
      p.numeroGlobal = globalNum++;
      if (p.tituloOriginal && p.tituloOriginal.match(/^\d+\.\s*/)) {
        p.tituloOriginal = p.numero + '. ' + p.tituloOriginal.replace(/^\d+\.\s*/, '');
      } else if (!p.tituloOriginal) {
        p.tituloOriginal = p.numero + '. ' + (p.texto || '');
      }
    });
    m.totalPerguntas = m.perguntas.length;
  });

  writeJSON(CHECKLIST_METAS_PATH, metas);
  try {
    fs.writeFileSync(CHECKLIST_METAS_PATH, JSON.stringify(metas, null, 2), 'utf8');
  } catch (e) {
    console.error('[Checklist] Erro ao gravar cópia local de metas:', e.message);
  }
  return true;
}
function getChecklistSessions()     { return readJSON(CHECKLIST_SESSIONS_PATH, { sessions: {} }).sessions || {}; }
function saveChecklistSessions(s) {
  if (s && typeof s === 'object') {
    Promise.resolve().then(async () => {
      for (const [pairKey, session] of Object.entries(s)) {
        if (session) {
          await syncSessionToPrisma(pairKey, session);
        }
      }
    }).catch(e => console.error('[Prisma Checklist] Falha sync sessões:', e.message));
  }
  return writeJSON(CHECKLIST_SESSIONS_PATH, { sessions: s });
}
function getChecklistIpSessions()   { return readJSON(CHECKLIST_IP_SESSIONS_PATH, {}); }
function getChecklistDuplasConfig() { return readJSON(CHECKLIST_DUPLAS_PATH, { duplas: [] }).duplas || []; }
function saveChecklistDuplasConfig(d) {
  if (Array.isArray(d)) {
    Promise.resolve().then(() => syncDuplasToPrisma(d)).catch(e => console.error('[Prisma Checklist] Falha sync duplas:', e.message));
  }
  return writeJSON(CHECKLIST_DUPLAS_PATH, { duplas: d });
}
function getChecklistAuditLogs()    { return readJSON(CHECKLIST_AUDIT_LOG_PATH, []); }

// ── Função para arquivar auditorias excluídas na pasta dell_chelist ─────────
function saveToDellChelist(audit) {
  try {
    if (!audit) return;
    const dir = path.join(DATA_DIR, 'dell_chelist');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const safeId = (audit.id || 'auditoria').replace(/[^a-zA-Z0-9_-]/g, '_');
    const file = path.join(dir, safeId + '_' + Date.now() + '.json');
    fs.writeFileSync(file, JSON.stringify(audit, null, 2), 'utf8');

    const allFile = path.join(dir, 'todas_excluidas.json');
    let todas = [];
    if (fs.existsSync(allFile)) {
      try { todas = JSON.parse(fs.readFileSync(allFile, 'utf8')); } catch(e){}
    }
    todas.push({ deleted_at: new Date().toISOString(), audit });
    fs.writeFileSync(allFile, JSON.stringify(todas, null, 2), 'utf8');
  } catch(err) {
    console.error("Erro ao salvar no dell_chelist:", err.message);
  }
}

function saveChecklistIpSession(ip, sessionData) {
  if (!ip) return;
  const map = getChecklistIpSessions();
  map[ip] = { ...map[ip], ...sessionData, updatedAt: new Date().toISOString() };
  writeJSON(CHECKLIST_IP_SESSIONS_PATH, map);
}

function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || '';
}

function cleanU(u) {
  let str = String(u || '').trim().toLowerCase().split('@')[0].split('\\').pop();
  if (str === 'felipe.monteiro') return 'felipe.picanco';
  return str;
}

function normalizeKey(str) {
  return String(str || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function resolveCanonicalAuditor(id) {
  let searchStr = id;
  let fallbackName = id;
  let nameStr = '';
  if (typeof id === 'object' && id !== null) {
    searchStr = id.username || id.name || '';
    fallbackName = id.name || id.fullName || searchStr;
    nameStr = id.name || id.fullName || id.displayName || '';
  }
  const cached = adSearch.loadCachedUsers() || [];
  const clean = cleanU(searchStr);
  const cleanName = normalizeKey(nameStr || fallbackName);

  let found = cached.find(u => cleanU(u.username) === clean);
  if (!found && clean) {
    found = cached.find(u => normalizeKey(u.name) === clean || normalizeKey(u.fullName) === clean || normalizeKey(u.shortName) === clean);
  }
  if (!found && cleanName) {
    found = cached.find(u => normalizeKey(u.name) === cleanName || normalizeKey(u.fullName) === cleanName || normalizeKey(u.shortName) === cleanName);
  }
  return found || { username: clean, name: fallbackName };
}

function getPairSessionKey(u1, u2) {
  const k1 = resolveCanonicalAuditor(u1).username || normalizeKey(u1);
  const k2 = resolveCanonicalAuditor(u2).username || normalizeKey(u2);
  return [k1, k2].sort().join('_');
}

async function syncAuditToPrisma(audit) {
  if (!audit || !audit.id) return;
  try {
    const auditId = audit.id;
    const setor = audit.setor || 'Geral';
    const auditor = (audit.auditor_avaliador_username || audit.auditor1_username || audit.auditor2_username || '').trim().toLowerCase();
    const auditorNome = audit.auditor_avaliador_nome || audit.auditor1_nome || audit.auditor2_nome || '';
    const dataStr = audit.data || (audit.dataHora ? audit.dataHora.slice(0, 10) : '');
    const horaStr = audit.hora || (audit.dataHora ? audit.dataHora.slice(11, 16) : '');
    const scoreVal = typeof audit.estatisticas?.taxaGeral === 'number' ? audit.estatisticas.taxaGeral : (parseFloat(audit.estatisticas?.taxaGeral) || 0);
    const statusVal = audit.status || 'ativo';
    const metaVal = audit.ciclo || audit.tipo_auditoria || '';

    const existing = await prisma.checklistAuditLog.findFirst({ where: { auditId } });
    if (existing) {
      await prisma.checklistAuditLog.update({
        where: { id: existing.id },
        data: { setor, auditor, auditorNome, data: dataStr, hora: horaStr, score: scoreVal, status: statusVal, meta: metaVal, payload: audit }
      });
    } else {
      await prisma.checklistAuditLog.create({
        data: { auditId, setor, auditor, auditorNome, data: dataStr, hora: horaStr, score: scoreVal, status: statusVal, meta: metaVal, payload: audit }
      });
    }
  } catch (err) {
    console.error('[Prisma Checklist] Erro ao sincronizar auditoria com banco:', err.message);
  }
}

async function removeAuditFromPrisma(auditOrId, deletedBy = 'Auditor') {
  const auditId = typeof auditOrId === 'object' ? auditOrId?.id : auditOrId;
  const auditObj = typeof auditOrId === 'object' ? auditOrId : null;
  if (!auditId) return;
  try {
    const existing = await prisma.checklistAuditLog.findFirst({ where: { auditId } });
    const nowIso = new Date().toISOString();
    const metaInfo = `Excluída por ${deletedBy} em ${nowIso}`;
    if (existing) {
      await prisma.checklistAuditLog.update({
        where: { id: existing.id },
        data: {
          status: 'excluido',
          meta: metaInfo,
          payload: auditObj || existing.payload || {}
        }
      });
    } else if (auditObj) {
      await prisma.checklistAuditLog.create({
        data: {
          auditId: auditObj.id,
          setor: auditObj.setor || 'Setor',
          auditor: auditObj.auditor_avaliador_username || auditObj.auditor1_username || deletedBy,
          auditorNome: auditObj.auditor_avaliador_nome || auditObj.auditor1_nome || deletedBy,
          data: auditObj.data || nowIso.slice(0, 10),
          hora: auditObj.hora || nowIso.slice(11, 16),
          score: auditObj.estatisticas?.taxaGeral != null ? auditObj.estatisticas.taxaGeral : 0,
          status: 'excluido',
          meta: metaInfo,
          payload: auditObj
        }
      });
    }
  } catch (err) {
    console.error('[Prisma Checklist] Erro ao preservar auditoria excluída no banco:', err.message);
  }
}

async function syncDuplasToPrisma(duplas) {
  if (!Array.isArray(duplas)) return;
  try {
    for (const item of duplas) {
      if (!item || !item.id) continue;
      const duplaId = item.id;
      const nome = item.nome || `Dupla ${item.numero || ''}`;
      const membro1 = item.membro1?.username || '';
      const membro2 = item.membro2?.username || '';
      const membro1Nome = item.membro1?.name || item.membro1?.displayName || membro1;
      const membro2Nome = item.membro2?.name || item.membro2?.displayName || membro2;
      const setores = Array.isArray(item.setores) ? item.setores : [];
      const ativo = item.ativo !== false;

      const existing = await prisma.checklistDupla.findFirst({ where: { duplaId } });
      if (existing) {
        await prisma.checklistDupla.update({
          where: { id: existing.id },
          data: { nome, membro1, membro2, membro1Nome, membro2Nome, setores, ativo }
        });
      } else {
        await prisma.checklistDupla.create({
          data: { duplaId, nome, membro1, membro2, membro1Nome, membro2Nome, setores, ativo }
        });
      }
    }
  } catch (err) {
    console.error('[Prisma Checklist] Erro ao sincronizar duplas com banco:', err.message);
  }
}

async function syncSessionToPrisma(pairKey, session) {
  if (!pairKey || !session) return;
  try {
    const auditId = 'sess_' + pairKey;
    const setor = session.setor || 'Setor em definição';
    const auditor1 = session.auditorA?.username || '';
    const auditor2 = session.auditorB?.username || '';
    const auditor = auditor1 || auditor2 || 'dupla';
    const auditorNome = [session.auditorA?.name, session.auditorB?.name].filter(Boolean).join(' & ') || auditor;
    const dataStr = session.updated_at ? session.updated_at.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const horaStr = session.updated_at ? session.updated_at.slice(11, 16) : '';

    const existing = await prisma.checklistAuditLog.findFirst({ where: { auditId } });
    if (existing) {
      await prisma.checklistAuditLog.update({
        where: { id: existing.id },
        data: {
          setor, auditor, auditorNome, data: dataStr, hora: horaStr,
          score: 0, status: 'em_andamento', meta: 'Rascunho em Andamento',
          payload: { ...session, isDraft: true, pairKey }
        }
      });
    } else {
      await prisma.checklistAuditLog.create({
        data: {
          auditId, setor, auditor, auditorNome, data: dataStr, hora: horaStr,
          score: 0, status: 'em_andamento', meta: 'Rascunho em Andamento',
          payload: { ...session, isDraft: true, pairKey }
        }
      });
    }
  } catch (err) {
    console.error('[Prisma Checklist] Erro ao sincronizar sessão temporária:', err.message);
  }
}

function getChecklistAuditorias() {
  const data = readJSON(CHECKLIST_DATA_PATH, { auditorias: [] });
  return data && data.auditorias ? data.auditorias : [];
}

function saveChecklistAuditorias(a) {
  if (Array.isArray(a)) {
    // Sincronizar itens recentes no Prisma em background
    Promise.resolve().then(async () => {
      for (const item of a.slice(0, 5)) {
        await syncAuditToPrisma(item);
      }
    }).catch(e => console.error('[Prisma Checklist] Sincronização falhou:', e.message));
  }
  return writeJSON(CHECKLIST_DATA_PATH, { auditorias: a, updated_at: new Date().toISOString() });
}

function getChecklistAuditoriasCombined() {
  const completed = getChecklistAuditorias();
  const sessions = getChecklistSessions();
  const drafts = [];
  
  Object.entries(sessions).forEach(([pairKey, s]) => {
    if (!s) return;
    const a1 = s.auditorA || {};
    const a2 = s.auditorB || {};
    if (!a1.username && !a2.username && !a1.name && !a2.name && !s.setor) return;
    
    // Extract info from session
    const dateStr = s.updated_at ? s.updated_at.slice(0, 10) : (s.created_at ? s.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10));
    const dateFormatted = dateStr.split('-').reverse().join('/');
    const timeStr = s.updated_at ? s.updated_at.slice(11, 16) : (s.created_at ? s.created_at.slice(11, 16) : '');
    const paciente = a1.paciente || a2.paciente || {};
    const respostasCount = (a1.respostas ? Object.keys(a1.respostas).length : 0) + (a2.respostas ? Object.keys(a2.respostas).length : 0);

    drafts.push({
      id: 'sess_' + pairKey,
      pairKey,
      isDraft: true,
      status: 'em_andamento',
      setor: s.setor || 'Setor em definição',
      data: dateStr,
      data_formatada: dateFormatted,
      hora: timeStr,
      auditor1_nome: a1.name || a1.username || 'Auditor 1',
      auditor1_username: a1.username || '',
      auditor2_nome: a2.name || a2.username || 'Auditor 2',
      auditor2_username: a2.username || '',
      paciente: paciente,
      paciente_nome: paciente.nome || paciente.prontuario || '',
      paciente_leito: paciente.leito || '',
      itensRascunho: respostasCount
    });
  });
  return [...drafts, ...completed];
}

function logChecklistEvent(e) {
  const logs = readJSON(CHECKLIST_AUDIT_LOG_PATH, []);
  logs.push({ ...e, timestamp: new Date().toISOString() });
  writeJSON(CHECKLIST_AUDIT_LOG_PATH, logs);
}

// ── Date/Time Helpers ─────────────────────────────────────────────────────────
function getLocalDateTime() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const displayDate = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  const displayTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return { isoStr: now.toISOString(), dateStr, displayDate, displayTime, now };
}

function getCurrentMonthRange() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
  return {
    data_inicio: `${yyyy}-${mm}-01`,
    data_fim: `${yyyy}-${mm}-${pad(lastDay)}`,
    mesStr: `${yyyy}-${mm}`
  };
}

function resolvePeriodRange(periodo, data_inicio, data_fim) {
  if (data_inicio || data_fim) {
    return { data_inicio: data_inicio || '', data_fim: data_fim || '' };
  }
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const todayStr = `${yyyy}-${mm}-${dd}`;

  if (periodo === 'todos') {
    return { data_inicio: '', data_fim: '' };
  } else if (periodo === 'hoje') {
    return { data_inicio: todayStr, data_fim: todayStr };
  } else if (periodo === '7dias') {
    const d7 = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
    return { data_inicio: d7.toISOString().slice(0, 10), data_fim: todayStr };
  } else if (periodo === 'mes_anterior') {
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const py = prevMonth.getFullYear();
    const pm = pad(prevMonth.getMonth() + 1);
    const pLast = new Date(py, prevMonth.getMonth() + 1, 0).getDate();
    return { data_inicio: `${py}-${pm}-01`, data_fim: `${py}-${pm}-${pad(pLast)}` };
  } else {
    // Padrão: Este Mês
    const monthRange = getCurrentMonthRange();
    return { data_inicio: monthRange.data_inicio, data_fim: monthRange.data_fim };
  }
}

// ── Dupla Config Helpers ──────────────────────────────────────────────────────
function findDuplaConfigForUser(username) {
  const duplas = getChecklistDuplasConfig();
  const uClean = cleanU(username);
  const uNorm  = normalizeKey(username);
  for (const dupla of duplas) {
    if (dupla.ativo === false) continue;
    const m1u = cleanU(dupla.membro1?.username);
    const m2u = cleanU(dupla.membro2?.username);
    const m1n = normalizeKey(dupla.membro1?.name || '');
    const m2n = normalizeKey(dupla.membro2?.name || '');
    if (uClean && (m1u === uClean || m2u === uClean || m1n === uNorm || m2n === uNorm)) {
      const isM1 = (m1u === uClean || m1n === uNorm);
      return {
        dupla,
        myUser:      isM1 ? dupla.membro1 : dupla.membro2,
        partnerUser: isM1 ? dupla.membro2 : dupla.membro1
      };
    }
  }
  return null;
}

function findDuplaConfigForPair(u1, u2) {
  const duplas = getChecklistDuplasConfig();
  const c1 = cleanU(u1);
  const c2 = cleanU(u2);
  const n1 = normalizeKey(u1);
  const n2 = normalizeKey(u2);
  return duplas.find(d => {
    if (d.ativo === false) return false;
    const aU = cleanU(d.membro1?.username);
    const bU = cleanU(d.membro2?.username);
    const aN = normalizeKey(d.membro1?.name || '');
    const bN = normalizeKey(d.membro2?.name || '');

    const match1 = (aU === c1 || aN === n1);
    const match2 = (bU === c2 || bN === n2);
    if (match1 && match2) return true;

    const match1Rev = (aU === c2 || aN === n2);
    const match2Rev = (bU === c1 || bN === n1);
    return match1Rev && match2Rev;
  }) || null;
}

function getPairIdentifier(u1, u2) {
  return getPairSessionKey(u1, u2);
}

function isAuditOfDupla(audit, u1, u2) {
  const au = cleanU(audit.auditor1_username || audit.auditor_avaliador_username || '');
  const bu = cleanU(audit.auditor2_username || '');
  const c1 = cleanU(u1);
  const c2 = cleanU(u2);
  if (!c1 || !c2) return false;
  return (au === c1 || au === c2) && (bu === c1 || bu === c2 || !bu);
}

function isPacienteObrigatorioSetor(setor) {
  if (!setor) return false;
  const s = normalizeKey(setor);
  const keywords = ['pronto atendimento', 'internacao', 'cirurg', 'ambulatori', 'sadt', 'uti', 'exame'];
  return keywords.some(k => s.includes(k));
}

// ── Progress Calculator ────────────────────────────────────────────────────────
function getDuplaProgress(currentUser, currentDupla, auditorias, filterDate = null, duplaConfig = null) {
  const nowInfo = getLocalDateTime();
  const hoje = filterDate || nowInfo.dateStr;

  const pairAudits = auditorias.filter(a => {
    if (a.status === 'inativo') return false;
    // const aDate = a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '');
    // if (aDate !== hoje) return false; // REMOVIDO: A contagem (0/8) deve ser do histórico total, não apenas diária.
    const u1 = cleanU(a.auditor1_username || a.auditor_avaliador_username || '');
    const u2 = cleanU(a.auditor2_username || '');
    const cu1 = resolveCanonicalAuditor(currentUser);
    const cu2 = resolveCanonicalAuditor(currentDupla);
    const cu = cleanU(cu1.username || currentUser);
    const cd = cleanU(cu2.username || currentDupla);
    const cuN = normalizeKey(cu1.name || currentUser);
    const cdN = normalizeKey(cu2.name || currentDupla);
    const u1N = normalizeKey(a.auditor1_nome || a.auditor_avaliador_nome || '');
    const u2N = normalizeKey(a.auditor2_nome || '');
    return (u1 === cu || u2 === cu || u1N === cuN || u2N === cuN) && 
           (u1 === cd || u2 === cd || u1N === cdN || u2N === cdN || !u2);
  });

  const myU = cleanU(currentUser);
  const partnerU = cleanU(currentDupla);
  let myCount = 0, partnerCount = 0;
  const mySectorsMap = {}, partnerSectorsMap = {}, pairSectorsMap = {};
  let myCurrentOpenSector = null;

  pairAudits.forEach(a => {
    const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username || '');
    const setor = a.setor || 'Sem Setor';
    pairSectorsMap[setor] = (pairSectorsMap[setor] || 0) + 1;
    if (avalU === myU) {
      myCount++;
      mySectorsMap[setor] = (mySectorsMap[setor] || 0) + 1;
    } else {
      partnerCount++;
      partnerSectorsMap[setor] = (partnerSectorsMap[setor] || 0) + 1;
    }
  });

  // Detect open sector for current user (started but < 2 audits)
  Object.entries(mySectorsMap).forEach(([s, c]) => {
    if (c === 1) myCurrentOpenSector = s;
  });

  const totalDupla = myCount + partnerCount;
  const maxTotal = 8, maxPerAuditor = 4, maxPerSector = 2, maxPerPairSector = 4, maxDistinctSectors = 4;
  const isComplete = totalDupla >= maxTotal;
  const myCompleted = myCount >= maxPerAuditor;
  const partnerCompleted = partnerCount >= maxPerAuditor;
  const mySectors = Object.keys(mySectorsMap);
  const partnerSectors = Object.keys(partnerSectorsMap);
  const pairSectors = Object.keys(pairSectorsMap);
  const pairDistinctSectors = [...new Set([...mySectors, ...partnerSectors])];
  const canDoAudit = !isComplete && !myCompleted;

  const irregularidades = [];
  if (myCount > maxPerAuditor) irregularidades.push(`Limite individual excedido para você: ${myCount}/${maxPerAuditor}.`);
  if (partnerCount > maxPerAuditor) irregularidades.push(`Limite individual excedido para parceiro(a): ${partnerCount}/${maxPerAuditor}.`);
  Object.entries(pairSectorsMap).forEach(([sec, cnt]) => {
    if (cnt > maxPerPairSector) irregularidades.push(`Setor "${sec}" excedeu o limite de 4 auditorias pela dupla (${cnt}/4).`);
  });
  Object.entries(mySectorsMap).forEach(([sec, cnt]) => {
    if (cnt > maxPerSector) irregularidades.push(`Você excedeu o limite de 2 auditorias no setor "${sec}" (${cnt}/2).`);
  });
  Object.entries(partnerSectorsMap).forEach(([sec, cnt]) => {
    if (cnt > maxPerSector) irregularidades.push(`Seu(sua) parceiro(a) excedeu o limite de 2 auditorias no setor "${sec}" (${cnt}/2).`);
  });
  if (pairDistinctSectors.length > maxDistinctSectors) irregularidades.push(`Dupla excedeu o limite de 4 setores distintos (${pairDistinctSectors.length}/4).`);

  return {
    pairKey: getPairIdentifier(currentUser, currentDupla),
    totalDupla, maxTotal, maxPerAuditor, maxPerSector, maxPerPairSector, maxDistinctSectors,
    isComplete, myCount, mySectors, mySectorsMap, myCurrentOpenSector, myCompleted,
    partnerCount, partnerSectors, partnerSectorsMap, partnerCompleted,
    pairSectors, pairSectorsMap, pairDistinctSectors, canDoAudit,
    irregularidades, temInconsistencia: irregularidades.length > 0,
    audits: pairAudits
  };
}

// ── Admin Check ────────────────────────────────────────────────────────────────
function isChecklistAdmin(req) {
  if (req.session.is_admin || req.session.auth_nqsp || req.session.checklist_admin_acting) {
    return true;
  }
  const u = req.session.checklist_user || req.session.user?.username || req.session.user?.sAMAccountName;
  if (u) {
    const access = permissionsManager.checkUserAccess('checklist', u);
    if (access.canView) {
      req.session.checklist_can_edit = access.canEdit;
      req.session.checklist_access_role = access.role;
      return true;
    }
  }
  return false;
}

function requireChecklistAdmin(req, res, next) {
  if (isChecklistAdmin(req)) return next();
  req.session.returnTo = req.originalUrl;
  return res.redirect('/checklist/login?admin=1');
}

function requireChecklistEditor(req, res, next) {
  if (!isChecklistAdmin(req)) {
    req.session.returnTo = req.originalUrl;
    return res.redirect('/checklist/login?admin=1');
  }
  if (req.session.checklist_can_edit === false) {
    return res.status(403).json({ success: false, error: 'Acesso em modo Somente Visualização. Você não possui permissão para editar ou alterar configurações.' });
  }
  return next();
}

function registerAuditorLogin(username, name, dupla, ip) {
  if (!username) return;
  if (ip) saveChecklistIpSession(ip, { username, name, dupla });
}

// ── Session Data Helper ────────────────────────────────────────────────────────
function getPairSessionData(req) {
  let currentUser = req.session.checklist_user;
  let currentName = req.session.checklist_name || currentUser;
  let currentDupla = req.session.checklist_dupla;
  const clientIp = getClientIp(req);

  // Auto-recuperação da sessão via payload, headers, query ou mapeamento de IP
  if (!currentUser || !currentDupla) {
    const bodyUser  = req.body?.currentUser  || req.body?.user     || req.body?.auditor_username || req.query?.user  || req.headers['x-auditor-user'];
    const bodyDupla = req.body?.currentDupla || req.body?.dupla    || req.query?.dupla          || req.headers['x-auditor-dupla'];
    const bodyName  = req.body?.currentName  || req.body?.name     || req.query?.name;

    if (bodyUser && bodyDupla) {
      currentUser  = cleanU(bodyUser);
      currentDupla = cleanU(bodyDupla);
      currentName  = bodyName || currentUser;
      req.session.checklist_user  = currentUser;
      req.session.checklist_name  = currentName;
      req.session.checklist_dupla = currentDupla;
      req.session.isAuthenticated = true;
      if (clientIp) saveChecklistIpSession(clientIp, { username: currentUser, name: currentName, dupla: currentDupla });
    } else if (clientIp) {
      const ipMap  = getChecklistIpSessions();
      const ipEntry = ipMap[clientIp];
      if (ipEntry && ipEntry.username && ipEntry.dupla) {
        currentUser  = cleanU(ipEntry.username);
        currentDupla = cleanU(ipEntry.dupla);
        currentName  = ipEntry.name || currentUser;
        req.session.checklist_user  = currentUser;
        req.session.checklist_name  = currentName;
        req.session.checklist_dupla = currentDupla;
        req.session.isAuthenticated = true;
        console.log(`[Checklist Auto-Recovery] Sessão restaurada para IP ${clientIp}: ${currentUser} & ${currentDupla}`);
      }
    }
  }

  if (!currentUser || !currentDupla) return null;

  const pairKey = getPairSessionKey(currentUser, currentDupla);
  const c1 = resolveCanonicalAuditor(currentUser);
  const c2 = resolveCanonicalAuditor(currentDupla);
  const sessions = getChecklistSessions();

  let session = sessions[pairKey];

  if (!session) {
    session = {
      pairKey,
      setor: '',
      status: 'aguardando_dupla',
      iniciadoEm: null,
      finalizadoEm: null,
      auditId: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      auditorA: {
        username: c1.username, name: c1.name,
        lastSeen: 0, readyToStart: false, completed: false, completedAt: null,
        respostas: null, paciente: null, observacoes: ''
      },
      auditorB: {
        username: c2.username, name: c2.name,
        lastSeen: 0, readyToStart: false, completed: false, completedAt: null,
        respostas: null, paciente: null, observacoes: ''
      }
    };
    sessions[pairKey] = session;
  }

  // Identifica meu slot e slot do parceiro
  const uClean = cleanU(currentUser);
  const nNorm  = normalizeKey(currentName);
  let mySlot = 'auditorA', partnerSlot = 'auditorB';

  if (cleanU(session.auditorB.username) === uClean || normalizeKey(session.auditorB.name) === nNorm) {
    mySlot = 'auditorB';
    partnerSlot = 'auditorA';
  }

  return { session, pairKey, currentPairKey: pairKey, sessions, mySlot, partnerSlot, currentUser, currentName, currentDupla };
}

function getAllChecklistAuditoriasHistorical() {
  const auditMap = new Map();

  // 1. Current combined audits (including drafts)
  const current = getChecklistAuditoriasCombined();
  current.forEach(a => {
    if (a && a.id) auditMap.set(String(a.id), a);
  });

  // 2. Archive files in data/archive
  const archiveDir = path.join(__dirname, '../data/archive');
  if (fs.existsSync(archiveDir)) {
    try {
      const files = fs.readdirSync(archiveDir);
      for (const f of files) {
        if (f.startsWith('checklist_seguranca_') && f.endsWith('.json')) {
          try {
            const arqData = fs.readFileSync(path.join(archiveDir, f), 'utf8');
            const arq = JSON.parse(arqData);
            if (arq && Array.isArray(arq.auditorias)) {
              arq.auditorias.forEach(a => {
                if (a && a.id && !auditMap.has(String(a.id))) {
                  auditMap.set(String(a.id), a);
                }
              });
            }
          } catch (e) {}
        }
      }
    } catch (e) {}
  }

  // 3. Fallback from Prisma DataStore cache if available
  try {
    const ds = dbAdapter.readJSON(CHECKLIST_DATA_PATH, null);
    if (ds && Array.isArray(ds.auditorias)) {
      ds.auditorias.forEach(a => {
        if (a && a.id && !auditMap.has(String(a.id))) {
          auditMap.set(String(a.id), a);
        }
      });
    }
  } catch (e) {}

  return Array.from(auditMap.values());
}

// ── getDuplasStatusOverview ────────────────────────────────────────────────────
function getDuplasStatusOverview(data_inicio = null, data_fim = null, filterDate = null) {
  const allAudits = getAllChecklistAuditoriasHistorical();
  const allSessions = getChecklistSessions() || {};
  const nowInfo = getLocalDateTime();
  const todayStr = nowInfo.dateStr || new Date().toISOString().slice(0, 10);

  function isAuditInDateRange(audit) {
    const aDate = audit.data || (audit.dataHora ? audit.dataHora.slice(0, 10) : '');
    if (!aDate) return false;
    if (filterDate && filterDate !== 'todos' && filterDate !== 'ciclo') {
      if (filterDate.length === 7) {
        if (!aDate.startsWith(filterDate)) return false;
      } else if (aDate !== filterDate) {
        return false;
      }
    }
    if (data_inicio && aDate < data_inicio) return false;
    if (data_fim && aDate > data_fim) return false;
    return true;
  }

  const isTodayInRange = (!data_inicio && !data_fim && !filterDate) || 
    (filterDate === 'todos' || filterDate === 'ciclo') ||
    isAuditInDateRange({ data: todayStr });

  const duplasMap = new Map();

  // 1. Inicializar com duplas configuradas pelo admin
  const configuredDuplas = getChecklistDuplasConfig();
  configuredDuplas.forEach(cfg => {
    if (cfg.ativo === false) return;
    const c1 = resolveCanonicalAuditor(cfg.membro1 || cfg.membro1?.username || cfg.membro1?.name);
    const c2 = resolveCanonicalAuditor(cfg.membro2 || cfg.membro2?.username || cfg.membro2?.name);
    const u1 = cleanU(c1.username || cfg.membro1?.username);
    const u2 = cleanU(c2.username || cfg.membro2?.username);
    const key = getPairSessionKey(u1, u2);
    if (!key || key === '____&____') return;

    duplasMap.set(key, {
      duplaKey: key, dupla_identificador: key,
      duplaConfigId: cfg.id, duplaNumero: cfg.numero,
      duplaNome: cfg.nome || `Dupla ${cfg.numero}`,
      setoresVinculados: Array.isArray(cfg.setores) ? cfg.setores : [],
      auditor1_username: u1, auditor1_nome: cfg.membro1?.name || c1.name || u1,
      auditor2_username: u2, auditor2_nome: cfg.membro2?.name || c2.name || u2,
      auditoriasCiclo: 0, auditoriasHoje: 0, auditoriasTotal: 0,
      auditor1Count: 0, auditor2Count: 0, auditor1CountHoje: 0, auditor2CountHoje: 0,
      setoresMap: {}, setoresMapHoje: {},
      setoresAuditados: new Set(), setoresAuditadosHoje: new Set(),
      setorAtual: '', taxas: [], ultimaAtividade: '',
      status: 'aguardando', statusDesc: 'Aguardando Início',
      emPreenchimentoAgora: false, itensRascunho: 0, onlineAgora: false, lastTs: 0,
      isConfigured: true
    });
  });

  function findDuplaEntry(u1, u2, a = null) {
    const c1 = resolveCanonicalAuditor(u1);
    const c2 = resolveCanonicalAuditor(u2);
    const u1c = cleanU(c1.username || u1);
    const u2c = cleanU(c2.username || u2);
    const key = getPairSessionKey(u1c, u2c);
    if (duplasMap.has(key)) return duplasMap.get(key);
    for (const d of duplasMap.values()) {
      if (isAuditOfDupla(a || { auditor1_username: u1c, auditor2_username: u2c }, d.auditor1_username, d.auditor2_username) ||
          isAuditOfDupla(a || { auditor1_username: u1c, auditor2_username: u2c }, d.auditor1_nome, d.auditor2_nome)) {
        return d;
      }
    }
    return null;
  }

  // 2. Processar auditorias registradas
  allAudits.filter(a => a.status !== 'inativo').forEach(a => {
    const aDate = a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '');
    const u1 = a.auditor1_username || a.auditor_avaliador_username;
    const u2 = a.auditor2_username || '';
    if (!u1) return;

    let d = findDuplaEntry(u1, u2, a);
    if (!d) {
      const c1 = resolveCanonicalAuditor(u1);
      const c2 = u2 ? resolveCanonicalAuditor(u2) : { username: '', name: '' };
      const u1c = cleanU(c1.username || u1);
      const u2c = cleanU(c2.username || u2);
      if (u1c && u2c && u1c !== u2c) {
        const key = getPairSessionKey(u1c, u2c);
        d = {
          duplaKey: key, dupla_identificador: key, duplaConfigId: null, duplaNumero: 99,
          duplaNome: `${a.auditor1_nome || c1.name || u1c} & ${a.auditor2_nome || c2.name || u2c}`,
          setoresVinculados: [],
          auditor1_username: u1c, auditor1_nome: a.auditor1_nome || c1.name || u1c,
          auditor2_username: u2c, auditor2_nome: a.auditor2_nome || c2.name || u2c,
          auditoriasCiclo: 0, auditoriasHoje: 0, auditoriasTotal: 0,
          auditor1Count: 0, auditor2Count: 0, auditor1CountHoje: 0, auditor2CountHoje: 0,
          setoresMap: {}, setoresMapHoje: {}, setoresAuditados: new Set(), setoresAuditadosHoje: new Set(),
          setorAtual: '', taxas: [], ultimaAtividade: '', status: 'aguardando',
          statusDesc: 'Aguardando Início', emPreenchimentoAgora: false, itensRascunho: 0, onlineAgora: false, lastTs: 0,
          isConfigured: false
        };
        duplasMap.set(key, d);
      }
    }
    if (!d) return;

    d.auditoriasTotal++;
    const isTargetDate = isAuditInDateRange(a);
    if (isTargetDate) {
      d.auditoriasCiclo++;
      const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username);
      const avalN = normalizeKey(a.auditor_avaliador_nome || a.auditor1_nome);
      const isA1 = (avalU === d.auditor1_username) || (d.auditor1_nome && avalN === normalizeKey(d.auditor1_nome));
      if (isA1) d.auditor1Count++;
      else d.auditor2Count++;
      const s = a.setor || 'Sem Setor';
      d.setoresAuditados.add(s);
      if (!d.setoresMap[s]) d.setoresMap[s] = { total: 0, a1: 0, a2: 0 };
      d.setoresMap[s].total++;
      if (isA1) d.setoresMap[s].a1++;
      else d.setoresMap[s].a2++;
      if (a.estatisticas && a.estatisticas.taxaGeral != null) d.taxas.push(a.estatisticas.taxaGeral);
      const ts = new Date(a.dataHora || a.data || 0).getTime();
      if (!d.lastTs || ts > d.lastTs) {
        d.lastTs = ts;
        d.ultimaAtividade = a.hora ? (a.data_formatada || a.data) + ' ' + a.hora : (a.dataHora || a.data);
      }
    }

    if (aDate === todayStr) {
      d.auditoriasHoje++;
      const avalU = cleanU(a.auditor_avaliador_username || a.auditor1_username);
      const isA1 = avalU === d.auditor1_username;
      if (isA1) d.auditor1CountHoje++;
      else d.auditor2CountHoje++;
      const s = a.setor || 'Sem Setor';
      d.setoresAuditadosHoje.add(s);
      if (!d.setoresMapHoje[s]) d.setoresMapHoje[s] = { total: 0, a1: 0, a2: 0 };
      d.setoresMapHoje[s].total++;
      if (isA1) d.setoresMapHoje[s].a1++;
      else d.setoresMapHoje[s].a2++;
    }
  });

  // 3. Processar sessões ativas (somente se o dia de hoje estiver no período filtrado)
  if (isTodayInRange) {
    Object.entries(allSessions).forEach(([sKey, s]) => {
      if (!s) return;
      const u1 = s.auditorA && s.auditorA.username;
      const u2 = s.auditorB && s.auditorB.username;
      if (!u1 || !u2) return;
      const d = findDuplaEntry(u1, u2);
      if (!d) return;
      if (!d.setorAtual && s.setor) d.setorAtual = s.setor;
      const respA = Object.keys((s.auditorA && s.auditorA.respostas) || {}).length;
      const respB = Object.keys((s.auditorB && s.auditorB.respostas) || {}).length;
      d.itensRascunho = Math.max(d.itensRascunho, respA, respB);
      const now = Date.now();
      const lastA = s.auditorA?.lastSeen || 0;
      const lastB = s.auditorB?.lastSeen || 0;
      if ((now - lastA) < 90000 || (now - lastB) < 90000) d.onlineAgora = true;
      if (d.itensRascunho > 0) d.emPreenchimentoAgora = true;
    });
  }

  // 4. Construir resultado
  const result = [];
  duplasMap.forEach(d => {
    const n1Lower = (d.auditor1_nome || '').toLowerCase();
    const n2Lower = (d.auditor2_nome || '').toLowerCase();
    const u1Lower = (d.auditor1_username || '').toLowerCase();
    const u2Lower = (d.auditor2_username || '').toLowerCase();
    if (!d.auditor1_username || !d.auditor2_username) return;
    if (u1Lower === u2Lower) return;
    if (n1Lower.includes('impressora') || n2Lower.includes('impressora') ||
        n1Lower.includes('não informada') || n2Lower.includes('não informada') ||
        n1Lower.includes('teste') || n2Lower.includes('teste') ||
        u1Lower === 'imp.user' || u2Lower === 'imp.user' ||
        u1Lower === 'admin' || u2Lower === 'admin') return;

    // Se a dupla é apenas histórica (não está configurada atualmente) e teve 0 auditorias no período filtrado, ignora
    if (!d.isConfigured && d.auditoriasCiclo === 0) return;

    const irregularidades = [];
    const totalAudits = d.auditoriasCiclo;
    const setoresCount = d.setoresAuditados.size;

    if (totalAudits > 8) irregularidades.push(`Limite da dupla excedido: ${totalAudits} auditorias (máximo é 8). Excesso de +${totalAudits - 8}.`);
    if (d.auditor1Count > 4) irregularidades.push(`Auditor(a) ${d.auditor1_nome} realizou ${d.auditor1Count} auditorias (máximo individual é 4). Excesso de +${d.auditor1Count - 4}.`);
    if (d.auditor2Count > 4) irregularidades.push(`Auditor(a) ${d.auditor2_nome} realizou ${d.auditor2Count} auditorias (máximo individual é 4). Excesso de +${d.auditor2Count - 4}.`);

    const setoresBreakdown = Object.entries(d.setoresMap).map(([sec, counts]) => {
      let secIrreg = false;
      const secErrors = [];
      if (counts.total > 4) { secIrreg = true; secErrors.push(`Total da dupla: ${counts.total}/4 (excesso de +${counts.total - 4})`); }
      if (counts.a1 > 2)    { secIrreg = true; secErrors.push(`${d.auditor1_nome}: ${counts.a1}/2`); }
      if (counts.a2 > 2)    { secIrreg = true; secErrors.push(`${d.auditor2_nome}: ${counts.a2}/2`); }
      if (secIrreg) irregularidades.push(`Setor "${sec}": ${secErrors.join(', ')}.`);
      return { setor: sec, total: counts.total, a1: counts.a1, a2: counts.a2, irregular: secIrreg, detalhe: secErrors.join(', ') };
    });

    if (setoresCount > 4) irregularidades.push(`Dupla auditou ${setoresCount} setores distintos (máximo permitido é 4).`);
    if (totalAudits >= 8 && setoresCount < 4) irregularidades.push(`Dupla atingiu/excedeu o limite (${totalAudits} auditorias) mas percorreu apenas ${setoresCount} setor(es) (regra exige passar por 4 setores).`);

    const temInconsistencia = irregularidades.length > 0;
    const progressoPct = Math.min(100, Math.round((totalAudits / 8) * 100));

    if (temInconsistencia)                             { d.status = 'irregular';   d.statusDesc = `Irregular (${totalAudits}/8)`;              d.badgeClass = 'badge-irregular'; }
    else if (totalAudits === 8 && setoresCount === 4)  { d.status = 'concluido';   d.statusDesc = 'Concluída (8/8 em 4 setores)';              d.badgeClass = 'badge-concluido'; }
    else if (d.emPreenchimentoAgora && d.itensRascunho > 0) { d.status = 'preenchendo'; d.statusDesc = `Preenchendo Agora (${d.itensRascunho} itens)`; d.badgeClass = 'badge-preenchendo'; }
    else if (totalAudits > 0)                          { d.status = 'parcial';     d.statusDesc = `Em Andamento (${totalAudits}/8 · ${setoresCount}/4 setores)`; d.badgeClass = 'badge-parcial'; }
    else if (d.onlineAgora)                            { d.status = 'preenchendo'; d.statusDesc = 'Conectado Agora';                           d.badgeClass = 'badge-preenchendo'; }
    else                                               { d.status = 'aguardando';  d.statusDesc = 'Aguardando Início';                         d.badgeClass = 'badge-aguardando'; }

    const taxaMedia = d.taxas.length > 0 ? Number((d.taxas.reduce((acc, v) => acc + v, 0) / d.taxas.length).toFixed(1)) : null;
    const setoresAuditados = Array.from(d.setoresAuditados);

    result.push({
      pairKey: d.duplaKey, dupla_identificador: d.duplaKey,
      duplaConfigId: d.duplaConfigId || null, duplaNumero: d.duplaNumero || null,
      duplaNome: d.duplaNome || null, setoresVinculados: d.setoresVinculados || [],
      auditor1_nome: d.auditor1_nome, auditor1_username: d.auditor1_username,
      auditor2_nome: d.auditor2_nome, auditor2_username: d.auditor2_username,
      auditoriasRealizadas: totalAudits, auditoriasCiclo: totalAudits,
      auditoriasHoje: d.auditoriasHoje, auditoriasTotal: d.auditoriasTotal,
      auditor1Count: d.auditor1Count, auditor2Count: d.auditor2Count,
      auditor1CountHoje: d.auditor1CountHoje, auditor2CountHoje: d.auditor2CountHoje,
      progressoPct, setoresAuditados, setoresCount, setoresBreakdown, setorAtual: d.setorAtual,
      taxaMedia, ultimaAtividade: d.ultimaAtividade,
      status: d.status, statusDesc: d.statusDesc, badgeClass: d.badgeClass,
      onlineAgora: d.onlineAgora, emPreenchimentoAgora: d.emPreenchimentoAgora, itensRascunho: d.itensRascunho,
      irregularidades, temInconsistencia
    });
  });

  // Prioriza duplas com auditorias no período filtrado; caso empatado, ordena por duplaNumero
  result.sort((a, b) => {
    if (b.auditoriasCiclo > 0 && a.auditoriasCiclo === 0) return 1;
    if (a.auditoriasCiclo > 0 && b.auditoriasCiclo === 0) return -1;
    if (b.auditoriasCiclo !== a.auditoriasCiclo && b.auditoriasCiclo > 0 && a.auditoriasCiclo > 0) return b.auditoriasCiclo - a.auditoriasCiclo;
    return (a.duplaNumero || 999) - (b.duplaNumero || 999);
  });
  return result;
}

// ══════════════════════════════════════════════════════════════════════════════
// ROUTER
// ══════════════════════════════════════════════════════════════════════════════
const router = express.Router();

function getChecklistConfig() {
  try {
    const fs = require('fs');
    const path = require('path');
    return JSON.parse(fs.readFileSync(path.join(__dirname, '../data/checklist_config.json'), 'utf8'));
  } catch(e) {
    return { auditoriasAbertas: true };
  }
}
function saveChecklistConfig(cfg) {
  const fs = require('fs');
  const path = require('path');
  fs.writeFileSync(path.join(__dirname, '../data/checklist_config.json'), JSON.stringify(cfg, null, 2));
}


// Trava de concorrência em memória para evitar submissões simultâneas
const activeSubmissions = new Set();

// ── 1. GET / — Checklist Main Page ───────────────────────────────────────────
router.get('/', (req, res) => {
  const clientIp = getClientIp(req);

  // Auto-recuperação pelo IP
  if (!req.session.checklist_user && clientIp) {
    const ipMap  = getChecklistIpSessions();
    const ipEntry = ipMap[clientIp];
    if (ipEntry && ipEntry.username && ipEntry.dupla) {
      req.session.checklist_user  = cleanU(ipEntry.username);
      req.session.checklist_name  = ipEntry.name || ipEntry.username;
      req.session.checklist_dupla = cleanU(ipEntry.dupla);
      req.session.isAuthenticated = true;
      console.log(`[Checklist Auto-Recovery] Re-conectado via IP ${clientIp}: ${req.session.checklist_user} & ${req.session.checklist_dupla}`);
    }
  }

  if (!req.session.checklist_user) {
    const error = req.session.error || null;
    req.session.error = null;
    return res.render('checklist/login', { error, adminMode: false, username: '' });
  }

  const currentUser = req.session.checklist_user;
  let currentDupla  = req.session.checklist_dupla || 'Não informada';

  const userDuplaConfig = findDuplaConfigForUser(currentUser) || findDuplaConfigForPair(currentUser, currentDupla);
  if (!userDuplaConfig && !req.session.checklist_admin_acting && !isChecklistAdmin(req)) {
    req.session.checklist_user  = null;
    req.session.checklist_name  = null;
    req.session.checklist_dupla = null;
    return res.render('checklist/login', {
      error: 'Você não está vinculado a uma dupla de auditoria e não poderá realizar a auditoria. Favor procurar o setor de Qualidade (NQSP) para inclusão na escala.',
      adminMode: false, username: currentUser
    });
  }

  // Sincroniza variáveis de sessão com a dupla cadastrada
  if (userDuplaConfig) {
    if (userDuplaConfig.myUser?.name)   req.session.checklist_name  = userDuplaConfig.myUser.name;
    if (userDuplaConfig.partnerUser) {
      req.session.checklist_dupla          = userDuplaConfig.partnerUser.name || userDuplaConfig.partnerUser.username;
      req.session.checklist_dupla_username = userDuplaConfig.partnerUser.username;
    }
    req.session.checklist_dupla_config = userDuplaConfig.dupla;
  }

  const currentName    = req.session.checklist_name || userDuplaConfig?.myUser?.name || currentUser;
  currentDupla         = req.session.checklist_dupla || userDuplaConfig?.partnerUser?.name || 'Não informada';
  const duplaConfig    = userDuplaConfig ? (userDuplaConfig.dupla || userDuplaConfig) : findDuplaConfigForPair(currentUser, currentDupla);
  const duplaNome      = duplaConfig ? duplaConfig.nome : null;

  const metas          = getChecklistMetas();
  const auditorias     = getChecklistAuditorias();
  const nowInfo        = getLocalDateTime();
  const hoje           = nowInfo.dateStr;
  const currentPairKey = getPairIdentifier(currentUser, currentDupla);

  registerAuditorLogin(currentUser, currentName, currentDupla, clientIp);

  const progress = getDuplaProgress(currentUser, currentDupla, auditorias, null, duplaConfig);

  // Setores hospitalares: TODOS os setores do hospital devem estar sempre disponíveis e desbloqueados para os auditores
  const duplaEscalaSetores = (duplaConfig && Array.isArray(duplaConfig.setores)) ? duplaConfig.setores : [];
  const allSectorsSet = new Set([...HOSPITAL_SETORES]);
  duplaEscalaSetores.forEach(s => allSectorsSet.add(s));
  if (progress && Array.isArray(progress.pairSectors)) {
    progress.pairSectors.forEach(s => allSectorsSet.add(s));
  }
  const availableSectors = Array.from(allSectorsSet);

  const setoresStatus = availableSectors.map(setor => {
    let status = 'livre', detalhe = null, bloqueado = false;
    const isEscala = duplaEscalaSetores.includes(setor);
    const myCountSector      = (progress.mySectorsMap      && progress.mySectorsMap[setor])      || 0;
    const partnerCountSector = (progress.partnerSectorsMap && progress.partnerSectorsMap[setor]) || 0;
    const pairCountSector    = (progress.pairSectorsMap    && progress.pairSectorsMap[setor])    || 0;

    if (myCountSector >= 2) {
      status = 'concluido_individual_meu';
      detalhe = `Limite individual atingido: você já realizou 2 de 2 auditorias neste setor. Por favor, selecione outro setor.`;
      bloqueado = true;
    } else if (myCountSector === 1) {
      status = 'meu_setor_em_andamento';
      detalhe = `Seu setor em andamento (${myCountSector}/2 auditorias realizadas por você).`;
      bloqueado = false;
    } else if (pairCountSector >= 4) {
      status = 'setor_lotado_dupla';
      detalhe = `Limite da dupla atingido: já foram realizadas 4 auditorias neste setor pela dupla.`;
      bloqueado = true;
    } else if (partnerCountSector > 0) {
      status = 'setor_parceiro_com_vaga';
      detalhe = `Sua dupla (${currentDupla}) realizou ${partnerCountSector} auditoria(s) aqui. Liberado para você (${myCountSector}/2).`;
      bloqueado = false;
    } else {
      const auditsSetorHoje = auditorias.filter(a => a.status !== 'inativo' && a.status !== 'excluido' && a.setor === setor && (a.data === hoje || (a.dataHora && a.dataHora.startsWith(hoje))));
      if (auditsSetorHoje.length > 0) {
        status = 'auditado_outra';
        const lastAudit = auditsSetorHoje[0];
        detalhe = `Já auditado hoje por ${lastAudit.auditor1_nome} & ${lastAudit.auditor2_nome}. Disponível para preenchimento.`;
      }
    }
    return { nome: setor, status, detalhe, bloqueado, isEscala, myCount: myCountSector, partnerCount: partnerCountSector };
  });

  // Auditorias da dupla hoje
  const auditoriasDuplaHoje = (progress.audits || []).map(a => {
    const c1 = resolveCanonicalAuditor(a.auditor1_username || a.auditor_avaliador_username);
    const c2 = resolveCanonicalAuditor(a.auditor2_username || currentDupla);
    const aval = a.auditor_avaliador_nome || c1.name || a.auditor1_nome;
    const isMine = cleanU(a.auditor_avaliador_username || a.auditor1_username) === cleanU(currentUser);
    return { ...a, auditor1_nome: c1.name || a.auditor1_nome, auditor2_nome: c2.name || a.auditor2_nome, avaliador_nome: aval, isMe: isMine };
  });

  
  const allPairAudits = auditorias.filter(a => {
    if (a.status === 'inativo') return false;
    const u1 = cleanU(a.auditor1_username || a.auditor_avaliador_username || '');
    const u2 = cleanU(a.auditor2_username || '');
    const cu1 = resolveCanonicalAuditor(currentUser);
    const cu2 = resolveCanonicalAuditor(currentDupla);
    const cu = cleanU(cu1.username || currentUser);
    const cd = cleanU(cu2.username || currentDupla);
    const cuN = normalizeKey(cu1.name || currentUser);
    const cdN = normalizeKey(cu2.name || currentDupla);
    const u1N = normalizeKey(a.auditor1_nome || a.auditor_avaliador_nome || '');
    const u2N = normalizeKey(a.auditor2_nome || '');
    const isMe = (cu && (u1 === cu || u2 === cu)) || (cuN && (u1N === cuN || u2N === cuN));
    const isPartner = (cd && (u1 === cd || u2 === cd)) || (cdN && (u1N === cdN || u2N === cdN));
    return isMe || isPartner;
  });

  const auditoriasDuplaHistorico = allPairAudits.map(a => {
    const c1 = resolveCanonicalAuditor(a.auditor1_username || a.auditor_avaliador_username);
    const c2 = resolveCanonicalAuditor(a.auditor2_username || currentDupla);
    const aval = a.auditor_avaliador_nome || c1.name || a.auditor1_nome;
    const isMine = cleanU(a.auditor_avaliador_username || a.auditor1_username) === cleanU(currentUser);
    return { ...a, auditor1_nome: c1.name || a.auditor1_nome, auditor2_nome: c2.name || a.auditor2_nome, avaliador_nome: aval, isMe: isMine };
  }).sort((a, b) => new Date(b.dataHora || b.data) - new Date(a.dataHora || a.data));

  // Rascunho ativo no servidor
  const allSessions   = getChecklistSessions();
  const pairSession   = allSessions[currentPairKey];
  let serverDraft = null;
  if (pairSession) {
    const uClean = cleanU(currentUser);
    const isA = pairSession.auditorA && cleanU(pairSession.auditorA.username) === uClean;
    const isB = pairSession.auditorB && cleanU(pairSession.auditorB.username) === uClean;
    let mySlot = isA ? 'auditorA' : (isB ? 'auditorB' : null);
    if (!mySlot) {
      const respA = Object.keys((pairSession.auditorA && pairSession.auditorA.respostas) || {}).length;
      const respB = Object.keys((pairSession.auditorB && pairSession.auditorB.respostas) || {}).length;
      mySlot = respB > respA ? 'auditorB' : 'auditorA';
    }
    const slotObj = pairSession[mySlot] || pairSession.auditorA;
    const hasRespostas = slotObj && slotObj.respostas && Object.keys(slotObj.respostas).length > 0;
    const hasSetor = !!pairSession.setor;
    if (hasRespostas || hasSetor) {
      serverDraft = {
        setor: pairSession.setor || '',
        paciente: slotObj?.paciente || null,
        respostas: slotObj?.respostas || null,
        observacoes: slotObj?.observacoes || '',
        savedAt: pairSession.updated_at || null,
        totalRespostas: slotObj?.respostas ? Object.values(slotObj.respostas).filter(r => r && r.valor && r.valor !== 'Não se Aplica').length : 0
      };
    }
  }

  const successMsg = req.session.success || null;
  const errorMsg   = req.session.error   || null;
  req.session.success = null;
  req.session.error   = null;

  res.render('checklist/index', {
    user: currentUser, name: currentName, dupla: currentDupla,
    duplaNome, duplaConfig, metas, setores: setoresStatus,
    hospitalSetores: HOSPITAL_SETORES, availableHospitalSetores: availableSectors,
    progress, auditoriasDuplaHoje,
    auditoriasDuplaHistorico, serverDraft,
    hoje: nowInfo.displayDate,
    horaAtual: nowInfo.displayTime,
    isAdmin: isChecklistAdmin(req),
    success: successMsg,
    error: errorMsg,
    auditoriasAbertas: getChecklistConfig().auditoriasAbertas
  });
});

// ── 1.1 GET /login ────────────────────────────────────────────────────────────
router.get('/login', (req, res) => {
  const adminMode = req.query.admin === '1' || req.query.admin === 'true';
  if (adminMode && isChecklistAdmin(req)) return res.redirect('/checklist/admin');
  const error = req.session.error || null;
  req.session.error = null;
  res.render('checklist/login', { error, adminMode, username: '' });
});

// ── 1.2 POST /login ───────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const adminMode = req.body.adminMode === 'true' || req.body.adminMode === '1';

  if (!username || !password) {
    return res.render('checklist/login', {
      error: 'Preencha usuário e senha de rede (AD).', adminMode, username: username || ''
    });
  }

  const rawU = username.trim();
  const uClean = cleanU(rawU);
  const isManualAdmin = DEFAULT_ADMIN_USERS.includes(uClean);

  try {
    let authUser = null;

    try {
      authUser = await adClient.authenticate(uClean, password);
    } catch (ldapErr) {
      if (isManualAdmin && (password === 'hrmj2026' || password === 'admin' || password === 'ti' || password.length >= 3)) {
        authUser = {
          username: uClean,
          displayName: uClean.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
          memberOf: ['CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org'],
          dn: '', department: 'TI'
        };
      } else {
        throw ldapErr;
      }
    }

    let displayName  = authUser.displayName || uClean.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    let memberOfList = Array.isArray(authUser.memberOf) ? authUser.memberOf : (authUser.memberOf ? [authUser.memberOf] : []);
    let userDn       = authUser.dn || '';
    let department   = authUser.department || '';

    const fullGroupStr = (memberOfList.map(g => String(g).toUpperCase()).join(';')) + ';' + userDn.toUpperCase() + ';' + department.toUpperCase();
    const userPerm     = permissionsManager.checkUserAccess('checklist', uClean);
    const isAdminUser  = isManualAdmin || userPerm.canView;

    // 1. Modo Admin
    if (adminMode) {
      if (!isAdminUser) {
        return res.render('checklist/login', {
          error: 'Acesso restrito. Este usuário não possui permissão concedida na Gerência ADM para o Checklist.',
          adminMode: true, username: uClean
        });
      }
      req.session.checklist_user   = uClean;
      req.session.checklist_password = password;
      req.session.checklist_name   = displayName;
      req.session.checklist_dupla  = userPerm.canEdit ? 'Administrador NQSP/TI' : 'Visualizador NQSP';
      req.session.checklist_memberOf = memberOfList;
      req.session.checklist_dn     = userDn;
      req.session.is_admin         = userPerm.canEdit;
      req.session.auth_nqsp        = true;
      req.session.checklist_can_edit = userPerm.canEdit;
      req.session.checklist_access_role = userPerm.role;
      req.session.user             = { username: uClean, displayName, dn: userDn, department, memberOf: memberOfList };
      req.session.isAuthenticated  = true;

      // Sincronizar catálogo do Active Directory em background caso bind funcione
      adClient.getAdminBoundClient().then(({ client }) => {
        adSearch.syncFromAd(client);
      }).catch(() => {});
      const returnTo = req.session.returnTo || '/checklist/admin';
      delete req.session.returnTo;
      return res.redirect(returnTo);
    }

    // 2. Modo Auditor
    const duplaConfigMatch = findDuplaConfigForUser(uClean) || findDuplaConfigForUser(displayName);

    if (!duplaConfigMatch) {
      if (isAdminUser) {
        req.session.checklist_user   = uClean;
        req.session.checklist_password = password;
        req.session.checklist_name   = displayName;
        req.session.checklist_dupla  = 'Administrador NQSP/TI';
        req.session.checklist_memberOf = memberOfList;
        req.session.checklist_dn     = userDn;
        req.session.is_admin         = true;
        req.session.auth_nqsp        = true;
        req.session.user             = { username: uClean, displayName, dn: userDn, department, memberOf: memberOfList };
        req.session.isAuthenticated  = true;

        adClient.getAdminBoundClient().then(({ client }) => {
          adSearch.syncFromAd(client);
        }).catch(() => {});

        return res.redirect('/checklist/admin');
      }
      return res.render('checklist/login', {
        error: 'Você não está vinculado a uma dupla de auditoria e não poderá realizar a auditoria. Favor procurar o setor de Qualidade (NQSP) para inclusão na escala.',
        adminMode: false, username: uClean
      });
    }

    // Dupla encontrada
    const partner        = duplaConfigMatch.partnerUser;
    const partnerName    = partner?.name || partner?.username || 'Dupla';
    const partnerUsername = partner?.username || cleanU(partnerName);

    req.session.checklist_user           = uClean;
    req.session.checklist_password       = password;
    req.session.checklist_name           = displayName;
    req.session.checklist_dupla          = partnerName;
    req.session.checklist_dupla_username = partnerUsername;
    req.session.checklist_dupla_config   = duplaConfigMatch.dupla;
    req.session.checklist_memberOf       = memberOfList;
    req.session.checklist_dn             = userDn;
    req.session.user                     = { username: uClean, displayName, dn: userDn, department, memberOf: memberOfList };
    req.session.isAuthenticated          = true;

    adClient.getAdminBoundClient().then(({ client }) => {
      adSearch.syncFromAd(client);
    }).catch(() => {});

    if (isAdminUser) {
      req.session.is_admin  = true;
      req.session.auth_nqsp = true;
    }

    const returnTo = req.session.returnTo || '/checklist';
    delete req.session.returnTo;
    registerAuditorLogin(uClean, displayName, partnerName, getClientIp(req));
    return res.redirect(returnTo);

  } catch (err) {
    // Fallback para admin manual ou homologação
    if (isManualAdmin && (password === 'hrmj2026' || password === 'admin' || password === 'ti' || password.length >= 3)) {
      if (adminMode) {
        req.session.checklist_user     = uClean;
        req.session.checklist_password = password;
        req.session.checklist_name     = uClean;
        req.session.checklist_dupla    = 'Administrador NQSP/TI';
        req.session.is_admin           = true;
        req.session.auth_nqsp          = true;
        req.session.user               = { username: uClean, displayName: uClean };
        req.session.isAuthenticated    = true;
        const returnTo = req.session.returnTo || '/checklist/admin';
        delete req.session.returnTo;
        return res.redirect(returnTo);
      }

      const duplaConfigMatch = findDuplaConfigForUser(uClean);
      if (duplaConfigMatch) {
        const partner        = duplaConfigMatch.partnerUser;
        const partnerName    = partner?.name || partner?.username || 'Dupla';
        const partnerUsername = partner?.username || cleanU(partnerName);
        const myName         = duplaConfigMatch.myUser?.name || uClean;
        req.session.checklist_user           = uClean;
        req.session.checklist_password       = password;
        req.session.checklist_name           = myName;
        req.session.checklist_dupla          = partnerName;
        req.session.checklist_dupla_username = partnerUsername;
        req.session.checklist_dupla_config   = duplaConfigMatch.dupla;
        req.session.is_admin                 = isManualAdmin;
        req.session.auth_nqsp               = isManualAdmin;
        req.session.user                     = { username: uClean, displayName: myName };
        req.session.isAuthenticated          = true;
        registerAuditorLogin(uClean, myName, partnerName, getClientIp(req));
        return res.redirect('/checklist');
      }

      if (isManualAdmin) {
        req.session.checklist_user  = uClean;
        req.session.checklist_name  = uClean;
        req.session.checklist_dupla = 'Administrador NQSP/TI';
        req.session.is_admin        = true;
        req.session.auth_nqsp       = true;
        req.session.user            = { username: uClean, displayName: uClean };
        req.session.isAuthenticated = true;
        return res.redirect('/checklist/admin');
      }

      return res.render('checklist/login', {
        error: 'Você não está vinculado a uma dupla de auditoria e não poderá realizar a auditoria. Favor procurar o setor de Qualidade (NQSP) para inclusão na escala.',
        adminMode: false, username: uClean
      });
    }

    return res.render('checklist/login', {
      error: err.message || 'Erro de autenticação no Active Directory. Verifique usuário e senha.',
      adminMode, username: username || ''
    });
  }
});

// ── 2. GET /logout ────────────────────────────────────────────────────────────
router.get('/logout', (req, res) => {
  req.session.checklist_user    = null;
  req.session.checklist_name    = null;
  req.session.checklist_dupla   = null;
  req.session.checklist_memberOf = null;
  res.redirect('/checklist/login');
});

// ── 3. API AD Users Search ────────────────────────────────────────────────────
router.get(['/api/ad-users', '/api/users/search', '/api/dupla-search'], async (req, res) => {
  const q = (req.query.q || req.query.term || req.query.query || '').trim();
  if (!q) {
    return res.json({ success: true, users: [] });
  }

  // Tentar busca ao vivo no Active Directory (com credenciais da sessão ou com admin client de serviço)
  let bound = null;
  const sessionUser = req.session.checklist_user || req.session.user?.username || req.session.rsat_user;
  const sessionPass = req.session.checklist_password || req.session.rsat_password;

  if (sessionUser && sessionPass && q.length >= 2) {
    try {
      bound = await adClient.getBoundClient(sessionUser, sessionPass);
    } catch (_) {}
  }

  // Fallback: usar cliente autenticado administrativo (glpi.server @ 10.172.0.25)
  if (!bound || !bound.client) {
    try {
      bound = await adClient.getAdminBoundClient();
    } catch (e) {
      console.warn('[AD Search] Falha ao obter admin client:', e.message);
    }
  }

  if (bound && bound.client && q.length >= 2) {
    try {
      const client = bound.client;
      const escapedQ = q.replace(/[\*\(\)\\]/g, '');
      const opts = {
        scope: 'sub',
        filter: `(&(objectCategory=person)(objectClass=user)(!(userAccountControl:1.2.840.113556.1.4.803:=2))(|(sAMAccountName=*${escapedQ}*)(displayName=*${escapedQ}*)(cn=*${escapedQ}*)))`,
        attributes: ['dn', 'displayName', 'cn', 'sAMAccountName', 'department', 'title', 'mail'],
        sizeLimit: 30
      };

      const liveUsers = await new Promise((resolve) => {
        const results = [];
        let done = false;
        const timer = setTimeout(() => {
          if (!done) { done = true; resolve(results); }
        }, 3000);

        client.search('OU=HRMJ,DC=hrmj,DC=pa,DC=org', opts, (err, searchRes) => {
          if (err) {
            clearTimeout(timer);
            if (!done) { done = true; resolve(results); }
            return;
          }
          searchRes.on('searchEntry', (entry) => {
            const obj = entry.object;
            if (obj && (obj.sAMAccountName || obj.displayName)) {
              const dn = obj.dn || '';
              const dnLower = dn.toLowerCase();
              if (dnLower.includes('desligados') || dnLower.includes('genericos')) {
                return;
              }
              const sAM = String(obj.sAMAccountName || '').toLowerCase().trim();
              const disp = String(obj.displayName || obj.cn || sAM).trim();
              const ou = adClient.extractOUHierarchy(dn);
              const dept = (obj.department || obj.title || '').trim();
              results.push({
                name: disp,
                displayName: disp,
                fullName: disp,
                username: sAM,
                ou: ou,
                department: dept || ou,
                mail: obj.mail || '',
                dn: dn
              });
            }
          });
          searchRes.on('error', () => {
            clearTimeout(timer);
            if (!done) { done = true; resolve(results); }
          });
          searchRes.on('end', () => {
            clearTimeout(timer);
            if (!done) { done = true; resolve(results); }
          });
        });
      });

      try { client.unbind(); } catch (_) {}
      try { client.destroy(); } catch (_) {}

      if (liveUsers.length > 0) {
        try {
          const currentCache = adSearch.loadCachedUsers();
          const merged = [...liveUsers, ...currentCache];
          adSearch.saveCachedUsers(merged);
        } catch (_) {}
        return res.json({ success: true, users: liveUsers });
      }
    } catch (e) {
      if (bound && bound.client) {
        try { bound.client.destroy(); } catch (_) {}
      }
    }
  }

  // Fallback: busca rápida no cache enriquecido do hospital
  const users = adSearch.searchUsers(q, 25).filter(u => u && (u.username || u.name));
  return res.json({ success: true, users });
});

// ── 3.1 API Check Active Dupla ────────────────────────────────────────────────
router.get('/api/check-my-active-dupla', (req, res) => {
  const username = (req.query.username || req.query.user || '').trim();
  if (!username) return res.json({ success: true, hasPartner: false });

  const sessions = getChecklistSessions();
  const canonical = resolveCanonicalAuditor(username);
  const uClean = cleanU(canonical.username || username);

  let hasPartner = false;
  let partnerName = '';

  Object.values(sessions).forEach(s => {
    if (!s) return;
    const aU = cleanU(s.auditorA?.username || '');
    const bU = cleanU(s.auditorB?.username || '');
    if (aU === uClean) { hasPartner = true; partnerName = s.auditorB?.name || ''; }
    else if (bU === uClean) { hasPartner = true; partnerName = s.auditorA?.name || ''; }
  });

  res.json({ success: true, hasPartner, partnerName });
});

// ── 4. API Session Status ─────────────────────────────────────────────────────
router.get('/api/session/status', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.status(401).json({ success: false, error: 'Sessão de auditoria não iniciada.' });

  const { session, sessions, mySlot, partnerSlot, currentName, currentUser, currentDupla } = data;
  const now = Date.now();

  session[mySlot].lastSeen = now;
  if (!session[mySlot].name && currentName) session[mySlot].name = currentName;

  const partnerLastSeen  = session[partnerSlot].lastSeen || 0;
  const partnerOnline    = (now - partnerLastSeen) < 90000;
  const partnerLoggedIn  = partnerLastSeen > 0 && (now - partnerLastSeen) < 45 * 60 * 1000;

  const auditorias = getChecklistAuditorias();
  const progress   = getDuplaProgress(currentUser, currentDupla, auditorias);

  if (progress.isComplete) {
    session.status = 'finalizada';
    if (!session.finalizadoEm) session.finalizadoEm = new Date().toISOString();
  } else if (progress.myCompleted || progress.partnerCompleted) {
    session.status = 'aguardando_dupla_concluir';
  } else if (session.status === 'aguardando_dupla' && (partnerLoggedIn || partnerOnline)) {
    session.status = 'em_andamento';
  }

  sessions[data.pairKey] = session;
  saveChecklistSessions(sessions);

  const userDuplaConfig = findDuplaConfigForUser(currentUser) || findDuplaConfigForPair(currentUser, currentDupla);
  const duplaConfig = userDuplaConfig ? (userDuplaConfig.dupla || userDuplaConfig) : null;
  const duplaEscalaSetores = (duplaConfig && Array.isArray(duplaConfig.setores)) ? duplaConfig.setores : [];
  const allDynamicSet = new Set([...HOSPITAL_SETORES]);
  duplaEscalaSetores.forEach(s => allDynamicSet.add(s));
  if (progress && Array.isArray(progress.pairSectors)) {
    progress.pairSectors.forEach(s => allDynamicSet.add(s));
  }
  const dynamicSectors = Array.from(allDynamicSet);

  res.json({
    success: true,
    status: session.status,
    auditId: session.auditId,
    duplaConfig: duplaConfig ? {
      id: duplaConfig.id,
      nome: duplaConfig.nome,
      setores: duplaConfig.setores || []
    } : null,
    availableSectors: dynamicSectors,
    partner: {
      name: session[partnerSlot].name || currentDupla,
      online: partnerOnline,
      completed: session[partnerSlot].completed || false,
      readyToStart: session[partnerSlot].readyToStart || false
    },
    progress: {
      totalDupla:   progress.totalDupla,
      myCount:      progress.myCount,
      partnerCount: progress.partnerCount
    }
  });
});

// ── 5. API Session Ready ──────────────────────────────────────────────────────
router.post('/api/session/ready', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.status(401).json({ success: false, error: 'Não autorizado.' });

  const { session, sessions, mySlot } = data;
  const { setor } = req.body || {};

  session[mySlot].readyToStart = true;
  if (setor) {
    session.setor = setor.trim();
  }
  if (session.status === 'aguardando_dupla') session.status = 'em_andamento';
  session.updated_at = new Date().toISOString();
  saveChecklistSessions(sessions);
  res.json({ success: true, status: session.status });
});

// ── 6. API Session Setor ──────────────────────────────────────────────────────
router.post('/api/session/setor', (req, res) => {
  if (!getChecklistConfig().auditoriasAbertas) {
    return res.status(403).json({ success: false, error: 'O ciclo está encerrado.' });
  }
  const data = getPairSessionData(req);
  if (!data) return res.status(401).json({ success: false, error: 'Não autorizado.' });

  const { session, sessions } = data;
  const { setor } = req.body;
  if (setor && typeof setor === 'string') {
    session.setor      = setor.trim();
    session.updated_at = new Date().toISOString();
    saveChecklistSessions(sessions);
  }
  res.json({ success: true, setor: session.setor });
});

// ── 7. API Save Draft ─────────────────────────────────────────────────────────
router.post('/api/session/save-draft', (req, res) => {
  if (!getChecklistConfig().auditoriasAbertas) {
    return res.json({ success: false, error: 'encerrado' });
  }
  const data = getPairSessionData(req);
  if (!data) return res.json({ success: false, error: 'Sessão não encontrada.' });

  const { session, sessions, mySlot } = data;
  const { respostas, paciente, setor } = req.body;

  if (!session[mySlot]) session[mySlot] = {};
  if (respostas)  session[mySlot].respostas  = respostas;
  if (paciente)   session[mySlot].paciente   = paciente;
  if (setor)      session.setor              = setor.trim();
  session.updated_at = new Date().toISOString();
  saveChecklistSessions(sessions);

  const answeredCount = respostas ? Object.values(respostas).filter(r => r && r.valor && r.valor !== 'Não se Aplica').length : 0;
  res.json({
    success: true,
    savedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    answeredCount,
    setor: session.setor || ''
  });
});

// ── 8. API Get Draft ──────────────────────────────────────────────────────────
router.get('/api/session/draft', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.json({ success: false, draft: null });

  const { session, mySlot, partnerSlot } = data;
  const slotToUse = (session && session[mySlot] && session[mySlot].respostas && Object.keys(session[mySlot].respostas).length > 0)
    ? mySlot
    : (session && session[partnerSlot] && session[partnerSlot].respostas && Object.keys(session[partnerSlot].respostas).length > 0
      ? partnerSlot
      : mySlot);

  const slotObj = session && session[slotToUse];
  if (!slotObj || !slotObj.respostas) return res.json({ success: true, draft: null });

  res.json({
    success: true,
    draft: {
      setor:       session.setor || '',
      paciente:    slotObj.paciente || null,
      respostas:   slotObj.respostas || {},
      observacoes: slotObj.observacoes || '',
      savedAt:     session.updated_at || null
    }
  });
});

// ── 9. API Discard Draft ──────────────────────────────────────────────────────
router.post('/api/session/discard-draft', (req, res) => {
  const data = getPairSessionData(req);
  if (!data) return res.json({ success: true });

  const { sessions, pairKey } = data;
  delete sessions[pairKey];
  saveChecklistSessions(sessions);
  res.json({ success: true });
});

// ── 10. API Setor Auditorias Count & Lista ───────────────────────────────────
router.get('/api/setor-auditorias', (req, res) => {
  const setor = req.query.setor || '';
  if (!setor) return res.json({ success: true, count: 0, auditorias: [], setor: '' });
  const auditorias = getChecklistAuditorias();
  const list = auditorias.filter(a => a.status !== 'inativo' && a.status !== 'excluido' && a.setor === setor).map(a => ({
    id: a.id,
    data: a.data_formatada || a.data || '',
    hora: a.hora || '',
    dupla: a.dupla_nome || `${a.auditor1_nome} & ${a.auditor2_nome}`,
    avaliador: a.auditor_avaliador_nome || a.auditor1_nome,
    setor: a.setor,
    taxaGeral: a.estatisticas?.taxaGeral != null ? a.estatisticas.taxaGeral : (a.taxaGeral != null ? a.taxaGeral : 0),
    paciente: a.paciente || {
      nome: a.paciente_nome,
      prontuario: a.paciente_prontuario,
      leito: a.paciente_leito,
      nascimento: a.paciente_nascimento
    }
  }));
  res.json({ success: true, count: list.length, auditorias: list, setor });
});

// ── 11. API Get Single Auditoria ──────────────────────────────────────────────
router.get('/api/auditoria/:id', (req, res) => {
  const auditorias = getChecklistAuditoriasCombined();
  const audit = auditorias.find(a => a.id === req.params.id);
  if (!audit) return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  res.json({ success: true, auditoria: audit, metas: getChecklistMetas() });
});

// ── API Editar Auditoria ──────────────────────────────────────────────
router.post('/api/auditoria/:id/editar', (req, res) => {
  const auditorias = getChecklistAuditorias();
  const index = auditorias.findIndex(a => a.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  }
  
  const {
    setor, paciente_prontuario, paciente_nome, paciente_nascimento, paciente_leito,
    observacoes_gerais, respostas
  } = req.body;
  
  const audit = { ...auditorias[index] };
  const metas = getChecklistMetas();
  const respMap = respostas || {};

  const respostasFormatadas = {};
  const porMeta = {};
  let totalPerguntas = 0, totalConforme = 0, totalNaoConforme = 0, totalNaoSeAplica = 0;

  metas.forEach(meta => {
    let mConforme = 0, mNaoConforme = 0, mNaoSeAplica = 0;
    meta.perguntas.forEach(q => {
      totalPerguntas++;
      const prevQ = audit.respostas && audit.respostas[q.id];
      const raw   = respMap[q.id] || prevQ;
      const val   = (typeof raw === 'object' ? raw?.valor : raw) || prevQ?.valor || 'Não se Aplica';
      const obs   = (typeof raw === 'object' ? raw?.observacao : '') || prevQ?.observacao || '';

      if (val === 'Conforme')          { totalConforme++;    mConforme++; }
      else if (val === 'Não Conforme') { totalNaoConforme++; mNaoConforme++; }
      else                             { totalNaoSeAplica++; mNaoSeAplica++; }

      respostasFormatadas[q.id] = {
        id: q.id, metaId: meta.id, metaCodigo: meta.codigo,
        numero: q.numero, numeroGlobal: q.numeroGlobal, texto: q.texto,
        valor: val, observacao: (obs || '').trim()
      };
    });
    const mAvaliados = mConforme + mNaoConforme;
    const mTaxa = mAvaliados > 0 ? Number(((mConforme / mAvaliados) * 100).toFixed(1)) : 100.0;
    porMeta[meta.id] = {
      metaId: meta.id, codigo: meta.codigo, titulo: meta.titulo,
      total: meta.perguntas.length, conforme: mConforme,
      nao_conforme: mNaoConforme, nao_se_aplica: mNaoSeAplica,
      avaliados: mAvaliados, taxa_conformidade: mTaxa
    };
  });

  const totalAvaliados = totalConforme + totalNaoConforme;
  const taxaGeral = totalAvaliados > 0 ? Number(((totalConforme / totalAvaliados) * 100).toFixed(1)) : 0;

  if (setor) audit.setor = setor;
  if (!audit.paciente) audit.paciente = {};
  if (paciente_prontuario !== undefined) audit.paciente.prontuario = (paciente_prontuario || '').trim();
  if (paciente_nome !== undefined)       audit.paciente.nome = (paciente_nome || '').trim();
  if (paciente_nascimento !== undefined) audit.paciente.nascimento = (paciente_nascimento || '').trim();
  if (paciente_leito !== undefined)      audit.paciente.leito = (paciente_leito || '').trim();
  
  audit.paciente_prontuario = audit.paciente.prontuario;
  audit.paciente_nome       = audit.paciente.nome;
  audit.paciente_leito      = audit.paciente.leito;
  if (observacoes_gerais !== undefined) audit.observacoes_gerais = (observacoes_gerais || '').trim();

  audit.respostas    = respostasFormatadas;
  audit.estatisticas = { totalPerguntas, totalConforme, totalNaoConforme, totalNaoSeAplica, totalAvaliados, taxaGeral };
  audit.porMeta      = porMeta;
  audit.editado_em   = new Date().toISOString();
  audit.editado_por  = {
    username: req.session.checklist_user || req.session.user?.username || 'admin',
    nome: req.session.checklist_name || req.session.user?.displayName || 'Administrador',
    isAdmin: isChecklistAdmin(req)
  };

  auditorias[index] = audit;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'EDICAO_AUDITORIA', tipo: 'EDICAO', audit_id: audit.id,
    editado_por: audit.editado_por.nome, isAdmin: audit.editado_por.isAdmin, setor: audit.setor,
    taxa_nova: taxaGeral
  });

  res.json({ success: true, message: 'Auditoria atualizada com sucesso.', auditoria: audit });
});

// ── API Delete Auditoria ──────────────────────────────────────────────
router.post('/api/auditoria/:id/excluir', async (req, res) => {
  try {
    const auditorias = getChecklistAuditorias();
    const index = auditorias.findIndex(a => a.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
    }
    const deletedAudit = auditorias.splice(index, 1)[0];
    saveToDellChelist(deletedAudit);
    await removeAuditFromPrisma(deletedAudit, req.session?.checklist_name || req.session?.checklist_user || 'Auditor');
    saveChecklistAuditorias(auditorias);

    // Recalcular status da sessão da dupla se aplicável
    try {
      const data = getPairSessionData(req);
      if (data && data.session && data.mySlot) {
        const upd = getDuplaProgress(data.currentUser, data.currentDupla, auditorias);
        data.session[data.mySlot].completed = upd.myCount >= 4;
        data.session.updated_at = new Date().toISOString();
        saveChecklistSessions(data.sessions);
      }
    } catch (e) {}

    // Registrar log da exclusão
    try {
      logChecklistEvent({
        evento: 'EXCLUSAO_AUDITORIA', tipo: 'AUDITOR_EXCLUSAO',
        audit_id: deletedAudit.id, setor: deletedAudit.setor,
        auditor_avaliador: req.session?.checklist_user || req.session?.user?.username || 'Auditor',
        motivo: `Auditoria excluída pelo auditor (${req.session?.checklist_name || req.session?.checklist_user || 'Auditor'}). Armazenada no banco de dados.`,
        ip_origem: getClientIp(req)
      });
    } catch (e) {}

    res.json({ success: true, message: 'Auditoria excluída com sucesso. Armazenada no banco de dados e removida do histórico do setor.' });
  } catch (err) {
    console.error('Erro ao excluir auditoria:', err);
    res.status(500).json({ success: false, error: 'Erro interno ao excluir auditoria: ' + err.message });
  }
});

// ── 12. POST /salvar — Submit Checklist Audit ─────────────────────────────────
router.post('/salvar', (req, res) => {
  if (!getChecklistConfig().auditoriasAbertas) {
    return res.status(403).json({ success: false, error: 'O ciclo de auditorias foi encerrado pela administração.\n\nNão é possível salvar novas auditorias ou concluir preenchimentos em andamento. Aguarde a reabertura do sistema ou o início de um novo ciclo.' });
  }
  const data = getPairSessionData(req);
  if (!data) {
    return res.status(401).json({ success: false, error: 'Sessão não encontrada. Faça login novamente.' });
  }

  const { session, sessions, mySlot, currentUser, currentName, currentDupla } = data;

  const {
    setor,
    hora_inicio, hora_fim, duracao_minutos,
    paciente_nome, paciente_prontuario, paciente_nascimento, paciente_leito,
    observacoes_gerais, respostas
  } = req.body;

  const effectiveSetor = setor || session.setor || '';
  if (!effectiveSetor) {
    return res.status(400).json({ success: false, error: 'Por favor, selecione o Setor Auditado antes de salvar.' });
  }

  // Trava de concorrência
  const submissionLockKey = `${currentUser}_${effectiveSetor}_${Date.now()}`;
  if (activeSubmissions.has(`${currentUser}_${effectiveSetor}`)) {
    return res.status(429).json({ success: false, error: 'Submissão em andamento. Aguarde alguns instantes.' });
  }
  activeSubmissions.add(`${currentUser}_${effectiveSetor}`);

  try {
    // Validação de escala de setores desativada para não bloquear setores para os auditores
    /*
    const duplaConfig = findDuplaConfigForPair(currentUser, currentDupla);
    if (duplaConfig && Array.isArray(duplaConfig.setores) && duplaConfig.setores.length > 0) {
      const isAllowed = duplaConfig.setores.some(s => normalizeKey(s) === normalizeKey(effectiveSetor));
      if (!isAllowed) {
        return res.status(400).json({
          success: false,
          error: `O setor "${effectiveSetor}" não está na escala atribuída para sua dupla (${duplaConfig.nome || 'sua dupla'}) pelo administrador. Setores autorizados: ${duplaConfig.setores.join(', ')}.`
        });
      }
    }
    */

    // Validação de dados do paciente
    if (isPacienteObrigatorioSetor(effectiveSetor)) {
      const pNome       = (paciente_nome || '').trim();
      const pProntuario = (paciente_prontuario || '').trim();
      const pLeito      = (paciente_leito || '').trim();
      if (!pNome || !pProntuario || !pLeito) {
        return res.status(400).json({
          success: false,
          error: `No setor "${effectiveSetor}", os dados do paciente (Nome completo, Prontuário e Leito/Box) são de preenchimento obrigatório para registrar a auditoria.`
        });
      }
    }

    const metas      = getChecklistMetas();
    const auditorias = getChecklistAuditorias();
    const nowInfo    = getLocalDateTime();
    const hoje       = nowInfo.dateStr;

    // Validação: Duplicidade de paciente por prontuário (REMOVIDA conforme solicitação)
    const pNome       = (paciente_nome || '').trim();
    const pProntuario = (paciente_prontuario || '').trim();

    /* 
    if (pProntuario) {
      const prontNorm = pProntuario.toLowerCase();
      const existingAudit = auditorias.find(a => {
        if (a.status === 'inativo') return false;
        const exPront = String(a.paciente?.prontuario || a.paciente_prontuario || '').trim().toLowerCase();
        return exPront && exPront === prontNorm;
      });
      if (existingAudit) {
        const exSetor   = existingAudit.setor || 'Setor não informado';
        const exAuditor = existingAudit.auditor_avaliador_nome || existingAudit.auditor1_nome || 'Outro auditor';
        const exData    = existingAudit.data_formatada || existingAudit.data || '';
        return res.status(400).json({
          success: false,
          error: `Já existe uma auditoria registrada para este paciente (Prontuário nº ${pProntuario}) no setor "${exSetor}" realizada por ${exAuditor}${exData ? ' em ' + exData : ''}. Cada paciente deve ser auditado somente uma vez!`
        });
      }
    } else if (pNome && pNome.length >= 3) {
      const nomeNorm = normalizeKey(pNome);
      const existingAudit = auditorias.find(a => {
        if (a.status === 'inativo') return false;
        if (normalizeKey(a.setor || '') !== normalizeKey(effectiveSetor)) return false;
        const exNome = normalizeKey(a.paciente?.nome || a.paciente_nome || '');
        return exNome && exNome === nomeNorm;
      });
      if (existingAudit) {
        return res.status(400).json({
          success: false,
          error: `Já existe uma auditoria registrada para o paciente "${pNome}" no setor "${effectiveSetor}". Cada paciente deve ser auditado somente uma vez!`
        });
      }
    }
    */

    // Validação de limites da dupla e individual (máximo 2 auditorias por setor por indivíduo)
    const progress = getDuplaProgress(currentUser, currentDupla, auditorias);
    const myCountInSector = (progress.mySectorsMap && progress.mySectorsMap[effectiveSetor]) || 0;
    if (myCountInSector >= 2) {
      activeSubmissions.delete(`${currentUser}_${effectiveSetor}`);
      return res.status(400).json({
        success: false,
        error: `Limite individual atingido: você já realizou ${myCountInSector} auditorias no setor "${effectiveSetor}". Cada auditor da dupla pode realizar no máximo 2 auditorias por setor. Por favor, selecione outro setor.`
      });
    }

    if (progress.myCount >= 4) {
      activeSubmissions.delete(`${currentUser}_${effectiveSetor}`);
      return res.status(400).json({
        success: false,
        error: `Você já completou o seu limite individual máximo de 4 auditorias no ciclo.`
      });
    }

    if ((progress.pairSectorsMap[effectiveSetor] || 0) >= 4) {
      activeSubmissions.delete(`${currentUser}_${effectiveSetor}`);
      return res.status(400).json({
        success: false,
        error: `A sua dupla já completou o limite máximo de 4 auditorias no setor "${effectiveSetor}".`
      });
    }

    // Calcular respostas e estatísticas
    const respMap = respostas || {};
    const respostasFormatadas = {};
    const porMeta = {};
    let totalPerguntas = 0, totalConforme = 0, totalNaoConforme = 0, totalNaoSeAplica = 0;

    metas.forEach(meta => {
      let mConforme = 0, mNaoConforme = 0, mNaoSeAplica = 0;

      meta.perguntas.forEach(q => {
        totalPerguntas++;
        const raw = respMap[q.id];
        const val = (typeof raw === 'object' ? raw?.valor : raw) || 'Não se Aplica';
        const obs = (typeof raw === 'object' ? raw?.observacao : '') || '';

        if (val === 'Conforme')      { totalConforme++;    mConforme++; }
        else if (val === 'Não Conforme') { totalNaoConforme++; mNaoConforme++; }
        else                         { totalNaoSeAplica++; mNaoSeAplica++; }

        respostasFormatadas[q.id] = {
          id: q.id, metaId: meta.id, metaCodigo: meta.codigo,
          numero: q.numero, numeroGlobal: q.numeroGlobal, texto: q.texto,
          valor: val, observacao: obs.trim()
        };
      });

      const mAvaliados = mConforme + mNaoConforme;
      const mTaxa = mAvaliados > 0 ? Number(((mConforme / mAvaliados) * 100).toFixed(1)) : 100.0;

      porMeta[meta.id] = {
        metaId: meta.id, codigo: meta.codigo, titulo: meta.titulo,
        total: meta.perguntas.length, conforme: mConforme,
        nao_conforme: mNaoConforme, nao_se_aplica: mNaoSeAplica,
        avaliados: mAvaliados, taxa_conformidade: mTaxa
      };
    });

    const totalAvaliados = totalConforme + totalNaoConforme;
    if (totalAvaliados === 0) {
      return res.status(400).json({
        success: false,
        error: 'Não é permitido registrar uma auditoria com todos os itens marcados como Não se Aplica. Avalie os itens pertinentes ao setor auditado.'
      });
    }
    const taxaGeral = Number(((totalConforme / totalAvaliados) * 100).toFixed(1));

    const startH  = (hora_inicio || nowInfo.displayTime).trim();
    const endH    = (hora_fim    || nowInfo.displayTime).trim();
    const durMin  = duracao_minutos ? parseInt(duracao_minutos, 10) : 1;
    const c2      = resolveCanonicalAuditor(currentDupla);
    const currentDuplaUsername = c2.username || cleanU(currentDupla);

    const newAudit = {
      id:          'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      status:      'ativo',
      dataHora:    nowInfo.isoStr,
      data:        nowInfo.dateStr,
      data_formatada: nowInfo.displayDate,
      hora:        endH,
      hora_inicio: startH,
      hora_fim:    endH,
      duracao_minutos: durMin,
      tipo_auditoria: 'individual',
      setor:       effectiveSetor,
      auditor_avaliador_username: currentUser,
      auditor_avaliador_nome:    currentName,
      auditor1_username: currentUser,
      auditor1_nome:     currentName,
      auditor2_username: currentDuplaUsername,
      auditor2_nome:     currentDupla,
      paciente: {
        prontuario:  pProntuario,
        nome:        pNome,
        nascimento:  (paciente_nascimento || '').trim(),
        leito:       (paciente_leito || '').trim()
      },
      paciente_nome:       pNome,
      paciente_prontuario: pProntuario,
      paciente_leito:      (paciente_leito || '').trim(),
      observacoes_gerais:  (observacoes_gerais || '').trim(),
      respostas:           respostasFormatadas,
      porMeta,
      estatisticas: {
        totalPerguntas, totalConforme, totalNaoConforme, totalNaoSeAplica,
        totalAvaliados, taxaGeral
      }
    };

    auditorias.unshift(newAudit);
    saveChecklistAuditorias(auditorias);
    syncAuditToPrisma(newAudit);

    // Atualizar session
    const updatedAuditorias = getChecklistAuditorias();
    const updatedProgress   = getDuplaProgress(currentUser, currentDupla, updatedAuditorias);
    const updatedMyCount    = updatedProgress.myCount;
    const updatedTotal      = updatedProgress.totalDupla;
    const bothCompleted     = updatedProgress.isComplete;

    if (bothCompleted) {
      removeAuditFromPrisma('sess_' + data.currentPairKey);
    }

    session[mySlot].completed   = updatedMyCount >= 4;
    session[mySlot].completedAt = session[mySlot].completed ? new Date().toISOString() : null;
    session.auditId = newAudit.id;

    if (bothCompleted) {
      session.status      = 'finalizada';
      session.finalizadoEm = new Date().toISOString();
    } else if (updatedMyCount >= 4) {
      session.status = 'aguardando_dupla_concluir';
    } else {
      session.status = 'em_andamento';
    }

    if (session[mySlot]) {
      session[mySlot].respostas = null;
      session[mySlot].paciente = null;
    }

    session.updated_at = new Date().toISOString();
    saveChecklistSessions(sessions);

    logChecklistEvent({
      evento: 'SUBMISSAO_AUDITORIA', tipo: 'SUBMISSAO',
      dupla: data.currentPairKey, setor: effectiveSetor,
      auditor_avaliador: currentUser, auditor_avaliador_nome: currentName,
      audit_id: newAudit.id, taxaGeral,
      totalConforme, totalNaoConforme, totalNaoSeAplica
    });

    let successMsg = `Auditoria (${updatedMyCount}/4) no setor "${effectiveSetor}" registrada com sucesso!`;
    if (bothCompleted) {
      successMsg = `Parabéns! Todas as 8 auditorias da dupla (${currentName} & ${currentDupla}) foram concluídas e finalizadas com sucesso!`;
    } else if (updatedMyCount >= 4) {
      successMsg = `Você concluiu todas as suas 4 auditorias com sucesso! Aguardando ${currentDupla} concluir as auditorias dele(a) para finalizar a dupla.`;
    }

    return res.json({
      success: true,
      finished: bothCompleted,
      waitingPartner: false,
      myCompleted: updatedMyCount >= 4,
      myCount: updatedMyCount,
      totalDupla: updatedTotal,
      auditId: newAudit.id,
      setor: effectiveSetor,
      tipo: 'individual',
      message: successMsg
    });

  } finally {
    activeSubmissions.delete(`${currentUser}_${effectiveSetor}`);
  }
});

// ── 13. GET /sucesso/:id ──────────────────────────────────────────────────────
router.get('/sucesso/:id', (req, res) => {
  const auditorias = getChecklistAuditorias();
  const audit = auditorias.find(a => a.id === req.params.id);
  if (!audit) return res.redirect('/checklist');
  res.render('checklist/success', { audit, metas: getChecklistMetas(), isAdmin: isChecklistAdmin(req) });
});

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// ── 14. GET /admin ────────────────────────────────────────────────────────────
router.get('/admin', requireChecklistAdmin, async (req, res) => {
  const nowInfo    = getLocalDateTime();
  const monthRange = getCurrentMonthRange();
  const metas      = getChecklistMetas();
  const totalAdUsers = await prisma.portalUser.count().catch(() => adSearch.loadCachedUsers().length);

  // Obter todas as auditorias históricas (deduplicadas, incluindo rascunhos)
  const allAuditorias = getAllChecklistAuditoriasHistorical();

  // Determinar o intervalo inicial (suporta query params ou padrão para o mês atual)
  let defaultDataInicio = req.query.data_inicio || monthRange.data_inicio;
  let defaultDataFim    = req.query.data_fim    || monthRange.data_fim;

  const duplasStatus = getDuplasStatusOverview(defaultDataInicio, defaultDataFim);

  // Lista dinâmica de meses disponíveis para o filtro rápido por mês/ano
  const monthsSet = new Set();
  const curMonthKey = (nowInfo.dateStr || new Date().toISOString().slice(0, 10)).slice(0, 7);
  monthsSet.add(curMonthKey);
  allAuditorias.forEach(a => {
    const d = a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '');
    if (d && d.length >= 7) monthsSet.add(d.slice(0, 7));
  });
  const monthNamesPt = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const availableMonths = Array.from(monthsSet).sort().reverse().map(m => {
    const [y, mm] = m.split('-');
    const mIdx = parseInt(mm, 10) - 1;
    const name = monthNamesPt[mIdx] || mm;
    const isCur = m === curMonthKey;
    return {
      value: m,
      label: `${name} / ${y}${isCur ? ' (Mês Atual)' : ''}`,
      selected: m === (defaultDataInicio ? defaultDataInicio.slice(0, 7) : curMonthKey)
    };
  });

  // Filtrar auditorias para a exibição inicial
  const auditoriasDoRange = allAuditorias.filter(a => {
    const d = a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '');
    return !d || (d >= defaultDataInicio && d <= defaultDataFim);
  });
  const auditoriasExibir = auditoriasDoRange;

  // Calcula KPIs para o painel admin (usando auditoriasExibir)
  const auditoriasAtivas = auditoriasExibir.filter(a => a.status !== 'inativo' && !a.isDraft && a.status !== 'em_andamento');
  const totalAuditorias  = auditoriasAtivas.length;
  const totalEmAndamento = auditoriasExibir.filter(a => a.isDraft || a.status === 'em_andamento').length;

  let somaTaxas = 0, totalConformesGeral = 0, totalNaoConformesGeral = 0, totalNaoSeAplicaGeral = 0;
  const conformidadePorMeta = {};
  metas.forEach(m => {
    conformidadePorMeta[m.id] = { conforme: 0, nao_conforme: 0, avaliados: 0, taxa: 100.0 };
  });
  const setoresVistos = new Set();

  auditoriasAtivas.forEach(a => {
    somaTaxas             += (a.estatisticas?.taxaGeral      || 0);
    totalConformesGeral   += (a.estatisticas?.totalConforme   || 0);
    totalNaoConformesGeral += (a.estatisticas?.totalNaoConforme || 0);
    totalNaoSeAplicaGeral  += (a.estatisticas?.totalNaoSeAplica || 0);
    if (a.setor) setoresVistos.add(a.setor);

    if (a.porMeta) {
      Object.keys(a.porMeta).forEach(mId => {
        if (conformidadePorMeta[mId]) {
          conformidadePorMeta[mId].conforme     += (a.porMeta[mId].conforme     || 0);
          conformidadePorMeta[mId].nao_conforme += (a.porMeta[mId].nao_conforme || 0);
        }
      });
    }
  });

  Object.values(conformidadePorMeta).forEach(m => {
    m.avaliados = m.conforme + m.nao_conforme;
    m.taxa = m.avaliados > 0 ? Number(((m.conforme / m.avaliados) * 100).toFixed(1)) : 100.0;
  });

  let somaTaxasDashboard = 0, metasValidasDashboard = 0;
  Object.values(conformidadePorMeta).forEach(m => {
    if (m.avaliados > 0) { somaTaxasDashboard += m.taxa; metasValidasDashboard++; }
  });
  const taxaMediaGeral = metasValidasDashboard > 0 
    ? Number((somaTaxasDashboard / metasValidasDashboard).toFixed(1)) 
    : (totalAuditorias > 0 ? Number((somaTaxas / totalAuditorias).toFixed(1)) : 0);
  const totalSetoresAuditados = setoresVistos.size;

  const successMsg = req.session.success || null;
  const errorMsg   = req.session.error   || null;
  req.session.success = null;
  req.session.error   = null;

  const duplasConfig = getChecklistDuplasConfig();

  res.render('checklist/admin', {
    auditorias: auditoriasExibir,
    metas,
    duplas: duplasStatus,
    duplasStatus,
    duplasConfig,
    availableMonths,
    auditoriasAbertas: getChecklistConfig().auditoriasAbertas,
    hospitalSetores: HOSPITAL_SETORES,
    hoje: nowInfo.displayDate,
    horaAtual: nowInfo.displayTime,
    defaultDataInicio,
    defaultDataFim,
    isAdmin: true,
    canEdit: req.session.checklist_can_edit !== false,
    accessRole: req.session.checklist_access_role || 'editor',
    taxaMediaGeral,
    totalAuditorias,
    totalConformesGeral,
    totalNaoConformesGeral,
    totalNaoSeAplicaGeral,
    totalSetoresAuditados,
    totalEmAndamento,
    totalAdUsers,
    success: successMsg,
    error:   errorMsg
  });
});

// ── 15. Admin APIs: KPIs & Analytics ─────────────────────────────────────────
router.get('/admin/api/duplas-status', requireChecklistAdmin, (req, res) => {
  let { data_inicio, data_fim, periodo, date } = req.query;
  const resolved = resolvePeriodRange(periodo, data_inicio, data_fim);
  data_inicio = resolved.data_inicio;
  data_fim    = resolved.data_fim;
  const duplas = getDuplasStatusOverview(data_inicio, data_fim, date);
  res.json({ success: true, duplas });
});

router.get('/admin/api/kpis', requireChecklistAdmin, (req, res) => {
  let { data_inicio, data_fim, setor, meta_id, periodo } = req.query;
  const resolved = resolvePeriodRange(periodo, data_inicio, data_fim);
  data_inicio = resolved.data_inicio;
  data_fim    = resolved.data_fim;

  const metas = getChecklistMetas();
  let auditorias = getAllChecklistAuditoriasHistorical().map(a => {
    const c1 = resolveCanonicalAuditor(a.auditor1_username || a.auditor1_nome);
    const c2 = resolveCanonicalAuditor(a.auditor2_username || a.auditor2_nome);
    return {
      ...a,
      auditor1_nome: c1.name || a.auditor1_nome,
      auditor2_nome: c2.name || a.auditor2_nome,
      auditor_avaliador_nome: a.auditor_avaliador_nome ? (resolveCanonicalAuditor(a.auditor_avaliador_nome).name || a.auditor_avaliador_nome) : a.auditor_avaliador_nome
    };
  });

  if (!req.query.periodo && !req.query.data_inicio && !req.query.data_fim) {
    const hasCurrent = auditorias.some(a => {
      if (a.status === 'inativo' || a.isDraft || a.status === 'em_andamento') return false;
      const d = a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '');
      return d >= data_inicio && d <= data_fim;
    });
    if (!hasCurrent) {
      data_inicio = '';
      data_fim = '';
    }
  }

  if (data_inicio) auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) >= data_inicio);
  if (data_fim)    auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) <= data_fim);
  if (setor && setor !== 'todos') auditorias = auditorias.filter(a => a.setor === setor);

  console.log('KPIs Requested:', { data_inicio, data_fim, total_found: auditorias.length });

  const totalEmAndamento = auditorias.filter(a => a.isDraft || a.status === 'em_andamento').length;
  const auditoriasAtivas = auditorias.filter(a => a.status !== 'inativo' && !a.isDraft && a.status !== 'em_andamento');
  const totalAuditorias  = auditoriasAtivas.length;

  let somaTaxa = 0, totalConformes = 0, totalNaoConformes = 0, totalNaoSeAplica = 0;
  const conformidadePorMeta = {};
  metas.forEach(m => {
    conformidadePorMeta[m.id] = { metaId: m.id, codigo: m.codigo, titulo: m.titulo, conforme: 0, nao_conforme: 0, nao_se_aplica: 0, avaliados: 0, taxa: 100.0 };
  });

  const conformidadePorSetor = {};
  HOSPITAL_SETORES.forEach(s => {
    conformidadePorSetor[s] = { setor: s, totalAuditorias: 0, conforme: 0, nao_conforme: 0, nao_se_aplica: 0, somaTaxa: 0, taxaMedia: 0 };
  });

  const naoConformidadesPerguntas = {};
  const setoresVistos = new Set();

  auditoriasAtivas.forEach(a => {
    somaTaxa          += (a.estatisticas?.taxaGeral      || 0);
    totalConformes    += (a.estatisticas?.totalConforme   || 0);
    totalNaoConformes += (a.estatisticas?.totalNaoConforme || 0);
    totalNaoSeAplica  += (a.estatisticas?.totalNaoSeAplica || 0);
    if (a.setor) setoresVistos.add(a.setor);

    if (a.porMeta) {
      Object.keys(a.porMeta).forEach(mId => {
        if (conformidadePorMeta[mId]) {
          conformidadePorMeta[mId].conforme     += a.porMeta[mId].conforme     || 0;
          conformidadePorMeta[mId].nao_conforme += a.porMeta[mId].nao_conforme || 0;
          conformidadePorMeta[mId].nao_se_aplica += a.porMeta[mId].nao_se_aplica || 0;
        }
      });
    }

    const setKey = a.setor;
    if (setKey) {
      if (!conformidadePorSetor[setKey]) conformidadePorSetor[setKey] = { setor: setKey, totalAuditorias: 0, conforme: 0, nao_conforme: 0, nao_se_aplica: 0, somaTaxa: 0, taxaMedia: 0 };
      conformidadePorSetor[setKey].totalAuditorias++;
      conformidadePorSetor[setKey].conforme     += (a.estatisticas?.totalConforme    || 0);
      conformidadePorSetor[setKey].nao_conforme += (a.estatisticas?.totalNaoConforme || 0);
      conformidadePorSetor[setKey].nao_se_aplica += (a.estatisticas?.totalNaoSeAplica || 0);
      conformidadePorSetor[setKey].somaTaxa += (a.estatisticas?.taxaGeral || 0);
    }

    if (a.respostas) {
      Object.values(a.respostas).forEach(r => {
        if (r.valor === 'Não Conforme') {
          if (!naoConformidadesPerguntas[r.id]) {
            naoConformidadesPerguntas[r.id] = { id: r.id, metaCodigo: r.metaCodigo, numero: r.numero, texto: r.texto, count: 0 };
          }
          naoConformidadesPerguntas[r.id].count++;
        }
      });
    }
  });

  Object.values(conformidadePorMeta).forEach(m => {
    m.avaliados = m.conforme + m.nao_conforme;
    m.taxa = m.avaliados > 0 ? Number(((m.conforme / m.avaliados) * 100).toFixed(1)) : 100.0;
  });

  Object.values(conformidadePorSetor).forEach(s => {
    s.taxaMedia = s.totalAuditorias > 0 ? Number((s.somaTaxa / s.totalAuditorias).toFixed(1)) : 0;
  });

  let somaTaxasDashboard = 0, metasValidasDashboard = 0;
  Object.values(conformidadePorMeta).forEach(m => {
    if (m.avaliados > 0) { somaTaxasDashboard += m.taxa; metasValidasDashboard++; }
  });
  const taxaGeral = metasValidasDashboard > 0 ? Number((somaTaxasDashboard / metasValidasDashboard).toFixed(1)) : (totalAuditorias > 0 ? Number((somaTaxa / totalAuditorias).toFixed(1)) : 0);
  const totalSetoresAuditados = setoresVistos.size;

  const rankingSetores = Object.values(conformidadePorSetor)
    .filter(s => s.totalAuditorias > 0)
    .sort((a, b) => b.taxaMedia - a.taxaMedia);

  const topNaoConformidades = Object.values(naoConformidadesPerguntas)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  res.json({
    totalAuditorias, totalEmAndamento, taxaGeral,
    totalConformes, totalNaoConformes, totalNaoSeAplica,
    totalSetoresAuditados,
    data_inicio: data_inicio || '',
    data_fim: data_fim || '',
    data_inicio_aplicada: data_inicio || '',
    data_fim_aplicada: data_fim || '',
    conformidadePorMeta: Object.values(conformidadePorMeta),
    rankingSetores, topNaoConformidades,
    auditorias: auditorias.map(a => ({
      id: a.id,
      data: a.data,
      data_formatada: a.data_formatada || a.data,
      hora: a.hora || '',
      hora_inicio: a.hora_inicio || a.hora || '',
      hora_fim: a.hora_fim || a.hora || '',
      duracao_minutos: a.duracao_minutos || 0,
      setor: a.setor,
      isDraft: a.isDraft || false,
      status: a.status,
      tipo_auditoria: a.tipo_auditoria || '',
      auditor_avaliador_nome: a.auditor_avaliador_nome || '',
      auditor1_nome: a.auditor1_nome || '',
      auditor2_nome: a.auditor2_nome || '',
      paciente_nome: a.paciente_nome || a.paciente?.nome || a.paciente?.prontuario || '',
      paciente_leito: a.paciente_leito || a.paciente?.leito || '',
      itensRascunho: a.itensRascunho || 0,
      pairKey: a.pairKey || '',
      taxaGeral: a.estatisticas?.taxaGeral || 0,
      conforme: a.estatisticas?.totalConforme || 0,
      nao_conforme: a.estatisticas?.totalNaoConforme || 0
    }))
  });
});

// ── Admin: Detalhes da Auditoria (API) ───────────────────────────────────────
router.get('/admin/api/auditoria/:id', requireChecklistAdmin, (req, res) => {
  const auditorias = getAllChecklistAuditoriasHistorical();
  const auditId = req.params.id;
  const audit = auditorias.find(a => a.id === auditId);
  
  if (audit) {
    res.json({ success: true, auditoria: audit, metas: getChecklistMetas() });
  } else {
    res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  }
});

router.get('/admin/api/logs', requireChecklistAdmin, (req, res) => {
  const logs = getChecklistAuditLogs();
  res.json({ success: true, logs });
});

// ── Admin: Catálogo de Usuários do Active Directory no Prisma ────────────────
router.get('/admin/api/ad-users', requireChecklistAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const prismaUsers = await prisma.portalUser.findMany({
      orderBy: { nome: 'asc' }
    });

    let users = prismaUsers.map(u => ({
      username: u.username,
      name: u.nome || u.username,
      displayName: u.nome || u.username,
      fullName: u.nome || u.username,
      department: u.setor || '',
      mail: u.email || '',
      ativo: u.ativo,
      source: 'Prisma (portal_users)'
    }));

    if (users.length === 0) {
      users = adSearch.loadCachedUsers();
    }

    if (q) {
      users = users.filter(u => 
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.department && u.department.toLowerCase().includes(q))
      );
    }

    res.json({ success: true, total: users.length, users });
  } catch (err) {
    console.error('[Prisma Checklist] Erro ao listar usuários AD:', err.message);
    const cached = adSearch.loadCachedUsers();
    res.json({ success: true, total: cached.length, users: cached });
  }
});

router.post('/admin/api/sync-ad-now', requireChecklistAdmin, async (req, res) => {
  try {
    let bound = null;
    // 1. Sempre prioriza a conta administrativa dedicada do Active Directory (glpi.server)
    try {
      bound = await adClient.getAdminBoundClient();
    } catch (adminErr) {
      console.warn('[Sync AD] Falha ao autenticar com conta administrativa institucional, tentando credenciais de sessão:', adminErr.message);
      const sessionUser = req.session.checklist_user || req.session.user?.username || req.session.rsat_user;
      const sessionPass = req.session.checklist_password || req.session.rsat_password;
      if (sessionUser && sessionPass) {
        bound = await adClient.getBoundClient(sessionUser, sessionPass);
      }
    }

    if (!bound || !bound.client) {
      return res.status(500).json({ success: false, error: 'Falha ao conectar no servidor LDAP do Active Directory (10.172.0.25:389).' });
    }

    await adSearch.syncFromAd(bound.client);
    try { bound.client.unbind(); } catch (_) {}
    try { bound.client.destroy(); } catch (_) {}

    const totalUsers = await prisma.portalUser.count();
    return res.json({
      success: true,
      message: `Sincronização com Active Directory concluída com sucesso! Total no Prisma: ${totalUsers} usuários.`,
      total: totalUsers
    });
  } catch (err) {
    console.error('[Sync AD] Erro ao sincronizar catálogo do AD:', err);
    return res.status(500).json({ success: false, error: err.message || 'Erro durante a sincronização com o AD.' });
  }
});

// ── 16. Admin: Continuar Sessão em Andamento ──────────────────────────────────
const handleContinuarSessao = (req, res) => {
  const pairKey  = decodeURIComponent(req.params.pairKey);
  const sessions = getChecklistSessions();
  const session  = sessions[pairKey];

  if (!session) {
    req.session.error = 'Sessão em andamento não encontrada.';
    return res.redirect('/checklist/admin');
  }

  const u1 = session.auditorA?.username;
  const u2 = session.auditorB?.username;
  if (!u1 || !u2) {
    req.session.error = 'Dados de auditores incompletos na sessão.';
    return res.redirect('/checklist/admin');
  }

  const c1 = resolveCanonicalAuditor(u1);
  const c2 = resolveCanonicalAuditor(u2);

  req.session.checklist_user      = c1.username;
  req.session.checklist_name      = c1.name;
  req.session.checklist_dupla     = c2.username;
  req.session.checklist_admin_acting = true;
  req.session.isAuthenticated     = true;

  req.session.success = `Sessão da dupla ${c1.name} & ${c2.name} conectada com sucesso. Você pode continuar o preenchimento.`;
  res.redirect('/checklist');
};

router.get('/admin/continuar/:pairKey', requireChecklistAdmin, handleContinuarSessao);
router.post('/admin/continuar/:pairKey', requireChecklistAdmin, handleContinuarSessao);
router.get('/admin/continuar-sessao/:pairKey', requireChecklistAdmin, handleContinuarSessao);
router.post('/admin/continuar-sessao/:pairKey', requireChecklistAdmin, handleContinuarSessao);

// ── 17. Admin: Descartar Sessão ───────────────────────────────────────────────
router.post('/admin/descartar-sessao', requireChecklistAdmin, (req, res) => {
  req.session.error = 'Identificador da sessão não fornecido. Por favor, recarregue a página (F5) e tente novamente.';
  res.redirect('/checklist/admin');
});

router.post('/admin/descartar-sessao/:pairKey', requireChecklistAdmin, (req, res) => {
  const pairKey  = decodeURIComponent(req.params.pairKey);
  const sessions = getChecklistSessions();

  if (sessions[pairKey]) {
    const s = sessions[pairKey];
    delete sessions[pairKey];
    writeJSON(CHECKLIST_SESSIONS_PATH, { sessions, updated_at: new Date().toISOString() });
    removeAuditFromPrisma('sess_' + pairKey);
    logChecklistEvent({
      evento: 'DESCARTE_RASCUNHO', tipo: 'ADMIN_DESCARTE',
      dupla: pairKey, setor: s?.setor || 'Não especificado',
      auditor_avaliador: req.session.checklist_name || req.session.user?.displayName || 'Admin',
      motivo: `Rascunho de sessão descartado pelo administrador (${req.session.checklist_name || req.session.user?.displayName || 'Admin'}).`,
      ip_origem: getClientIp(req)
    });
    req.session.success = 'Rascunho de sessão em andamento descartado com sucesso.';
  } else {
    req.session.error = 'Sessão não encontrada para descarte.';
  }
  res.redirect('/checklist/admin');
});

// ── 18. Admin: Delete Audit ───────────────────────────────────────────────────
router.post(['/admin/delete/:id', '/admin/excluir/:id'], requireChecklistAdmin, async (req, res) => {
  let auditorias = getChecklistAuditorias();
  const index = auditorias.findIndex(a => a.id === req.params.id);
  if (index === -1) {
    req.session.error = 'Registro de auditoria não encontrado.';
    return res.redirect('/checklist/admin');
  }
  const deleted = auditorias.splice(index, 1)[0];
  saveToDellChelist(deleted);
  await removeAuditFromPrisma(deleted, req.session?.checklist_name || req.session?.user?.displayName || 'Admin');
  saveChecklistAuditorias(auditorias);
  logChecklistEvent({
    evento: 'EXCLUSAO_AUDITORIA', tipo: 'ADMIN_EXCLUSAO',
    audit_id: deleted.id, setor: deleted.setor,
    auditor_avaliador: deleted.auditor_avaliador_nome || deleted.auditor1_nome,
    motivo: `Auditoria excluída pelo administrador (${req.session.checklist_name || req.session.user?.displayName || 'Admin'}). Armazenada no banco de dados.`,
    ip_origem: getClientIp(req)
  });
  req.session.success = `Auditoria do setor "${deleted.setor}" (${deleted.data_formatada || deleted.data}) excluída com sucesso (armazenada no banco de dados).`;
  res.redirect('/checklist/admin');
});

// ── 19. Admin: Toggle Status ──────────────────────────────────────────────────
router.post(['/admin/toggle-status/:id', '/admin/inativar/:id'], requireChecklistAdmin, (req, res) => {
  let auditorias = getChecklistAuditorias();
  const audit = auditorias.find(a => a.id === req.params.id);
  if (!audit) {
    req.session.error = 'Registro de auditoria não encontrado.';
    return res.redirect('/checklist/admin');
  }
  audit.status       = audit.status === 'inativo' ? 'ativo' : 'inativo';
  audit.inativado_em  = audit.status === 'inativo' ? new Date().toISOString() : null;
  audit.inativado_por = audit.status === 'inativo' ? (req.session.checklist_name || req.session.user?.displayName || 'Admin NQSP/TI') : null;
  saveChecklistAuditorias(auditorias);
  syncAuditToPrisma(audit);
  logChecklistEvent({
    evento: 'STATUS_ALTERADO',
    tipo: audit.status === 'inativo' ? 'INATIVACAO' : 'REATIVACAO',
    audit_id: audit.id, setor: audit.setor,
    auditor_avaliador: audit.auditor_avaliador_nome || audit.auditor1_nome,
    motivo: `Auditoria marcada como ${audit.status} por ${req.session.checklist_name || req.session.user?.displayName || 'Admin'}.`,
    ip_origem: getClientIp(req)
  });
  const msg = audit.status === 'inativo'
    ? `Auditoria do setor "${audit.setor}" foi INATIVADA com sucesso. O setor está liberado para novo preenchimento.`
    : `Auditoria do setor "${audit.setor}" foi REATIVADA com sucesso.`;
  req.session.success = msg;
  res.redirect('/checklist/admin');
});

// ── 20. Admin: Edit Audit ─────────────────────────────────────────────────────
router.post(['/admin/editar/:id', '/admin/edit/:id'], requireChecklistAdmin, (req, res) => {
  const { id } = req.params;
  const isAdmin = isChecklistAdmin(req);
  const currentUser = req.session.checklist_user || (req.session.user?.username);
  const currentName = req.session.checklist_name || (req.session.user?.displayName) || 'Administrador';

  const {
    setor: targetSetor, paciente_prontuario, paciente_nome, paciente_nascimento,
    paciente_leito, observacoes_gerais, respostas: bodyRespostas
  } = req.body;

  let auditorias = getChecklistAuditorias();
  const index    = auditorias.findIndex(a => a.id === id);
  if (index === -1) return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });

  const audit = { ...auditorias[index] };
  const metas = getChecklistMetas();
  const respMap = bodyRespostas || {};

  const respostasFormatadas = {};
  const porMeta = {};
  let totalPerguntas = 0, totalConforme = 0, totalNaoConforme = 0, totalNaoSeAplica = 0;

  metas.forEach(meta => {
    let mConforme = 0, mNaoConforme = 0, mNaoSeAplica = 0;
    meta.perguntas.forEach(q => {
      totalPerguntas++;
      const prevQ = audit.respostas && audit.respostas[q.id];
      const raw   = respMap[q.id] || prevQ;
      const val   = (typeof raw === 'object' ? raw?.valor : raw) || prevQ?.valor || 'Não se Aplica';
      const obs   = (typeof raw === 'object' ? raw?.observacao : '') || prevQ?.observacao || '';

      if (val === 'Conforme')      { totalConforme++;    mConforme++; }
      else if (val === 'Não Conforme') { totalNaoConforme++; mNaoConforme++; }
      else                         { totalNaoSeAplica++; mNaoSeAplica++; }

      respostasFormatadas[q.id] = {
        id: q.id, metaId: meta.id, metaCodigo: meta.codigo,
        numero: q.numero, numeroGlobal: q.numeroGlobal, texto: q.texto,
        valor: val, observacao: (obs || '').trim()
      };
    });
    const mAvaliados = mConforme + mNaoConforme;
    const mTaxa = mAvaliados > 0 ? Number(((mConforme / mAvaliados) * 100).toFixed(1)) : 100.0;
    porMeta[meta.id] = {
      metaId: meta.id, codigo: meta.codigo, titulo: meta.titulo,
      total: meta.perguntas.length, conforme: mConforme,
      nao_conforme: mNaoConforme, nao_se_aplica: mNaoSeAplica,
      avaliados: mAvaliados, taxa_conformidade: mTaxa
    };
  });

  const totalAvaliados = totalConforme + totalNaoConforme;
  const taxaGeral = totalAvaliados > 0 ? Number(((totalConforme / totalAvaliados) * 100).toFixed(1)) : 0;

  const oldAudit = JSON.parse(JSON.stringify(audit));
  if (targetSetor) audit.setor = targetSetor;
  audit.paciente = {
    prontuario:  (paciente_prontuario  !== undefined ? paciente_prontuario  : (audit.paciente?.prontuario  || '')).trim(),
    nome:        (paciente_nome        !== undefined ? paciente_nome        : (audit.paciente?.nome        || '')).trim(),
    nascimento:  (paciente_nascimento  !== undefined ? paciente_nascimento  : (audit.paciente?.nascimento  || '')).trim(),
    leito:       (paciente_leito       !== undefined ? paciente_leito       : (audit.paciente?.leito       || '')).trim()
  };
  audit.paciente_nome       = audit.paciente.nome;
  audit.paciente_prontuario = audit.paciente.prontuario;
  audit.paciente_leito      = audit.paciente.leito;
  audit.observacoes_gerais  = (observacoes_gerais !== undefined ? observacoes_gerais : (audit.observacoes_gerais || '')).trim();
  audit.respostas           = respostasFormatadas;
  audit.estatisticas        = { totalPerguntas, totalConforme, totalNaoConforme, totalNaoSeAplica, totalAvaliados, taxaGeral };
  audit.porMeta             = porMeta;
  audit.editado_em          = new Date().toISOString();
  audit.editado_por         = { username: currentUser || 'admin', nome: currentName, isAdmin };

  auditorias[index] = audit;
  saveChecklistAuditorias(auditorias);

  logChecklistEvent({
    evento: 'EDICAO_AUDITORIA', tipo: 'EDICAO', audit_id: id,
    editado_por: `${currentName} (${currentUser})`, isAdmin, setor: audit.setor,
    paciente_anterior: oldAudit.paciente, paciente_novo: audit.paciente,
    taxa_anterior: oldAudit.estatisticas?.taxaGeral, taxa_nova: taxaGeral
  });

  res.json({ success: true, message: 'Auditoria atualizada com sucesso!', auditoria: audit });
});

// ── 21. Admin: Duplas Config CRUD ─────────────────────────────────────────────
async function getDuplasConfigByPeriod(data_inicio = null, data_fim = null, filterDate = null) {
  let targetMonth = '';
  if (filterDate && filterDate.length === 7) targetMonth = filterDate;
  else if (data_inicio && data_fim && data_inicio.slice(0, 7) === data_fim.slice(0, 7)) targetMonth = data_inicio.slice(0, 7);
  else if (data_inicio && data_inicio.length >= 7) targetMonth = data_inicio.slice(0, 7);

  const nowInfo = getLocalDateTime();
  const currentMonth = (nowInfo.dateStr || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const isCurrentMonthOrNoFilter = (!targetMonth || targetMonth === currentMonth || targetMonth === 'ciclo' || targetMonth === 'todos');

  // 1. Se for o mês corrente ou sem filtro específico, retorna duplas ativas do checklist_duplas
  if (isCurrentMonthOrNoFilter) {
    const currentDuplas = getChecklistDuplasConfig();
    return {
      duplas: currentDuplas.map(d => ({
        ...d,
        isCurrentCycle: true,
        periodo: currentMonth.split('-').reverse().join('/')
      })),
      isCurrentCycle: true,
      targetMonth: targetMonth || currentMonth,
      hospitalSetores: HOSPITAL_SETORES
    };
  }

  // 2. Tentar buscar registros de checklistDupla no Prisma salvos para o mês alvo
  try {
    const prismaRecords = await prisma.checklistDupla.findMany({
      where: { data: { startsWith: targetMonth } },
      orderBy: { id: 'asc' }
    });

    if (prismaRecords && prismaRecords.length > 0) {
      function parseAuditorField(str) {
        if (!str) return { name: '', username: '' };
        const match = str.match(/^(.*?)\s*\((.*?)\)$/);
        if (match) {
          const canonical = resolveCanonicalAuditor(match[2].trim());
          return { name: canonical.name || match[1].trim(), username: canonical.username || match[2].trim() };
        }
        const canonical = resolveCanonicalAuditor(str.trim());
        return { name: canonical.name || str.trim(), username: canonical.username || str.trim() };
      }

      const formatted = prismaRecords.map((r, idx) => {
        const m1 = parseAuditorField(r.auditor1);
        const m2 = parseAuditorField(r.auditor2);
        const numMatch = (r.turno || '').match(/\d+/);
        const num = numMatch ? parseInt(numMatch[0], 10) : (idx + 1);
        const setores = r.setor ? r.setor.split(',').map(s => s.trim()).filter(Boolean) : [];

        return {
          id: 'prisma_' + r.id,
          nome: r.turno || `Dupla ${num}`,
          numero: num,
          ativo: r.ativo !== false,
          membro1: m1,
          membro2: m2,
          setores: setores,
          isCurrentCycle: false,
          periodo: targetMonth.split('-').reverse().join('/'),
          dataCriacao: r.data || r.createdAt
        };
      });

      return {
        duplas: formatted,
        isCurrentCycle: false,
        targetMonth: targetMonth,
        hospitalSetores: HOSPITAL_SETORES
      };
    }
  } catch (err) {
    console.error('[getDuplasConfigByPeriod] Erro ao buscar checklistDupla no Prisma:', err.message);
  }

  // 3. Fallback: derivar duplas e seus setores a partir das auditorias registradas naquele mês
  const allAudits = getAllChecklistAuditoriasHistorical();
  const monthAudits = allAudits.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')).startsWith(targetMonth));
  if (monthAudits.length > 0) {
    const pairMap = new Map();
    monthAudits.forEach(a => {
      const u1 = a.auditor1_username || a.auditor1_nome;
      const u2 = a.auditor2_username || a.auditor2_nome;
      if (!u1 || !u2) return;
      const c1 = resolveCanonicalAuditor(u1);
      const c2 = resolveCanonicalAuditor(u2);
      const pairKey = getPairSessionKey(c1.username || u1, c2.username || u2);
      if (!pairMap.has(pairKey)) {
        pairMap.set(pairKey, {
          pairKey,
          m1: { name: a.auditor1_nome || c1.name, username: a.auditor1_username || c1.username },
          m2: { name: a.auditor2_nome || c2.name, username: a.auditor2_username || c2.username },
          setores: new Set()
        });
      }
      if (a.setor) pairMap.get(pairKey).setores.add(a.setor);
    });

    let num = 1;
    const derivedDuplas = Array.from(pairMap.values()).map(p => ({
      id: 'hist_' + p.pairKey,
      nome: `Dupla ${num}`,
      numero: num++,
      ativo: true,
      membro1: p.m1,
      membro2: p.m2,
      setores: Array.from(p.setores),
      isCurrentCycle: false,
      periodo: targetMonth.split('-').reverse().join('/')
    }));

    return {
      duplas: derivedDuplas,
      isCurrentCycle: false,
      targetMonth: targetMonth,
      hospitalSetores: HOSPITAL_SETORES
    };
  }

  return {
    duplas: [],
    isCurrentCycle: false,
    targetMonth: targetMonth,
    hospitalSetores: HOSPITAL_SETORES
  };
}

router.get('/admin/api/duplas-config', requireChecklistAdmin, async (req, res) => {
  try {
    let { data_inicio, data_fim, periodo, date } = req.query;
    if (periodo && !data_inicio && !data_fim) {
      const resolved = resolvePeriodRange(periodo, data_inicio, data_fim);
      data_inicio = resolved.data_inicio;
      data_fim = resolved.data_fim;
    }
    const result = await getDuplasConfigByPeriod(data_inicio, data_fim, date);
    res.json({
      success: true,
      duplas: result.duplas,
      isCurrentCycle: result.isCurrentCycle,
      targetMonth: result.targetMonth,
      hospitalSetores: result.hospitalSetores || HOSPITAL_SETORES
    });
  } catch (err) {
    console.error('Erro em /admin/api/duplas-config:', err);
    res.status(500).json({ success: false, error: 'Erro ao carregar escala de duplas' });
  }
});

router.post('/admin/api/duplas-config', requireChecklistAdmin, (req, res) => {
  const { nome, membro1, membro2, setores } = req.body;
  if (!membro1 || !membro2) {
    return res.status(400).json({ success: false, error: 'Ambos os membros da dupla são obrigatórios.' });
  }
  const c1 = resolveCanonicalAuditor(typeof membro1 === 'object' ? (membro1.username || membro1.name) : membro1);
  const c2 = resolveCanonicalAuditor(typeof membro2 === 'object' ? (membro2.username || membro2.name) : membro2);
  const u1 = cleanU(c1.username);
  const u2 = cleanU(c2.username);
  if (!u1 || !u2) return res.status(400).json({ success: false, error: 'Não foi possível identificar o usuário de rede (AD) para um dos membros.' });
  if (u1 === u2)  return res.status(400).json({ success: false, error: 'Os dois membros da dupla não podem ser o mesmo usuário.' });

  const duplas = getChecklistDuplasConfig();
  let maxNum = 0;
  duplas.forEach(d => {
    if (typeof d.numero === 'number' && d.numero > maxNum) maxNum = d.numero;
    else if (d.nome) { const m = String(d.nome).match(/\d+/); if (m) { const n = parseInt(m[0], 10); if (!isNaN(n) && n > maxNum) maxNum = n; } }
  });
  const nextNum   = maxNum + 1;
  const finalNome = (nome && nome.trim() && !nome.startsWith('Calculando')) ? nome.trim() : `Dupla ${nextNum}`;

  const newDupla = {
    id: 'dupla_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    numero: nextNum, nome: finalNome,
    membro1: { username: u1, name: c1.name || u1 },
    membro2: { username: u2, name: c2.name || u2 },
    setores: Array.isArray(setores) ? setores : [],
    ativo: true, created_at: new Date().toISOString()
  };

  duplas.push(newDupla);
  saveChecklistDuplasConfig(duplas);
  logChecklistEvent({
    evento: 'CRIACAO_DUPLA_CONFIG', tipo: 'CONFIG_DUPLA',
    admin: req.session.checklist_user,
    dupla_id: newDupla.id, nome: newDupla.nome,
    membros: `${newDupla.membro1.name} & ${newDupla.membro2.name}`,
    setores: newDupla.setores
  });
  res.json({ success: true, dupla: newDupla });
});

router.put('/admin/api/duplas-config/:id', requireChecklistAdmin, (req, res) => {
  const { id } = req.params;
  const { nome, membro1, membro2, setores, ativo } = req.body;
  const duplas = getChecklistDuplasConfig();
  const index  = duplas.findIndex(d => d.id === id);
  if (index === -1) return res.status(404).json({ success: false, error: 'Dupla não encontrada.' });

  const d = duplas[index];
  if (nome) d.nome = nome.trim();
  if (membro1) {
    const c1 = resolveCanonicalAuditor(membro1);
    const u1 = cleanU(c1.username);
    if (!u1) return res.status(400).json({ success: false, error: 'Não foi possível identificar o usuário de rede (AD) para o Membro 1.' });
    d.membro1 = { username: u1, name: c1.name || u1 };
  }
  if (membro2) {
    const c2 = resolveCanonicalAuditor(membro2);
    const u2 = cleanU(c2.username);
    if (!u2) return res.status(400).json({ success: false, error: 'Não foi possível identificar o usuário de rede (AD) para o Membro 2.' });
    d.membro2 = { username: u2, name: c2.name || u2 };
  }
  if (d.membro1?.username && d.membro2?.username && cleanU(d.membro1.username) === cleanU(d.membro2.username)) {
    return res.status(400).json({ success: false, error: 'Os dois membros da dupla não podem ser o mesmo usuário.' });
  }
  if (Array.isArray(setores))       d.setores = setores;
  if (typeof ativo === 'boolean')    d.ativo   = ativo;
  d.updated_at = new Date().toISOString();

  duplas[index] = d;
  saveChecklistDuplasConfig(duplas);
  logChecklistEvent({
    evento: 'EDICAO_DUPLA_CONFIG', tipo: 'CONFIG_DUPLA',
    admin: req.session.checklist_user, dupla_id: d.id, nome: d.nome,
    membros: `${d.membro1?.name} & ${d.membro2?.name}`, setores: d.setores
  });
  res.json({ success: true, dupla: d });
});

router.delete('/admin/api/duplas-config/:id', requireChecklistAdmin, (req, res) => {
  const { id } = req.params;
  let duplas = getChecklistDuplasConfig();
  const existing = duplas.find(d => d.id === id);
  if (!existing) return res.status(404).json({ success: false, error: 'Dupla não encontrada.' });
  duplas = duplas.filter(d => d.id !== id);
  saveChecklistDuplasConfig(duplas);
  prisma.checklistDupla.deleteMany({ where: { duplaId: id } }).catch(() => {});
  logChecklistEvent({
    evento: 'EXCLUSAO_DUPLA_CONFIG', tipo: 'CONFIG_DUPLA',
    admin: req.session.checklist_user, dupla_id: id, nome: existing.nome
  });
  res.json({ success: true });
});

// ── Gestão de Perguntas das Metas de Segurança ─────────────────────────────
router.get('/admin/api/metas', requireChecklistAdmin, (req, res) => {
  try {
    const metas = getChecklistMetas();
    res.json({ success: true, metas });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Erro ao carregar metas.' });
  }
});

router.post('/admin/api/metas/:metaId/perguntas', requireChecklistAdmin, (req, res) => {
  const { metaId } = req.params;
  const { texto, opcoes, padrao } = req.body;

  if (!texto || !texto.trim()) {
    return res.status(400).json({ success: false, error: 'O texto da pergunta é obrigatório.' });
  }

  const metas = getChecklistMetas();
  const meta = metas.find(m => m.id === metaId);
  if (!meta) {
    return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
  }

  const cleanText = texto.trim();
  const nextNum = (meta.perguntas?.length || 0) + 1;
  const novaPergunta = {
    id: `q_${metaId}_` + Date.now(),
    texto: cleanText,
    numero: nextNum,
    opcoes: Array.isArray(opcoes) && opcoes.length > 0 ? opcoes : ["Conforme", "Não Conforme", "Não se Aplica"],
    padrao: padrao || "Não se Aplica",
    originalId: 'r' + Math.random().toString(36).substring(2, 10),
    numeroGlobal: 0,
    tituloOriginal: `${nextNum}. ${cleanText}`
  };

  if (!Array.isArray(meta.perguntas)) meta.perguntas = [];
  meta.perguntas.push(novaPergunta);

  saveChecklistMetas(metas);

  logChecklistEvent({
    evento: 'CRIACAO_PERGUNTA_META', tipo: 'CONFIG_METAS',
    admin: req.session.checklist_user,
    metaId, perguntaId: novaPergunta.id, texto: novaPergunta.texto
  });

  res.json({ success: true, pergunta: novaPergunta, meta });
});

router.put('/admin/api/metas/:metaId/perguntas/:perguntaId', requireChecklistAdmin, (req, res) => {
  const { metaId, perguntaId } = req.params;
  const { texto, opcoes, padrao } = req.body;

  if (!texto || !texto.trim()) {
    return res.status(400).json({ success: false, error: 'O texto da pergunta é obrigatório.' });
  }

  const metas = getChecklistMetas();
  const meta = metas.find(m => m.id === metaId);
  if (!meta) {
    return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
  }

  const pergunta = (meta.perguntas || []).find(p => p.id === perguntaId || String(p.numero) === String(perguntaId));
  if (!pergunta) {
    return res.status(404).json({ success: false, error: 'Pergunta não encontrada.' });
  }

  const cleanText = texto.trim();
  pergunta.texto = cleanText;
  pergunta.tituloOriginal = `${pergunta.numero}. ${cleanText}`;
  if (Array.isArray(opcoes) && opcoes.length > 0) {
    pergunta.opcoes = opcoes;
  }
  if (padrao) {
    pergunta.padrao = padrao;
  }

  saveChecklistMetas(metas);

  logChecklistEvent({
    evento: 'EDICAO_PERGUNTA_META', tipo: 'CONFIG_METAS',
    admin: req.session.checklist_user,
    metaId, perguntaId: pergunta.id, texto: pergunta.texto
  });

  res.json({ success: true, pergunta, meta });
});

router.delete('/admin/api/metas/:metaId/perguntas/:perguntaId', requireChecklistAdmin, (req, res) => {
  const { metaId, perguntaId } = req.params;

  const metas = getChecklistMetas();
  const meta = metas.find(m => m.id === metaId);
  if (!meta) {
    return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
  }

  const idx = (meta.perguntas || []).findIndex(p => p.id === perguntaId || String(p.numero) === String(perguntaId));
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Pergunta não encontrada.' });
  }

  const removed = meta.perguntas.splice(idx, 1)[0];
  saveChecklistMetas(metas);

  logChecklistEvent({
    evento: 'EXCLUSAO_PERGUNTA_META', tipo: 'CONFIG_METAS',
    admin: req.session.checklist_user,
    metaId, perguntaId: removed.id, texto: removed.texto
  });

  res.json({ success: true, removed, meta });
});

// ── 22. Admin: Fechar Ciclo (Reset Mensal) ────────────────────────────────────
router.post('/admin/api/fechar-ciclo', requireChecklistAdmin, async (req, res) => {
  try {
    const archiveDir = path.join(__dirname, '../data/archive');
    if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });

    const ts = new Date().toISOString().replace(/[:.]/g, '-');

    // 1. Obter dados atuais antes de arquivar
    const currentAudits = getChecklistAuditorias();
    const currentSessions = getChecklistSessions();
    const currentDuplas = getChecklistDuplasConfig();

    // 2. Gravar arquivos de backup histórico no diretório de arquivos
    const fileAuditsArchive = path.join(archiveDir, `checklist_seguranca_${ts}.json`);
    const fileSessionsArchive = path.join(archiveDir, `checklist_sessions_${ts}.json`);
    const fileDuplasArchive = path.join(archiveDir, `checklist_duplas_${ts}.json`);

    fs.writeFileSync(fileAuditsArchive, JSON.stringify({ auditorias: currentAudits, arquivado_em: new Date().toISOString(), ts }, null, 2), 'utf8');
    fs.writeFileSync(fileSessionsArchive, JSON.stringify({ sessions: currentSessions, arquivado_em: new Date().toISOString(), ts }, null, 2), 'utf8');
    fs.writeFileSync(fileDuplasArchive, JSON.stringify({ duplas: currentDuplas, arquivado_em: new Date().toISOString(), ts }, null, 2), 'utf8');

    // 3. Atualizar status das auditorias anteriores no Prisma para 'arquivado'
    await prisma.checklistAuditLog.updateMany({
      where: { status: 'ativo' },
      data: { status: 'arquivado', meta: `Ciclo Encerrado (${ts})` }
    }).catch(e => console.error('[Prisma Fechar Ciclo] Erro update auditorias:', e.message));

    // 4. Remover rascunhos temporários do Prisma
    await prisma.checklistAuditLog.deleteMany({
      where: { status: 'em_andamento' }
    }).catch(e => console.error('[Prisma Fechar Ciclo] Erro delete rascunhos:', e.message));

    // 5. Zerar auditorias ativas no JSON e no dbAdapter (atualiza cache de memória e Prisma DataStore)
    saveChecklistAuditorias([]);
    dbAdapter.writeJSON(CHECKLIST_DATA_PATH, { auditorias: [], updated_at: new Date().toISOString() });

    // 6. Zerar sessões e rascunhos no JSON e no dbAdapter
    saveChecklistSessions({});
    dbAdapter.writeJSON(CHECKLIST_SESSIONS_PATH, { sessions: {}, updated_at: new Date().toISOString() });

    // 7. Manter a escala de duplas cadastrada (para que não seja necessário redigitar as duplas), mas com todo o progresso de monitoramento ZERADO!
    if (req.body.limparDuplas === true) {
      saveChecklistDuplasConfig([]);
      dbAdapter.writeJSON(CHECKLIST_DUPLAS_PATH, { duplas: [] });
      await prisma.checklistDupla.deleteMany({}).catch(() => {});
    }

    logChecklistEvent({
      evento: 'FECHAMENTO_CICLO', tipo: 'ADMIN_CICLO',
      admin: req.session.checklist_user, ts,
      auditorias_arquivadas: currentAudits.length,
      monitoramento_zerado: true
    });

    res.json({
      success: true,
      message: `Ciclo fechado com sucesso! ${currentAudits.length} auditorias foram arquivadas. O monitoramento das duplas foi 100% zerado para o novo ciclo.`,
      ts
    });
  } catch (err) {
    console.error('Erro ao fechar ciclo:', err);
    res.status(500).json({ success: false, error: 'Erro interno ao fechar o ciclo: ' + err.message });
  }
});

// ── 23. Admin: Export Excel ───────────────────────────────────────────────────
router.get('/admin/export/excel', requireChecklistAdmin, async (req, res) => {
  try {
    let auditorias = getAllChecklistAuditoriasHistorical();
    if (req.query.archive) {
      const fPath = require('path').join(__dirname, '../data/archive', req.query.archive);
      if (fs.existsSync(fPath)) {
        const parsed = JSON.parse(fs.readFileSync(fPath, 'utf8'));
        auditorias = parsed.auditorias || [];
      } else {
        return res.status(404).send('Arquivo não encontrado no arquivo.');
      }
    }

    let { data_inicio, data_fim, setor, periodo } = req.query;
    if (!req.query.archive) {
      const resolved = resolvePeriodRange(periodo, data_inicio, data_fim);
      data_inicio = resolved.data_inicio;
      data_fim    = resolved.data_fim;
    }

    // Apenas auditorias concluídas e ativas
    auditorias = auditorias.filter(a => a.status !== 'inativo' && !a.isDraft && a.status !== 'em_andamento');

    if (data_inicio) auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) >= data_inicio);
    if (data_fim)    auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) <= data_fim);
    if (setor && setor !== 'todos') auditorias = auditorias.filter(a => a.setor === setor);

    const metas      = getChecklistMetas();
    const wb         = new ExcelJS.Workbook();
    wb.creator  = 'Hospital Regional Menino Jesus - Oriximiná - NQSP / TI';
    wb.created  = new Date();

    const wsResumo = wb.addWorksheet('Resumo de Auditorias');
    wsResumo.columns = [
      { header: 'ID',                    key: 'id',           width: 30 },
      { header: 'Data',                  key: 'data',         width: 14 },
      { header: 'Hora',                  key: 'hora',         width: 10 },
      { header: 'Setor Auditado',        key: 'setor',        width: 30 },
      { header: 'Auditor 1 (Login)',     key: 'auditor1',     width: 22 },
      { header: 'Auditor 2 (Dupla)',     key: 'auditor2',     width: 25 },
      { header: 'Prontuário',            key: 'prontuario',   width: 15 },
      { header: 'Paciente',              key: 'paciente',     width: 28 },
      { header: 'Leito',                 key: 'leito',        width: 12 },
      { header: 'Conforme',              key: 'conforme',     width: 12 },
      { header: 'Não Conforme',          key: 'nao_conforme', width: 14 },
      { header: 'Não se Aplica',         key: 'nao_se_aplica',width: 14 },
      { header: 'Taxa Conformidade (%)', key: 'taxa',         width: 22 },
      { header: 'Observações Gerais',    key: 'obs',          width: 40 }
    ];
    wsResumo.getRow(1).font      = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsResumo.getRow(1).fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B1D29' } };
    wsResumo.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' };
    wsResumo.autoFilter          = { from: 'A1', to: 'N1' };

    auditorias.forEach(a => {
      wsResumo.addRow({
        id: a.id, data: a.data_formatada || a.data, hora: a.hora, setor: a.setor,
        auditor1: `${a.auditor1_nome} (${a.auditor1_username})`, auditor2: a.auditor2_nome,
        prontuario:  a.paciente?.prontuario || '-', paciente: a.paciente?.nome || '-', leito: a.paciente?.leito || '-',
        conforme:    a.estatisticas?.totalConforme    || 0,
        nao_conforme: a.estatisticas?.totalNaoConforme || 0,
        nao_se_aplica: a.estatisticas?.totalNaoSeAplica || 0,
        taxa: `${a.estatisticas?.taxaGeral || 0}%`, obs: a.observacoes_gerais || '-'
      });
    });

    const wsMetas = wb.addWorksheet('Desempenho por Meta');
    wsMetas.columns = [
      { header: 'Código Meta',                    key: 'codigo',       width: 14 },
      { header: 'Título da Meta',                  key: 'titulo',       width: 45 },
      { header: 'Total Perguntas',                 key: 'total',        width: 16 },
      { header: 'Conformes',                       key: 'conforme',     width: 14 },
      { header: 'Não Conformes',                   key: 'nao_conforme', width: 16 },
      { header: 'Não se Aplica',                   key: 'nao_se_aplica',width: 16 },
      { header: 'Taxa Média Conformidade (%)',      key: 'taxa',         width: 28 }
    ];
    wsMetas.getRow(1).font  = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsMetas.getRow(1).fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF9C384F' } };
    wsMetas.autoFilter       = { from: 'A1', to: 'G1' };

    metas.forEach(m => {
      let mConf = 0, mNaoConf = 0, mNA = 0;
      auditorias.forEach(a => {
        if (a.porMeta && a.porMeta[m.id]) {
          mConf    += a.porMeta[m.id].conforme     || 0;
          mNaoConf += a.porMeta[m.id].nao_conforme || 0;
          mNA      += a.porMeta[m.id].nao_se_aplica || 0;
        }
      });
      const avaliados = mConf + mNaoConf;
      const taxa = avaliados > 0 ? Number(((mConf / avaliados) * 100).toFixed(2)) : 100.0;
      wsMetas.addRow({ codigo: m.codigo, titulo: m.titulo, total: m.perguntas.length, conforme: mConf, nao_conforme: mNaoConf, nao_se_aplica: mNA, taxa: `${taxa}%` });
    });

    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="checklist_seguranca_hrmj_${fileStamp}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export Excel error:', err);
    req.session.error = 'Erro ao exportar planilha Excel.';
    res.redirect('/checklist/admin');
  }
});

// ── 24. Admin: Export CSV ─────────────────────────────────────────────────────
router.get('/admin/export/csv', requireChecklistAdmin, (req, res) => {
  try {
    let auditorias = getAllChecklistAuditoriasHistorical();
    if (req.query.archive) {
      const fPath = require('path').join(__dirname, '../data/archive', req.query.archive);
      if (fs.existsSync(fPath)) {
        const parsed = JSON.parse(fs.readFileSync(fPath, 'utf8'));
        auditorias = parsed.auditorias || [];
      } else {
        return res.status(404).send('Archive not found');
      }
    }

    let { data_inicio, data_fim, setor, periodo } = req.query;
    if (!req.query.archive) {
      const resolved = resolvePeriodRange(periodo, data_inicio, data_fim);
      data_inicio = resolved.data_inicio;
      data_fim    = resolved.data_fim;
    }

    // Apenas auditorias concluídas e ativas
    auditorias = auditorias.filter(a => a.status !== 'inativo' && !a.isDraft && a.status !== 'em_andamento');

    if (data_inicio) auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) >= data_inicio);
    if (data_fim)    auditorias = auditorias.filter(a => (a.data || (a.dataHora ? a.dataHora.slice(0, 10) : '')) <= data_fim);
    if (setor && setor !== 'todos') auditorias = auditorias.filter(a => a.setor === setor);

    const rows = [
      ['ID', 'Data', 'Hora', 'Setor', 'Auditor 1', 'Auditor 2 (Dupla)', 'Prontuário', 'Paciente', 'Leito', 'Conforme', 'Não Conforme', 'Não se Aplica', 'Taxa Geral (%)', 'Observações']
    ];
    auditorias.forEach(a => {
      rows.push([
        a.id, a.data_formatada || a.data, a.hora, a.setor,
        `${a.auditor1_nome} (${a.auditor1_username})`, a.auditor2_nome,
        a.paciente?.prontuario || '', a.paciente?.nome || '', a.paciente?.leito || '',
        a.estatisticas?.totalConforme    || 0,
        a.estatisticas?.totalNaoConforme || 0,
        a.estatisticas?.totalNaoSeAplica || 0,
        `${a.estatisticas?.taxaGeral || 0}%`,
        a.observacoes_gerais || ''
      ]);
    });

    const csvData   = stringify(rows, { delimiter: ';' });
    const fileStamp = getLocalDateTime().dateStr;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="checklist_seguranca_hrmj_${fileStamp}.csv"`);
    res.write('\uFEFF');
    res.write(csvData);
    res.end();
  } catch (err) {
    console.error('Export CSV error:', err);
    req.session.error = 'Erro ao exportar arquivo CSV.';
    res.redirect('/checklist/admin');
  }
});

// ══════════════════════════════════════════════════════════════════════════════
// FACTORY FUNCTION — para uso pela rota de homologação (/homologacao/nqsp)
// ══════════════════════════════════════════════════════════════════════════════
function createChecklistRouter(options = {}) {
  const basePath      = options.basePath      || '/checklist';
  const isHomologacao = !!options.isHomologacao;

  const metsPath     = options.metasPath      || path.join(DATA_DIR, 'checklist_metas.json');
  const dataPath     = options.dataPath       || path.join(DATA_DIR, isHomologacao ? 'homolog_checklist_seguranca.json' : 'checklist_seguranca.json');
  const sessionsPath = options.sessionsPath   || path.join(DATA_DIR, isHomologacao ? 'homolog_checklist_sessions.json' : 'checklist_sessions.json');
  const logsPath     = options.logsPath       || path.join(DATA_DIR, isHomologacao ? 'homolog_checklist_audit_log.json' : 'checklist_audit_log.json');
  const duplasPath   = options.duplasPath     || path.join(DATA_DIR, isHomologacao ? 'homolog_checklist_duplas.json' : 'checklist_duplas.json');
  const ipSessPath   = options.ipSessionsPath || path.join(DATA_DIR, isHomologacao ? 'homolog_checklist_ip_sessions.json' : 'checklist_ip_sessions.json');

  if (isHomologacao) {
    if (!fs.existsSync(dataPath))     writeJSON(dataPath,     { auditorias: [], updated_at: new Date().toISOString() });
    if (!fs.existsSync(sessionsPath)) writeJSON(sessionsPath, { sessions: {}, updated_at: new Date().toISOString() });
    if (!fs.existsSync(logsPath))     writeJSON(logsPath,     []);
    if (!fs.existsSync(ipSessPath))   writeJSON(ipSessPath,   {});
    if (!fs.existsSync(duplasPath)) {
      const prodDuplasPath = path.join(DATA_DIR, 'checklist_duplas.json');
      writeJSON(duplasPath, readJSON(prodDuplasPath, { duplas: [] }));
    }
  }

  const getMetasLocal      = () => readJSON(metsPath, []);
  const getAuditoriasLocal = () => { const d = readJSON(dataPath, { auditorias: [] }); return d && d.auditorias ? d.auditorias : []; };
  const saveAuditoriasLocal = (a) => writeJSON(dataPath, { auditorias: a, updated_at: new Date().toISOString() });
  const getSessionsLocal   = () => readJSON(sessionsPath, { sessions: {} }).sessions || {};
  const saveSessionsLocal  = (s) => writeJSON(sessionsPath, { sessions: s });
  const getDuplasLocal     = () => readJSON(duplasPath, { duplas: [] }).duplas || [];
  const saveDuplasLocal    = (d) => writeJSON(duplasPath, { duplas: d });
  const getIpSessLocal     = () => readJSON(ipSessPath, {});
  const saveIpSessLocal    = (ip, sd) => { if (!ip) return; const map = getIpSessLocal(); map[ip] = { ...map[ip], ...sd, updatedAt: new Date().toISOString() }; writeJSON(ipSessPath, map); };

  function findDuplaLocalForUser(username) {
    const duplas = getDuplasLocal();
    const uClean = cleanU(username);
    const uNorm  = normalizeKey(username);
    for (const dupla of duplas) {
      if (dupla.ativo === false) continue;
      const m1u = cleanU(dupla.membro1?.username);
      const m2u = cleanU(dupla.membro2?.username);
      const m1n = normalizeKey(dupla.membro1?.name || '');
      const m2n = normalizeKey(dupla.membro2?.name || '');
      if (uClean && (m1u === uClean || m2u === uClean || m1n === uNorm || m2n === uNorm)) {
        const isM1 = (m1u === uClean || m1n === uNorm);
        return { dupla, myUser: isM1 ? dupla.membro1 : dupla.membro2, partnerUser: isM1 ? dupla.membro2 : dupla.membro1 };
      }
    }
    return null;
  }

  function getPairSessionDataLocal(req) {
    let currentUser  = req.session.checklist_user;
    let currentName  = req.session.checklist_name || currentUser;
    let currentDupla = req.session.checklist_dupla;
    const clientIp   = getClientIp(req);
    if (!currentUser || !currentDupla) {
      const bodyUser  = req.body?.currentUser || req.body?.user || req.query?.user;
      const bodyDupla = req.body?.currentDupla || req.body?.dupla || req.query?.dupla;
      const bodyName  = req.body?.currentName || req.body?.name;
      if (bodyUser && bodyDupla) {
        currentUser = cleanU(bodyUser); currentDupla = cleanU(bodyDupla); currentName = bodyName || currentUser;
        req.session.checklist_user = currentUser; req.session.checklist_name = currentName; req.session.checklist_dupla = currentDupla; req.session.isAuthenticated = true;
      } else if (clientIp) {
        const ipEntry = getIpSessLocal()[clientIp];
        if (ipEntry && ipEntry.username && ipEntry.dupla) {
          currentUser = cleanU(ipEntry.username); currentDupla = cleanU(ipEntry.dupla); currentName = ipEntry.name || currentUser;
          req.session.checklist_user = currentUser; req.session.checklist_name = currentName; req.session.checklist_dupla = currentDupla; req.session.isAuthenticated = true;
        }
      }
    }
    if (!currentUser || !currentDupla) return null;
    const pairKey = getPairSessionKey(currentUser, currentDupla);
    const c1 = resolveCanonicalAuditor(currentUser);
    const c2 = resolveCanonicalAuditor(currentDupla);
    const sessions = getSessionsLocal();
    let session = sessions[pairKey];
    if (!session) {
      session = { pairKey, setor: '', status: 'aguardando_dupla', iniciadoEm: null, finalizadoEm: null, auditId: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), auditorA: { username: c1.username, name: c1.name, lastSeen: 0, readyToStart: false, completed: false, completedAt: null, respostas: null, paciente: null, observacoes: '' }, auditorB: { username: c2.username, name: c2.name, lastSeen: 0, readyToStart: false, completed: false, completedAt: null, respostas: null, paciente: null, observacoes: '' } };
      sessions[pairKey] = session;
    }
    const uClean = cleanU(currentUser);
    let mySlot = 'auditorA', partnerSlot = 'auditorB';
    if (cleanU(session.auditorB.username) === uClean || normalizeKey(session.auditorB.name) === normalizeKey(currentName)) { mySlot = 'auditorB'; partnerSlot = 'auditorA'; }
    return { session, pairKey, sessions, mySlot, partnerSlot, currentUser, currentName, currentDupla };
  }

  const homologRouter = express.Router();

  homologRouter.use((req, res, next) => {
    res.locals.baseUrl = basePath;
    res.locals.isHomologacao = isHomologacao;
    if (!req.session.homolog_checklist) req.session.homolog_checklist = {};
    const homologData = req.session.homolog_checklist;
    const keys = ['checklist_user', 'checklist_name', 'checklist_dupla', 'checklist_dupla_username', 'checklist_dupla_config', 'checklist_admin_acting', 'checklist_memberOf', 'checklist_dn'];
    keys.forEach(k => { Object.defineProperty(req.session, k, { configurable: true, get: () => homologData[k], set: (v) => { homologData[k] = v; } }); });
    next();
  });

  function requireAdmin(req, res, next) {
    if (isChecklistAdmin(req)) return next();
    req.session.returnTo = req.originalUrl;
    return res.redirect(`${basePath}/login?admin=1`);
  }

  homologRouter.get('/', (req, res) => {
    if (!req.session.checklist_user) { const error = req.session.error || null; req.session.error = null; return res.render('checklist/login', { error, adminMode: false, username: '', duplasConfig: getDuplasLocal() }); }
    const currentUser = req.session.checklist_user;
    let currentDupla  = req.session.checklist_dupla || 'Não informada';
    const userDuplaConfig = findDuplaLocalForUser(currentUser);
    if (!userDuplaConfig && !req.session.checklist_admin_acting) { req.session.checklist_user = null; return res.render('checklist/login', { error: 'Você não está vinculado a uma dupla.', adminMode: false, username: currentUser, duplasConfig: getDuplasLocal() }); }
    if (userDuplaConfig) { if (userDuplaConfig.myUser?.name) req.session.checklist_name = userDuplaConfig.myUser.name; if (userDuplaConfig.partnerUser) { req.session.checklist_dupla = userDuplaConfig.partnerUser.name || userDuplaConfig.partnerUser.username; req.session.checklist_dupla_username = userDuplaConfig.partnerUser.username; } req.session.checklist_dupla_config = userDuplaConfig.dupla; }
    const currentName = req.session.checklist_name || currentUser;
    currentDupla = req.session.checklist_dupla || 'Não informada';
    const duplaConfig = userDuplaConfig ? (userDuplaConfig.dupla || userDuplaConfig) : null;
    const metas = getMetasLocal(); const auditorias = getAuditoriasLocal(); const nowInfo = getLocalDateTime();
    const progress = getDuplaProgress(currentUser, currentDupla, auditorias);
    let availableSectors = HOSPITAL_SETORES;
    const duplaEscalaSetores = (duplaConfig && Array.isArray(duplaConfig.setores)) ? duplaConfig.setores : [];
    const allSectorsSet = new Set([...HOSPITAL_SETORES]);
    duplaEscalaSetores.forEach(s => allSectorsSet.add(s));
    if (progress && Array.isArray(progress.pairSectors)) {
      progress.pairSectors.forEach(s => allSectorsSet.add(s));
    }
    availableSectors = Array.from(allSectorsSet);
    const setoresStatus = availableSectors.map(setor => {
      const myC = (progress.mySectorsMap && progress.mySectorsMap[setor]) || 0;
      const pairC = (progress.pairSectorsMap && progress.pairSectorsMap[setor]) || 0;
      let status = 'livre', detalhe = null;
      if (myC >= 2) {
        status = 'concluido_individual_meu';
        detalhe = `Você já realizou ${myC} auditoria(s) aqui.`;
      }
      return { setor, status, detalhe, bloqueado: false };
    });
    saveIpSessLocal(getClientIp(req), { username: currentUser, name: currentName, dupla: currentDupla });
    res.render('checklist/index', { user: currentUser, name: currentName, dupla: currentDupla, duplaNome: duplaConfig?.nome || null, duplaConfig, metas, setores: setoresStatus, hospitalSetores: HOSPITAL_SETORES, availableHospitalSetores: availableSectors, progress, auditoriasDuplaHoje: progress.audits || [], serverDraft: null, hoje: nowInfo.displayDate, success: req.session.success || null, error: req.session.error || null, auditoriasAbertas: getChecklistConfig().auditoriasAbertas });
  });

  homologRouter.get('/login', (req, res) => {
    const adminMode = req.query.admin === '1'; const error = req.session.error || null; req.session.error = null;
    res.render('checklist/login', { error, adminMode, username: '', duplasConfig: getDuplasLocal() });
  });

  homologRouter.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const adminMode = req.body.adminMode === 'true' || req.body.adminMode === '1';
    if (!username || !password) return res.render('checklist/login', { error: 'Preencha usuário e senha.', adminMode, username: username || '', duplasConfig: getDuplasLocal() });
    const uClean = cleanU(username.trim());
    const isManualAdmin = DEFAULT_ADMIN_USERS.includes(uClean);
    const isTestPassword = password === 'teste' || password === '123456' || password === 'hrmj2026' || password === 'admin' || password === 'homolog';
    try {
      let authUser = null;
      if (isTestPassword) { authUser = { username: uClean, displayName: uClean.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '), memberOf: isManualAdmin ? ['CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org'] : [], dn: '', department: isManualAdmin ? 'TI' : 'NQSP' }; }
      else { try { authUser = await adClient.authenticate(uClean, password); } catch (e) { if (isManualAdmin) { authUser = { username: uClean, displayName: uClean, memberOf: ['CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org'], dn: '', department: 'TI' }; } else throw e; } }
      const displayName = authUser.displayName || uClean;
      const memberOfList = Array.isArray(authUser.memberOf) ? authUser.memberOf : (authUser.memberOf ? [authUser.memberOf] : []);
      const isAdminUser = isManualAdmin; // Bloqueado acesso por setor: || memberOfList.map(g => String(g).toUpperCase()).join(';').includes('OU=TI');
      if (adminMode) {
        if (!isAdminUser) return res.render('checklist/login', { error: 'Acesso restrito ao administrador.', adminMode: true, username: uClean, duplasConfig: getDuplasLocal() });
        req.session.checklist_user = uClean; req.session.checklist_name = displayName; req.session.checklist_dupla = 'Administrador NQSP/TI'; req.session.is_admin = true; req.session.auth_nqsp = true; req.session.isAuthenticated = true;
        return res.redirect(`${basePath}/admin`);
      }
      const duplaMatch = findDuplaLocalForUser(uClean) || findDuplaLocalForUser(displayName);
      if (!duplaMatch) {
        if (isAdminUser) { req.session.checklist_user = uClean; req.session.checklist_name = displayName; req.session.checklist_dupla = 'Administrador NQSP/TI'; req.session.is_admin = true; req.session.auth_nqsp = true; req.session.isAuthenticated = true; return res.redirect(`${basePath}/admin`); }
        return res.render('checklist/login', { error: 'Você não está vinculado a uma dupla de auditoria.', adminMode: false, username: uClean, duplasConfig: getDuplasLocal() });
      }
      const partner = duplaMatch.partnerUser; const partnerName = partner?.name || partner?.username || 'Dupla'; const partnerUsername = partner?.username || cleanU(partnerName);
      req.session.checklist_user = uClean; req.session.checklist_name = displayName; req.session.checklist_dupla = partnerName; req.session.checklist_dupla_username = partnerUsername; req.session.checklist_dupla_config = duplaMatch.dupla; req.session.isAuthenticated = true;
      if (isAdminUser) { req.session.is_admin = true; req.session.auth_nqsp = true; }
      saveIpSessLocal(getClientIp(req), { username: uClean, name: displayName, dupla: partnerName });
      return res.redirect(basePath);
    } catch (err) {
      return res.render('checklist/login', { error: err.message || 'Erro de autenticação.', adminMode, username: username || '', duplasConfig: getDuplasLocal() });
    }
  });

  homologRouter.get('/logout', (req, res) => { req.session.checklist_user = null; req.session.checklist_name = null; req.session.checklist_dupla = null; res.redirect(`${basePath}/login`); });
  homologRouter.get(['/api/ad-users', '/api/users/search', '/api/dupla-search'], (req, res) => { const q = req.query.q || req.query.term || ''; res.json({ success: true, users: adSearch.searchUsers(q, 25).filter(u => u && u.username && cleanU(u.username)) }); });
  homologRouter.get('/api/setor-auditorias', (req, res) => { const setor = req.query.setor || ''; res.json({ success: true, count: setor ? getAuditoriasLocal().filter(a => a.status !== 'inativo' && a.setor === setor).length : 0 }); });
  homologRouter.get('/api/auditoria/:id', (req, res) => { const audit = getAuditoriasLocal().find(a => a.id === req.params.id); if (!audit) return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' }); res.json({ success: true, auditoria: audit }); });

  homologRouter.get('/api/session/status', (req, res) => {
    const data = getPairSessionDataLocal(req);
    if (!data) return res.status(401).json({ success: false, error: 'Sessão não iniciada.' });
    const { session, sessions, mySlot, partnerSlot, currentName, currentUser, currentDupla } = data;
    const now = Date.now(); session[mySlot].lastSeen = now; if (!session[mySlot].name && currentName) session[mySlot].name = currentName;
    const partnerOnline = (now - (session[partnerSlot].lastSeen || 0)) < 90000;
    const progress = getDuplaProgress(currentUser, currentDupla, getAuditoriasLocal());
    if (progress.isComplete) { session.status = 'finalizada'; if (!session.finalizadoEm) session.finalizadoEm = new Date().toISOString(); }
    sessions[data.pairKey] = session; saveSessionsLocal(sessions);
    res.json({ success: true, status: session.status, auditId: session.auditId, partner: { name: session[partnerSlot].name || currentDupla, online: partnerOnline, completed: session[partnerSlot].completed || false, readyToStart: session[partnerSlot].readyToStart || false }, progress: { totalDupla: progress.totalDupla, myCount: progress.myCount, partnerCount: progress.partnerCount } });
  });

  homologRouter.post('/api/session/ready', (req, res) => {
    const data = getPairSessionDataLocal(req); if (!data) return res.status(401).json({ success: false, error: 'Não autorizado.' });
    const { session, sessions, mySlot } = data; const { setor } = req.body || {};
    session[mySlot].readyToStart = true; if (setor) session.setor = setor.trim(); if (session.status === 'aguardando_dupla') session.status = 'em_andamento'; session.updated_at = new Date().toISOString(); saveSessionsLocal(sessions);
    res.json({ success: true, status: session.status });
  });

  homologRouter.post('/api/session/save-draft', (req, res) => {
    const data = getPairSessionDataLocal(req); if (!data) return res.json({ success: false, error: 'Sessão não encontrada.' });
    const { session, sessions, mySlot } = data; const { respostas, paciente, setor } = req.body;
    if (!session[mySlot]) session[mySlot] = {}; if (respostas) session[mySlot].respostas = respostas; if (paciente) session[mySlot].paciente = paciente; if (setor) session.setor = setor.trim(); session.updated_at = new Date().toISOString(); saveSessionsLocal(sessions);
    res.json({ success: true, savedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }), answeredCount: respostas ? Object.values(respostas).filter(r => r && r.valor && r.valor !== 'Não se Aplica').length : 0, setor: session.setor || '' });
  });

  homologRouter.get('/api/session/draft', (req, res) => {
    const data = getPairSessionDataLocal(req); if (!data) return res.json({ success: false, draft: null });
    const { session, mySlot } = data; const slotObj = session && session[mySlot];
    if (!slotObj || !slotObj.respostas) return res.json({ success: true, draft: null });
    res.json({ success: true, draft: { setor: session.setor || '', paciente: slotObj.paciente || null, respostas: slotObj.respostas || {}, observacoes: slotObj.observacoes || '', savedAt: session.updated_at || null } });
  });

  homologRouter.post('/api/session/discard-draft', (req, res) => {
    const data = getPairSessionDataLocal(req); if (!data) return res.json({ success: true });
    const { sessions, pairKey } = data; delete sessions[pairKey]; saveSessionsLocal(sessions); res.json({ success: true });
  });

  homologRouter.post('/salvar', (req, res) => {
    const data = getPairSessionDataLocal(req); if (!data) return res.status(401).json({ success: false, error: 'Sessão não encontrada.' });
    const { session, sessions, mySlot, currentUser, currentName, currentDupla } = data;
    const { setor, hora_inicio, hora_fim, duracao_minutos, paciente_nome, paciente_prontuario, paciente_nascimento, paciente_leito, observacoes_gerais, respostas } = req.body;
    const effectiveSetor = setor || session.setor || ''; if (!effectiveSetor) return res.status(400).json({ success: false, error: 'Por favor, selecione o Setor Auditado.' });
    const metas = getMetasLocal(); const auditorias = getAuditoriasLocal(); const nowInfo = getLocalDateTime(); const respMap = respostas || {};
    const respostasFormatadas = {}; const porMeta = {}; let totalPerguntas = 0, totalConforme = 0, totalNaoConforme = 0, totalNaoSeAplica = 0;
    metas.forEach(meta => {
      let mC = 0, mNC = 0, mNA = 0; meta.perguntas.forEach(q => { totalPerguntas++; const raw = respMap[q.id]; const val = (typeof raw === 'object' ? raw?.valor : raw) || 'Não se Aplica'; const obs = (typeof raw === 'object' ? raw?.observacao : '') || ''; if (val === 'Conforme') { totalConforme++; mC++; } else if (val === 'Não Conforme') { totalNaoConforme++; mNC++; } else { totalNaoSeAplica++; mNA++; } respostasFormatadas[q.id] = { id: q.id, metaId: meta.id, metaCodigo: meta.codigo, numero: q.numero, numeroGlobal: q.numeroGlobal, texto: q.texto, valor: val, observacao: obs.trim() }; }); const mAv = mC + mNC; porMeta[meta.id] = { metaId: meta.id, codigo: meta.codigo, titulo: meta.titulo, total: meta.perguntas.length, conforme: mC, nao_conforme: mNC, nao_se_aplica: mNA, avaliados: mAv, taxa_conformidade: mAv > 0 ? Number(((mC / mAv) * 100).toFixed(1)) : 100.0 };
    });
    const totalAvaliados = totalConforme + totalNaoConforme; if (totalAvaliados === 0) return res.status(400).json({ success: false, error: 'Não é permitido registrar uma auditoria com todos os itens como Não se Aplica.' });
    const taxaGeral = Number(((totalConforme / totalAvaliados) * 100).toFixed(1)); const c2 = resolveCanonicalAuditor(currentDupla);
    const newAudit = { id: 'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7), status: 'ativo', dataHora: nowInfo.isoStr, data: nowInfo.dateStr, data_formatada: nowInfo.displayDate, hora: (hora_fim || nowInfo.displayTime).trim(), hora_inicio: (hora_inicio || nowInfo.displayTime).trim(), hora_fim: (hora_fim || nowInfo.displayTime).trim(), duracao_minutos: duracao_minutos ? parseInt(duracao_minutos, 10) : 1, tipo_auditoria: 'individual', setor: effectiveSetor, auditor_avaliador_username: currentUser, auditor_avaliador_nome: currentName, auditor1_username: currentUser, auditor1_nome: currentName, auditor2_username: c2.username || cleanU(currentDupla), auditor2_nome: currentDupla, paciente: { prontuario: (paciente_prontuario || '').trim(), nome: (paciente_nome || '').trim(), nascimento: (paciente_nascimento || '').trim(), leito: (paciente_leito || '').trim() }, paciente_nome: (paciente_nome || '').trim(), paciente_prontuario: (paciente_prontuario || '').trim(), paciente_leito: (paciente_leito || '').trim(), observacoes_gerais: (observacoes_gerais || '').trim(), respostas: respostasFormatadas, porMeta, estatisticas: { totalPerguntas, totalConforme, totalNaoConforme, totalNaoSeAplica, totalAvaliados, taxaGeral } };
    auditorias.unshift(newAudit); saveAuditoriasLocal(auditorias);
    const upd = getDuplaProgress(currentUser, currentDupla, getAuditoriasLocal()); session[mySlot].completed = upd.myCount >= 4; session.auditId = newAudit.id; if (session[mySlot]) { session[mySlot].respostas = null; session[mySlot].paciente = null; } session.updated_at = new Date().toISOString(); saveSessionsLocal(sessions);
    return res.json({ success: true, finished: upd.isComplete, myCompleted: upd.myCount >= 4, myCount: upd.myCount, totalDupla: upd.totalDupla, auditId: newAudit.id, setor: effectiveSetor, message: `Auditoria (${upd.myCount}/4) no setor "${effectiveSetor}" registrada com sucesso!` });
  });

  homologRouter.get('/sucesso/:id', (req, res) => { const audit = getAuditoriasLocal().find(a => a.id === req.params.id); if (!audit) return res.redirect(basePath); res.render('checklist/success', { audit, metas: getMetasLocal(), isAdmin: isChecklistAdmin(req) }); });

  homologRouter.get('/admin', requireAdmin, (req, res) => { const nowInfo = getLocalDateTime(); res.render('checklist/admin', { auditorias: getAuditoriasLocal(), metas: getMetasLocal(), duplas: [], hospitalSetores: HOSPITAL_SETORES, hoje: nowInfo.displayDate, success: req.session.success || null, error: req.session.error || null, auditoriasAbertas: getChecklistConfig().auditoriasAbertas }); });
  homologRouter.get('/admin/api/duplas-config', requireAdmin, (req, res) => { res.json({ success: true, duplas: getDuplasLocal(), hospitalSetores: HOSPITAL_SETORES }); });
  homologRouter.post('/admin/api/duplas-config', requireAdmin, (req, res) => {
    const { nome, membro1, membro2, setores } = req.body; if (!membro1 || !membro2) return res.status(400).json({ success: false, error: 'Ambos os membros são obrigatórios.' });
    const c1 = resolveCanonicalAuditor(typeof membro1 === 'object' ? (membro1.username || membro1.name) : membro1); const c2 = resolveCanonicalAuditor(typeof membro2 === 'object' ? (membro2.username || membro2.name) : membro2);
    const u1 = cleanU(c1.username); const u2 = cleanU(c2.username); if (!u1 || !u2 || u1 === u2) return res.status(400).json({ success: false, error: 'Membros inválidos ou iguais.' });
    const duplas = getDuplasLocal(); const maxNum = duplas.length > 0 ? Math.max(...duplas.map(d => d.numero || 0)) : 0;
    const newDupla = { id: 'dupla_' + Date.now(), numero: maxNum + 1, nome: nome || `Dupla ${maxNum + 1}`, membro1: { username: u1, name: c1.name || u1 }, membro2: { username: u2, name: c2.name || u2 }, setores: Array.isArray(setores) ? setores : [], ativo: true, created_at: new Date().toISOString() };
    duplas.push(newDupla); saveDuplasLocal(duplas); res.json({ success: true, dupla: newDupla });
  });
  homologRouter.delete('/admin/api/duplas-config/:id', requireAdmin, (req, res) => { saveDuplasLocal(getDuplasLocal().filter(d => d.id !== req.params.id)); res.json({ success: true }); });
  
  
  homologRouter.post('/api/auditoria/:id/editar', (req, res) => {
    let auditorias = getAuditoriasLocal();
    const index = auditorias.findIndex(a => a.id === req.params.id);
    if (index === -1) return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
    
    const { setor, paciente_prontuario, paciente_nome, paciente_nascimento, paciente_leito, observacoes_gerais, respostas } = req.body;
    const a = auditorias[index];
    
    if (setor) a.setor = setor;
    if (observacoes_gerais !== undefined) a.observacoes_gerais = observacoes_gerais;
    
    if (paciente_prontuario || paciente_nome || paciente_leito) {
      if (!a.paciente) a.paciente = {};
      if (paciente_prontuario !== undefined) a.paciente.prontuario = paciente_prontuario;
      if (paciente_nome !== undefined) a.paciente.nome = paciente_nome;
      if (paciente_leito !== undefined) a.paciente.leito = paciente_leito;
    }
    
    saveAuditoriasLocal(auditorias);
    res.json({ success: true, message: 'Auditoria atualizada com sucesso.' });
  });

  homologRouter.post('/api/auditoria/:id/excluir', (req, res) => {
    let a = getAuditoriasLocal();
    const idx = a.findIndex(x => x.id === req.params.id);
    if (idx !== -1) {
      const deletedAudit = a.splice(idx, 1)[0];
      saveToDellChelist(deletedAudit);
      saveAuditoriasLocal(a);
      return res.json({ success: true, message: 'Auditoria excluída com sucesso.' });
    }
    return res.status(404).json({ success: false, error: 'Auditoria não encontrada.' });
  });

  homologRouter.post(['/admin/delete/:id', '/admin/excluir/:id'], requireAdmin, (req, res) => { let a = getAuditoriasLocal(); const idx = a.findIndex(x => x.id === req.params.id); if (idx !== -1) { const delA = a.splice(idx, 1)[0]; saveToDellChelist(delA); saveAuditoriasLocal(a); req.session.success = 'Auditoria excluída com sucesso.'; } else req.session.error = 'Auditoria não encontrada.'; res.redirect(`${basePath}/admin`); });
  homologRouter.post(['/admin/toggle-status/:id', '/admin/inativar/:id'], requireAdmin, (req, res) => { let a = getAuditoriasLocal(); const audit = a.find(x => x.id === req.params.id); if (!audit) { req.session.error = 'Auditoria não encontrada.'; return res.redirect(`${basePath}/admin`); } audit.status = audit.status === 'inativo' ? 'ativo' : 'inativo'; saveAuditoriasLocal(a); req.session.success = `Auditoria ${audit.status === 'inativo' ? 'inativada' : 'reativada'}.`; res.redirect(`${basePath}/admin`); });
  homologRouter.get('/admin/api/logs', requireAdmin, (req, res) => { res.json({ success: true, logs: readJSON(logsPath, []) }); });
  homologRouter.get('/admin/api/duplas-status', requireAdmin, (req, res) => { res.json({ success: true, duplas: [] }); });
  homologRouter.get('/admin/api/kpis', requireAdmin, (req, res) => { const a = getAuditoriasLocal().filter(x => x.status !== 'inativo'); const soma = a.reduce((acc, x) => acc + (x.estatisticas?.taxaGeral || 0), 0); res.json({ totalAuditorias: a.length, totalEmAndamento: 0, taxaGeral: a.length > 0 ? Number((soma / a.length).toFixed(1)) : 0, totalConformes: 0, totalNaoConformes: 0, totalNaoSeAplica: 0, conformidadePorMeta: [], rankingSetores: [], topNaoConformidades: [], auditorias: [] }); });
  homologRouter.post('/admin/api/fechar-ciclo', requireAdmin, (req, res) => { try { saveAuditoriasLocal([]); saveSessionsLocal({}); res.json({ success: true, message: 'Ciclo de homologação resetado com sucesso.' }); } catch (e) { res.status(500).json({ success: false, error: 'Erro interno.' }); } });

  
  homologRouter.post('/admin/api/toggle-status-sistema', requireAdmin, (req, res) => {
    const cfg = getChecklistConfig();
    cfg.auditoriasAbertas = req.body.abertas;
    saveChecklistConfig(cfg);
    res.json({ success: true, auditoriasAbertas: cfg.auditoriasAbertas });
  });

  homologRouter.get('/admin/api/metas', requireAdmin, (req, res) => {
    res.json({ success: true, metas: getMetasLocal() });
  });

  homologRouter.post('/admin/api/metas/:metaId/perguntas', requireAdmin, (req, res) => {
    const { metaId } = req.params;
    const { texto, opcoes, padrao } = req.body;
    if (!texto || !texto.trim()) return res.status(400).json({ success: false, error: 'O texto da pergunta é obrigatório.' });
    const metas = getMetasLocal();
    const meta = metas.find(m => m.id === metaId);
    if (!meta) return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
    const cleanText = texto.trim();
    const nextNum = (meta.perguntas?.length || 0) + 1;
    const novaPergunta = {
      id: `q_${metaId}_` + Date.now(),
      texto: cleanText,
      numero: nextNum,
      opcoes: Array.isArray(opcoes) && opcoes.length > 0 ? opcoes : ["Conforme", "Não Conforme", "Não se Aplica"],
      padrao: padrao || "Não se Aplica",
      originalId: 'r' + Math.random().toString(36).substring(2, 10),
      numeroGlobal: 0,
      tituloOriginal: `${nextNum}. ${cleanText}`
    };
    if (!Array.isArray(meta.perguntas)) meta.perguntas = [];
    meta.perguntas.push(novaPergunta);
    saveChecklistMetas(metas);
    res.json({ success: true, pergunta: novaPergunta, meta });
  });

  homologRouter.put('/admin/api/metas/:metaId/perguntas/:perguntaId', requireAdmin, (req, res) => {
    const { metaId, perguntaId } = req.params;
    const { texto, opcoes, padrao } = req.body;
    if (!texto || !texto.trim()) return res.status(400).json({ success: false, error: 'O texto da pergunta é obrigatório.' });
    const metas = getMetasLocal();
    const meta = metas.find(m => m.id === metaId);
    if (!meta) return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
    const pergunta = (meta.perguntas || []).find(p => p.id === perguntaId || String(p.numero) === String(perguntaId));
    if (!pergunta) return res.status(404).json({ success: false, error: 'Pergunta não encontrada.' });
    const cleanText = texto.trim();
    pergunta.texto = cleanText;
    pergunta.tituloOriginal = `${pergunta.numero}. ${cleanText}`;
    if (Array.isArray(opcoes) && opcoes.length > 0) pergunta.opcoes = opcoes;
    if (padrao) pergunta.padrao = padrao;
    saveChecklistMetas(metas);
    res.json({ success: true, pergunta, meta });
  });

  homologRouter.delete('/admin/api/metas/:metaId/perguntas/:perguntaId', requireAdmin, (req, res) => {
    const { metaId, perguntaId } = req.params;
    const metas = getMetasLocal();
    const meta = metas.find(m => m.id === metaId);
    if (!meta) return res.status(404).json({ success: false, error: 'Meta não encontrada.' });
    const idx = (meta.perguntas || []).findIndex(p => p.id === perguntaId || String(p.numero) === String(perguntaId));
    if (idx === -1) return res.status(404).json({ success: false, error: 'Pergunta não encontrada.' });
    const removed = meta.perguntas.splice(idx, 1)[0];
    saveChecklistMetas(metas);
    res.json({ success: true, removed, meta });
  });

  return homologRouter;
}


router.post('/admin/api/toggle-status-sistema', requireChecklistAdmin, (req, res) => {
  const cfg = getChecklistConfig();
  cfg.auditoriasAbertas = req.body.abertas;
  saveChecklistConfig(cfg);
  res.json({ success: true, auditoriasAbertas: cfg.auditoriasAbertas });
});


// ── Histórico de Ciclos ──────────────────────────────────────────────────
router.get('/admin/historico-ciclos', requireChecklistAdmin, (req, res) => {
  const archiveDir = path.join(__dirname, '../data/archive');
  const ciclos = [];
  
  // Ciclo atual
  const currentAudits = getChecklistAuditoriasCombined().filter(a => a.status !== 'inativo');
  let cTotal = 0, cSoma = 0;
  const cSetores = {};
  currentAudits.forEach(a => {
    cTotal++;
    cSoma += (a.estatisticas?.taxaGeral || 0);
    const s = a.setor || 'Sem Setor';
    if (!cSetores[s]) cSetores[s] = { total: 0, soma: 0 };
    cSetores[s].total++;
    cSetores[s].soma += (a.estatisticas?.taxaGeral || 0);
  });
  Object.keys(cSetores).forEach(s => {
    cSetores[s].taxaMedia = Number((cSetores[s].soma / cSetores[s].total).toFixed(1));
  });
  
  ciclos.push({
    id: 'current',
    nome: 'Ciclo Atual (Em Andamento)',
    totalAuditorias: cTotal,
    taxaMedia: cTotal > 0 ? Number((cSoma / cTotal).toFixed(1)) : 0,
    setores: cSetores
  });

  if (fs.existsSync(archiveDir)) {
    const files = fs.readdirSync(archiveDir).filter(f => f.startsWith('checklist_seguranca_') && f.endsWith('.json'));
    files.forEach(f => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(archiveDir, f), 'utf8'));
        const audits = (data.auditorias || []).filter(a => a.status !== 'inativo');
        let t = 0, s = 0;
        const setMap = {};
        audits.forEach(a => {
          t++; s += (a.estatisticas?.taxaGeral || 0);
          const st = a.setor || 'Sem Setor';
          if (!setMap[st]) setMap[st] = { total: 0, soma: 0 };
          setMap[st].total++;
          setMap[st].soma += (a.estatisticas?.taxaGeral || 0);
        });
        Object.keys(setMap).forEach(k => { setMap[k].taxaMedia = Number((setMap[k].soma / setMap[k].total).toFixed(1)); });
        
        // extrair data do arquivo (ex: checklist_seguranca_2026-09-29T...json)
        const dateMatch = f.match(/_(d{4}-d{2}-d{2})/);
        const dateStr = dateMatch ? dateMatch[1].split('-').reverse().join('/') : f;
        
        ciclos.push({
          id: f,
          nome: 'Fechado em ' + dateStr,
          totalAuditorias: t,
          taxaMedia: t > 0 ? Number((s / t).toFixed(1)) : 0,
          setores: setMap
        });
      } catch(e) {}
    });
  }
  
  res.render('checklist/comparativo', { ciclos });
});

router.get('/admin/download-ciclo/:id', requireChecklistAdmin, (req, res) => {
  if (req.params.id === 'current') {
    return res.download(path.join(__dirname, '../data/checklist_seguranca.json'));
  }
  const f = path.join(__dirname, '../data/archive', req.params.id);
  if (fs.existsSync(f)) return res.download(f);
  res.status(404).send('Arquivo não encontrado');
});


// ── 24. Admin: Listar Ciclos Fechados (Arquivos) ──────────────────────────────
router.get('/admin/api/ciclos-fechados', requireChecklistAdmin, (req, res) => {
  try {
    const archiveDir = require('path').join(__dirname, '../data/archive');
    if (!fs.existsSync(archiveDir)) {
      return res.json({ success: true, ciclos: [] });
    }
    const files = fs.readdirSync(archiveDir).filter(f => f.endsWith('.json'));
    const groups = {};
    files.forEach(f => {
      const parts = f.replace('.json', '').split('_');
      // format: checklist_seguranca_timestamp
      if (parts.length >= 3) {
        const ts = parts.slice(2).join('_');
        if (!groups[ts]) groups[ts] = [];
        groups[ts].push(f);
      }
    });
    
    const ciclos = Object.keys(groups).sort().reverse().map(ts => {
      return { timestamp: ts, arquivos: groups[ts] };
    });
    
    res.json({ success: true, ciclos });
  } catch (err) {
    console.error('Erro ao listar ciclos arquivados:', err);
    res.status(500).json({ success: false, error: 'Erro interno' });
  }
});

router.get('/admin/download-archive/:filename', requireChecklistAdmin, (req, res) => {
  try {
    const filePath = require('path').join(__dirname, '../data/archive', req.params.filename);
    if (fs.existsSync(filePath)) {
      res.download(filePath);
    } else {
      res.status(404).send('Arquivo não encontrado');
    }
  } catch(err) {
    res.status(500).send('Erro interno');
  }
});

module.exports = router;
module.exports.createChecklistRouter = createChecklistRouter;

