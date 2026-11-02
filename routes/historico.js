const path = require('path');
const dbAdapter = require('../utils/dbAdapter');

function getLogFile(module) {
  return path.join(__dirname, '..', 'data', `historico_${module}.json`);
}

function lerHistorico(module) {
  const file = getLogFile(module);
  return dbAdapter.readJSON(file, []);
}

function escreverHistorico(module, registros) {
  const file = getLogFile(module);
  dbAdapter.writeJSON(file, registros);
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
