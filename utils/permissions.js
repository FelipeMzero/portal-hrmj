const dbAdapter = require('./dbAdapter');

const DEFAULT_SUPERADMINS = [
  'admin', 'ti', 'suporte', 'felipe.picanco', 'felipe.monteiro',
  'glenda.printes', 'marcus.ferreira', 'pedro.santos', 'christian.narciso'
];

const MODULE_DEFINITIONS = [
  {
    id: 'checklist',
    name: 'Checklist de Segurança',
    desc: 'Auditoria de metas internacionais e rondas de segurança',
    icon: 'fa-clipboard-check',
    badgeColor: '#1a6b3c',
    url: '/checklist/admin'
  },
  {
    id: 'huddle',
    name: 'Huddle Diário',
    desc: 'Alinhamento rápido operacional e pautas diárias',
    icon: 'fa-people-arrows',
    badgeColor: '#6366f1',
    url: '/huddle/admin'
  },
  {
    id: 'ti_daily',
    name: 'Daily Check TI',
    desc: 'Rotina técnica diária de servidores, backups e links',
    icon: 'fa-server',
    badgeColor: '#0284c7',
    url: '/ti/daily'
  },
  {
    id: 'auditorio',
    name: 'Auditório & Espaços',
    desc: 'Agendamento e gestão do auditório e salas de eventos',
    icon: 'fa-chalkboard-user',
    badgeColor: '#d97706',
    url: '/auditorio'
  },
  {
    id: 'diretoria',
    name: 'Reserva Diretoria',
    desc: 'Gestão da sala de reuniões da Diretoria Geral',
    icon: 'fa-briefcase',
    badgeColor: '#8b5cf6',
    url: '/diretoria'
  },
  {
    id: 'cme',
    name: 'SIG - CME',
    desc: 'Controle de esterilização e recolhimento de materiais',
    icon: 'fa-boxes-packing',
    badgeColor: '#059669',
    url: '/cme/admin'
  },
  {
    id: 'nqsp',
    name: 'NQSP (Qualidade)',
    desc: 'Não conformidades e eventos adversos da qualidade',
    icon: 'fa-shield-heart',
    badgeColor: '#dc2626',
    url: '/nqsp/admin'
  },
  {
    id: 'escala',
    name: 'Escala da TI',
    desc: 'Escala de plantões técnicos e sobreaviso da equipe',
    icon: 'fa-calendar-check',
    badgeColor: '#0891b2',
    url: '/adm/escala'
  },
  {
    id: 'cards',
    name: 'Cards & Links do Portal',
    desc: 'Atalhos, sistemas externos e categorias da home',
    icon: 'fa-table-cells',
    badgeColor: '#10b981',
    url: '/adm/cards'
  },
  {
    id: 'documentos',
    name: 'Documentos Institucionais',
    desc: 'Upload e categorização de pops, normas e manuais',
    icon: 'fa-folder-open',
    badgeColor: '#7c3aed',
    url: '/adm/documentos'
  },
  {
    id: 'estoque',
    name: 'Estoque da TI',
    desc: 'Gestão de peças, periféricos e saídas de almoxarifado',
    icon: 'fa-boxes-stacked',
    badgeColor: '#475569',
    url: '/adm/estoque'
  },
  {
    id: 'plantao',
    name: 'Passagem de Plantão',
    desc: 'Passagem de pendências, status de sistemas e ocorrências',
    icon: 'fa-exchange-alt',
    badgeColor: '#ea580c',
    url: '/adm/plantao'
  },
  {
    id: 'votacao',
    name: 'Votações & Metas',
    desc: 'Controle de votações institucionais e apuração de metas',
    icon: 'fa-vote-yea',
    badgeColor: '#db2777',
    url: '/votacao/admin'
  },
  {
    id: 'cipa',
    name: 'CIPA Admin',
    desc: 'Gestão de candidatos, status da eleição e apuração CIPA',
    icon: 'fa-award',
    badgeColor: '#16a34a',
    url: '/cipa/admin'
  },
  {
    id: 'refeitorio',
    name: 'Cardápio / Refeitório',
    desc: 'Gestão do cardápio semanal, prévia diária e horários',
    icon: 'fa-utensils',
    badgeColor: '#e11d48',
    url: '/refeitorio/admin'
  },
  {
    id: 'treinamentos',
    name: 'Treinamentos & Informativos',
    desc: 'Upload de avisos, banners da tela inicial e treinamentos NEP',
    icon: 'fa-graduation-cap',
    badgeColor: '#8b5cf6',
    url: '/treinamentos'
  },
  {
    id: 'videosadmin',
    name: 'Vídeos Institucionais',
    desc: 'Gestão, upload e categorização de vídeos institucionais',
    icon: 'fa-film',
    badgeColor: '#e11d48',
    url: '/adm/videos'
  },
  {
    id: 'mini_ti',
    name: 'mini TI (Chatbot)',
    desc: 'Configuração da IA, Guardrails LGPD e suporte GLPI',
    icon: 'fa-robot',
    badgeColor: '#2563eb',
    url: '/adm/mini-ti'
  }
];

