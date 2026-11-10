/**
 * mini TI — Assistente Virtual do Portal HRMJ
 * Lógica do Widget de Chat Flutuante
 */

(function () {
  'use strict';

  let conversationHistory = [];
  let isOpen = false;

  const launcherEl = document.getElementById('miniTiLauncher');
  const windowEl = document.getElementById('miniTiWindow');
  const triggerBtn = document.getElementById('miniTiTriggerBtn');
  const closeBtn = document.getElementById('miniTiCloseBtn');
  const minBtn = document.getElementById('miniTiMinBtn');
  const tooltipBubble = document.getElementById('miniTiTooltipBubble');
  const tooltipClose = document.getElementById('miniTiTooltipClose');
  const messagesEl = document.getElementById('miniTiMessages');
  const inputEl = document.getElementById('miniTiInput');
  const sendBtn = document.getElementById('miniTiSendBtn');

  if (!triggerBtn || !windowEl) return;

  // Toggle do Chat
  function toggleChat(openState) {
    isOpen = typeof openState === 'boolean' ? openState : !isOpen;
    if (isOpen) {
      windowEl.classList.add('is-open');
      if (tooltipBubble) tooltipBubble.style.display = 'none';
      if (inputEl) setTimeout(() => inputEl.focus(), 200);
      scrollToBottom();
    } else {
      windowEl.classList.remove('is-open');
    }
  }

  triggerBtn.addEventListener('click', () => toggleChat());
  if (closeBtn) closeBtn.addEventListener('click', () => toggleChat(false));
  if (minBtn) minBtn.addEventListener('click', () => toggleChat(false));
  if (tooltipBubble) {
    tooltipBubble.addEventListener('click', (e) => {
      if (e.target !== tooltipClose) toggleChat(true);
    });
  }
  if (tooltipClose) {
    tooltipClose.addEventListener('click', (e) => {
      e.stopPropagation();
      tooltipBubble.style.display = 'none';
    });
  }

  // Rolar até o final das mensagens
  function scrollToBottom() {
    if (messagesEl) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  }

  // Parser simples de markdown (negrito, itálico, links e quebras de linha)
  function formatMarkdown(text) {
    if (!text) return '';
    let escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Links: [texto](url)
    escaped = escaped.replace(/\[(.*?)\]\((https?:\/\/.*?|\/.*?)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // Negrito: **texto**
    escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    // Itálico: *texto*
    escaped = escaped.replace(/\*(.*?)\*/g, '<em>$1</em>');

    // Quebras de linha
    escaped = escaped.replace(/\n/g, '<br>');

    return escaped;
  }

  // Adicionar mensagem no chat
  function appendMessage(sender, text, action = null) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `mini-ti-msg ${sender}`;

    const bubble = document.createElement('div');
    bubble.className = 'mini-ti-msg-bubble';
    bubble.innerHTML = formatMarkdown(text);

    // Se houver ação de chamado sugerido ou formulário
    if (action === 'abrir_chamado_sugerido') {
      const btnAction = document.createElement('button');
      btnAction.className = 'mini-ti-quick-btn';
      btnAction.style.marginTop = '10px';
      btnAction.style.background = '#0284c7';
      btnAction.style.color = '#ffffff';
      btnAction.style.borderColor = '#0284c7';
      btnAction.innerHTML = '<i class="fas fa-headset"></i> Não resolveu? Abrir chamado no GLPI';
      btnAction.onclick = () => renderTicketForm(bubble);
      bubble.appendChild(document.createElement('br'));
      bubble.appendChild(btnAction);
    } else if (action === 'mostrar_formulario_chamado') {
      renderTicketForm(bubble);
    }

    msgDiv.appendChild(bubble);
    messagesEl.appendChild(msgDiv);
    scrollToBottom();

    conversationHistory.push({ sender, text });
  }

  // Exibir formulário de chamado GLPI no balão
  function renderTicketForm(containerBubble) {
    // Evita duplicar se já existir
    if (containerBubble.querySelector('.mini-ti-ticket-card')) return;

    const formId = 'ticket_form_' + Date.now();
    const card = document.createElement('div');
    card.className = 'mini-ti-ticket-card';
    card.innerHTML = `
      <h4><i class="fas fa-ticket"></i> Abertura de Chamado GLPI</h4>
      <form class="mini-ti-ticket-form" id="${formId}">
        <div class="form-row">
          <label>Usuário (nome.sobrenome)</label>
          <input type="text" name="usuario" placeholder="Ex.: maria.silva" required>
        </div>
        <div class="form-row">
          <label>Senha do GLPI</label>
          <div class="mini-ti-pass-wrap">
            <input type="password" name="senha" id="pass_${formId}" placeholder="Sua senha da rede/GLPI" required>
            <button type="button" class="mini-ti-pass-toggle" onclick="window.miniTiTogglePass('pass_${formId}', this)">
              <i class="fas fa-eye"></i>
            </button>
          </div>
        </div>
        <div class="form-row">
          <label>Setor de Trabalho</label>
          <input type="text" name="setor" placeholder="Ex.: UTI, Recepção, Farmácia..." required>
        </div>
        <div class="form-row">
          <label>Descrição do Problema</label>
          <textarea name="descricao" rows="2" placeholder="Descreva brevemente a dificuldade..." required>Estação com problema de conectividade / suporte técnico solicitado.</textarea>
        </div>
        <button type="submit" class="mini-ti-btn-submit-ticket" id="btn_submit_${formId}">
          <i class="fas fa-paper-plane"></i> Enviar Chamado
        </button>
        <div class="mini-ti-ticket-disclaimer">
          <i class="fas fa-lock"></i> Sua senha é enviada via conexão segura efêmera e NUNCA é armazenada.
        </div>
      </form>
    `;

    containerBubble.appendChild(card);
    scrollToBottom();

    const form = document.getElementById(formId);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById(`btn_submit_${formId}`);
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registrando chamado...';

      const usuario = form.usuario.value;
      const senha = form.senha.value;
      const setor = form.setor.value;
      const descricao = form.descricao.value;

      try {
        const response = await fetch('/api/mini-ti/abrir-chamado', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usuario, senha, setor, descricao })
        });
        const resData = await response.json();

        if (response.ok && resData.success) {
          card.innerHTML = `
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:10px;color:#166534;">
              <div style="font-weight:800;display:flex;align-items:center;gap:6px;font-size:0.9rem;">
                <i class="fas fa-check-circle"></i> Chamado Aberto com Sucesso!
              </div>
              <div style="margin-top:6px;font-size:0.8rem;">
                Protocolo Oficial: <strong>${resData.protocolo}</strong><br>
                Setor: <strong>${resData.setor}</strong><br>
                Status: <span style="background:#bbf7d0;padding:2px 6px;border-radius:4px;font-weight:700;">Aguardando Atendimento</span>
              </div>
              <div style="margin-top:8px;font-size:0.74rem;color:#15803d;">
                Nossa equipe de TI já foi acionada para o seu setor.
              </div>
            </div>
          `;
        } else {
          btn.disabled = false;
          btn.innerHTML = '<i class="fas fa-paper-plane"></i> Tentar Novamente';
          alert(resData.error || 'Erro ao registrar chamado. Verifique suas credenciais.');
        }
      } catch (err) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane"></i> Tentar Novamente';
        alert('Erro de conexão ao abrir chamado.');
      }
      scrollToBottom();
    });
  }

  // Helper global para alternar visualização da senha
  window.miniTiTogglePass = function (inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (icon) icon.className = 'fas fa-eye-slash';
    } else {
      input.type = 'password';
      if (icon) icon.className = 'fas fa-eye';
    }
  };

  // Indicador de digitação
  let typingEl = null;
  function showTyping() {
    if (typingEl) return;
    typingEl = document.createElement('div');
    typingEl.className = 'mini-ti-typing';
    typingEl.innerHTML = `
      <div class="mini-ti-typing-dot"></div>
      <div class="mini-ti-typing-dot"></div>
      <div class="mini-ti-typing-dot"></div>
    `;
    messagesEl.appendChild(typingEl);
    scrollToBottom();
  }

  function hideTyping() {
    if (typingEl && typingEl.parentNode) {
      typingEl.parentNode.removeChild(typingEl);
      typingEl = null;
    }
  }

  // Enviar mensagem do usuário
  async function handleSend() {
    const text = (inputEl.value || '').trim();
    if (!text) return;

    inputEl.value = '';
    appendMessage('user', text);
    showTyping();

    try {
      const response = await fetch('/api/mini-ti/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          conversationHistory
        })
      });

      hideTyping();

      if (response.ok) {
        const data = await response.json();
        appendMessage('bot', data.reply || 'Como posso te ajudar?', data.action || null);
      } else {
        appendMessage('bot', 'Desculpe, ocorreu uma instabilidade momentânea na conexão com o assistente.');
      }
    } catch (err) {
      hideTyping();
      appendMessage('bot', 'Desculpe, não consegui obter resposta no momento. Por favor, tente novamente.');
    }
  }

  if (sendBtn) sendBtn.addEventListener('click', handleSend);
  if (inputEl) {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
  }

  // Handler para botões de pílulas rápidas
  window.miniTiAsk = function (questionText) {
    if (inputEl) {
      inputEl.value = questionText;
      handleSend();
    }
  };

  // Expor função para abrir o chat externamente se algum botão do portal chamar
  window.abrirMiniTi = function (mensagemInicial) {
    toggleChat(true);
    if (mensagemInicial) {
      setTimeout(() => {
        window.miniTiAsk(mensagemInicial);
      }, 300);
    }
  };

})();
