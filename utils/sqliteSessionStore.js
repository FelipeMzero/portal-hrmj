const expressSession = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class SqliteSessionStore extends expressSession.Store {
  constructor(options = {}) {
    super();
    const dataDir = options.dataDir || path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) {
      try { fs.mkdirSync(dataDir, { recursive: true }); } catch (e) {}
    }
    const dbPath = options.dbPath || path.join(dataDir, 'sessions.db');
    this.db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('[SessionStore] Erro ao abrir banco de sessões SQLite:', err.message);
      }
    });

    this.db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        sid TEXT PRIMARY KEY,
        sess TEXT,
        expire INTEGER
      )
    `, (err) => {
      if (err) console.error('[SessionStore] Erro ao criar tabela sessions:', err.message);
    });

    // Limpeza de sessões expiradas a cada hora
    setInterval(() => {
      this.db.run('DELETE FROM sessions WHERE expire < ?', [Date.now()], () => {});
    }, 60 * 60 * 1000);
  }

  get(sid, callback) {
    this.db.get('SELECT sess, expire FROM sessions WHERE sid = ?', [sid], (err, row) => {
      if (err) return callback(err);
      if (!row) return callback();
      if (row.expire && row.expire < Date.now()) {
        return this.destroy(sid, callback);
      }
      try {
        const sess = JSON.parse(row.sess);
        callback(null, sess);
      } catch (e) {
        callback(e);
      }
    });
  }

  set(sid, sess, callback) {
    let expire;
    if (sess && sess.cookie && sess.cookie.expires) {
      expire = new Date(sess.cookie.expires).getTime();
    } else {
      expire = Date.now() + (30 * 24 * 60 * 60 * 1000); // 30 dias por padrão
    }
    const sessStr = JSON.stringify(sess);
    this.db.run(
      'INSERT OR REPLACE INTO sessions (sid, sess, expire) VALUES (?, ?, ?)',
      [sid, sessStr, expire],
      (err) => callback && callback(err)
    );
  }

  destroy(sid, callback) {
    this.db.run('DELETE FROM sessions WHERE sid = ?', [sid], (err) => callback && callback(err));
  }

  touch(sid, sess, callback) {
    let expire;
    if (sess && sess.cookie && sess.cookie.expires) {
      expire = new Date(sess.cookie.expires).getTime();
    } else {
      expire = Date.now() + (30 * 24 * 60 * 60 * 1000);
    }
    this.db.run('UPDATE sessions SET expire = ? WHERE sid = ?', [expire, sid], (err) => callback && callback(err));
  }
}

module.exports = SqliteSessionStore;
