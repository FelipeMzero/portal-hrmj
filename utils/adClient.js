const ldap = require('ldapjs');

// Active Directory Domain Controllers in priority order (10.172.0.25 primário, 26.86.204.190 reserva)
const DEFAULT_SERVERS = ['10.172.0.25', '10.172.0.28', '26.86.204.190'];
const envServers = (process.env.AD_SERVERS || process.env.AD_SERVER || '')
  .split(',')
  .map(s => s.trim())
  .filter(s => s && s !== '10.172.0.6' && s !== '10.172.0.27');
if (process.env.AD_SERVER_FALLBACK) {
  envServers.push(process.env.AD_SERVER_FALLBACK.trim());
}

const AD_SERVERS = Array.from(new Set([...envServers, ...DEFAULT_SERVERS]));

const AD_PORT = parseInt(process.env.AD_PORT, 10) || 389;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const AD_ADMIN_USER = process.env.AD_ADMIN_USER || 'glpi.server';
const AD_ADMIN_PASSWORD = process.env.AD_ADMIN_PASSWORD || 'H55m@ti2026';

let lastWorkingUrl = null;

function extractOUHierarchy(dn) {
  if (!dn) return '';
  const parts = String(dn).split(',').map(s => s.trim());
  const ous = parts
    .filter(p => p.toUpperCase().startsWith('OU='))
    .map(p => p.replace(/^OU=/i, '').trim())
    .filter(ou => {
      const lower = ou.toLowerCase();
      return lower !== 'users' && lower !== 'hrmj' && !lower.includes('desligados') && !lower.includes('genericos');
    });
  return ous.join(' / ');
}

function cleanUsername(u) {
  if (!u) return '';
  let str = String(u).trim().toLowerCase();
  if (str.includes('\\')) str = str.split('\\').pop();
  if (str.includes('@')) str = str.split('@')[0];
  return str;
}

function buildCandidateEndpoints() {
  const candidates = [];
  // 10.172.0.25 is always the primary working DC
  const orderedServers = ['10.172.0.25', ...AD_SERVERS.filter(s => s !== '10.172.0.25')];
  for (const server of orderedServers) {
    if (server === '10.172.0.6' || server === '10.172.0.27') continue;
    candidates.push({ url: `ldap://${server}:389`, server, isTls: false });
  }
  if (lastWorkingUrl && candidates.some(c => c.url === lastWorkingUrl)) {
    candidates.sort((a, b) => (a.url === lastWorkingUrl ? -1 : b.url === lastWorkingUrl ? 1 : 0));
  }
  return candidates;
}

function tryEndpointBind(endpoint, userPrincipal, password, timeoutMs = 1800) {
  return new Promise((resolve, reject) => {
    let done = false;
    const clientOpts = {
      url: endpoint.url,
      connectTimeout: timeoutMs,
      timeout: timeoutMs
    };
    if (endpoint.isTls) {
      clientOpts.tlsOptions = { rejectUnauthorized: false };
    }

    const client = ldap.createClient(clientOpts);
    client.on('error', (err) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        try { client.destroy(); } catch (e) {}
        reject(err);
      }
    });

    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        try { client.destroy(); } catch (e) {}
        reject(new Error(`Timeout ao conectar em ${endpoint.url}`));
      }
    }, timeoutMs);

    client.bind(userPrincipal, password, (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (err) {
        try { client.unbind(); } catch (e) {}
        try { client.destroy(); } catch (e) {}
        return reject(err);
      }
      resolve(client);
    });
  });
}

function isInvalidCredentialsError(err) {
  if (!err) return false;
  const msg = String(err.message || '');
  return (
    err.code === 49 ||
    err.name === 'InvalidCredentialsError' ||
    msg.includes('52e') ||
    msg.includes('530') ||
    msg.includes('531') ||
    msg.includes('532') ||
    msg.includes('533') ||
    msg.includes('701') ||
    msg.includes('773') ||
    msg.includes('775') ||
    msg.includes('AcceptSecurityContext error')
  );
}

async function getBoundClient(username, password) {
  const cleanU = cleanUsername(username);
  if (!cleanU || !password) throw new Error('Usuário e senha obrigatórios.');
  const userPrincipal = `${cleanU}@${AD_DOMAIN}`;

  const candidates = buildCandidateEndpoints();
  let lastErr = null;
  let anyInvalidCreds = false;
  const triedServers = new Set();

  for (const endpoint of candidates) {
    // If we already got a definitive response from this IP on 389, skip 636 on the same IP
    if (triedServers.has(endpoint.server)) continue;
    try {
      const client = await tryEndpointBind(endpoint, userPrincipal, password);
      lastWorkingUrl = endpoint.url;
      return { client, server: endpoint.server, url: endpoint.url, cleanU };
    } catch (err) {
      lastErr = err;
      if (isInvalidCredentialsError(err)) {
        anyInvalidCreds = true;
        triedServers.add(endpoint.server);
        // Continue to next Domain Controller in case password replication between DCs is lagging
        continue;
      }
      console.warn(`[LDAP Failover] Falha em ${endpoint.url}: ${err.message}. Tentando próximo controlador...`);
    }
  }

  if (anyInvalidCreds) {
    throw new Error('Usuário ou senha incorretos no Active Directory.');
  }

  throw lastErr || new Error('Não foi possível conectar a nenhum controlador de domínio Active Directory.');
}

function searchUserDetails(client, cleanU, timeoutMs = 3500) {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, timeoutMs);

    const opts = {
      scope: 'sub',
      filter: `(sAMAccountName=${cleanU})`,
      attributes: ['dn', 'displayName', 'cn', 'memberOf', 'department', 'title', 'mail']
    };

    client.search(SEARCH_BASE, opts, (err, res) => {
      if (err) {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(null);
        }
        return;
      }
      let userObj = null;
      res.on('searchEntry', (entry) => {
        const o = entry.object || {};
        const mo = o.memberOf || [];
        userObj = {
          username: cleanU,
          displayName: o.displayName || o.cn || cleanU,
          dn: o.dn || '',
          department: o.department || o.title || '',
          mail: o.mail || '',
          memberOf: Array.isArray(mo) ? mo : [mo]
        };
      });
      res.on('end', () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(userObj);
        }
      });
      res.on('error', () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(userObj);
        }
      });
    });
  });
}

async function authenticate(username, password) {
  const { client, server, cleanU } = await getBoundClient(username, password);
  let userDetails = null;
  try {
    userDetails = await searchUserDetails(client, cleanU);
  } catch (e) {}

  try { client.unbind(); } catch (e) {}
  try { client.destroy(); } catch (e) {}

  if (!userDetails) {
    userDetails = {
      username: cleanU,
      displayName: cleanU.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
      dn: `OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org`,
      department: '',
      mail: '',
      memberOf: []
    };
  }

  return {
    success: true,
    server,
    serverUsed: server,
    user: userDetails,
    ...userDetails
  };
}

async function simpleAuth(username, password) {
  try {
    const { client } = await getBoundClient(username, password);
    try { client.unbind(); } catch (e) {}
    try { client.destroy(); } catch (e) {}
    return true;
  } catch {
    return false;
  }
}

async function getAdminBoundClient() {
  return getBoundClient(AD_ADMIN_USER, AD_ADMIN_PASSWORD);
}

module.exports = {
  AD_SERVERS,
  AD_PORT,
  AD_DOMAIN,
  SEARCH_BASE,
  AD_ADMIN_USER,
  cleanUsername,
  authenticate,
  simpleAuth,
  getBoundClient,
  getAdminBoundClient,
  searchUserDetails,
  extractOUHierarchy
};
