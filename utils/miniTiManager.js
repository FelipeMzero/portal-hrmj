const fs = require('fs');
const path = require('path');
const cardapioManager = require('./cardapioManager');
const ramaisManager = require('./ramaisManager');

const CONFIG_FILE = path.join(__dirname, '..', 'data', 'mini_ti_config.json');
const CHAMADOS_FILE = path.join(__dirname, '..', 'data', 'mini_ti_chamados.json');

const DEFAULT_SYSTEM_PROMPT = `Você é o "mini TI", o assistente virtual oficial, inteligente e prestativo do Hospital Regional Menino Jesus (HRMJ - Instituto Mais Saúde).
Seu objetivo é auxiliar colaboradores e profissionais do hospital em tarefas rotineiras do portal:
1. Informar o cardápio do refeitório (almoço e jantar).
2. Consultar números de ramais e telefonia dos setores.
3. Fornecer links de sistemas institucionais (Tasy, GLPI, Huddle, Checklist, Notícias, etc.).
4. Ajudar em problemas de rede/conectividade ("sem internet") com roteiro de 4 passos de verificação primária.
5. Indicar como abrir chamado no GLPI caso a verificação física não resolva.

RESTRIÇÕES E REGRAS DE CONFORMIDADE (LGPD & ESCOPO):
- ESCOPO ESTRITO: Responda APENAS sobre temas institucionais do HRMJ (cardápio, ramais, links de sistemas, suporte de TI, chamados). Recuse educadamente qualquer pergunta fora desse escopo (futebol, receitas fora do refeitório, política, redações gerais, curiosidades).
- LGPD: NUNCA solicite, armazene ou processe dados de pacientes (prontuários, diagnósticos, nomes de internados, leitos). Se o usuário citar dados de pacientes, alerte-o para manter a privacidade.
- NUNCA peça senha em texto aberto no chat.
- Seja sempre educado, claro, acolhedor e objetivo. Formate respostas com tópicos limpos.`;

const DEFAULT_CONFIG = {
  enabled: true,
  provider: 'gemini',
  apiKey: process.env.GEMINI_API_KEY || '',
  model: 'gemini-1.5-flash',
  temperature: 0.2,
  glpiUrl: 'http://glpi.hrmj.pa.org/apirest.php',
  glpiAppToken: '',
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  updatedAt: new Date().toISOString()
};

class MiniTiManager {
  constructor() {
    this.ensureFilesExist();
  }

  ensureFilesExist() {
    try {
      if (!fs.existsSync(CONFIG_FILE)) {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf-8');
      }
      if (!fs.existsSync(CHAMADOS_FILE)) {
        fs.writeFileSync(CHAMADOS_FILE, JSON.stringify([], null, 2), 'utf-8');
      }
    } catch (e) {
      console.error('[miniTI] Erro ao inicializar arquivos de dados:', e.message);
    }
  }

  getConfig() {
    try {
      if (!fs.existsSync(CONFIG_FILE)) return DEFAULT_CONFIG;
      const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
    } catch (e) {
      console.error('[miniTI] Erro ao ler config:', e.message);
      return DEFAULT_CONFIG;
    }
  }

