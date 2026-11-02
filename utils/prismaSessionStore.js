const expressSession = require('express-session');
const prisma = require('./prisma');

class PrismaSessionStore extends expressSession.Store {
  constructor() {
    super();
    // Limpeza de sessões expiradas a cada hora
    setInterval(async () => {
      try {
        await prisma.session.deleteMany({
          where: {
            expire: {
              lt: new Date()
            }
          }
        });
      } catch (e) {
        // Ignora erros temporários de conexão durante limpeza de rotina
      }
    }, 60 * 60 * 1000);
  }

  async get(sid, callback) {
    try {
      const sessionRecord = await prisma.session.findUnique({
        where: { sid }
      });
      if (!sessionRecord) return callback();
      if (sessionRecord.expire && sessionRecord.expire < new Date()) {
        await this.destroy(sid, () => {});
        return callback();
      }
      return callback(null, sessionRecord.sess);
    } catch (err) {
      return callback(err);
    }
  }

  async set(sid, sess, callback) {
    try {
      let expire;
      if (sess && sess.cookie && sess.cookie.expires) {
        expire = new Date(sess.cookie.expires);
      } else {
        expire = new Date(Date.now() + (30 * 24 * 60 * 60 * 1000)); // 30 dias padrão
      }

      await prisma.session.upsert({
        where: { sid },
        update: {
          sess: sess,
          expire: expire
        },
        create: {
          sid: sid,
          sess: sess,
          expire: expire
        }
      });
      if (callback) callback();
    } catch (err) {
      if (callback) callback(err);
    }
  }

  async destroy(sid, callback) {
    try {
      await prisma.session.delete({
        where: { sid }
      }).catch(() => {});
      if (callback) callback();
    } catch (err) {
      if (callback) callback(err);
    }
  }

  async touch(sid, sess, callback) {
    try {
      let expire;
      if (sess && sess.cookie && sess.cookie.expires) {
        expire = new Date(sess.cookie.expires);
      } else {
        expire = new Date(Date.now() + (30 * 24 * 60 * 60 * 1000));
      }

      await prisma.session.update({
        where: { sid },
        data: { expire }
      }).catch(() => {});
      if (callback) callback();
    } catch (err) {
      if (callback) callback(err);
    }
  }
}

module.exports = PrismaSessionStore;
