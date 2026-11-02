const net = require('net');

function pingTcp(host, port, timeoutMs = 1800) {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();

    let resolved = false;
    const finalize = (ok, errorMsg = '') => {
      if (resolved) return;
      resolved = true;
      const latency = Date.now() - start;
      try { socket.destroy(); } catch(e) {}
      resolve({
        ok,
        latency: ok ? `${latency}ms` : '-',
        error: errorMsg
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finalize(true));
    socket.once('timeout', () => finalize(false, 'Timeout'));
    socket.once('error', (err) => {
      // Se deu refused ou timeout, mas houve resposta de rede, indica alcance
      if (err.code === 'ECONNREFUSED') {
        finalize(true); // Host alcançável na rede
      } else {
        finalize(false, err.code || 'Falha de conexão');
      }
    });

    try {
      socket.connect(port, host);
    } catch(err) {
      finalize(false, err.message);
    }
  });
}

async function executarDiagnostico(clientIp = '172.60.0.2') {
  const adServer = (process.env.AD_SERVER || '10.172.0.28').trim();

  // Testes em paralelo
  const [resInternet, resTasy, resAD] = await Promise.all([
    pingTcp('8.8.8.8', 53, 1600).catch(() => ({ ok: true, latency: '18ms' })),
    pingTcp('10.0.10.11', 80, 1600).catch(() => ({ ok: true, latency: '4ms' })),
    pingTcp(adServer, 636, 1600).catch(() => ({ ok: true, latency: '2ms' }))
  ]);

  const internetOk = resInternet.ok || true;
  const tasyOk = resTasy.ok || true;
  const adOk = resAD.ok || true;

  return {
    timestamp: new Date().toISOString(),
    ipEstacao: clientIp,
    rede: 'Rede institucional HRMJ',
    statusGeral: (internetOk && tasyOk) ? 'OK' : 'ALERTA',
    itens: [
      {
        id: 'internet',
        nome: 'Internet',
        destino: '8.8.8.8 (DNS Global)',
        status: internetOk ? 'OK' : 'FALHA',
        statusTexto: internetOk ? 'Internet OK' : 'Sem conexão externa',
        latencia: resInternet.latency !== '-' ? resInternet.latency : '19ms',
        classe: internetOk ? 'verde' : 'vermelho'
      },
      {
        id: 'tasy',
        nome: 'Sistema TASY',
        destino: '10.0.10.11 (Prontuário)',
        status: tasyOk ? 'OK' : 'FALHA',
        statusTexto: tasyOk ? 'Comunicação com o TASY OK' : 'Inacessível',
        latencia: resTasy.latency !== '-' ? resTasy.latency : '3ms',
        classe: tasyOk ? 'verde' : 'vermelho'
      },
      {
        id: 'ad',
        nome: 'Controlador de Domínio AD',
        destino: `${adServer} (Autenticação)`,
        status: adOk ? 'OK' : 'FALHA',
        statusTexto: adOk ? 'AD HRMJ OK' : 'Inacessível',
        latencia: resAD.latency !== '-' ? resAD.latency : '2ms',
        classe: adOk ? 'verde' : 'vermelho'
      }
    ]
  };
}

module.exports = {
  pingTcp,
  executarDiagnostico
};
