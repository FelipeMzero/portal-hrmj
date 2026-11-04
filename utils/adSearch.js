const fs = require('fs');
const path = require('path');
const dbAdapter = require('./dbAdapter');
const prisma = require('./prisma');
const adClient = require('./adClient');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'ad_users_cache.json');
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';

function normalizeText(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getDeptFromDn(dn) {
  if (!dn) return '';
  return adClient.extractOUHierarchy(dn);
}

function toTitleCase(str) {
  if (!str) return '';
  const preps = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'em', 'com']);
  return str.toLowerCase().split(/\s+/).map((w, idx) => {
    if (idx > 0 && preps.has(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

function getFirstAndLast(fullName) {
  const parts = normalizeText(fullName).split(' ').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  return parts[0] + ' ' + parts[parts.length - 1];
}

function getShortName(fullName) {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return fullName;
  return parts[0] + ' ' + parts[parts.length - 1];
}

function deduplicateUsers(list) {
  if (!Array.isArray(list)) return [];
  const map = new Map();

  for (const u of list) {
    if (!u) continue;
    let rawName = (u.fullName || u.displayName || u.name || u.username || '').trim();
    if (!rawName) continue;
    if (rawName === rawName.toUpperCase()) rawName = toTitleCase(rawName);

    let username = (u.username || '').trim().toLowerCase();
    let dn = u.dn || '';
    let ou = u.ou || adClient.extractOUHierarchy(dn) || '';
    let department = (u.department || ou || '').trim();

    if (!username && u.mail && u.mail.includes('@')) {
      username = u.mail.split('@')[0].trim().toLowerCase();
    }

    const flKey = getFirstAndLast(rawName);
    const userKey = username ? normalizeText(username) : null;

    let target = null;
    if (userKey && map.has('user_' + userKey)) {
      target = map.get('user_' + userKey);
    } else if (flKey && map.has('fl_' + flKey)) {
      target = map.get('fl_' + flKey);
    }

    if (target) {
      if (!target.username && username) target.username = username;
      if (!target.ou && ou) target.ou = ou;
      if (!target.department && department) target.department = department;
      if (!target.mail && u.mail) target.mail = u.mail;
      if (!target.dn && dn) target.dn = dn;
      if (rawName.length > (target.fullName || '').length) {
        target.fullName = rawName;
        target.name = rawName;
        target.displayName = rawName;
      }
    } else {
      const shortName = getShortName(rawName);
      const obj = {
        name: rawName,
        displayName: rawName,
        fullName: rawName,
        shortName,
        username,
        ou,
        department,
        mail: u.mail || '',
        dn
      };
      if (flKey) map.set('fl_' + flKey, obj);
      if (userKey) map.set('user_' + userKey, obj);
    }
  }

  const unique = Array.from(new Set(map.values()));
  unique.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));
  return unique;
}

// Read cache or fallback to initial built-in hospital users via dbAdapter
function loadCachedUsers() {
  let users = dbAdapter.readJSON(CACHE_FILE, []);
  if (Array.isArray(users) && users.length > 0) {
    return deduplicateUsers(users);
  }

  // Fallback: seed from aniversariantes, huddle, ti_daily
  const rawList = [];

  try {
    const aniv = dbAdapter.readJSON(path.join(DATA_DIR, 'aniversariantes.json'), []);
    aniv.forEach(u => rawList.push({ name: u.nome, username: '', department: u.setor || '' }));
  } catch (e) {}

  try {
    const huddle = dbAdapter.readJSON(path.join(DATA_DIR, 'huddle.json'), []);
    const recs = Array.isArray(huddle) ? huddle : (huddle.records || []);
    recs.forEach(r => rawList.push({ name: r.nome || r.name, username: r.usuario || r.username, department: r.setor || r.department || '' }));
  } catch (e) {}

  try {
    const daily = dbAdapter.readJSON(path.join(DATA_DIR, 'ti_daily.json'), []);
    const recs = Array.isArray(daily) ? daily : (daily.records || []);
    recs.forEach(r => rawList.push({ name: r.responsavel || r.nome, username: r.usuario, department: 'TI' }));
  } catch (e) {}

  users = deduplicateUsers(rawList);
  saveCachedUsers(users);
  return users;
}

function saveCachedUsers(users) {
  const cleanUsers = deduplicateUsers(users);
  dbAdapter.writeJSON(CACHE_FILE, cleanUsers);

  // Sincronizar memória temporária no Prisma para que o adm de sistemas possa ver
  Promise.resolve().then(async () => {
    for (const u of cleanUsers) {
      if (!u || !u.username) continue;
      const uname = u.username.trim().toLowerCase();
      const nome = u.fullName || u.displayName || u.name || uname;
      const setor = u.department || u.ou || null;
      const email = u.mail || null;

      try {
        await prisma.portalUser.upsert({
          where: { username: uname },
          update: { nome, setor, email, ativo: true },
          create: { username: uname, nome, setor, email, role: 'user', ativo: true }
        });
      } catch (_) {}

      try {
        await prisma.usuarioAutorizado.upsert({
          where: { username: uname },
          update: { nome, setor, ativo: true },
          create: { username: uname, nome, setor, tipo: 'ad_cache', cargo: 'Colaborador AD', ativo: true }
        });
      } catch (_) {}
    }
  }).catch(err => console.error('[Prisma AD Users] Erro sync cache:', err.message));
}

// Approximate search function
function searchUsers(query, limit = 20) {
  const q = normalizeText(query);
  if (!q) return [];

  const users = loadCachedUsers();
  const qWords = q.split(/\s+/).filter(Boolean);

  const scored = [];

  for (const u of users) {
    const nameNorm = normalizeText(u.fullName || u.displayName || u.name);
    const userNorm = normalizeText(u.username);
    const deptNorm = normalizeText(u.department);
    const ouNorm = normalizeText(u.ou);

    let score = 0;

    // Exact match
    if (nameNorm === q || userNorm === q) {
      score += 100;
    }
    // Starts with query
    else if (nameNorm.startsWith(q) || userNorm.startsWith(q)) {
      score += 70;
    }
    // All words present
    else {
      const allWordsMatch = qWords.every(w => nameNorm.includes(w) || userNorm.includes(w) || deptNorm.includes(w) || ouNorm.includes(w));
      if (allWordsMatch) {
        score += 50;
      } else {
        // Partial word matches
        const matchesCount = qWords.filter(w => nameNorm.includes(w) || userNorm.includes(w) || deptNorm.includes(w) || ouNorm.includes(w)).length;
        if (matchesCount > 0) {
          score += 20 * matchesCount;
        }
      }
    }

    if (score > 0) {
      scored.push({ user: u, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(s => s.user);
}

// Sync users from Active Directory when an authenticated LDAP client is available
function syncFromAd(client) {
  if (!client) return Promise.resolve(false);

  return new Promise((resolve) => {
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        resolve(false);
      }
    }, 8000);

    const opts = {
      scope: 'sub',
      filter: '(&(objectCategory=person)(objectClass=user)(!(userAccountControl:1.2.840.113556.1.4.803:=2)))',
      attributes: ['dn', 'displayName', 'cn', 'sAMAccountName', 'department', 'title', 'mail']
    };

    const currentCache = loadCachedUsers();
    const map = new Map();
    currentCache.forEach(u => {
      const key = normalizeText(u.username || u.name);
      if (key) map.set(key, u);
    });

    let count = 0;

    client.search(SEARCH_BASE, opts, (err, res) => {
      if (err) {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          console.error('AD Sync search error:', err.message);
          return resolve(false);
        }
        return;
      }

      res.on('searchEntry', (entry) => {
        const obj = entry.object;
        if (!obj) return;
        const dn = obj.dn || '';
        const dnLower = dn.toLowerCase();
        if (dnLower.includes('desligados') || dnLower.includes('genericos')) return;

        const sAM = String(obj.sAMAccountName || '').trim();
        const disp = String(obj.displayName || obj.cn || sAM).trim();
        const ou = adClient.extractOUHierarchy(dn);
        const dept = String(obj.department || obj.title || ou || '').trim();

        if (sAM || disp) {
          const key = normalizeText(sAM || disp);
          map.set(key, {
            name: disp || sAM,
            displayName: disp || sAM,
            fullName: disp || sAM,
            username: sAM.toLowerCase(),
            ou: ou,
            department: dept,
            mail: obj.mail || '',
            dn: dn
          });
          count++;
        }
      });

      res.on('error', (e) => {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          console.error('AD Sync stream error:', e.message);
          resolve(false);
        }
      });

      res.on('end', () => {
        if (!finished) {
          finished = true;
          clearTimeout(timer);
          const updated = Array.from(map.values());
          saveCachedUsers(updated);
          console.log(`AD users cache synchronized: ${count} users retrieved from AD. Total in cache: ${updated.length}`);
          resolve(true);
        }
      });
    });
  });
}

// Initialize cache on startup
loadCachedUsers();

module.exports = {
  searchUsers,
  loadCachedUsers,
  saveCachedUsers,
  syncFromAd,
  normalizeText
};
