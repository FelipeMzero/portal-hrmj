const express = require('express');
const router = express.Router();
const miniTiManager = require('../utils/miniTiManager');
const permissionsManager = require('../utils/permissions');

// Middleware de verificação de admin para /adm/mini-ti
function requireTiAdmin(req, res, next) {
  if (!req.session || !req.session.isAuthenticated) {
    req.session.returnTo = '/adm/mini-ti';
    return res.redirect('/login/mini_ti');
  }
  if (req.session.is_admin || req.session.auth_mini_ti || req.session.auth_ti || req.session.auth_adm) {
    return next();
  }
  const userObj = req.session.user;
  const username = (
    userObj?.username || 
    userObj?.sAMAccountName || 
    req.session.username || 
    ''
  ).toLowerCase().trim();

  const superadmins = (permissionsManager.getPermissions()?.superadmins || []).map(u => String(u).toLowerCase().trim());
  if (
    superadmins.includes(username) || 
    username === 'suporte' || 
    username === 'admin' || 
    username === 'ti' || 
    username === 'glpi.server' ||
    username.startsWith('ti.') || 
    username.endsWith('.ti')
  ) {
    req.session.is_admin = true;
    return next();
  }

  // Verifica se tem permissão no módulo
  const hasModuleAccess = permissionsManager.userHasAccess(username, 'mini_ti', 'viewer');
  if (hasModuleAccess) return next();

  return res.status(403).render('auth/403', { message: 'Acesso restrito à equipe de TI.' });
}

// ═══════════════════════════════════════════════════════════════
// API PÚBLICA DO CHATBOT (INDEX)
// ═══════════════════════════════════════════════════════════════

router.post('/api/mini-ti/chat', async (req, res) => {
  try {
    const { message, conversationHistory } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Mensagem inválida.' });
    }
    const response = await miniTiManager.responderChat({
      message: message.trim(),
      conversationHistory: Array.isArray(conversationHistory) ? conversationHistory : []
    });
    return res.json({ success: true, ...response });
  } catch (err) {
    console.error('[miniTI Router] Erro em /api/mini-ti/chat:', err);
    return res.status(500).json({
      success: false,
      reply: 'Desculpe, ocorreu uma instabilidade temporária no mini TI. Por favor, tente novamente.',
      error: err.message
    });
  }
});

router.post('/api/mini-ti/abrir-chamado', async (req, res) => {
  try {
    const { usuario, senha, setor, descricao, titulo } = req.body;
    if (!usuario || !senha) {
      return res.status(400).json({ success: false, error: 'Usuário e senha são obrigatórios.' });
    }
    const result = await miniTiManager.abrirChamado({
      usuario: String(usuario).trim(),
      senha: String(senha),
      setor: String(setor || '').trim(),
      descricao: String(descricao || '').trim(),
      titulo: String(titulo || '').trim()
    });
    return res.json(result);
  } catch (err) {
    console.error('[miniTI Router] Erro em /api/mini-ti/abrir-chamado:', err);
    return res.status(500).json({ success: false, error: 'Falha ao processar abertura de chamado.' });
  }
});

router.get('/api/mini-ti/status', (req, res) => {
  const config = miniTiManager.getConfig();
  return res.json({
    enabled: !!config.enabled,
    provider: config.provider,
    model: config.model
  });
});

// ═══════════════════════════════════════════════════════════════
// PAINEL ADMINISTRATIVO TI (/adm/mini-ti)
// ═══════════════════════════════════════════════════════════════

router.get('/adm/mini-ti', requireTiAdmin, (req, res) => {
  const config = miniTiManager.getConfig();
  const chamados = miniTiManager.getChamados();
  const salvo = req.query.salvo === '1';
  res.render('home/adm_mini_ti', {
    config,
    chamados,
    salvo,
    user: req.session.user || { username: 'TI' },
    isAuthenticated: true
  });
});

router.post('/adm/mini-ti/config', requireTiAdmin, (req, res) => {
  const {
    enabled,
    provider,
    apiKey,
    model,
    temperature,
    glpiUrl,
    glpiAppToken,
    systemPrompt
  } = req.body;

  miniTiManager.saveConfig({
    enabled: enabled === 'on' || enabled === 'true' || enabled === true,
    provider: provider || 'gemini',
    apiKey: (apiKey || '').trim(),
    model: (model || 'gemini-1.5-flash').trim(),
    temperature: parseFloat(temperature) || 0.2,
    glpiUrl: (glpiUrl || '').trim(),
    glpiAppToken: (glpiAppToken || '').trim(),
    systemPrompt: systemPrompt || miniTiManager.getConfig().systemPrompt
  });

  res.redirect('/adm/mini-ti?salvo=1');
});

router.post('/adm/mini-ti/testar-api', requireTiAdmin, async (req, res) => {
  try {
    const { apiKey, model } = req.body;
    const testKey = (apiKey || miniTiManager.getConfig().apiKey || '').trim();
    const testModel = (model || miniTiManager.getConfig().model || 'gemini-1.5-flash').trim();

    if (!testKey) {
      return res.status(400).json({ success: false, message: 'Nenhuma chave de API informada.' });
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${testModel}:generateContent?key=${encodeURIComponent(testKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Responda apenas: CONEXAO_OK' }] }]
      })
    });

    if (response.ok) {
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return res.json({ success: true, message: `Conexão estabelecida com sucesso com ${testModel}! Resposta da IA: ${text.trim()}` });
    } else {
      const errBody = await response.text();
      return res.status(response.status).json({ success: false, message: `Erro da API Gemini (Status ${response.status}): ${errBody.slice(0, 150)}` });
    }
  } catch (e) {
    return res.status(500).json({ success: false, message: `Erro ao testar API: ${e.message}` });
  }
});

module.exports = router;
