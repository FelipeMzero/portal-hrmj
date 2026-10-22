const ldap = require('ldapjs');

// Active Directory Domain Controllers in priority order
const DEFAULT_SERVERS = ['10.172.0.28', '10.172.0.27'];
const AD_SERVERS = (process.env.AD_SERVERS || process.env.AD_SERVER || DEFAULT_SERVERS.join(','))
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const AD_PORT = parseInt(process.env.AD_PORT, 10) || 636;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';

function cleanUsername(u) {
  if (!u) return '';
  let str = String(u).trim().toLowerCase();
  if (str.includes('\\')) str = str.split('\\').pop();
  if (str.includes('@')) str = str.split('@')[0];
  return str;
}

function tryServerBind(server, userPrincipal, password, timeoutMs = 3500) {
  return new Promise((resolve, reject) => {
    let done = false;
    const client = ldap.createClient({
      url: `ldaps://${server}:${AD_PORT}`,
      tlsOptions: { rejectUnauthorized: false },
      connectTimeout: timeoutMs,
      timeout: timeoutMs
    });
    client.on('error', () => {});

    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        try { client.destroy(); } catch (e) {}
        reject(new Error(`Timeout ao conectar ao servidor Active Directory ${server}`));
      }
    }, timeoutMs);

    client.bind(userPrincipal, password, (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (err) {
        try { client.unbind(); } catch (e) {}
        return reject(err);
      }
      resolve(client);
    });
  });
}

async function getBoundClient(username, password) {
  const cleanU = cleanUsername(username);
  if (!cleanU || !password) throw new Error('Usuário e senha obrigatórios.');
  const userPrincipal = `${cleanU}@${AD_DOMAIN}`;

  let lastErr = null;
  for (const server of AD_SERVERS) {
    try {
      const client = await tryServerBind(server, userPrincipal, password);
      return { client, server, cleanU };
    } catch (err) {
      lastErr = err;
      if (err.code === 49 || err.name === 'InvalidCredentialsError' || String(err.message).includes('52e')) {
        throw new Error('Usuário ou senha incorretos.');
      }
      console.warn(`[LDAP Failover] Falha na conexão com ${server}: ${err.message}. Tentando próximo controlador...`);
    }
  }
  throw lastErr || new Error('Não foi possível conectar a nenhum controlador de domínio Active Directory (10.172.0.28 / 10.172.0.27).');
}

function searchUserDetails(client, cleanU, timeoutMs = 4000) {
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