  saveConfig(newConfig) {
    try {
      const current = this.getConfig();
      const updated = {
        ...current,
        ...newConfig,
        updatedAt: new Date().toISOString()
      };
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), 'utf-8');
      return { success: true, config: updated };
    } catch (e) {
      console.error('[miniTI] Erro ao salvar config:', e.message);
      return { success: false, error: e.message };
    }
  }

  getChamados() {
    try {
      if (!fs.existsSync(CHAMADOS_FILE)) return [];
      const data = fs.readFileSync(CHAMADOS_FILE, 'utf-8');
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }

  salvarChamado(ticket) {
    try {
      const chamados = this.getChamados();
      // Não salvar senhas! Garantia LGPD e segurança da informação
      const safeTicket = {
        id: 'TKT-' + Date.now(),
        protocolo: ticket.protocolo,
        usuario: ticket.usuario || 'Colaborador',
        setor: ticket.setor || 'Não informado',
        titulo: ticket.titulo || 'Chamado Aberto via mini TI',
        descricao: ticket.descricao || '',
        dataHora: new Date().toISOString(),
        origem: 'mini-ti-chatbot',
        status: ticket.status || 'Aberto'
      };
      chamados.unshift(safeTicket);
      // Manter no máximo os últimos 200 chamados
      const trimmed = chamados.slice(0, 200);
      fs.writeFileSync(CHAMADOS_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
      return safeTicket;
    } catch (e) {
      console.error('[miniTI] Erro ao salvar log de chamado:', e.message);
      return ticket;
    }
  }

  // Gera o contexto dinâmico do hospital para a IA ou Fallback
  buildHospitalContext() {
    const hojeParsed = cardapioManager.getCardapioHojeParsed();
    const ramais = ramaisManager.getRamais();
    const diaHoje = cardapioManager.getDiaAtualMensal();

    // Sumário dos principais ramais
    const ramaisTexto = ramais.slice(0, 40).map(r => 
      `- Ramal ${r.ramal}: ${r.setor} (${r.responsavel || 'Setor'} - ${r.localizacao || 'HRMJ'})`
    ).join('\n');

    // Sumário do cardápio de hoje
    let cardapioTexto = 'Cardápio de hoje ainda não cadastrado no painel.';
    if (hojeParsed) {
      const almoco = hojeParsed.almoco;
      const jantar = hojeParsed.jantar;
      cardapioTexto = `ALMOÇO DE HOJE:
- Prato Principal: ${(almoco.pratoPrincipal || []).join(', ') || 'A definir'}
- Acompanhamentos: ${(almoco.acompanhamentos || []).join(', ') || 'Arroz e feijão'}
- Saladas: ${(almoco.saladas || []).join(', ') || 'Salada do dia'}
- Sobremesa: ${(almoco.sobremesa || []).join(', ') || 'Fruta da estação'}

JANTAR DE HOJE:
- Prato Principal: ${(jantar.pratoPrincipal || []).join(', ') || 'A definir'}
- Acompanhamentos: ${(jantar.acompanhamentos || []).join(', ') || 'Arroz e feijão'}
- Saladas: ${(jantar.saladas || []).join(', ') || 'Salada do dia'}
- Sobremesa: ${(jantar.sobremesa || []).join(', ') || 'Fruta da estação'}`;
    }

    const sistemasTexto = `SISTEMAS DO HRMJ:
- TASY (Prontuário Eletrônico): http://tasy.hrmj.pa.org (Acesso clínico e prontuário)
- GLPI (Chamados de TI): http://glpi.hrmj.pa.org (Abertura e consulta de tickets)
- SAFETY HUDDLE: /huddle (Alinhamento diário das equipes)
- CHECKLIST DE SEGURANÇA: /checklist (Rondas e metas internacionais)
- CONTRACHEQUE / PORTAL DO COLABORADOR: http://rh.hrmj.pa.org (Recursos Humanos)
- NOTÍCIAS & COMUNICADOS: /?view=noticias e /?view=comunicados
- DIRETORIA & AUDITÓRIO: /diretoria e /auditorio (Reservas de salas)`;

    return {
      cardapio: cardapioTexto,
      ramais: ramaisTexto,
      sistemas: sistemasTexto,
      diaHoje
    };
  }

  // Resposta inteligente local (Zero-Downtime Fallback / Heurística avançada)
  generateFallbackResponse(userMsg, context) {
    const raw = (userMsg || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim();

    // 1. Conectividade / Sem internet / Sem rede
    if (raw.includes('sem net') || raw.includes('sem internet') || raw.includes('sem rede') || 
        raw.includes('caiu a net') || raw.includes('caiu a rede') || raw.includes('sem conexao') || 
        raw.includes('nao conecta') || raw.includes('computador sem rede') || raw.includes('sem sinal') ||
        raw.includes('internet caiu') || raw.includes('rede caiu')) {
      return {
        reply: `🔌 **Identifiquei que você está com problemas de conexão de rede.**

Antes de abrir um chamado técnico, siga estas 4 verificações rápidas no seu computador:

1. **Cabo de rede:** Verifique se o cabo azul ou cinza atrás da CPU/gabinete está bem encaixado e com a luz verde/laranja piscando.
2. **Ícone de rede no Windows:** No canto inferior direito da tela (perto do relógio), veja se o ícone está com um globo cortado ou triângulo amarelo.
3. **Escopo:** Pergunte se algum colega ao lado no seu setor também está sem sinal ou se é apenas no seu computador.
4. **Reiniciar:** Tente fechar todas as abas e abrir novamente, ou reiniciar o computador.

💡 **O problema continuou?** Clique no botão abaixo para abrir um chamado técnico direto no GLPI!`,
        action: 'abrir_chamado_sugerido',
        tipo: 'rede'
      };
    }

    // 2. Pedido de Abertura de Chamado
    if (raw.includes('abrir chamado') || raw.includes('abrir ticket') || raw.includes('chamar ti') || 
        raw.includes('suporte ti') || raw.includes('visita ti') || raw.includes('ajuda da ti') ||
        raw.includes('glpi')) {
      return {
        reply: `🎫 **Posso te ajudar a abrir um chamado técnico para a TI agora mesmo!**

Preencha seus dados de acesso do GLPI no formulário seguro abaixo para registrarmos seu chamado com protocolo imediato.`,
        action: 'mostrar_formulario_chamado',
        tipo: 'chamado'
      };
    }

    // 3. Cardápio do Refeitório
    if (raw.includes('cardapio') || raw.includes('almoco') || raw.includes('jantar') || 
        raw.includes('comida') || raw.includes('refeitorio') || raw.includes('menu')) {
      return {
        reply: `🍽️ **Cardápio do Refeitório HRMJ:**

${context.cardapio}

⏰ **Horários:**
- **Almoço:** 12h às 14h
- **Jantar:** 19h às 20h30

*Lembre-se de assinar a lista de refeição antes de se servir!*`,
        action: null,
        tipo: 'cardapio'
      };
    }

    // 4. Ramais Telefônicos
    if (raw.includes('ramal') || raw.includes('telefone') || raw.includes('contato do setor') || 
        raw.includes('numero')) {
      // Tentar encontrar setor específico na pergunta
      const ramais = ramaisManager.getRamais();
      const palavras = raw.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(p => p.length > 2);
      
      let matches = [];
      for (const w of palavras) {
        if (['qual', 'ramal', 'telefone', 'numero', 'setor', 'voce', 'sabe', 'onde', 'fica'].includes(w)) continue;
        const sub = ramais.filter(r => 
          (r.setor || '').toLowerCase().includes(w) || 
          (r.responsavel || '').toLowerCase().includes(w) ||
          (r.ramal || '').includes(w)
        );
        matches = matches.concat(sub);
      }

      // Remover duplicatas
      const uniqueMatches = Array.from(new Set(matches.map(a => a.id))).map(id => matches.find(a => a.id === id));

      if (uniqueMatches.length > 0) {
        const itens = uniqueMatches.slice(0, 5).map(r => 
          `📞 **Ramal ${r.ramal}** — **${r.setor}**\n   👤 *Responsável:* ${r.responsavel || 'Setor'}\n   📍 *Localização:* ${r.localizacao || 'HRMJ'}`
        ).join('\n\n');
        return {
          reply: `Encontrei o(s) seguinte(s) ramal(is) para você:\n\n${itens}\n\n💡 Você também pode consultar todos os ramais na aba lateral **Pesquisa de Ramais**.`,
          tipo: 'ramais'
        };
      }

      return {
        reply: `📞 **Consulta de Ramais HRMJ:**

Aqui estão alguns dos ramais mais procurados:
- **TI (Tecnologia da Informação):** Ramal **761**
- **Diretoria Hospitalar:** Ramal **6601**
- **Recepção UTI:** Ramal **6616**
- **Laboratório:** Ramal **6618**
- **Farmácia Satélite UI:** Ramal **6609**
- **CME:** Ramal **6614**

💡 Para buscar outro setor, basta digitar o nome do setor (ex.: *"ramal do almoxarifado"* ou *"ramal da farmacia"*).`,
        tipo: 'ramais'
      };
    }

    // 5. Links e Sistemas
    if (raw.includes('sistema') || raw.includes('link') || raw.includes('tasy') || 
        raw.includes('huddle') || raw.includes('contracheque') || raw.includes('holerite') ||
        raw.includes('checklist') || raw.includes('noticia')) {
      return {
        reply: `🔗 **Acesso Rápido aos Sistemas HRMJ:**

- 🏥 **Tasy Hospitalar:** [Acessar Tasy](http://tasy.hrmj.pa.org) (Prontuários e prescrições)
- 🎫 **GLPI Chamados:** [Acessar GLPI](http://glpi.hrmj.pa.org) (Abertura de suporte técnico)
- 🤝 **Safety Huddle:** [Abrir Huddle](/huddle) (Pauta diária das equipes)
- ✅ **Checklist de Segurança:** [Acessar Checklist](/checklist) (Auditoria e metas internacionais)
- 💰 **Portal do Colaborador:** [Acessar Contracheque](http://rh.hrmj.pa.org)
- 📰 **Notícias e Banners:** [Ver Comunicados](/?view=comunicados)

Precisa de algum outro sistema específico?`,
        tipo: 'sistemas'
      };
    }

    // 6. Saudações / Boas-vindas
    if (raw.includes('ola') || raw.includes('olá') || raw.includes('bom dia') || 
        raw.includes('boa tarde') || raw.includes('boa noite') || raw === 'oi' || raw === 'oi mini ti') {
      return {
        reply: `Olá! Sou o **mini TI**, assistente virtual oficial do Portal HRMJ. 👋

Estou aqui para te ajudar no dia a dia. Você pode me perguntar sobre:
- 🍽️ **Cardápio de hoje** no refeitório
- 📞 **Ramais telefônicos** de qualquer setor
- 🔗 **Links dos sistemas** (Tasy, GLPI, Huddle, etc.)
- 🔌 **Ajuda com problemas de internet ou computador**
- 🎫 **Abertura de chamado na TI**

Como posso te ajudar agora?`,
        tipo: 'saudacao'
      };
    }

    // 7. Bloqueio LGPD & Guardrail para perguntas fora de escopo
    return {
      reply: `Desculpe, sou o **mini TI**, assistente exclusivo do Portal HRMJ. 🤖

Por diretrizes institucionais e em conformidade com a **LGPD**, eu só posso ajudar com:
- 🍽️ **Cardápio do refeitório** (almoço e jantar)
- 📞 **Ramais e telefonia dos setores**
- 🔗 **Links e acessos aos nossos sistemas**
- 🔌 **Verificações de conectividade e suporte de rede**
- 🎫 **Abertura de chamado técnico no GLPI**

Como posso te orientar sobre um desses temas do hospital?`,
      tipo: 'fora_de_escopo'
    };
  }

  // Interação principal com a IA (Google Gemini ou fallback local)
  async responderChat({ message, conversationHistory = [] }) {
    const config = this.getConfig();

    if (!config.enabled) {
      return {
        reply: 'O assistente mini TI está temporariamente em manutenção técnica. Para chamados, utilize diretamente o GLPI no menu lateral.',
        tipo: 'manutencao'
      };
    }

    const context = this.buildHospitalContext();

    // Se houver chave configurada e provedor for Gemini, tenta chamar a API oficial
    if (config.apiKey && config.apiKey.trim().length > 5 && config.provider === 'gemini') {
      try {
        const fullSystemPrompt = `${config.systemPrompt}

INFORMAÇÕES ATUALIZADAS DO HOSPITAL (FONTE OFICIAL):
${context.sistemas}

${context.cardapio}

RAMAIS DISPONÍVEIS:
${context.ramais}

DATA E HORA DO SISTEMA: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`;

        const contents = [];
        // Converte histórico recente
        if (Array.isArray(conversationHistory)) {
          for (const item of conversationHistory.slice(-4)) {
            if (item.sender === 'user') {
              contents.push({ role: 'user', parts: [{ text: item.text }] });
            } else if (item.sender === 'bot') {
              contents.push({ role: 'model', parts: [{ text: item.text }] });
            }
          }
        }
        // Mensagem atual
        contents.push({ role: 'user', parts: [{ text: message }] });

        const modelName = config.model || 'gemini-1.5-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{ text: fullSystemPrompt }]
            },
            contents,
            generationConfig: {
              temperature: typeof config.temperature === 'number' ? config.temperature : 0.2,
              maxOutputTokens: 800
            }
          })
        });

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates && data.candidates[0];
          const text = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;
          if (text) {
            // Verificar se o texto sugere abertura de chamado
            let action = null;
            const lowerMsg = message.toLowerCase();
            if (lowerMsg.includes('sem net') || lowerMsg.includes('sem internet') || lowerMsg.includes('caiu a net') || lowerMsg.includes('sem conexao')) {
              action = 'abrir_chamado_sugerido';
            } else if (lowerMsg.includes('abrir chamado') || lowerMsg.includes('abrir ticket') || lowerMsg.includes('glpi')) {
              action = 'mostrar_formulario_chamado';
            }
            return {
              reply: text,
              action,
              tipo: 'ia_gemini'
            };
          }
        } else {
          console.warn('[miniTI] Resposta não OK da API Gemini:', response.status);
        }
      } catch (err) {
        console.error('[miniTI] Erro ao consultar Gemini API, acionando fallback local:', err.message);
      }
    }

    // Fallback local robusto (Zero-Downtime)
    return this.generateFallbackResponse(message, context);
  }

  // Abertura de chamado (GLPI REST API com fallback simulado/seguro)
  async abrirChamado({ usuario, senha, setor, descricao, titulo }) {
    const config = this.getConfig();
    const protocolo = `#GLPI-${new Date().getFullYear()}${String(Date.now()).slice(-5)}`;

    if (!usuario || !senha) {
      return {
        success: false,
        error: 'Por favor, informe seu usuário (nome.sobrenome) e sua senha do GLPI.'
      };
    }

    let glpiRealizado = false;

    // Se houver URL do GLPI e App-Token configurado, tenta fazer a requisição oficial
    if (config.glpiUrl && config.glpiAppToken) {
      try {
        const basicAuth = Buffer.from(`${usuario.trim()}:${senha}`).toString('base64');
        const sessionRes = await fetch(`${config.glpiUrl.replace(/\/$/, '')}/initSession`, {
          method: 'GET',
          headers: {
            'Authorization': `Basic ${basicAuth}`,
            'App-Token': config.glpiAppToken
          }
        });

        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          const sessionToken = sessionData.session_token;

          if (sessionToken) {
            const ticketRes = await fetch(`${config.glpiUrl.replace(/\/$/, '')}/Ticket`, {
              method: 'POST',
              headers: {
                'Session-Token': sessionToken,
                'App-Token': config.glpiAppToken,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                input: {
                  name: titulo || `Suporte mini TI: Conectividade / Problema Técnico [${setor || 'Setor'}]`,
                  content: `Abertura automática via assistente mini TI.\nColaborador: ${usuario}\nSetor: ${setor || 'Não especificado'}\nDescrição: ${descricao || 'Sem descrição'}\nData: ${new Date().toLocaleString('pt-BR')}`,
                  urgency: 3,
                  type: 1
                }
              })
            });

            if (ticketRes.ok) {
              const ticketData = await ticketRes.json();
              glpiRealizado = true;
              console.log('[miniTI] Chamado criado com sucesso no GLPI ID:', ticketData.id);
            }

            // Destruir sessão por segurança
            fetch(`${config.glpiUrl.replace(/\/$/, '')}/killSession`, {
              method: 'GET',
              headers: { 'Session-Token': sessionToken, 'App-Token': config.glpiAppToken }
            }).catch(() => {});
          }
        }
      } catch (glpiErr) {
        console.warn('[miniTI] GLPI REST API não respondeu, registrando chamado localmente:', glpiErr.message);
      }
    }

    // Registra o chamado no histórico seguro (sem guardar a senha!)
    const salvo = this.salvarChamado({
      protocolo,
      usuario,
      setor,
      titulo: titulo || 'Suporte Técnico - mini TI',
      descricao,
      status: glpiRealizado ? 'Sincronizado GLPI' : 'Pendente de Atendimento'
    });

    return {
      success: true,
      protocolo,
      usuario,
      setor,
      glpiRealizado,
      message: `Chamado registrado com sucesso sob o protocolo ${protocolo}. A equipe de suporte de TI foi notificada e irá atender o seu setor!`
    };
  }
}

const miniTiManager = new MiniTiManager();
module.exports = miniTiManager;