class PermissionsManager {
  constructor() {
    this.storageKey = 'gerencia_adm_permissions';
  }

  cleanUsername(u) {
    if (!u) return '';
    let str = String(u).trim().toLowerCase();
    if (str.includes('\\')) str = str.split('\\').pop();
    if (str.includes('@')) str = str.split('@')[0];
    return str.trim();
  }

  // Retorna a configuração completa armazenada no banco
  getPermissions() {
    let data = dbAdapter.readJSON(this.storageKey, null);
    if (!data || !data.modules) {
      data = this.seedInitialPermissions();
      dbAdapter.writeJSON(this.storageKey, data);
      return data;
    }

    // Auto-merge: garante que novos módulos definidos em MODULE_DEFINITIONS sejam inseridos
    let changed = false;
    for (const m of MODULE_DEFINITIONS) {
      if (!data.modules[m.id]) {
        let initialUsers = [];
        if (m.id === 'refeitorio') {
          initialUsers = [
            { username: 'express', name: 'Refeitório Express', setor: 'Nutrição', access: 'editor' },
            { username: 'nutricao', name: 'Nutrição Clínica', setor: 'Nutrição', access: 'viewer' }
          ];
        } else if (m.id === 'treinamentos') {
          initialUsers = [
            { username: 'treinamentos', name: 'Treinamentos NEP', setor: 'Educação Permanente', access: 'editor' },
            { username: 'documentacao.nep', name: 'Documentação NEP', setor: 'NEP', access: 'editor' },
            { username: 'educacao.permanente', name: 'Educação Permanente', setor: 'NEP', access: 'editor' }
          ];
        }

        data.modules[m.id] = {
          id: m.id,
          name: m.name,
          desc: m.desc,
          icon: m.icon,
          badgeColor: m.badgeColor,
          url: m.url,
          users: initialUsers
        };
        changed = true;
      }
    }

    if (changed) {
      dbAdapter.writeJSON(this.storageKey, data);
    }

    return data;
  }

  // Inicializa dados padrão a partir dos dados existentes
  seedInitialPermissions() {
    const modules = {};

    // Usuários com privilégios já mapeados no sistema
    const checklistInitial = [
      { username: 'felipe.picanco', name: 'Felipe Picanço', setor: 'TI', access: 'editor' },
      { username: 'glenda.printes', name: 'Glenda Printes', setor: 'TI', access: 'editor' },
      { username: 'katiuscya.braga', name: 'Katiuscya Braga', setor: 'Diretoria', access: 'editor' },
      { username: 'iandra.joice', name: 'Iandra Joice', setor: 'Diretoria Técnica', access: 'editor' },
      { username: 'aida.picanco', name: 'Aida Picanço', setor: 'Diretoria', access: 'viewer' },
      { username: 'marcus.ferreira', name: 'Marcus Ferreira', setor: 'TI', access: 'editor' },
      { username: 'kesley.lima', name: 'Kesley Lima', setor: 'Qualidade', access: 'viewer' },
      { username: 'mayara.melo', name: 'Mayara Melo', setor: 'Qualidade', access: 'viewer' }
    ];

    const huddleInitial = [
      { username: 'nayana.lobato', name: 'Nayana Lobato', setor: 'Assistencial', access: 'editor' },
      { username: 'sharla.cardoso', name: 'Sharla Cardoso', setor: 'Assistencial', access: 'viewer' },
      { username: 'samily.karine', name: 'Samily Karine', setor: 'Assistencial', access: 'viewer' },
      { username: 'monica.brasil', name: 'Mônica Brasil', setor: 'Coordenação', access: 'viewer' },
      { username: 'leonardo.barbosa', name: 'Leonardo Barbosa', setor: 'Enfermagem', access: 'viewer' },
      { username: 'polianna.cante', name: 'Polianna Cante', setor: 'Operações', access: 'viewer' }
    ];

    const refeitorioInitial = [
      { username: 'express', name: 'Refeitório Express', setor: 'Nutrição', access: 'editor' },
      { username: 'nutricao', name: 'Nutrição Clínica', setor: 'Nutrição', access: 'viewer' }
    ];

    const treinamentosInitial = [
      { username: 'treinamentos', name: 'Treinamentos NEP', setor: 'Educação Permanente', access: 'editor' },
      { username: 'documentacao.nep', name: 'Documentação NEP', setor: 'NEP', access: 'editor' },
      { username: 'educacao.permanente', name: 'Educação Permanente', setor: 'NEP', access: 'editor' }
    ];

    for (const m of MODULE_DEFINITIONS) {
      let initialUsers = [];
      if (m.id === 'checklist') initialUsers = checklistInitial;
      if (m.id === 'huddle') initialUsers = huddleInitial;
      if (m.id === 'refeitorio') initialUsers = refeitorioInitial;
      if (m.id === 'treinamentos') initialUsers = treinamentosInitial;

      modules[m.id] = {
        id: m.id,
        name: m.name,
        desc: m.desc,
        icon: m.icon,
        badgeColor: m.badgeColor,
        url: m.url,
        users: initialUsers
      };
    }

    return {
      superadmins: DEFAULT_SUPERADMINS,
      modules,
      updatedAt: new Date().toISOString()
    };
  }

