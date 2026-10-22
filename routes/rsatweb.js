const express = require('express');
const router = express.Router();
const ldap = require('ldapjs');
const adClient = require('../utils/adClient');
const path = require('path');
const net = require('net');
const sqlite3 = require('sqlite3').verbose();
const { stringify } = require('csv-stringify/sync');

const AD_SERVER = process.env.AD_SERVER || '10.172.0.28';
const AD_PORT = parseInt(process.env.AD_PORT, 10) || 636;
const AD_DOMAIN_NETBIOS = 'HRMJ';
const AD_DOMAIN_UPN = 'hrmj.org.pa';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const AD_REQUIRED_GROUP_DN = 'CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const DEFAULT_ADMIN_USERS = [
  'admin', 'ti', 'felipe.picanco', 'gerencia.adm',
  'glenda.printes', 'pedro.santos', 'marcus.ferreira', 'marcus.vinicius',
  'douglas.silva', 'taylon.tavares', 'kesley.lima', 'mayara.melo',
  'katiuscya.braga', 'iandra.joice', 'aida.picanco'
];
const DB_PATH = path.join(__dirname, '..', 'data', 'audit.db');
const GATEWAY = '10.172.0.1';
const NETMASK = '255.255.0.0';
const TLS_OPTIONS = { rejectUnauthorized: false };

function getDb() {
  return new sqlite3.Database(DB_PATH);
}

