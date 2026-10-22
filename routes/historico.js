const fs = require('fs');
const path = require('path');

function getLogFile(module) {
  return path.join(__dirname, '..', 'data', `historico_${module}.json`);
}

function lerHistorico(module) {
  const file = getLogFile(module);
  if (!fs.existsSync(file)) return [];
  try {
    const raw = fs.readFileSync(file, 'utf-8').trim();
    if (!raw) return [];
    return JSON.parse(raw);
  } catch { return []; }
}

function escreverHistorico(module, registros) {
  const file = getLogFile(module);
  fs.writeFileSync(file, JSON.stringify(registros, null, 2), 'utf-8');
}

function registrarAcao(module, action, user, detalhes) {
  const registros = lerHistorico(module);
  registros.push({
    timestamp: new Date().toISOString(),
    action,
    user,
    detalhes
  });
  escreverHistorico(module, registros);
  return registros.length;
}

module.exports = { lerHistorico, registrarAcao };
