const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { parse } = require('csv-parse/sync');
const ExcelJS = require('exceljs');

const NQSP_DIR = path.join(__dirname, '..', 'public', 'images', 'nqsp');
const NQSP_NC_DIR = path.join(NQSP_DIR, 'nc');
const NQSP_EA_DIR = path.join(NQSP_DIR, 'ea');
const NQSP_NC_META = path.join(NQSP_DIR, 'nc_meta.json');
const NQSP_EA_META = path.join(NQSP_DIR, 'ea_meta.json');
const NQSP_ADMIN_USERS = ['felipe.picanco', 'katiuscya.braga', 'iandra.joice', 'pedro.santos'];
const DATA_DIR = path.join(__dirname, '..', 'data');

[NQSP_DIR, NQSP_NC_DIR, NQSP_EA_DIR].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

function readJSON(filePath) {
  try { if (!fs.existsSync(filePath)) return null; return JSON.parse(fs.readFileSync(filePath, 'utf8')); }
  catch { return null; }
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getNqspMeta(tipo) {
  const p = tipo === 'nc' ? NQSP_NC_META : NQSP_EA_META;
  return readJSON(p) || { uploads: [], active_file: null };
}

function saveNqspMeta(tipo, data) {
  const p = tipo === 'nc' ? NQSP_NC_META : NQSP_EA_META;
  writeJSON(p, data);
}

function isNqspAdmin(req) {
  const user = req.session.user;
  const username = String(user?.username || user?.sAMAccountName || req.session.checklist_user || '').toLowerCase();
  if (NQSP_ADMIN_USERS.includes(username)) return true;
  if (req.session.auth_nqsp) return true;
  if (req.session.isAuthenticated && (req.session.isAdmin || req.session.is_admin)) return true;

  const memberOf = user?.memberOf || [];
  const list = (Array.isArray(memberOf) ? memberOf : [memberOf]).map(m => String(m).toUpperCase());
  const str = list.join(';');
  const userDn = String(user?.dn || '').toUpperCase();
  const deptStr = String(user?.department || user?.title || user?.description || '').toUpperCase();
  const fullStr = `${str};${userDn};${deptStr}`;

  if (
    fullStr.includes('OU=TI') || fullStr.includes('CN=TI') || deptStr.includes('TI') || deptStr.includes('TECNOLOGIA') ||
    fullStr.includes('OU=NQSP') || fullStr.includes('CN=NQSP') ||
    fullStr.includes('OU=QUALIDADE') || fullStr.includes('CN=NUCLEO DE QUALIDADE') ||
    fullStr.includes('OU=SAME') || fullStr.includes('CN=SAME') ||
    fullStr.includes('OU=SAU') || fullStr.includes('CN=SAU') ||
    deptStr.includes('QUALIDADE') || deptStr.includes('NQSP') || deptStr.includes('SEGURANÇA DO PACIENTE') || deptStr.includes('SEGURANCA DO PACIENTE')
  ) {
    return true;
  }
  return false;
}

function requireNqspAdmin(req, res, next) {
  if (!isNqspAdmin(req)) {
    if (!req.session.isAuthenticated && !req.session.user) {
      req.session.returnTo = req.originalUrl || '/nqsp/admin';
      return res.redirect('/login/nqsp');
    }
    req.session.error = 'Acesso restrito à equipe de TI e Qualidade (NQSP).';
    return res.redirect('/nqsp');
  }
  next();
}

function resolveFields(row) {
  function pick(primary, ...fallbacks) {
    let v = (row[primary] || '').trim();
    if (v && !['none', 'n/d', ''].includes(v.toLowerCase())) return v;
    for (const fb of fallbacks) {
      v = (row[fb] || '').trim();
      if (v && !['none', 'n/d', ''].includes(v.toLowerCase())) return v;
    }
    return '';
  }
  row._setor_notificante_resolved = pick('Setor Notificante', 'Setor Notificador');
  row._setor_notificado_resolved = pick('Setor Notificado', 'Setor Notificado_2');
  row._data_ocorrido_resolved = pick('Data do Ocorrido', 'Data do Incidente:');
  row._classificacao_resolved = pick('Classificação da Ocorrência', 'Classificação do tipo de incidente');
  row._impacto_resolved = pick('Impacto no Processo', 'Houve consequência para o paciente?', 'Houve consequências para o paciente?');
  row._tipo_resolved = pick('TIPO DE NÃO CONFORMIDADE', 'Classificação do tipo de incidente');
  row._turno_resolved = pick('Turno do Ocorrido:', 'Turno do Incidente:');
  row._classificacao_gravidade_resolved = pick('Classificação da gravidade do dano', 'Consequência do dano');
  return row;
}

async function readExcelData(filepath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filepath);
  const ws = wb.worksheets[0];
  const rows = [];
  let headers = [];
  ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const vals = row.values.slice(1).map(v => v == null ? '' : String(v).trim());
    if (rowNumber === 1) {
      const counts = {};
      headers = vals.map((c, j) => {
        const name = c.replace(/^#/, '').trim() || `col_${j}`;
        if (counts[name]) { counts[name]++; return `${name}_${counts[name]}`; }
        counts[name] = 1; return name;
      });
    } else {
      const entry = {};
      vals.forEach((v, j) => { if (j < headers.length) entry[headers[j]] = v; });
      rows.push(resolveFields(entry));
    }
  });
  return { data: rows, columns: headers, total: rows.length };
}