  savePermissions(data) {
    data.updatedAt = new Date().toISOString();
    return dbAdapter.writeJSON(this.storageKey, data);
  }

  // Verifica permissão de um usuário para um módulo específico
  checkUserAccess(moduleId, rawUsername) {
    const username = this.cleanUsername(rawUsername);
    if (!username) return { canView: false, canEdit: false, role: 'none' };

    const config = this.getPermissions();

    // 1. Superadmin (TI Master): Acesso total a tudo
    if (config.superadmins && config.superadmins.map(u => this.cleanUsername(u)).includes(username)) {
      return { canView: true, canEdit: true, role: 'editor', isSuperadmin: true };
    }

    // 2. Verifica se o módulo existe
    const mod = config.modules ? config.modules[moduleId] : null;
    if (!mod || !Array.isArray(mod.users)) {
      return { canView: false, canEdit: false, role: 'none' };
    }

    // 3. Procura o usuário no módulo
    const found = mod.users.find(u => this.cleanUsername(u.username) === username);
    if (!found) {
      return { canView: false, canEdit: false, role: 'none' };
    }

    const access = String(found.access || 'viewer').toLowerCase();
    if (access === 'editor' || access === 'admin') {
      return { canView: true, canEdit: true, role: 'editor', userConfig: found };
    } else {
      return { canView: true, canEdit: false, role: 'viewer', userConfig: found };
    }
  }

  // Adiciona ou atualiza permissão de um usuário no módulo
  setUserPermission(moduleId, { username, name, setor, access }) {
    const clean = this.cleanUsername(username);
    if (!clean) return false;

    const config = this.getPermissions();
    if (!config.modules[moduleId]) {
      const def = MODULE_DEFINITIONS.find(m => m.id === moduleId);
      if (!def) return false;
      config.modules[moduleId] = { ...def, users: [] };
    }

    const users = config.modules[moduleId].users || [];
    const index = users.findIndex(u => this.cleanUsername(u.username) === clean);

    const userEntry = {
      username: clean,
      name: name ? String(name).trim() : clean,
      setor: setor ? String(setor).trim() : 'Geral',
      access: access === 'editor' ? 'editor' : 'viewer',
      updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
      users[index] = { ...users[index], ...userEntry };
    } else {
      users.push(userEntry);
    }

    config.modules[moduleId].users = users;
    this.savePermissions(config);
    return true;
  }

  // Remove permissão de um usuário no módulo
  removeUserPermission(moduleId, rawUsername) {
    const clean = this.cleanUsername(rawUsername);
    if (!clean) return false;

    const config = this.getPermissions();
    if (!config.modules[moduleId] || !Array.isArray(config.modules[moduleId].users)) {
      return false;
    }

    config.modules[moduleId].users = config.modules[moduleId].users.filter(
      u => this.cleanUsername(u.username) !== clean
    );

    this.savePermissions(config);
    return true;
  }

  // Lista todos os módulos com estatísticas de usuários
  getModulesOverview() {
    const config = this.getPermissions();
    return MODULE_DEFINITIONS.map(def => {
      const mod = config.modules[def.id] || { users: [] };
      const users = mod.users || [];
      const editors = users.filter(u => u.access === 'editor').length;
      const viewers = users.filter(u => u.access === 'viewer').length;
      return {
        ...def,
        users,
        totalUsers: users.length,
        editorsCount: editors,
        viewersCount: viewers
      };
    });
  }
}

const permissionsManager = new PermissionsManager();
module.exports = permissionsManager;
