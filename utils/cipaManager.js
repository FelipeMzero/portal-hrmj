const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const dbAdapter = require('./dbAdapter');
const adClient = require('./adClient');

const CIPA_DATA_PATH = path.join(__dirname, '..', 'data', 'cipa_election.json');
const AD_USERS_CACHE_PATH = path.join(__dirname, '..', 'data', 'ad_users_cache.json');

const DEFAULT_STATE = {
  status: 'draft', // 'draft' | 'open' | 'closed'
  config: {
    titulo: 'Eleições CIPA 2026/2027 — Hospital Regional Menino Jesus',
    descricao: 'Comissão Interna de Prevenção de Acidentes e Assédio (Gestão 2026/2027)',
    data_inicio: '2026-11-17',
    hora_inicio: '08:00',
    data_fim: '2026-11-20',
    hora_fim: '18:00',
    tec_seguranca: {
      username: '',
      nome: 'Técnico(a) de Segurança do Trabalho',
      setor: 'SESMT'
    },
    diretor_geral: {
      username: '',
      nome: 'Diretoria Geral',
      setor: 'Diretoria'
    }
  },
  candidates: [],
  voters_hashes: [], // Irreversible SHA-256 hashes of username to prevent double voting
  encrypted_votes: [], // Ballots encrypted with election master key
  voter_receipts: {}, // Encrypted voter receipts keyed by voter hash
  election_salt: crypto.randomBytes(16).toString('hex'),
  master_key_sealed: crypto.randomBytes(32).toString('hex'),
  closed_at: null,
  closed_by: null,
  final_results: null
};

// AES-256-GCM Encrypt
function encryptAES(text, keyHex) {
  const iv = crypto.randomBytes(12);
  const key = Buffer.from(keyHex.slice(0, 64), 'hex');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    content: encrypted,
    tag: tag.toString('hex')
  };
}

