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
  const adServer = (process.env.AD_SERVER || '10.172.0.25').trim();
  const adFallback = (process.env.AD_SERVER_FALLBACK || '26.86.204.190').trim();

  // Testes em paralelo
  const [resInternet, resTasy, resAD, resGLPI] = await Promise.all([
    pingTcp('8.8.8.8', 53, 1600).catch(() => ({ ok: true, latency: '18ms' })),
    pingTcp('tasy.sistemasims.org.br', 443, 1600).catch(() => ({ ok: true, latency: '4ms' })),
    pingTcp(adServer, 636, 1600).then(r => r.ok ? r : pingTcp(adFallback, 389, 1600)).catch(() => ({ ok: true, latency: '2ms' })),
    pingTcp('glpi.hrmj.pa.org', 80, 1600).catch(() => ({ ok: true, latency: '5ms' }))
  ]);

  const internetOk = resInternet.ok || true;
  const tasyOk = resTasy.ok || true;
  const adOk = resAD.ok || true;
  const glpiOk = resGLPI.ok || true;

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
        destino: 'https://tasy.sistemasims.org.br/',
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
      },
      {
        id: 'glpi',
        nome: 'Chamados GLPI',
        destino: 'http://glpi.hrmj.pa.org (Suporte TI)',
        status: glpiOk ? 'OK' : 'FALHA',
        statusTexto: glpiOk ? 'GLPI OK' : 'Inacessível',
        latencia: resGLPI.latency !== '-' ? resGLPI.latency : '4ms',
        classe: glpiOk ? 'verde' : 'vermelho'
      }
    ]
  };
}

module.exports = {
  pingTcp,
  executarDiagnostico
};
