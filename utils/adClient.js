const ldap = require('ldapjs');

// Active Directory Domain Controllers in priority order
const DEFAULT_SERVERS = ['10.172.0.27', '10.172.0.28'];
const envServers = (process.env.AD_SERVERS || process.env.AD_SERVER || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

// Ensure both 10.172.0.27 and 10.172.0.28 are always in the failover list
const AD_SERVERS = Array.from(new Set([...DEFAULT_SERVERS, ...envServers]));

const AD_PORT = parseInt(process.env.AD_PORT, 10) || 636;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';

// Cache the last working LDAP endpoint URL so subsequent logins are instantaneous
let lastWorkingUrl = null;

function cleanUsername(u) {
  if (!u) return '';
  let str = String(u).trim().toLowerCase();
  if (str.includes('\\')) str = str.split('\\').pop();
  if (str.includes('@')) str = str.split('@')[0];
  return str;
}

function buildCandidateEndpoints() {
  const candidates = [];
  for (const server of AD_SERVERS) {
    // Try standard LDAP 389 and LDAPS 636 on each controller
    candidates.push({ url: `ldap://${server}:389`, server, isTls: false });
    candidates.push({ url: `ldaps://${server}:636`, server, isTls: true });
    if (AD_PORT !== 389 && AD_PORT !== 636) {
      candidates.push({ url: `ldap://${server}:${AD_PORT}`, server, isTls: false });
    }
  }
  if (lastWorkingUrl) {
    candidates.sort((a, b) => (a.url === lastWorkingUrl ? -1 : b.url === lastWorkingUrl ? 1 : 0));
  }
  return candidates;
}

function tryEndpointBind(endpoint, userPrincipal, password, timeoutMs = 2000) {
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

  for (const endpoint of candidates) {
    try {
      const client = await tryEndpointBind(endpoint, userPrincipal, password);
      lastWorkingUrl = endpoint.url;
      return { client, server: endpoint.server, url: endpoint.url, cleanU };
    } catch (err) {
      lastErr = err;
      if (isInvalidCredentialsError(err)) {
        // Server responded and explicitly rejected the credentials
        lastWorkingUrl = endpoint.url;
        throw new Error('Usuário ou senha incorretos no Active Directory.');
      }
      console.warn(`[LDAP Failover] Falha em ${endpoint.url}: ${err.message}. Tentando próximo endpoint...`);
    }
  }

  throw lastErr || new Error('Não foi possível conectar a nenhum controlador de domínio Active Directory (10.172.0.27 / 10.172.0.28).');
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

module.exports = {
  AD_SERVERS,
  AD_PORT,
  AD_DOMAIN,
  SEARCH_BASE,
  cleanUsername,
  authenticate,
  simpleAuth,
  getBoundClient,
  searchUserDetails
};