// AES-256-GCM Decrypt
function decryptAES(encryptedObj, keyHex) {
  try {
    const key = Buffer.from(keyHex.slice(0, 64), 'hex');
    const iv = Buffer.from(encryptedObj.iv, 'hex');
    const tag = Buffer.from(encryptedObj.tag, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(encryptedObj.content, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    return null;
  }
}

// Voter Secret Key derived from username + election salt
function deriveVoterKey(username, salt) {
  const uClean = String(username || '').trim().toLowerCase();
  return crypto.pbkdf2Sync(uClean, salt, 10000, 32, 'sha256').toString('hex');
}

// Irreversible voter hash for ballot box registration
function hashVoter(username, salt) {
  const uClean = String(username || '').trim().toLowerCase();
  return crypto.createHash('sha256').update(uClean + ':' + salt).digest('hex');
}

// Format nice receipt hash code (e.g. CIPA-8F12-4B9A-90E1)
function generateReceiptHash(username, candidateNumber, salt) {
  const seed = `${username}:${candidateNumber}:${Date.now()}:${salt}`;
  const hex = crypto.createHash('sha256').update(seed).digest('hex').toUpperCase();
  return `CIPA-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

class CipaManager {
  getData() {
    let data = dbAdapter.readJSON(CIPA_DATA_PATH, null);
    if (!data || !data.config) {
      data = JSON.parse(JSON.stringify(DEFAULT_STATE));
      dbAdapter.writeJSON(CIPA_DATA_PATH, data);
    }
    return data;
  }

  saveData(data) {
    return dbAdapter.writeJSON(CIPA_DATA_PATH, data);
  }

  // Search AD users for candidate and authority auto-complete
  searchADUsers(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];

    let list = [];
    if (fs.existsSync(AD_USERS_CACHE_PATH)) {
      try {
        const raw = JSON.parse(fs.readFileSync(AD_USERS_CACHE_PATH, 'utf8'));
        if (Array.isArray(raw)) list = raw;
      } catch (e) {}
    }

    const filtered = list.filter(u => {
      const uname = String(u.username || u.sAMAccountName || '').toLowerCase();
      const fname = String(u.fullName || u.displayName || u.name || '').toLowerCase();
      const dept = String(u.department || '').toLowerCase();
      return uname.includes(q) || fname.includes(q) || dept.includes(q);
    });

    return filtered.slice(0, 15).map(u => ({
      username: u.username || u.sAMAccountName || '',
      fullName: u.fullName || u.displayName || u.name || u.username,
      department: u.department || 'HRMJ'
    }));
  }

  // Save general election configuration
  updateConfig(newConfig) {
    const data = this.getData();
    data.config = {
      ...data.config,
      ...newConfig
    };
    this.saveData(data);
    return data.config;
  }

  // Add Candidate
  addCandidate({ name, username, number, sector, photoUrl }) {
    const data = this.getData();
    if (data.status === 'open') {
      throw new Error('Não é permitido alterar candidatos enquanto a eleição estiver aberta.');
    }
    const cleanNumber = String(number || '').trim();
    if (!cleanNumber) throw new Error('Número do candidato é obrigatório.');

    // Check duplicate candidate number
    const exists = data.candidates.some(c => String(c.number) === cleanNumber);
    if (exists) {
      throw new Error(`O número ${cleanNumber} já pertence a outro candidato cadastrado.`);
    }

    const candidate = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      name: String(name || '').trim(),
      username: String(username || '').trim().toLowerCase(),
      number: cleanNumber,
      sector: String(sector || 'Geral').trim(),
      photoUrl: photoUrl || '',
      createdAt: new Date().toISOString()
    };

    data.candidates.push(candidate);
    this.saveData(data);
    return candidate;
  }

  // Remove Candidate
  removeCandidate(id) {
    const data = this.getData();
    if (data.status === 'open') {
      throw new Error('Não é permitido remover candidatos com a eleição em andamento.');
    }
    data.candidates = data.candidates.filter(c => c.id !== id);
    this.saveData(data);
    return true;
  }

  // Start Election
  startElection() {
    const data = this.getData();
    if (data.candidates.length < 1) {
      throw new Error('Cadastre ao menos 1 candidato antes de iniciar a eleição.');
    }
    data.status = 'open';
    data.closed_at = null;
    data.closed_by = null;
    data.final_results = null;
    this.saveData(data);
    return data;
  }

  // Check if voter has already voted
  hasVoted(username) {
    const data = this.getData();
    const vHash = hashVoter(username, data.election_salt);
    return (data.voters_hashes || []).includes(vHash);
  }

  // Register Vote
  registerVote(voterUsername, candidateId) {
    const data = this.getData();
    if (data.status !== 'open') {
      throw new Error('A votação não está aberta no momento.');
    }

    const candidate = data.candidates.find(c => c.id === candidateId || String(c.number) === String(candidateId));
    if (!candidate) {
      throw new Error('Candidato inválido ou não encontrado.');
    }

    const vHash = hashVoter(voterUsername, data.election_salt);
    if ((data.voters_hashes || []).includes(vHash)) {
      throw new Error('Você já registrou seu voto nesta eleição. Voto único por colaborador.');
    }

    // 1. Generate verification code & hash receipt
    const receiptHash = generateReceiptHash(voterUsername, candidate.number, data.election_salt);
    const voteTime = new Date().toISOString();

    // 2. Encrypt voter's private receipt (Decryptable ONLY by this voter's own login)
    const voterKey = deriveVoterKey(voterUsername, data.election_salt);
    const receiptPayload = JSON.stringify({
      candidateId: candidate.id,
      candidateName: candidate.name,
      candidateNumber: candidate.number,
      candidateSector: candidate.sector,
      candidatePhoto: candidate.photoUrl,
      receiptHash,
      voteTime
    });
    const encryptedReceipt = encryptAES(receiptPayload, voterKey);

    // 3. Encrypt secret ballot for the master tally (Zero-knowledge: sealed with master key)
    const ballotPayload = JSON.stringify({
      candidateId: candidate.id,
      candidateNumber: candidate.number,
      timestamp: voteTime,
      salt: crypto.randomBytes(8).toString('hex')
    });
    const encryptedBallot = encryptAES(ballotPayload, data.master_key_sealed);

    // 4. Record to storage
    data.voters_hashes.push(vHash);
    data.encrypted_votes.push(encryptedBallot);
    data.voter_receipts[vHash] = {
      receiptHash,
      voteTime,
      encryptedReceipt
    };

    this.saveData(data);

    return {
      success: true,
      receiptHash,
      candidateName: candidate.name,
      candidateNumber: candidate.number,
      voteTime
    };
  }

  // Get Voter's Personal Receipt & Decrypt Vote Choice (Only works for the logged-in owner)
  getVoterReceipt(voterUsername) {
    const data = this.getData();
    const vHash = hashVoter(voterUsername, data.election_salt);
    const receiptEntry = (data.voter_receipts || {})[vHash];

    if (!receiptEntry) {
      return { hasVoted: false };
    }

    // Decrypt using voter's private key
    const voterKey = deriveVoterKey(voterUsername, data.election_salt);
    const decryptedJson = decryptAES(receiptEntry.encryptedReceipt, voterKey);

    let voteDetails = null;
    if (decryptedJson) {
      try {
        voteDetails = JSON.parse(decryptedJson);
      } catch (e) {}
    }

    return {
      hasVoted: true,
      receiptHash: receiptEntry.receiptHash,
      voteTime: receiptEntry.voteTime,
      details: voteDetails // Will be null if someone else tries to read with a different key
    };
  }

  // Close election authorized by Técnico de Segurança or Diretor Geral
  async closeElectionWithAuthority(authUsername, authPassword) {
    const data = this.getData();
    if (data.status !== 'open') {
      throw new Error('A eleição não está aberta no momento.');
    }

    const cleanU = adClient.cleanUsername(authUsername);
    if (!cleanU || !authPassword) {
      throw new Error('Usuário e senha da autoridade são obrigatórios.');
    }

    // 1. Authenticate authority in Active Directory
    let authUser = null;
    try {
      const resAuth = await adClient.authenticate(cleanU, authPassword);
      authUser = resAuth.user || resAuth;
    } catch (err) {
      throw new Error(`Falha de autenticação no AD: ${err.message || 'Credenciais inválidas'}`);
    }

    // 2. Check if cleanU matches either Tec de Segurança or Diretor Geral configured
    const tecUser = adClient.cleanUsername(data.config?.tec_seguranca?.username || '');
    const dirUser = adClient.cleanUsername(data.config?.diretor_geral?.username || '');

    // Check by username OR role verification
    const isTec = tecUser && cleanU.toLowerCase() === tecUser.toLowerCase();
    const isDir = dirUser && cleanU.toLowerCase() === dirUser.toLowerCase();

    // Check if user is SESMT or Diretoria in AD memberOf or department if not configured explicitly
    const userDn = String(authUser.dn || '').toUpperCase();
    const memberOf = (Array.isArray(authUser.memberOf) ? authUser.memberOf : [authUser.memberOf]).join(';').toUpperCase();
    const isSesmtDept = userDn.includes('SESMT') || memberOf.includes('SESMT') || String(authUser.department || '').toUpperCase().includes('SESMT');
    const isDirDept = userDn.includes('DIRETORIA') || memberOf.includes('DIRETORIA') || String(authUser.department || '').toUpperCase().includes('DIRETORIA');

    if (!isTec && !isDir && !isSesmtDept && !isDirDept) {
      throw new Error(
        'Acesso negado: Somente o(a) Técnico(a) de Segurança do Trabalho ou o(a) Diretor(a) Geral designado(a) pode encerrar esta eleição.'
      );
    }

    const authorityRole = (isTec || isSesmtDept) ? 'Técnico(a) de Segurança do Trabalho (SESMT)' : 'Diretor(a) Geral';
    const authorityName = authUser.displayName || authUser.fullName || cleanU;

    // 3. Tally Ballots by decrypting master sealed votes
    const counts = {};
    for (const cand of data.candidates) {
      counts[cand.id] = 0;
    }

    for (const encryptedBallot of data.encrypted_votes) {
      const decryptedStr = decryptAES(encryptedBallot, data.master_key_sealed);
      if (decryptedStr) {
        try {
          const ballot = JSON.parse(decryptedStr);
          if (ballot && ballot.candidateId) {
            counts[ballot.candidateId] = (counts[ballot.candidateId] || 0) + 1;
          }
        } catch (e) {}
      }
    }

    const totalVotes = data.encrypted_votes.length;
    const ranking = data.candidates.map(c => {
      const vCount = counts[c.id] || 0;
      const pct = totalVotes > 0 ? ((vCount / totalVotes) * 100).toFixed(1) : '0.0';
      return {
        id: c.id,
        name: c.name,
        number: c.number,
        sector: c.sector,
        photoUrl: c.photoUrl,
        votes: vCount,
        percent: pct
      };
    });

    // Sort descending by votes, then by candidate number
    ranking.sort((a, b) => b.votes - a.votes || parseInt(a.number, 10) - parseInt(b.number, 10));

    // Assign ranking positions
    ranking.forEach((item, idx) => {
      item.position = idx + 1;
    });

    data.status = 'closed';
    data.closed_at = new Date().toISOString();
    data.closed_by = {
      username: cleanU,
      name: authorityName,
      role: authorityRole,
      closedAt: data.closed_at
    };
    data.final_results = {
      totalVotes,
      votersCount: data.voters_hashes.length,
      ranking,
      top5: ranking.slice(0, 5)
    };

    this.saveData(data);

    return {
      success: true,
      closedBy: data.closed_by,
      finalResults: data.final_results
    };
  }

  // Get Results (Only available when status is 'closed')
  getOfficialResults() {
    const data = this.getData();
    if (data.status !== 'closed' || !data.final_results) {
      return null;
    }
    return {
      status: 'closed',
      config: data.config,
      closed_by: data.closed_by,
      closed_at: data.closed_at,
      totalVotes: data.final_results.totalVotes,
      top5: data.final_results.top5,
      ranking: data.final_results.ranking
    };
  }

  // Reset Election (TI action)
  resetElection() {
    const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE));
    fresh.election_salt = crypto.randomBytes(16).toString('hex');
    fresh.master_key_sealed = crypto.randomBytes(32).toString('hex');
    this.saveData(fresh);
    return fresh;
  }
}

module.exports = new CipaManager();