function readCSVData(filepath) {
  const raw = fs.readFileSync(filepath, 'utf-8').trim();
  const lines = raw.split(/\r?\n/);
  if (lines.length < 2) return { data: [], columns: [], total: 0 };
  const delim = raw.includes('\t') ? '\t' : (raw.includes(';') ? ';' : ',');
  const parsed = parse(raw, { columns: false, skip_empty_lines: true, relax_column_count: true, delimiter: delim });
  if (!parsed.length) return { data: [], columns: [], total: 0 };
  const counts = {};
  const headers = parsed[0].map((c, j) => {
    const name = String(c).replace(/^#/, '').trim() || `col_${j}`;
    if (counts[name]) { counts[name]++; return `${name}_${counts[name]}`; }
    counts[name] = 1; return name;
  });
  const rows = [];
  for (let i = 1; i < parsed.length; i++) {
    const entry = {};
    parsed[i].forEach((v, j) => { if (j < headers.length) entry[headers[j]] = String(v).trim(); });
    rows.push(resolveFields(entry));
  }
  return { data: rows, columns: headers, total: rows.length };
}

async function loadNqspData(tipo) {
  const meta = getNqspMeta(tipo);
  const activeFile = meta.active_file;
  if (!activeFile) return { data: [], columns: [], filename: null, total: 0 };
  const folder = tipo === 'nc' ? NQSP_NC_DIR : NQSP_EA_DIR;
  const filepath = path.join(folder, activeFile);
  if (!fs.existsSync(filepath)) return { data: [], columns: [], filename: null, total: 0 };
  const ext = path.extname(activeFile).toLowerCase();
  if (ext === '.csv') return { ...readCSVData(filepath), filename: activeFile };
  return { ...(await readExcelData(filepath)), filename: activeFile };
}

// ─── Public Dashboard ────────────────────────────────
router.get('/', (req, res) => {
  const ncMeta = getNqspMeta('nc');
  const eaMeta = getNqspMeta('ea');
  res.render('home/nqsp_dashboard', { ncMeta, eaMeta });
});

// ─── API Data ─────────────────────────────────────────
router.get('/api/data/:tipo', async (req, res) => {
  const tipo = req.params.tipo;
  if (!['nc', 'ea'].includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
  try {
    const result = await loadNqspData(tipo);
    res.json(result);
  } catch (e) {
    res.json({ data: [], columns: [], filename: null, total: 0, error: e.message });
  }
});

// ─── API Sector Counts ────────────────────────────────
router.get('/api/sector-counts/:tipo', async (req, res) => {
  const tipo = req.params.tipo;
  if (!['nc', 'ea'].includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
  try {
    const result = await loadNqspData(tipo);
    const notificante = {};
    const notificado = {};
    result.data.forEach(row => {
      const sn = row._setor_notificante_resolved || '';
      const sn2 = row._setor_notificado_resolved || '';
      if (sn) notificante[sn] = (notificante[sn] || 0) + 1;
      if (sn2) notificado[sn2] = (notificado[sn2] || 0) + 1;
    });
    const sortByValue = (obj) => Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 20));
    res.json({ notificante: sortByValue(notificante), notificado: sortByValue(notificado) });
  } catch (e) {
    res.json({ notificante: {}, notificado: {} });
  }
});

// ─── Admin ──────────────────────────────────────────
router.get('/admin', requireNqspAdmin, (req, res) => {
  const ncMeta = getNqspMeta('nc');
  const eaMeta = getNqspMeta('ea');
  res.render('home/nqsp_admin', { ncMeta, eaMeta, user: req.session.user });
});

router.post('/admin/upload', requireNqspAdmin, (req, res) => {
  if (!req.files || req.files.length === 0) {
    req.session.error = 'Nenhum arquivo selecionado.';
    return res.redirect('/nqsp/admin');
  }
  const file = req.files[0];
  const tipo = req.body.tipo || '';
  if (!['nc', 'ea'].includes(tipo)) {
    req.session.error = 'Tipo inválido.';
    return res.redirect('/nqsp/admin');
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
    req.session.error = 'Formato inválido. Permitido: CSV, XLSX, XLS.';
    return res.redirect('/nqsp/admin');
  }
  const timestamp = Date.now();
  const uniqueFn = `${timestamp}${ext}`;
  const folder = tipo === 'nc' ? NQSP_NC_DIR : NQSP_EA_DIR;
  const dest = path.join(folder, uniqueFn);
  fs.renameSync(file.path, dest);

  const meta = getNqspMeta(tipo);
  if (meta.active_file) {
    const oldPath = path.join(folder, meta.active_file);
    if (fs.existsSync(oldPath)) {
      const archiveDir = path.join(folder, 'archive');
      if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });
      try { fs.renameSync(oldPath, path.join(archiveDir, meta.active_file)); } catch {}
    }
  }
  meta.uploads = meta.uploads || [];
  meta.uploads.unshift({
    filename: uniqueFn,
    original_name: file.originalname,
    uploaded_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    uploaded_by: req.session.user?.username || 'admin',
    size: file.size,
    tipo
  });
  meta.uploads = meta.uploads.slice(0, 20);
  meta.active_file = uniqueFn;
  saveNqspMeta(tipo, meta);
  req.session.success = `Arquivo "${file.originalname}" carregado com sucesso!`;
  res.redirect('/nqsp/admin');
});

