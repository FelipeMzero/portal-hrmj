require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
process.env.TZ = 'America/Sao_Paulo';
process.env.PGTZ = 'America/Sao_Paulo';

const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const multer = require('multer');
const morgan = require('morgan');

const dbAdapter = require('./utils/dbAdapter');
const PrismaSessionStore = require('./utils/prismaSessionStore');

const app = express();
const PORT = process.env.PORT || 9000;

// LDAP Configuration Constants
const AD_SERVER = process.env.AD_SERVER || '10.172.0.28';
const AD_SERVER_FALLBACK = process.env.AD_SERVER_FALLBACK || '26.86.204.190';
const AD_SERVERS = [AD_SERVER, AD_SERVER_FALLBACK];
const AD_PORT = parseInt(process.env.AD_PORT, 10) || 636;
const AD_DOMAIN = 'hrmj.pa.org';
const SEARCH_BASE = 'OU=HRMJ,DC=hrmj,DC=pa,DC=org';
const AD_REQUIRED_GROUP = 'CN=TI,OU=TI,OU=ADM,OU=Users,OU=HRMJ,DC=hrmj,DC=pa,DC=org';

// Session middleware com persistência em PostgreSQL via Prisma
app.use(session({
  store: new PrismaSessionStore(),
  secret: 'hrmj_portal_2026_secret_key',
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 10 * 60 * 1000 // 10 minutos (sessão segura temporária)
  }
}));

// Body parsers
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Rota direta de cardapio antes do static para evitar 301 de diretorio
app.get(['/cardapio', '/cardapio/'], (req, res) => res.redirect('/?view=cardapio'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Favicon route fallback
app.get(['/favicon.ico', '/favicon.png'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'assets', 'favicon.png'));
});

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Morgan logger
app.use(morgan('dev'));

// Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isVideo = file.mimetype.startsWith('video/') || /\.(mp4|webm|mkv|mov|avi)$/i.test(file.originalname);
    if (isVideo) {
      const vidDir = path.join(__dirname, 'public', 'videos');
      if (!fs.existsSync(vidDir)) fs.mkdirSync(vidDir, { recursive: true });
      return cb(null, vidDir);
    }
    const imgDir = path.join(__dirname, 'public', 'images');
    if (!fs.existsSync(imgDir)) fs.mkdirSync(imgDir, { recursive: true });
    cb(null, imgDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });
app.use(upload.any());

// Flash messages via session
app.use((req, res, next) => {
  res.locals.success = req.session.success || null;
  delete req.session.success;
  res.locals.error = req.session.error || null;
  delete req.session.error;
  res.locals.messages = {
    success: res.locals.success,
    error: res.locals.error
  };
  next();
});

// Share constants and session data across views
app.use((req, res, next) => {
  res.locals.AD_SERVER = AD_SERVER;
  res.locals.AD_SERVER_FALLBACK = AD_SERVER_FALLBACK;
  res.locals.AD_SERVERS = AD_SERVERS;
  res.locals.AD_PORT = AD_PORT;
  res.locals.AD_DOMAIN = AD_DOMAIN;
  res.locals.SEARCH_BASE = SEARCH_BASE;
  res.locals.AD_REQUIRED_GROUP = AD_REQUIRED_GROUP;
  res.locals.user = req.session.user || null;
  res.locals.isAuthenticated = req.session.isAuthenticated || false;
  next();
});

// Routes
const authRoutes = require('./routes/auth');
const auditorioRoutes = require('./routes/auditorio');
const diretoriaRoutes = require('./routes/diretoria');
const homeRoutes = require('./routes/home');
const rsatwebRoutes = require('./routes/rsatweb');
const trilhaRoutes = require('./routes/trilha');
const nqspRoutes = require('./routes/nqsp');
const cmeRoutes = require('./routes/cme');
const checklistRoutes = require('./routes/checklist');
const quizSegurancaRoutes = require('./routes/quizSeguranca');
const homologacaoNqspRoutes = require('./routes/homologacao_nqsp');
const miniTiRoutes = require('./routes/miniTi');

app.use('/auth', authRoutes);
app.use('/', authRoutes);
app.use('/auditorio', auditorioRoutes);
app.use('/diretoria', diretoriaRoutes);
app.use('/', miniTiRoutes);
app.use('/', homeRoutes);
app.use('/rsatweb', rsatwebRoutes);
app.use('/trilha', trilhaRoutes);
app.use('/nqsp', nqspRoutes);
app.use('/checklist', checklistRoutes);
app.use('/checklist-seguranca', checklistRoutes);
app.use('/quiz-seguranca', quizSegurancaRoutes);
app.use('/quiz', (req, res) => res.redirect('/quiz-seguranca' + (req.url === '/' ? '' : req.url)));
app.use('/homologacao/nqsp', homologacaoNqspRoutes);
app.get('/homologacao', (req, res) => res.redirect('/homologacao/nqsp'));
app.use('/', cmeRoutes);

// Create necessary data directories on startup
const dirs = [
  path.join(__dirname, 'data'),
  path.join(__dirname, 'public', 'images'),
  path.join(__dirname, 'public', 'videos'),
  path.join(__dirname, 'public', 'images', 'treinamentos_passados')
];

dirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Global uncaught exception handler (prevents LDAP cert errors from crashing the server)
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (server continues):', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection (server continues):', reason?.message || reason);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  req.session.error = 'Ocorreu um erro interno no servidor.';
  res.status(err.status || 500).redirect('/');
});

async function startServer() {
  await dbAdapter.init();
  app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });
}

startServer();
