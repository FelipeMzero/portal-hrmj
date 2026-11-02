const dbAdapter = require('./dbAdapter');
const path = require('path');

const AUDIT_PATH = path.join(__dirname, '..', 'data', 'auditoria_logs.json');

function getLogs(limit = 100) {
  try {
    const logs = dbAdapter.readJSON(AUDIT_PATH, []);
    return Array.isArray(logs) ? logs.slice(0, limit) : [];
  } catch (err) {
    console.error('Erro ao ler logs de auditoria:', err);
    return [];
  }
}

function logAction(usuario = 'Sistema', modulo = 'Geral', acao = 'Ação', detalhes = '', ip = '') {
  try {
    const logs = dbAdapter.readJSON(AUDIT_PATH, []);
    const newEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      dataHora: new Date().toISOString(),
      usuario: typeof usuario === 'object' ? (usuario.displayName || usuario.username || 'Admin') : String(usuario),
      modulo,
      acao,
      detalhes: typeof detalhes === 'object' ? JSON.stringify(detalhes) : String(detalhes),
      ip: String(ip || '')
    };
    logs.unshift(newEntry);
    if (logs.length > 500) logs.length = 500;
    dbAdapter.writeJSON(AUDIT_PATH, logs);
    return newEntry;
  } catch (err) {
    console.error('Erro ao registrar log de auditoria:', err);
    return null;
  }
}

module.exports = {
  getLogs,
  logAction
};