router.post('/admin/delete/:tipo/:filename', requireNqspAdmin, (req, res) => {
  const { tipo, filename } = req.params;
  if (!['nc', 'ea'].includes(tipo)) { req.session.error = 'Tipo inválido.'; return res.redirect('/nqsp/admin'); }
  const folder = tipo === 'nc' ? NQSP_NC_DIR : NQSP_EA_DIR;
  const filepath = path.join(folder, filename);
  if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
  const meta = getNqspMeta(tipo);
  if (meta.active_file === filename) meta.active_file = null;
  meta.uploads = (meta.uploads || []).filter(u => u.filename !== filename);
  saveNqspMeta(tipo, meta);
  req.session.success = 'Arquivo removido.';
  res.redirect('/nqsp/admin');
});

router.post('/admin/set-active/:tipo/:filename', requireNqspAdmin, (req, res) => {
  const { tipo, filename } = req.params;
  if (!['nc', 'ea'].includes(tipo)) { req.session.error = 'Tipo inválido.'; return res.redirect('/nqsp/admin'); }
  const meta = getNqspMeta(tipo);
  meta.active_file = filename;
  saveNqspMeta(tipo, meta);
  req.session.success = 'Arquivo definido como ativo.';
  res.redirect('/nqsp/admin');
});

module.exports = router;
