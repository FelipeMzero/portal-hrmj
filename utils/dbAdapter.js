const path = require('path');
const fs = require('fs');
const prisma = require('./prisma');

class DBAdapter {
  constructor() {
    this.cache = new Map();
    this.prisma = prisma;
    this.initialized = false;
    this.writeQueue = new Map();
    this.flushTimeout = null;
  }

  // Extrai uma chave normalizada a partir de um caminho de arquivo ou string
  normalizeKey(filePathOrKey) {
    if (!filePathOrKey) return 'default';
    if (typeof filePathOrKey !== 'string') return String(filePathOrKey);
    // Se for um caminho com extensão .json ou .csv
    const ext = path.extname(filePathOrKey).toLowerCase();
    const base = path.basename(filePathOrKey, ext);
    if (ext === '.csv') {
      return `${base}_csv`;
    }
    return base;
  }

  // Inicializa o adaptador carregando todos os registros do Prisma para memória
  async init() {
    try {
      console.log('[DBAdapter] Conectando ao Prisma e carregando cache...');
      const records = await this.prisma.dataStore.findMany();
      for (const rec of records) {
        this.cache.set(rec.key, rec.data);
      }
      this.initialized = true;
      console.log(`[DBAdapter] Cache inicializado com sucesso (${records.length} coleções carregadas do banco).`);
      return true;
    } catch (err) {
      console.warn('[DBAdapter] Alerta ao conectar com banco na inicialização:', err.message);
      this.initialized = false;
      return false;
    }
  }

  // Verifica se o dado existe (no cache ou no banco)
  has(filePathOrKey) {
    const key = this.normalizeKey(filePathOrKey);
    if (this.cache.has(key)) return true;
    // Fallback: se o arquivo físico existir no disco
    if (typeof filePathOrKey === 'string' && fs.existsSync(filePathOrKey)) {
      return true;
    }
    return false;
  }

  // Lê JSON síncrono a partir do cache do Prisma com fallback para disco
  readJSON(filePathOrKey, defaultValue = null) {
    const key = this.normalizeKey(filePathOrKey);
    if (this.cache.has(key)) {
      const val = this.cache.get(key);
      // Retorna cópia profunda para evitar mutações concorrentes não intencionais
      try {
        return JSON.parse(JSON.stringify(val));
      } catch {
        return val;
      }
    }

    // Se ainda não estava no cache mas existe no disco, lê e salva no Prisma
    if (typeof filePathOrKey === 'string' && fs.existsSync(filePathOrKey)) {
      try {
        const raw = fs.readFileSync(filePathOrKey, 'utf8').replace(/^\uFEFF/, '').trim();
        const parsed = JSON.parse(raw);
        this.cache.set(key, parsed);
        this.persistKey(key, parsed);
        return parsed;
      } catch (e) {
        return defaultValue;
      }
    }

    return defaultValue;
  }

  // Escreve JSON no cache e persiste no Prisma de forma assíncrona
  writeJSON(filePathOrKey, data) {
    const key = this.normalizeKey(filePathOrKey);
    try {
      const cloned = JSON.parse(JSON.stringify(data));
      this.cache.set(key, cloned);
      this.persistKey(key, cloned);
      return true;
    } catch (err) {
      console.error(`[DBAdapter] Erro ao gravar ${key}:`, err.message);
      return false;
    }
  }

  // Leitura de CSV
  readCSV(filePathOrKey, defaultValue = '') {
    const key = this.normalizeKey(filePathOrKey);
    if (this.cache.has(key)) {
      const val = this.cache.get(key);
      if (typeof val === 'string') return val;
      if (typeof val === 'object' && val.content) return val.content;
      return JSON.stringify(val);
    }

    if (typeof filePathOrKey === 'string' && fs.existsSync(filePathOrKey)) {
      try {
        const raw = fs.readFileSync(filePathOrKey, 'utf8');
        this.cache.set(key, raw);
        this.persistKey(key, { content: raw });
        return raw;
      } catch (e) {
        return defaultValue;
      }
    }

    return defaultValue;
  }

  // Escrita de CSV
  writeCSV(filePathOrKey, content) {
    const key = this.normalizeKey(filePathOrKey);
    const text = typeof content === 'string' ? content : String(content);
    this.cache.set(key, text);
    this.persistKey(key, { content: text });
    return true;
  }

  // Persistência no Prisma com debounce/agrupamento
  persistKey(key, data) {
    this.writeQueue.set(key, data);
    if (!this.flushTimeout) {
      this.flushTimeout = setTimeout(() => this.flushQueue(), 150);
    }
  }

  async flushQueue() {
    this.flushTimeout = null;
    const entries = Array.from(this.writeQueue.entries());
    this.writeQueue.clear();

    for (const [key, val] of entries) {
      try {
        await this.prisma.dataStore.upsert({
          where: { key },
          update: { data: val },
          create: { key, data: val }
        });
      } catch (err) {
        console.error(`[DBAdapter] Falha ao persistir chave ${key} no Prisma:`, err.message);
      }
    }
  }

  // Helper genérico para get/set
  get(key, defaultValue = null) {
    return this.readJSON(key, defaultValue);
  }

  set(key, data) {
    return this.writeJSON(key, data);
  }
}

const dbAdapter = new DBAdapter();
module.exports = dbAdapter;