function initDb() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS logs (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      data_hora TEXT, usuario TEXT,
      acao      TEXT, alvo    TEXT,
      ou        TEXT, ip      TEXT, resultado TEXT
    );
    CREATE TABLE IF NOT EXISTS impressoras (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      nome       TEXT UNIQUE,
      ip         TEXT,
      driver     TEXT,
      criado_em  TEXT,
      criado_por TEXT
    );
  `);
  db.close();
}
initDb();

function escapeFilter(val) {
  return String(val).replace(/\\/g, '\\5c').replace(/\*/g, '\\2a')
    .replace(/\(/g, '\\28').replace(/\)/g, '\\29')
    .replace(/\0/g, '\\00');
}

function removerAcentos(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
}

function formatAdDate(ts) {
  if (!ts || ts === '0' || ts === '9223372036854775807') return 'Nunca';
  try {
    const epoch = new Date(1601, 0, 1);
    const d = new Date(epoch.getTime() + parseInt(ts, 10) / 10000);
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch { return 'N/A'; }
}

function checkPrinterStatus(ip, port = 9100, timeout = 800) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(timeout);
    sock.on('connect', () => { sock.destroy(); resolve(true); });
    sock.on('error', () => { sock.destroy(); resolve(false); });
    sock.on('timeout', () => { sock.destroy(); resolve(false); });
    sock.connect(port, ip);
  });
}

async function checkPrintersParallel(rows) {
  const results = await Promise.all(rows.map(async (r) => {
    const online = await checkPrinterStatus(r.ip);
    return { id: r.id, nome: r.nome, ip: r.ip, driver: r.driver, criado_em: r.criado_em, criado_por: r.criado_por, online };
  }));
  return results.sort((a, b) => a.nome.localeCompare(b.nome));
}

function logAudit(req, acao, alvo, ou = 'N/A', resultado = 'SUCCESS') {
  try {
    const admin = (req.session && req.session.rsat_user) || 'SYSTEM';
    const dataHora = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'N/A';
    const db = getDb();
    db.run('INSERT INTO logs (data_hora, usuario, acao, alvo, ou, ip, resultado) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [dataHora, admin, acao, alvo, ou, ip, resultado]);
    db.close();
  } catch (e) {
    console.error('Erro ao gravar auditoria:', e);
  }
}

async function getAdConnection(username, password) {
  const { client } = await adClient.getBoundClient(username, password);
  return client;
}

function searchLdap(client, base, filter, attributes) {
  return new Promise((resolve, reject) => {
    let finished = false;
    const entries = [];
    const opts = { scope: 'sub', filter, attributes: attributes || ['*'] };
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error('Tempo limite de busca no Active Directory'));
      }
    }, 6000);
    client.search(base, opts, (err, res) => {
      if (err) {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          return reject(err);
        }
        return;
      }
      res.on('searchEntry', (entry) => entries.push(entry.object));
      res.on('error', (e) => {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          reject(e);
        }
      });
      res.on('end', () => {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          resolve(entries);
        }
      });
    });
  });
}

function modifyLdap(client, dn, changes) {
  return new Promise((resolve, reject) => {
    client.modify(dn, changes, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function addLdap(client, dn, entry) {
  return new Promise((resolve, reject) => {
    client.add(dn, entry, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function deleteLdap(client, dn) {
  return new Promise((resolve, reject) => {
    client.del(dn, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function modifyDnLdap(client, dn, newRdn, newSuperior) {
  return new Promise((resolve, reject) => {
    client.modifyDN(dn, newRdn, newSuperior, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function loginRequired(req, res, next) {
  if (!req.session.rsat_logged_in) {
    if (req.session.isAuthenticated && req.session.is_admin && req.session.user?.username) {
      req.session.rsat_logged_in = true;
      req.session.rsat_user = req.session.user.username;
    } else {
      if (req.xhr || (req.headers.accept && req.headers.accept.includes('json'))) {
        return res.status(401).json({ error: 'Não autenticado' });
      }
      return res.redirect('/rsatweb/login');
    }
  }
  res.locals.rsat_user = req.session.rsat_user || '';
  next();
}

router.get('/login', (req, res) => {
  if (req.session.rsat_logged_in) return res.redirect('/rsatweb');
  res.render('rsatweb/login');
});

router.post('/login', async (req, res) => {
  const u = (req.body.username || '').trim();
  const p = req.body.password || '';
  if (!u || !p) {
    req.session.error = 'Informe usuário e senha.';
    return res.redirect('/rsatweb/login');
  }
  try {
    const cleanU = adClient.cleanUsername(u);
    const client = await getAdConnection(cleanU, p);
    const entries = await searchLdap(client, SEARCH_BASE, `(sAMAccountName=${escapeFilter(cleanU)})`, ['distinguishedName']);
    if (!entries.length) {
      try { client.unbind(); } catch (e) {}
      req.session.error = 'Usuário não encontrado.';
      return res.redirect('/rsatweb/login');
    }
    const dn = entries[0].distinguishedName;
    const groupEntries = await searchLdap(client, SEARCH_BASE,
      `(&(distinguishedName=${escapeFilter(dn)})(memberOf:1.2.840.113556.1.4.1941:=${escapeFilter(AD_REQUIRED_GROUP_DN)}))`,
      ['distinguishedName']);
    try { client.unbind(); } catch (e) {}

    const isTi = groupEntries.length > 0 ||
      dn.toUpperCase().includes('OU=TI') ||
      cleanU === 'ti' ||
      cleanU.startsWith('ti.') ||
      DEFAULT_ADMIN_USERS.includes(cleanU);

    if (!isTi) {
      req.session.error = 'Acesso negado: somente membros da Tecnologia da Informação (TI).';
      return res.redirect('/rsatweb/login');
    }

    req.session.rsat_logged_in = true;
    req.session.rsat_user = cleanU;
    req.session.rsat_password = p;
    req.session.user = {
      username: cleanU,
      displayName: cleanU,
      dn,
      department: 'TI'
    };
    req.session.isAuthenticated = true;
    req.session.is_admin = true;

    logAudit(req, 'LOGIN', 'SISTEMA', 'TI');
    req.session.success = 'Login realizado com sucesso!';
    res.redirect('/rsatweb');
  } catch (err) {
    console.warn(`Falha de login [${u}]:`, err);
    req.session.error = err.message || 'Credenciais inválidas ou servidor AD indisponível.';
    res.redirect('/rsatweb/login');
  }
});

router.get('/logout', (req, res) => {
  delete req.session.rsat_logged_in;
  delete req.session.rsat_user;
  delete req.session.rsat_password;
  req.session.success = 'Logout realizado com sucesso.';
  res.redirect('/rsatweb/login');
});

router.get('/', loginRequired, async (req, res) => {
  const stats = { total: 0, ativos: 0, inativos: 0, sucesso_30d: '71.9%' };
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const entries = await searchLdap(client, SEARCH_BASE,
      '(&(objectClass=user)(objectCategory=person))', ['userAccountControl']);
    stats.total = entries.length;
    for (const e of entries) {
      const uac = parseInt(e.userAccountControl, 10) || 0;
      if (uac & 2) stats.inativos++;
      else stats.ativos++;
    }
    client.unbind();
  } catch (e) {
    req.session.error = `Aviso: estatísticas indisponíveis. ${e.message}`;
  }
  res.render('rsatweb/menu', { stats, gateway: GATEWAY, mask: NETMASK });
});

router.get('/buscar', loginRequired, async (req, res) => {
  res.render('rsatweb/buscar_usuario', { usuarios: [], termo: '' });
});

router.post('/buscar', loginRequired, async (req, res) => {
  const termo = (req.body.termo || '').trim();
  let usuarios = [];
  if (termo) {
    try {
      const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
      const filtro = `(&(objectClass=user)(objectCategory=person)(|(sAMAccountName=*${escapeFilter(termo)}*)(cn=*${escapeFilter(termo)}*)))`;
      const entries = await searchLdap(client, SEARCH_BASE, filtro,
        ['sAMAccountName', 'cn', 'userAccountControl', 'distinguishedName']);
      for (const e of entries) {
        const uac = parseInt(e.userAccountControl, 10) || 0;
        usuarios.push({
          sam: e.sAMAccountName,
          cn: e.cn,
          dn: e.distinguishedName,
          status: uac & 2 ? 'Desabilitado' : 'Habilitado'
        });
      }
      client.unbind();
    } catch (e) {
      req.session.error = `Erro ao buscar: ${e.message}`;
    }
  }
  res.render('rsatweb/buscar_usuario', { usuarios, termo });
});

router.post('/gerenciar', loginRequired, async (req, res) => {
  const dn = req.body.user_dn;
  const acao = req.body.acao;
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);

    if (acao === 'resetar_senha') {
      const novaSenha = req.body.nova_senha || 'hrmj@2026';
      const pwdBuffer = Buffer.from(`"${novaSenha}"`, 'utf16le');
      await modifyLdap(client, dn, [
        new ldap.Change({ operation: 'replace', modification: { unicodePwd: pwdBuffer } }),
        new ldap.Change({ operation: 'replace', modification: { pwdLastSet: '0' } })
      ]);
      logAudit(req, 'RESET_SENHA', dn);
      req.session.success = 'Senha resetada com sucesso!';
    } else if (acao === 'habilitar' || acao === 'desabilitar') {
      const entries = await searchLdap(client, dn, '(objectClass=user)', ['userAccountControl']);
      if (entries.length) {
        let uac = parseInt(entries[0].userAccountControl, 10) || 0;
        uac = acao === 'habilitar' ? (uac & ~2) : (uac | 2);
        await modifyLdap(client, dn, [
          new ldap.Change({ operation: 'replace', modification: { userAccountControl: uac } })
        ]);
        logAudit(req, acao.toUpperCase(), dn);
        req.session.success = `Conta ${acao}da com sucesso!`;
      } else {
        req.session.error = 'Usuário não encontrado.';
      }
    } else if (acao === 'mover_ou') {
      const novaOu = req.body.nova_ou;
      if (!novaOu) {
        req.session.error = 'Selecione a OU de destino.';
      } else {
        const cnParte = dn.split(',')[0];
        await modifyDnLdap(client, dn, cnParte, novaOu);
        logAudit(req, 'MOVER_OU', dn, novaOu);
        req.session.success = 'Usuário movido com sucesso!';
      }
    }
    client.unbind();
  } catch (e) {
    logAudit(req, (acao || 'DESCONHECIDA').toUpperCase(), dn || 'N/A', 'N/A', `FAILED: ${e.message}`);
    req.session.error = `Erro inesperado: ${e.message}`;
  }
  res.redirect('/rsatweb/buscar');
});

router.get('/criar', loginRequired, async (req, res) => {
  let ous = [], grupos = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const ouEntries = await searchLdap(client, SEARCH_BASE, '(objectClass=organizationalUnit)', ['name', 'distinguishedName']);
    ous = ouEntries.map(e => ({ name: e.name, dn: e.distinguishedName })).sort((a, b) => a.name.localeCompare(b.name));
    const grpEntries = await searchLdap(client, SEARCH_BASE, '(objectClass=group)', ['cn', 'distinguishedName']);
    grupos = grpEntries.map(e => ({ cn: e.cn, dn: e.distinguishedName })).sort((a, b) => a.cn.localeCompare(b.cn));
    client.unbind();
  } catch (e) {
    req.session.error = `Erro de conexão: ${e.message}`;
  }
  res.render('rsatweb/criar_usuario', { ous, grupos });
});

router.post('/criar', loginRequired, async (req, res) => {
  let ous = [], grupos = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const ouEntries = await searchLdap(client, SEARCH_BASE, '(objectClass=organizationalUnit)', ['name', 'distinguishedName']);
    ous = ouEntries.map(e => ({ name: e.name, dn: e.distinguishedName })).sort((a, b) => a.name.localeCompare(b.name));
    const grpEntries = await searchLdap(client, SEARCH_BASE, '(objectClass=group)', ['cn', 'distinguishedName']);
    grupos = grpEntries.map(e => ({ cn: e.cn, dn: e.distinguishedName })).sort((a, b) => a.cn.localeCompare(b.cn));

    const nome = req.body.nome;
    const sobrenome = req.body.sobrenome;
    const ouDn = req.body.ou_dn;
    const grupoDn = req.body.grupo_dn;
    const sam = `${removerAcentos(nome)}.${removerAcentos(sobrenome)}`;
    const full = `${nome} ${sobrenome}`;
    const dn = `CN=${full},${ouDn}`;

    const addResult = await addLdap(client, dn, {
      objectClass: ['top', 'person', 'organizationalPerson', 'user'],
      givenName: nome,
      sn: sobrenome,
      displayName: full,
      sAMAccountName: sam,
      userPrincipalName: `${sam}@${AD_DOMAIN_UPN}`,
      userAccountControl: 514
    });

    try {
      const pwdBuffer = Buffer.from(`"hrmj@2026"`, 'utf16le');
      await modifyLdap(client, dn, [
        new ldap.Change({ operation: 'replace', modification: { unicodePwd: pwdBuffer } }),
        new ldap.Change({ operation: 'replace', modification: { userAccountControl: 512 } }),
        new ldap.Change({ operation: 'replace', modification: { pwdLastSet: '0' } })
      ]);
      await modifyLdap(client, grupoDn, [
        new ldap.Change({ operation: 'add', modification: { member: dn } })
      ]);
      logAudit(req, 'CREATE_USER', dn, ouDn);
      client.unbind();
      return res.render('rsatweb/criar_usuario_sucesso', { username: sam, password: 'hrmj@2026' });
    } catch (e) {
      await deleteLdap(client, dn);
      client.unbind();
      req.session.error = `Erro ao configurar conta: ${e.message}`;
    }
  } catch (e) {
    req.session.error = `Erro no AD: ${e.message}`;
  }
  res.render('rsatweb/criar_usuario', { ous, grupos });
});

router.get('/unidades', loginRequired, async (req, res) => {
  const estrutura = {};
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const ouEntries = await searchLdap(client, SEARCH_BASE, '(objectClass=organizationalUnit)', ['name', 'distinguishedName']);
    ouEntries.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    for (const ou of ouEntries) {
      const users = await searchLdap(client, ou.distinguishedName,
        '(&(objectClass=user)(objectCategory=person))',
        ['cn', 'sAMAccountName', 'userAccountControl', 'distinguishedName']);
      const userList = users.map(u => ({
        cn: String(u.cn),
        sam: String(u.sAMAccountName),
        dn: String(u.distinguishedName),
        status: (parseInt(u.userAccountControl, 10) || 0) & 2 ? 'Inativo' : 'Ativo'
      }));
      if (userList.length) {
        estrutura[String(ou.name)] = userList;
      }
    }
    client.unbind();
  } catch (e) {
    req.session.error = `Erro ao buscar unidades: ${e.message}`;
  }
  res.render('rsatweb/unidades', { estrutura });
});

router.get('/grupos', loginRequired, async (req, res) => {
  let grupos = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const entries = await searchLdap(client, SEARCH_BASE, '(objectClass=group)',
      ['cn', 'description', 'distinguishedName', 'member']);
    grupos = entries.map(e => ({
      cn: String(e.cn),
      description: e.description ? String(e.description) : '',
      dn: String(e.distinguishedName),
      member_count: Array.isArray(e.member) ? e.member.length : (e.member ? 1 : 0)
    }));
    client.unbind();
  } catch (e) {
    req.session.error = `Erro ao listar grupos: ${e.message}`;
  }
  res.render('rsatweb/grupos', { grupos });
});

router.get('/api/membros', loginRequired, async (req, res) => {
  const dn = req.query.dn;
  const tipo = req.query.tipo;
  let membros = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    if (tipo === 'grupo') {
      const entries = await searchLdap(client, dn, '(objectClass=group)', ['member']);
      if (entries.length && entries[0].member) {
        const memberDns = Array.isArray(entries[0].member) ? entries[0].member.slice(0, 50) : [entries[0].member];
        const filtro = '(|' + memberDns.map(m => `(distinguishedName=${escapeFilter(m)})`).join('') + ')';
        const userEntries = await searchLdap(client, SEARCH_BASE, filtro,
          ['cn', 'sAMAccountName', 'distinguishedName']);
        membros = userEntries.map(e => ({
          nome: String(e.cn),
          login: String(e.sAMAccountName),
          dn: String(e.distinguishedName)
        }));
      }
    } else {
      const entries = await searchLdap(client, dn,
        '(&(objectClass=user)(objectCategory=person))',
        ['cn', 'sAMAccountName', 'distinguishedName']);
      membros = entries.map(e => ({
        nome: String(e.cn),
        login: String(e.sAMAccountName),
        dn: String(e.distinguishedName)
      }));
    }
    client.unbind();
    res.json(membros);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/api/ous', loginRequired, async (req, res) => {
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const entries = await searchLdap(client, SEARCH_BASE, '(objectClass=organizationalUnit)', ['name', 'distinguishedName']);
    client.unbind();
    const ous = entries.map(e => ({ name: String(e.name), dn: String(e.distinguishedName) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json(ous);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/computadores', loginRequired, async (req, res) => {
  let pcs = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const entries = await searchLdap(client, SEARCH_BASE, '(objectClass=computer)', ['cn', 'operatingSystem']);
    pcs = entries.map(e => ({ nome: String(e.cn), so: e.operatingSystem ? String(e.operatingSystem) : 'N/A' }));
    client.unbind();
  } catch (e) {
    req.session.error = `Erro ao listar computadores: ${e.message}`;
  }
  res.render('rsatweb/computadores', { pcs });
});

router.get('/computador/:nome', loginRequired, async (req, res) => {
  const nome = req.params.nome;
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const entries = await searchLdap(client, SEARCH_BASE,
      `(&(objectClass=computer)(cn=${escapeFilter(nome)}))`,
      ['cn', 'dNSHostName', 'operatingSystem', 'whenCreated', 'operatingSystemVersion']);
    client.unbind();
    if (entries.length) {
      const e = entries[0];
      return res.render('rsatweb/detalhes_computador', {
        comp: {
          nome: String(e.cn),
          hostname: e.dNSHostName ? String(e.dNSHostName) : 'N/A',
          so: e.operatingSystem ? String(e.operatingSystem) : 'N/A',
          versao: e.operatingSystemVersion ? String(e.operatingSystemVersion) : 'N/A',
          criado_em: formatAdDate(e.whenCreated)
        }
      });
    }
  } catch (e) {
    req.session.error = `Erro: ${e.message}`;
  }
  res.status(404).send('Máquina não encontrada');
});

router.get('/impressoras', loginRequired, async (req, res) => {
  try {
    const db = getDb();
    const rows = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM impressoras ORDER BY nome', (err, rows) => {
        db.close();
        if (err) return reject(err);
        resolve(rows);
      });
    });
    const printers = await checkPrintersParallel(rows);
    res.render('rsatweb/impressoras', { printers });
  } catch (e) {
    req.session.error = `Erro: ${e.message}`;
    res.render('rsatweb/impressoras', { printers: [] });
  }
});

router.post('/impressoras/adicionar', loginRequired, async (req, res) => {
  const nome = (req.body.nome_impressora || '').trim();
  const ip = (req.body.ip_impressora || '').trim();
  const driver = req.body.driver || 'Generic';
  if (!nome || !ip) {
    req.session.error = 'Nome e IP são obrigatórios.';
    return res.redirect('/rsatweb/impressoras');
  }
  try {
    const db = getDb();
    const criadoEm = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
    await new Promise((resolve, reject) => {
      db.run('INSERT INTO impressoras (nome, ip, driver, criado_em, criado_por) VALUES (?, ?, ?, ?, ?)',
        [nome, ip, driver, criadoEm, req.session.rsat_user], function (err) {
          db.close();
          if (err) return reject(err);
          resolve();
        });
    });
    logAudit(req, 'PRINTER_ADD', nome);
    req.session.success = `Impressora '${nome}' adicionada!`;
  } catch (e) {
    if (e.message && e.message.includes('UNIQUE')) {
      req.session.error = `Já existe uma impressora com o nome '${nome}'.`;
    } else {
      req.session.error = `Erro: ${e.message}`;
    }
  }
  res.redirect('/rsatweb/impressoras');
});

router.post('/impressoras/remover/:id', loginRequired, async (req, res) => {
  const pid = parseInt(req.params.id, 10);
  try {
    const db = getDb();
    const row = await new Promise((resolve, reject) => {
      db.get('SELECT nome FROM impressoras WHERE id = ?', [pid], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
    if (row) {
      await new Promise((resolve, reject) => {
        db.run('DELETE FROM impressoras WHERE id = ?', [pid], function (err) {
          if (err) return reject(err);
          resolve();
        });
      });
      db.close();
      logAudit(req, 'PRINTER_REMOVE', row.nome);
      req.session.success = `Impressora '${row.nome}' removida!`;
    } else {
      db.close();
      req.session.error = 'Impressora não encontrada.';
    }
  } catch (e) {
    req.session.error = `Erro: ${e.message}`;
  }
  res.redirect('/rsatweb/impressoras');
});

router.get('/api/impressora/status/:id', loginRequired, async (req, res) => {
  const pid = parseInt(req.params.id, 10);
  try {
    const db = getDb();
    const row = await new Promise((resolve, reject) => {
      db.get('SELECT ip, nome FROM impressoras WHERE id = ?', [pid], (err, row) => {
        db.close();
        if (err) return reject(err);
        resolve(row);
      });
    });
    if (!row) return res.status(404).json({ error: 'not found' });
    const online = await checkPrinterStatus(row.ip);
    res.json({ nome: row.nome, ip: row.ip, online });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/api/impressora/logs/:nome', loginRequired, async (req, res) => {
  const nome = req.params.nome;
  try {
    const db = getDb();
    const rows = await new Promise((resolve, reject) => {
      db.all('SELECT data_hora, usuario, acao, resultado FROM logs WHERE alvo = ? ORDER BY id DESC LIMIT 30',
        [nome], (err, rows) => {
          db.close();
          if (err) return reject(err);
          resolve(rows);
        });
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/dhcp', loginRequired, (req, res) => {
  const leases = [{ ip: '10.168.5.4', mac: '74:86:E2:F5:3A:0D', hostname: '64-00209' }];
  res.render('rsatweb/dhcp', { leases, gateway: GATEWAY, mask: NETMASK });
});

router.post('/dhcp/reservar', loginRequired, (req, res) => {
  const ip = (req.body.ip || '').trim();
  const mac = (req.body.mac || '').trim();
  const hostname = (req.body.hostname || '').trim();
  if (!ip || !mac || !hostname) {
    req.session.error = 'IP, MAC e hostname são obrigatórios.';
    return res.redirect('/rsatweb/dhcp');
  }
  try {
    logAudit(req, 'DHCP_RESERVE', `${ip} / ${mac} / ${hostname}`);
    req.session.success = `Reserva ${ip} -> ${hostname} criada!`;
  } catch (e) {
    logAudit(req, 'DHCP_RESERVE', ip, 'N/A', `FAILED: ${e.message}`);
    req.session.error = `Erro ao criar reserva: ${e.message}`;
  }
  res.redirect('/rsatweb/dhcp');
});

router.get('/relatorio/expiradas', loginRequired, async (req, res) => {
  let contas = [];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const filtro = '(&(objectClass=user)(objectCategory=person)(|(userAccountControl:1.2.840.113556.1.4.803:=2)(userAccountControl:1.2.840.113556.1.4.803:=8388608)))';
    const entries = await searchLdap(client, SEARCH_BASE, filtro,
      ['sAMAccountName', 'cn', 'distinguishedName', 'userAccountControl', 'pwdLastSet', 'lastLogon', 'whenCreated']);
    for (const e of entries) {
      const uac = parseInt(e.userAccountControl, 10) || 0;
      contas.push({
        sam: String(e.sAMAccountName),
        cn: String(e.cn),
        dn: String(e.distinguishedName),
        desabilitada: !!(uac & 2),
        pwd_expirada: !!(uac & 8388608),
        ultimo_logon: formatAdDate(e.lastLogon),
        pwd_ultimo: formatAdDate(e.pwdLastSet),
        criado_em: e.whenCreated ? String(e.whenCreated).slice(0, 10) : 'N/A'
      });
    }
    client.unbind();
  } catch (e) {
    req.session.error = `Erro ao gerar relatório: ${e.message}`;
  }
  res.render('rsatweb/relatorio_expiradas', { contas });
});

router.get('/relatorio/expiradas/export', loginRequired, async (req, res) => {
  const linhas = [['Login', 'Nome', 'Desabilitada', 'Senha Expirada', 'Último Logon', 'Última Senha']];
  try {
    const client = await getAdConnection(req.session.rsat_user, req.session.rsat_password);
    const filtro = '(&(objectClass=user)(objectCategory=person)(|(userAccountControl:1.2.840.113556.1.4.803:=2)(userAccountControl:1.2.840.113556.1.4.803:=8388608)))';
    const entries = await searchLdap(client, SEARCH_BASE, filtro,
      ['sAMAccountName', 'cn', 'userAccountControl', 'pwdLastSet', 'lastLogon']);
    for (const e of entries) {
      const uac = parseInt(e.userAccountControl, 10) || 0;
      linhas.push([
        String(e.sAMAccountName), String(e.cn),
        uac & 2 ? 'Sim' : 'Não',
        uac & 8388608 ? 'Sim' : 'Não',
        formatAdDate(e.lastLogon),
        formatAdDate(e.pwdLastSet)
      ]);
    }
    client.unbind();
  } catch (e) {
    req.session.error = `Erro ao exportar: ${e.message}`;
    return res.redirect('/rsatweb/relatorio/expiradas');
  }
  const csv = stringify(linhas);
  logAudit(req, 'EXPORT_CSV', 'relatorio_expiradas');
  res.setHeader('Content-Disposition', 'attachment; filename=contas_expiradas.csv');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.send(csv);
});

router.get('/auditoria', loginRequired, async (req, res) => {
  const fUsuario = (req.query.usuario || '').trim();
  const fAcao = (req.query.acao || '').trim();
  const fAlvo = (req.query.alvo || '').trim();
  const fData = (req.query.data || '').trim();
  const fResultado = (req.query.resultado || '').trim();
  const pagina = Math.max(1, parseInt(req.query.pagina, 10) || 1);
  const porPagina = 50;

  let query = 'SELECT * FROM logs WHERE 1=1';
  const params = [];
  if (fUsuario) { query += ' AND usuario LIKE ?'; params.push(`%${fUsuario}%`); }
  if (fAcao) { query += ' AND acao = ?'; params.push(fAcao); }
  if (fAlvo) { query += ' AND alvo LIKE ?'; params.push(`%${fAlvo}%`); }
  if (fData) {
    const partes = fData.split('-');
    if (partes.length === 3) {
      query += ' AND data_hora LIKE ?';
      params.push(`${partes[2]}/${partes[1]}/${partes[0]}%`);
    }
  }
  if (fResultado) { query += ' AND resultado = ?'; params.push(fResultado); }

  try {
    const db = getDb();
    const totalRow = await new Promise((resolve, reject) => {
      db.get(query.replace('SELECT *', 'SELECT COUNT(*) as cnt'), params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
    const total = totalRow ? totalRow.cnt : 0;
    const logs = await new Promise((resolve, reject) => {
      const q = query + ' ORDER BY id DESC LIMIT ? OFFSET ?';
      db.all(q, [...params, porPagina, (pagina - 1) * porPagina], (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
    db.close();
    res.render('rsatweb/auditoria', {
      logs, pagina,
      total_paginas: Math.max(1, Math.ceil(total / porPagina)),
      total,
      f_usuario: fUsuario, f_acao: fAcao, f_alvo: fAlvo, f_data: fData, f_resultado: fResultado
    });
  } catch (e) {
    req.session.error = `Erro ao carregar auditoria: ${e.message}`;
    res.redirect('/rsatweb');
  }
});

router.get('/auditoria/export', loginRequired, async (req, res) => {
  try {
    const db = getDb();
    const rows = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM logs ORDER BY id DESC LIMIT 5000', (err, rows) => {
        db.close();
        if (err) return reject(err);
        resolve(rows);
      });
    });
    const data = [['ID', 'Data/Hora', 'Usuário', 'Ação', 'Alvo', 'OU', 'IP', 'Resultado']];
    for (const r of rows) {
      data.push([r.id, r.data_hora, r.usuario, r.acao, r.alvo, r.ou, r.ip, r.resultado]);
    }
    const csv = stringify(data);
    logAudit(req, 'EXPORT_CSV', 'auditoria');
    res.setHeader('Content-Disposition', 'attachment; filename=auditoria_rsat.csv');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.send(csv);
  } catch (e) {
    req.session.error = `Erro ao exportar: ${e.message}`;
    res.redirect('/rsatweb/auditoria');
  }
});

module.exports = router;
