// ==========================================
// SWEETALERT2 HELPERS
// ==========================================
window.toastSuccess = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: msg,
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true
    });
  } else {
    console.log('[Toast Success]:', msg);
  }
};

window.toastError = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'error',
      title: msg,
      showConfirmButton: false,
      timer: 4000,
      timerProgressBar: true
    });
  } else {
    alert(msg);
  }
};

window.showAlert = function(msg, isError = false) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      icon: isError ? 'error' : 'warning',
      title: isError ? 'Erro' : 'Atenção',
      text: msg
    });
  } else {
    alert(msg);
  }
};

// Checklist de Segurança do Paciente - Interactive & Pair Sync Script
const BASE_URL = window.__CHECKLIST_BASE_URL__ || (window.location.pathname.startsWith('/homologacao/nqsp') ? '/homologacao/nqsp' : '/checklist');

// ── Sintetizador de Áudio Nativo (Web Audio API) ─────────────────────────
const AudioEngine = {
  ctx: null,
  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.ctx = new AudioContext();
    }
  },
  playTone(freq, type = 'sine', duration = 0.15, gainVal = 0.1) {
    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  },
  playStartChime() {
    this.playTone(523.25, 'triangle', 0.18, 0.15); // C5
    setTimeout(() => this.playTone(659.25, 'triangle', 0.22, 0.18), 160); // E5
    setTimeout(() => this.playTone(783.99, 'triangle', 0.35, 0.2), 320); // G5
  },
  playSuccessChime() {
    this.playTone(587.33, 'sine', 0.15, 0.15);
    setTimeout(() => this.playTone(880.00, 'sine', 0.35, 0.2), 150);
  }
};

const checklistState = {
  respostas: {},
  totalQuestions: 0
};

const sessionState = {
  status: 'aguardando_dupla',
  myReady: false,
  partnerOnline: false,
  partnerReady: false,
  partnerCompleted: false,
  partnerName: '',
  setor: '',
  started: false,
  waitingForPartner: false,
  auditId: null,
  syncTimer: null
};

// ── Motor de Armazenamento Local Seguro (Memória do Navegador) ─────────────
const ChecklistBrowserStorage = {
  _memStore: {},

  _safeSet(storage, key, val) {
    try {
      if (storage) {
        storage.setItem(key, val);
        return true;
      }
    } catch (e) {}
    return false;
  },

  _safeGet(storage, key) {
    try {
      if (storage) return storage.getItem(key);
    } catch (e) {}
    return null;
  },

  _safeRemove(storage, key) {
    try {
      if (storage) storage.removeItem(key);
    } catch (e) {}
  },

  getDraftKey() {
    const appEl = document.getElementById('checklistApp');
    const user = appEl?.getAttribute('data-user') || 'active_auditor';
    return `hrmj_checklist_draft_${user}`;
  },
  getPendingKey() {
    const appEl = document.getElementById('checklistApp');
    const user = appEl?.getAttribute('data-user') || 'active_auditor';
    return `hrmj_checklist_pending_${user}`;
  },
  getUniversalPendingKey() {
    return 'hrmj_checklist_pending_submission';
  },
  getUniversalDraftKey() {
    return 'hrmj_checklist_draft_current';
  },
  getHistoryKey() {
    return 'hrmj_checklist_local_history';
  },

  // Salva o rascunho em edição na memória local (redundância: localStorage + sessionStorage + memória)
  saveDraft(data) {
    try {
      const key = this.getDraftKey();
      const uDraftKey = this.getUniversalDraftKey();
      const serialized = JSON.stringify(data);

      this._memStore[key] = data;
      this._memStore[uDraftKey] = data;

      this._safeSet(localStorage, key, serialized);
      this._safeSet(localStorage, uDraftKey, serialized);
      this._safeSet(localStorage, 'hrmj_checklist_last_key', key);
      this._safeSet(sessionStorage, 'hrmj_checklist_session_draft', serialized);
      this._safeSet(sessionStorage, key, serialized);
      return true;
    } catch (e) {
      console.warn('[ChecklistStorage] Falha ao salvar rascunho local:', e);
      return false;
    }
  },

  // Lê o rascunho da memória local com fallback entre armazenamentos
  loadDraft() {
    try {
      const key = this.getDraftKey();
      const uDraftKey = this.getUniversalDraftKey();
      const lastKey = this._safeGet(localStorage, 'hrmj_checklist_last_key');

      const raw = this._safeGet(localStorage, key) ||
                  this._safeGet(localStorage, uDraftKey) ||
                  (lastKey ? this._safeGet(localStorage, lastKey) : null) ||
                  this._safeGet(sessionStorage, key) ||
                  this._safeGet(sessionStorage, 'hrmj_checklist_session_draft');

      if (!raw) {
        return this._memStore[key] || this._memStore[uDraftKey] || null;
      }
      const parsed = JSON.parse(raw);
      if (parsed.savedAt && (Date.now() - new Date(parsed.savedAt).getTime() > 48 * 3600 * 1000)) {
        return null;
      }
      return parsed;
    } catch (e) {
      console.warn('[ChecklistStorage] Falha ao ler rascunho local:', e);
      return null;
    }
  },

  clearDraft() {
    try {
      const key = this.getDraftKey();
      const uDraftKey = this.getUniversalDraftKey();
      delete this._memStore[key];
      delete this._memStore[uDraftKey];

      this._safeRemove(localStorage, key);
      this._safeRemove(localStorage, uDraftKey);
      this._safeRemove(localStorage, 'hrmj_checklist_last_key');
      this._safeRemove(sessionStorage, 'hrmj_checklist_session_draft');
      this._safeRemove(sessionStorage, key);
    } catch (e) {}
  },

  // SALVA AUDITORIA NA MEMÓRIA DO NAVEGADOR ANTES DO ENVIO AO SISTEMA
  savePendingSubmission(payload) {
    try {
      const pendingObj = {
        id: 'pend_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        savedAt: new Date().toISOString(),
        status: 'pendente_envio',
        user: payload.currentUser,
        name: payload.currentName,
        dupla: payload.currentDupla,
        setor: payload.setor,
        totalRespostas: Object.keys(payload.respostas || {}).length,
        payload: payload
      };
      const serialized = JSON.stringify(pendingObj);
      const userPendKey = this.getPendingKey();
      const univPendKey = this.getUniversalPendingKey();

      this._memStore[userPendKey] = pendingObj;
      this._memStore[univPendKey] = pendingObj;

      this._safeSet(localStorage, userPendKey, serialized);
      this._safeSet(localStorage, univPendKey, serialized);
      this._safeSet(sessionStorage, univPendKey, serialized);
      this._safeSet(sessionStorage, userPendKey, serialized);

      this.recordInHistory(pendingObj);
      return pendingObj;
    } catch (e) {
      console.warn('[ChecklistStorage] Erro ao salvar auditoria pendente na memória:', e);
      return null;
    }
  },

  getPendingSubmission() {
    try {
      const uKey = this.getPendingKey();
      const univKey = this.getUniversalPendingKey();

      const raw = this._safeGet(localStorage, uKey) ||
                  this._safeGet(localStorage, univKey) ||
                  this._safeGet(sessionStorage, univKey) ||
                  this._safeGet(sessionStorage, uKey);

      if (!raw) {
        return this._memStore[uKey] || this._memStore[univKey] || null;
      }
      const parsed = JSON.parse(raw);
      if (parsed.savedAt && (Date.now() - new Date(parsed.savedAt).getTime() > 48 * 3600 * 1000)) {
        this.clearPendingSubmission();
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  },

  markSubmissionSuccessful(remoteAuditId) {
    try {
      const pending = this.getPendingSubmission();
      if (pending) {
        this.updateHistoryStatus(pending.id, 'enviado_ao_sistema', remoteAuditId);
      }
      this.clearPendingSubmission();
      this.clearDraft();
    } catch (e) {}
  },

  clearPendingSubmission() {
    try {
      const userPendKey = this.getPendingKey();
      const univPendKey = this.getUniversalPendingKey();
      delete this._memStore[userPendKey];
      delete this._memStore[univPendKey];

      this._safeRemove(localStorage, userPendKey);
      this._safeRemove(localStorage, univPendKey);
      this._safeRemove(sessionStorage, univPendKey);
      this._safeRemove(sessionStorage, userPendKey);
    } catch (e) {}
  },

  recordInHistory(item) {
    try {
      const key = this.getHistoryKey();
      const list = JSON.parse(this._safeGet(localStorage, key) || '[]');
      const filtered = list.filter(x => x.id !== item.id);
      filtered.unshift({
        id: item.id,
        savedAt: item.savedAt,
        status: item.status,
        setor: item.setor,
        user: item.user,
        dupla: item.dupla,
        totalRespostas: item.totalRespostas,
        paciente: item.payload?.paciente_nome || item.payload?.paciente_prontuario || ''
      });
      if (filtered.length > 30) filtered.length = 30;
      this._safeSet(localStorage, key, JSON.stringify(filtered));
    } catch (e) {}
  },

  updateHistoryStatus(localId, newStatus, remoteAuditId) {
    try {
      const key = this.getHistoryKey();
      const list = JSON.parse(this._safeGet(localStorage, key) || '[]');
      const target = list.find(x => x.id === localId);
      if (target) {
        target.status = newStatus;
        if (remoteAuditId) target.remoteAuditId = remoteAuditId;
        target.syncedAt = new Date().toISOString();
        this._safeSet(localStorage, key, JSON.stringify(list));
      }
    } catch (e) {}
  },

  // ── Fila de Auditorias Offline (Proteção Total Contra Quedas de Internet) ──
  getOfflineQueueKey() {
    return 'hrmj_checklist_offline_queue';
  },

  getOfflineQueue() {
    try {
      const raw = this._safeGet(localStorage, this.getOfflineQueueKey());
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  },

  addToOfflineQueue(payload) {
    try {
      const queue = this.getOfflineQueue();
      const item = {
        id: 'off_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        queuedAt: new Date().toISOString(),
        payload: payload,
        setor: payload.setor || '',
        paciente: payload.paciente_nome || payload.paciente_prontuario || '',
        totalRespostas: Object.keys(payload.respostas || {}).length
      };
      queue.unshift(item);
      this._safeSet(localStorage, this.getOfflineQueueKey(), JSON.stringify(queue));
      this.updateOfflineQueueBadge();
      return item;
    } catch (e) {
      console.error('[ChecklistStorage] Erro ao adicionar à fila offline:', e);
      return null;
    }
  },

  removeFromOfflineQueue(id) {
    try {
      const queue = this.getOfflineQueue().filter(item => item.id !== id);
      this._safeSet(localStorage, this.getOfflineQueueKey(), JSON.stringify(queue));
      this.updateOfflineQueueBadge();
    } catch (e) {}
  },

  clearOfflineQueue() {
    try {
      this._safeRemove(localStorage, this.getOfflineQueueKey());
      this.updateOfflineQueueBadge();
    } catch (e) {}
  },

  updateOfflineQueueBadge() {
    try {
      const queue = this.getOfflineQueue();
      const banner = document.getElementById('offlineQueueBanner');
      const title = document.getElementById('offlineQueueTitle');
      const desc = document.getElementById('offlineQueueDesc');
      if (!banner) return;
      if (queue.length > 0) {
        banner.style.display = 'flex';
        if (title) title.textContent = `${queue.length} Auditoria(s) salva(s) no cache aguardando conexão`;
        if (desc) {
          const setores = queue.map(q => q.setor).filter(Boolean).join(', ');
          desc.textContent = `Setor(es) registrado(s): ${setores}. O envio será concluído assim que a internet estabilizar.`;
        }
      } else {
        banner.style.display = 'none';
      }
    } catch (e) {}
  }
};

// ── Sincronização em Segundo Plano da Fila Offline ────────────────────────
let isSyncingOfflineQueue = false;

async function syncOfflineQueue() {
  if (isSyncingOfflineQueue || !navigator.onLine) return;
  const queue = ChecklistBrowserStorage.getOfflineQueue();
  if (!queue || queue.length === 0) {
    ChecklistBrowserStorage.updateOfflineQueueBadge();
    return;
  }

  isSyncingOfflineQueue = true;
  console.log(`[ChecklistSync] Sincronizando ${queue.length} auditoria(s) salvas no cache offline...`);

  let syncedCount = 0;
  for (const item of [...queue]) {
    try {
      const res = await fetch(`${BASE_URL}/salvar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        ChecklistBrowserStorage.removeFromOfflineQueue(item.id);
        syncedCount++;
        console.log(`[ChecklistSync] Auditoria offline no setor "${item.setor}" sincronizada com sucesso.`);
      } else {
        console.warn(`[ChecklistSync] Resposta ao sincronizar item offline:`, data.error);
        if (data.error && data.error.includes('encerrado')) {
          break;
        }
      }
    } catch (err) {
      console.warn(`[ChecklistSync] Falha temporária na sincronização:`, err);
      break;
    }
  }

  isSyncingOfflineQueue = false;
  ChecklistBrowserStorage.updateOfflineQueueBadge();

  if (syncedCount > 0) {
    if (typeof AudioEngine !== 'undefined') AudioEngine.playSuccessChime();
    toastSuccess(`${syncedCount} auditoria(s) do cache local sincronizada(s) com sucesso com o servidor!`);
    setTimeout(() => {
      window.location.reload();
    }, 1600);
  }
}

window.syncOfflineQueueManually = function() {
  if (!navigator.onLine) {
    showAlert('Você ainda está sem conexão com a internet. Todos os dados permanecem 100% seguros no cache deste dispositivo.', false);
    return;
  }
  toastSuccess('Sincronizando auditorias em cache com o servidor...');
  syncOfflineQueue();
};

// ── Monitoramento Contínuo de Conexão com a Internet ────────────────────────
function updateNetworkStatusUI(isOnline) {
  const badge = document.getElementById('networkStatusBadge');
  const text = document.getElementById('networkStatusText');
  const offlineAlert = document.getElementById('networkOfflineAlert');

  if (badge) {
    badge.className = isOnline ? 'chk-network-pill online' : 'chk-network-pill offline';
  }
  if (text) {
    text.textContent = isOnline ? 'Online' : 'Offline (Cache Ativo)';
  }
  if (offlineAlert) {
    offlineAlert.style.display = isOnline ? 'none' : 'flex';
  }

  if (isOnline) {
    setAutoSaveStatus('saved', 'Conectado · Sincronização automática ativa');
  } else {
    setAutoSaveStatus('saved', 'Modo Offline · 100% Salvo no Cache do Navegador');
  }
}

function setupConnectivityMonitoring() {
  updateNetworkStatusUI(navigator.onLine);
  ChecklistBrowserStorage.updateOfflineQueueBadge();

  window.addEventListener('online', () => {
    console.log('[Checklist] Conexão detectada (Online)');
    updateNetworkStatusUI(true);
    toastSuccess('Conexão com a internet restabelecida! Sincronizando dados...');
    syncOfflineQueue();
  });

  window.addEventListener('offline', () => {
    console.log('[Checklist] Queda de internet detectada (Offline)');
    updateNetworkStatusUI(false);
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'warning',
        title: 'Queda de conexão detectada! Modo Offline ativo. Todas as respostas continuam sendo salvas no cache do seu aparelho.',
        showConfirmButton: false,
        timer: 5000,
        timerProgressBar: true
      });
    }
  });

  // Checagem periódica a cada 25 segundos
  setInterval(() => {
    if (navigator.onLine) {
      syncOfflineQueue();
    }
  }, 25000);
}

// ── Gestão de Auto-Save Instantâneo & Rascunho Local Seguro ─────────────────
let autoSaveDebounceTimer = null;
let lastAutoSaveTime = null;
let isSavingServerDraft = false;

function setAutoSaveStatus(state, msg) {
  // state: 'saving' | 'saved' | 'error' | 'restored'
  const badges = document.querySelectorAll('.chk-autosave-badge');
  badges.forEach(badge => {
    badge.className = `chk-autosave-badge ${state}`;
    const icon = badge.querySelector('i');
    const text = badge.querySelector('.chk-autosave-text');
    if (!text) return;

    if (state === 'saving') {
      if (icon) icon.className = 'fas fa-spinner fa-spin';
      text.textContent = msg || 'Salvando automaticamente na memória...';
    } else if (state === 'saved') {
      if (icon) icon.className = 'fas fa-circle-check';
      text.textContent = msg || (lastAutoSaveTime ? `Salvo automaticamente (${lastAutoSaveTime})` : 'Salvo na memória');
    } else if (state === 'error') {
      if (icon) icon.className = 'fas fa-shield-halved';
      text.textContent = msg || 'Protegido na memória local';
    } else if (state === 'restored') {
      if (icon) icon.className = 'fas fa-rotate-left';
      text.textContent = msg || 'Rascunho recuperado da memória';
    }
  });
}

function getDraftStorageKey() {
  return ChecklistBrowserStorage.getDraftKey();
}

function saveLocalDraft() {
  try {
    const setor = document.getElementById('setorSelect')?.value || '';
    const appEl = document.getElementById('checklistApp');
    const user = appEl?.getAttribute('data-user') || '';
    const dupla = appEl?.getAttribute('data-dupla') || '';

    const draft = {
      savedAt: new Date().toISOString(),
      user,
      dupla,
      setor,
      horaInicioStr: window.horaInicioStr,
      checklistStartTime: window.checklistStartTime ? window.checklistStartTime.toISOString() : null,
      paciente: {
        prontuario: document.getElementById('pacienteProntuario')?.value || '',
        nome: document.getElementById('pacienteNome')?.value || '',
        nascimento: document.getElementById('pacienteNascimento')?.value || '',
        leito: document.getElementById('pacienteLeito')?.value || '',
        observacoes: document.getElementById('observacoesGerais')?.value || ''
      },
      respostas: checklistState.respostas
    };

    ChecklistBrowserStorage.saveDraft(draft);
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    lastAutoSaveTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    setAutoSaveStatus('saved', `Salvo automaticamente (${lastAutoSaveTime})`);
  } catch (e) {
    console.warn('Erro ao salvar rascunho local:', e);
  }
}

function clearLocalDraft() {
  ChecklistBrowserStorage.clearDraft();
}

function triggerImmediateAutoSave() {
  // 1. Salva imediatamente na memória do navegador (instantâneo e síncrono)
  saveLocalDraft();

  // 2. Feedback visual imediato nos badges
  setAutoSaveStatus('saving', 'Salvando na memória...');

  // 3. Debounce para sincronização com o servidor (500ms)
  if (autoSaveDebounceTimer) clearTimeout(autoSaveDebounceTimer);
  autoSaveDebounceTimer = setTimeout(async () => {
    await performServerDraftSave();
  }, 500);
}

async function performServerDraftSave() {
  if (isSavingServerDraft || isSubmittingChecklist) return;
  isSavingServerDraft = true;

  const abortCtrl = new AbortController();
  const tId = setTimeout(() => abortCtrl.abort(), 8000);

  try {
    const appEl = document.getElementById('checklistApp');
    const currentUser = appEl?.getAttribute('data-user') || '';
    const currentDupla = appEl?.getAttribute('data-dupla') || '';
    const setor = document.getElementById('setorSelect')?.value || '';

    const payload = {
      currentUser,
      currentDupla,
      setor,
      respostas: checklistState.respostas,
      paciente: {
        prontuario: document.getElementById('pacienteProntuario')?.value || '',
        nome: document.getElementById('pacienteNome')?.value || '',
        nascimento: document.getElementById('pacienteNascimento')?.value || '',
        leito: document.getElementById('pacienteLeito')?.value || '',
        observacoes: document.getElementById('observacoesGerais')?.value || ''
      }
    };

    const res = await fetch(`${BASE_URL}/api/session/save-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: abortCtrl.signal
    });
    clearTimeout(tId);

    if (res.ok) {
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      lastAutoSaveTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      setAutoSaveStatus('saved', `Salvo às ${lastAutoSaveTime}`);
    } else {
      setAutoSaveStatus('saved', 'Salvo na memória local');
    }
  } catch (err) {
    clearTimeout(tId);
    setAutoSaveStatus('saved', 'Salvo na memória local');
  } finally {
    isSavingServerDraft = false;
  }
}

async function restoreLocalDraft() {
  try {
    let draft = ChecklistBrowserStorage.loadDraft();

    // Se a memória local estiver vazia ou sem respostas, busca o rascunho do servidor
    if (!draft || !draft.respostas || Object.keys(draft.respostas).length === 0) {
      try {
        const sRes = await fetch(`${BASE_URL}/api/session/draft`);
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData.success && sData.draft && sData.draft.respostas) {
            draft = sData.draft;
          }
        }
      } catch (errServer) {
        console.warn('Não foi possível verificar rascunho remoto:', errServer);
      }
    }

    if (!draft || !draft.respostas) return;

    let restoredCount = 0;
    Object.entries(draft.respostas).forEach(([qId, item]) => {
      const val = typeof item === 'object' ? item?.valor : item;
      const plan = typeof item === 'object' ? item?.plano_acao : '';
      if (val) {
        const card = document.getElementById('card-' + qId);
        if (card) {
          const btn = card.querySelector(`.chk-choice-btn[data-val="${val}"]`);
          if (btn) {
            setQuestionChoice(qId, val, btn, false, false);
            restoredCount++;
          }
          if (val === 'Não Conforme' && plan) {
            const ta = card.querySelector('.action-plan-container textarea');
            if (ta) ta.value = plan;
            if (checklistState.respostas[qId]) {
              checklistState.respostas[qId].plano_acao = plan;
            }
          }
        }
      }
    });

    if (draft.setor) {
      const sel = document.getElementById('setorSelect');
      if (sel && (!sel.value || sel.value === '')) {
        sel.value = draft.setor;
        sel.dispatchEvent(new Event('change'));
      }
    }

    if (draft.paciente) {
      const p = draft.paciente;
      if (p.prontuario && document.getElementById('pacienteProntuario')) document.getElementById('pacienteProntuario').value = p.prontuario;
      if (p.nome && document.getElementById('pacienteNome')) document.getElementById('pacienteNome').value = p.nome;
      if (p.nascimento && document.getElementById('pacienteNascimento')) document.getElementById('pacienteNascimento').value = p.nascimento;
      if (p.leito && document.getElementById('pacienteLeito')) document.getElementById('pacienteLeito').value = p.leito;
      if (p.observacoes && document.getElementById('observacoesGerais')) document.getElementById('observacoesGerais').value = p.observacoes;
    }

    if (draft.horaInicioStr) {
      window.horaInicioStr = draft.horaInicioStr;
      const dispIni = document.getElementById('displayHoraInicio');
      if (dispIni) dispIni.textContent = window.horaInicioStr;
    }
    if (draft.checklistStartTime) {
      window.checklistStartTime = new Date(draft.checklistStartTime);
    }

    // Atualiza o card de Retomada de Rascunho se presente na tela
    const resumeCard = document.getElementById('draftResumeActionCard');
    if (resumeCard) {
      if (restoredCount > 0 || draft.setor) {
        resumeCard.style.display = 'block';
        const sEl = document.getElementById('draftResumeSetor');
        if (sEl) sEl.textContent = draft.setor || 'Não especificado';
        const cEl = document.getElementById('draftResumeCount');
        if (cEl) cEl.textContent = restoredCount;
      } else {
        resumeCard.style.display = 'none';
      }
    }

    if (restoredCount > 0) {
      const banner = document.getElementById('draftRestoredBanner');
      const text = document.getElementById('draftRestoredText');
      if (banner && text) {
        text.innerHTML = `<strong>Produção recuperada automaticamente da memória do navegador!</strong> Foram restauradas ${restoredCount} respostas e os dados preenchidos anteriormente neste aparelho.`;
        banner.style.display = 'flex';
      }
      updateLiveMetrics();
      setAutoSaveStatus('restored', 'Rascunho recuperado da memória');
    }
  } catch (e) {
    console.warn('Erro ao restaurar rascunho:', e);
  }
}

// ── Gestão de Auditoria Pendente de Envio (Salva na Memória Antes do Envio) ──
function renderPendingSubmissionBanner() {
  const pending = ChecklistBrowserStorage.getPendingSubmission();
  const banner = document.getElementById('pendingSubmissionBanner');
  if (!banner) return;

  if (pending && pending.payload) {
    const s = pending.setor || pending.payload.setor || 'Setor não informado';
    const pNome = pending.payload.paciente_nome || pending.payload.paciente_prontuario || 'Paciente não informado';
    const tAnswers = pending.totalRespostas || Object.keys(pending.payload.respostas || {}).length;
    const timeStr = pending.savedAt ? new Date(pending.savedAt).toLocaleTimeString('pt-BR') : '';

    banner.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; width:100%;">
        <div style="display:flex; align-items:center; gap:14px;">
          <div style="width:48px; height:48px; border-radius:12px; background:#d97706; color:#fff; display:flex; align-items:center; justify-content:center; font-size:1.4rem; flex-shrink:0; box-shadow:0 3px 10px rgba(217,119,6,0.3);">
            <i class="fas fa-floppy-disk"></i>
          </div>
          <div>
            <span style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:#b45309; letter-spacing:0.5px;">Auditoria Salva com Segurança na Memória do Navegador</span>
            <h4 style="margin:2px 0 3px 0; font-size:1.08rem; font-weight:900; color:#78350f;">
              Auditoria pendente no setor <span style="color:#b45309;">${s}</span> (${tAnswers} itens · Salva às ${timeStr})
            </h4>
            <div style="font-size:0.84rem; color:#92400e; font-weight:600;">
              Paciente: <strong>${pNome}</strong>. Esta auditoria está 100% gravada neste aparelho pronta para envio ao sistema.
            </div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <button type="button" onclick="window.reenviarAuditoriaPendente()" style="background:linear-gradient(135deg, #15803d, #16a34a); color:white; border:none; padding:10px 20px; border-radius:10px; font-weight:800; font-size:0.9rem; cursor:pointer; display:inline-flex; align-items:center; gap:8px; box-shadow:0 2px 8px rgba(21,128,61,0.3);">
            <i class="fas fa-paper-plane"></i> Enviar Agora ao Sistema
          </button>
          <button type="button" onclick="window.restaurarAuditoriaPendenteParaEdicao()" style="background:#ffffff; color:#0369a1; border:1.5px solid #7dd3fc; padding:9px 14px; border-radius:10px; font-weight:700; font-size:0.85rem; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
            <i class="fas fa-pen-to-square"></i> Revisar na Tela
          </button>
          <button type="button" onclick="window.descartarAuditoriaPendente()" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:9px 12px; border-radius:10px; font-weight:700; font-size:0.85rem; cursor:pointer;" title="Descartar esta auditoria da memória">
            <i class="fas fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
    banner.style.display = 'block';
  } else {
    banner.style.display = 'none';
  }
}

window.reenviarAuditoriaPendente = function() {
  const pending = ChecklistBrowserStorage.getPendingSubmission();
  if (!pending || !pending.payload) {
    showAlert('Nenhuma auditoria pendente encontrada na memória do navegador.');
    return;
  }
  submitChecklist(true, pending.payload);
};

window.restaurarAuditoriaPendenteParaEdicao = function() {
  const pending = ChecklistBrowserStorage.getPendingSubmission();
  if (!pending || !pending.payload) return;
  const p = pending.payload;

  if (p.setor) {
    const sel = document.getElementById('setorSelect');
    if (sel) {
      sel.value = p.setor;
      sel.dispatchEvent(new Event('change'));
    }
  }

  if (document.getElementById('pacienteProntuario')) document.getElementById('pacienteProntuario').value = p.paciente_prontuario || '';
  if (document.getElementById('pacienteNome')) document.getElementById('pacienteNome').value = p.paciente_nome || '';
  if (document.getElementById('pacienteNascimento')) document.getElementById('pacienteNascimento').value = p.paciente_nascimento || '';
  if (document.getElementById('pacienteLeito')) document.getElementById('pacienteLeito').value = p.paciente_leito || '';
  if (document.getElementById('observacoesGerais')) document.getElementById('observacoesGerais').value = p.observacoes_gerais || '';

  if (p.respostas) {
    Object.entries(p.respostas).forEach(([qId, item]) => {
      const val = typeof item === 'object' ? item?.valor : item;
      const plan = typeof item === 'object' ? item?.plano_acao : '';
      const card = document.getElementById('card-' + qId);
      if (card && val) {
        const btn = card.querySelector(`.chk-choice-btn[data-val="${val}"]`);
        if (btn) setQuestionChoice(qId, val, btn, false, false);
        if (val === 'Não Conforme' && plan) {
          const ta = card.querySelector('.action-plan-container textarea');
          if (ta) ta.value = plan;
          if (checklistState.respostas[qId]) checklistState.respostas[qId].plano_acao = plan;
        }
      }
    });
  }

  updateLiveMetrics();
  toastSuccess('Dados restaurados na tela para revisão!');
  const fSec = document.getElementById('chkAuditFormSection');
  if (fSec) fSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.descartarAuditoriaPendente = function() {
  if (confirm('Tem certeza que deseja descartar permanentemente a auditoria salva na memória deste navegador?')) {
    ChecklistBrowserStorage.clearPendingSubmission();
    renderPendingSubmissionBanner();
    toastSuccess('Auditoria pendente descartada da memória local.');
  }
};

window.salvarRascunhoManualmente = function() {
  saveLocalDraft();
  toastSuccess('Auditoria e dados atuais salvos na memória do navegador!');
};

// Ação: Focar na Próxima Auditoria
function focusNextAudit() {
  const sel = document.getElementById('setorSelect');
  if (sel) {
    sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => sel.focus(), 400);
  }
}

// Ação: Continuar Auditoria do Rascunho
function resumeDraftAudit() {
  const pNome = document.getElementById('pacienteNome')?.value;
  const pPront = document.getElementById('pacienteProntuario')?.value;
  const accContent = document.getElementById('patientAccordionContent');
  if ((pNome || pPront) && accContent && accContent.style.display === 'none') {
    togglePatientAccordion();
  }

  const formSection = document.getElementById('chkAuditFormSection');
  if (formSection) {
    formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  setAutoSaveStatus('restored', 'Rascunho pronto para continuar');
}

// Ação: Descartar Rascunho
async function discardDraftAudit() {
  if (!confirm('Deseja descartar o rascunho desta auditoria em andamento e iniciar uma nova avaliação do zero?')) {
    return;
  }

  clearLocalDraft();

  try {
    await fetch(`${BASE_URL}/api/session/discard-draft`, { method: 'POST' });
  } catch (e) {}

  window.location.href = BASE_URL;
}

// Visualizar Auditoria Concluída da Dupla em Modal
async function viewCompletedAudit(auditId) {
  const modal = document.getElementById('viewDuplaAuditModal');
  const body = document.getElementById('viewDuplaAuditBody');
  if (!modal || !body) return;

  body.innerHTML = '<div style="text-align:center; padding:3rem;"><i class="fas fa-spinner fa-spin fa-2x" style="color:var(--primary);"></i><p style="margin-top:10px;">Carregando respostas da auditoria...</p></div>';
  modal.style.display = 'flex';

  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/` + auditId);
    if (!res.ok) throw new Error('Não foi possível carregar a auditoria.');
    const data = await res.json();
    const audit = data.auditoria || data;
    const hIni = audit.hora_inicio || audit.horarios_dupla?.inicio || audit.hora;
    const hFim = audit.hora_fim || audit.horarios_dupla?.fim || audit.hora;

    let html = `
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; margin-bottom:1.25rem; display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:10px; font-size:0.85rem;">
        <div><span style="color:#64748b; font-size:0.75rem; display:block;">Setor</span><strong style="color:#0f172a;">${audit.setor}</strong></div>
        <div><span style="color:#64748b; font-size:0.75rem; display:block;">Data e Horário</span><strong style="color:#0f172a;">${audit.data_formatada || audit.data} (${hIni}${hFim && hFim !== hIni ? ' às ' + hFim : ''})</strong></div>
        <div><span style="color:#64748b; font-size:0.75rem; display:block;">Avaliador</span><strong style="color:#0f172a;">${audit.auditor_avaliador_nome || audit.auditor1_nome}</strong></div>
        <div><span style="color:#64748b; font-size:0.75rem; display:block;">Paciente</span><strong style="color:#0f172a;">${audit.paciente?.nome || audit.paciente?.prontuario || 'Não informado'}</strong></div>
        <div><span style="color:#64748b; font-size:0.75rem; display:block;">Conformidade</span><strong style="color:var(--primary); font-size:1.15rem;">${audit.estatisticas?.taxaGeral || 0}%</strong></div>
      </div>
    `;

    if (audit.observacoes_gerais) {
      html += `
        <div style="background:#fffbeb; border:1px solid #fef3c7; border-radius:10px; padding:10px 12px; margin-bottom:1rem; font-size:0.85rem;">
          <strong style="color:#b45309;"><i class="fas fa-comment-dots"></i> Observações:</strong> ${audit.observacoes_gerais}
        </div>
      `;
    }

    const metasMap = {};
    if (audit.respostas) {
      Object.values(audit.respostas).forEach(r => {
        if (!metasMap[r.metaId]) metasMap[r.metaId] = { codigo: r.metaCodigo, items: [] };
        metasMap[r.metaId].items.push(r);
      });
    }

    Object.keys(metasMap).forEach(mId => {
      const metaObj = metasMap[mId];
      const pMeta = (audit.porMeta && audit.porMeta[mId]) || {};
      const tx = pMeta.taxa_conformidade != null ? pMeta.taxa_conformidade : 100.0;
      let badgeBg = '#dcfce7'; let badgeCol = '#15803d';
      if (tx < 75) { badgeBg = '#fee2e2'; badgeCol = '#b91c1c'; }
      else if (tx < 90) { badgeBg = '#fef3c7'; badgeCol = '#b45309'; }

      html += `
        <div style="margin-bottom:12px; border:1px solid #e2e8f0; border-radius:10px; overflow:hidden;">
          <div style="background:#f1f5f9; padding:8px 12px; display:flex; justify-content:space-between; align-items:center; font-weight:800; font-size:0.85rem;">
            <span>${metaObj.codigo}: ${pMeta.titulo || ''}</span>
            <span style="background:${badgeBg}; color:${badgeCol}; padding:2px 8px; border-radius:6px; font-size:0.78rem;">${tx}% Conforme</span>
          </div>
          <div style="padding:10px; font-size:0.82rem; display:flex; flex-direction:column; gap:6px;">
      `;

      metaObj.items.forEach(q => {
        let respLabel = '<span style="color:#15803d; font-weight:800;"><i class="fas fa-check"></i> Conforme</span>';
        if (q.valor === 'Não Conforme') {
          respLabel = '<span style="color:#b91c1c; font-weight:800;"><i class="fas fa-xmark"></i> Não Conforme</span>';
        } else if (q.valor === 'Não se Aplica') {
          respLabel = '<span style="color:#64748b;"><i class="fas fa-minus"></i> N/A</span>';
        }

        html += `
          <div style="display:flex; flex-direction:column; gap:4px; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
              <div style="flex:1;"><strong>${q.numero}.</strong> ${q.texto}</div>
              <div>${respLabel}</div>
            </div>
            ${q.plano_acao ? `<div style="margin-top:6px; background:#fff1f2; border-left:3px solid #e11d48; padding:8px 12px; font-size:0.8rem; color:#881337; border-radius:0 6px 6px 0;"><strong>Plano de Ação:</strong> ${q.plano_acao}</div>` : ''}
          </div>
        `;
      });

      html += `</div></div>`;
    });

    body.innerHTML = html;
  } catch (err) {
    body.innerHTML = `<div class="alert alert-danger" style="color:#b91c1c; background:#fee2e2; padding:12px; border-radius:8px;">${err.message}</div>`;
  }
}

function closeDuplaAuditModal() {
  const modal = document.getElementById('viewDuplaAuditModal');
  if (modal) modal.style.display = 'none';
}

async function syncBackgroundDraft() {
  await performServerDraftSave();
}


// Initialize State & Live Time Tracking
document.addEventListener('DOMContentLoaded', () => {
  const cards = document.querySelectorAll('.chk-question-card');
  checklistState.totalQuestions = cards.length;

  cards.forEach(card => {
    const qId = card.getAttribute('data-qid');
    const defaultVal = card.getAttribute('data-default');
    if (defaultVal) {
      checklistState.respostas[qId] = {
        valor: defaultVal
      };
    }
  });

  // Timestamp de início da auditoria
  window.checklistStartTime = new Date();
  const pad = n => String(n).padStart(2, '0');
  window.horaInicioStr = `${pad(window.checklistStartTime.getHours())}:${pad(window.checklistStartTime.getMinutes())}`;

  const dispIni = document.getElementById('displayHoraInicio');
  if (dispIni && !dispIni.textContent) dispIni.textContent = window.horaInicioStr;

  updateLiveMetrics();
  initSectorValidation();

  // 0. Configura monitoramento de rede e resiliência offline contra quedas
  setupConnectivityMonitoring();
  if (navigator.onLine) {
    syncOfflineQueue();
  }

  // 1. Verifica se há auditoria salva na memória do navegador aguardando envio
  renderPendingSubmissionBanner();

  // 2. Restaura rascunho salvo no dispositivo (se houver)
  restoreLocalDraft();

  // Monitora campos de paciente e setor para auto-salvamento imediato
  ['pacienteProntuario', 'pacienteNome', 'pacienteNascimento', 'pacienteLeito', 'observacoesGerais'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', triggerImmediateAutoSave);
      el.addEventListener('change', triggerImmediateAutoSave);
    }
  });

  const selSetor = document.getElementById('setorSelect');
  if (selSetor) {
    selSetor.addEventListener('change', triggerImmediateAutoSave);
  }

  // ── SALVAMENTO AUTOMÁTICO UNIVERSAL EM CELULAR E COMPUTADOR ──────────────
  // 1. Delegação em nível de documento para capturar qualquer digitação ou alteração
  //    em inputs, selects, textareas e planos de ação em tempo real
  document.addEventListener('input', (e) => {
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) {
      triggerImmediateAutoSave();
    }
  }, true);

  document.addEventListener('change', (e) => {
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) {
      triggerImmediateAutoSave();
    }
  }, true);

  // Ao fechar teclado virtual no celular ou sair do campo no computador
  document.addEventListener('blur', (e) => {
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) {
      saveLocalDraft();
    }
  }, true);

  // 2. Eventos de Ciclo de Vida: Celulares (Android / iOS / Safari) e Computadores
  // Salva imediatamente na memória do navegador se o usuário minimizar a janela,
  // bloquear a tela do celular, mudar de aba ou abrir outro aplicativo (WhatsApp, Prontuário).
  document.addEventListener('visibilitychange', () => {
    saveLocalDraft();
  });

  window.addEventListener('pagehide', () => {
    saveLocalDraft();
  });

  window.addEventListener('beforeunload', () => {
    saveLocalDraft();
  });

  window.addEventListener('blur', () => {
    saveLocalDraft();
  });

  // Page Lifecycle API para navegadores mobile modernos
  if ('onfreeze' in document) {
    document.addEventListener('freeze', () => {
      saveLocalDraft();
    });
  }

  // Atualiza duração a cada 10 segundos
  function updateDurationTick() {
    if (!window.checklistStartTime) return;
    const mins = Math.max(0, Math.floor((new Date() - window.checklistStartTime) / 60000));
    const dDur = document.getElementById('displayDuracao');
    if (dDur) dDur.textContent = `${mins} min`;
  }
  setInterval(updateDurationTick, 10000);

  // Inicia sincronização contínua da dupla
  syncPairSession();
  sessionState.syncTimer = setInterval(syncPairSession, 3000);

  // Ticker de Alta Segurança: salva na memória do navegador a cada 5 segundos
  setInterval(() => {
    saveLocalDraft();
  }, 5000);

  // Sincronização periódica com o servidor a cada 20 segundos
  setInterval(() => {
    syncBackgroundDraft();
  }, 20000);
});

// Toggle da caixa de preenchimento presencial conjunto
window.onTipoAuditoriaChange = function() {
  const tipoSel = document.getElementById('tipoAuditoriaSelect');
  const presencialBox = document.getElementById('presencialConjuntoBox');
  if (!tipoSel) return;
  if (presencialBox) {
    presencialBox.style.display = (tipoSel.value === 'conjunto') ? 'block' : 'none';
  }
};

// ── Sincronização em Tempo Real da Dupla de Auditores ──────────────────────
let isSyncingPair = false;
async function syncPairSession() {
  if (isSyncingPair || isSubmittingChecklist) return;
  if (document.hidden) return; // Não sobrecarrega rede em abas em segundo plano

  isSyncingPair = true;
  const abortCtrl = new AbortController();
  const tId = setTimeout(() => abortCtrl.abort(), 6000);

  try {
    const res = await fetch(`${BASE_URL}/api/session/status`, { signal: abortCtrl.signal });
    clearTimeout(tId);
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success) return;

    sessionState.status = data.status;
    sessionState.partnerOnline = data.partner?.online;
    sessionState.partnerCompleted = data.partner?.completed;
    sessionState.partnerName = data.partner?.name || '';
    sessionState.auditId = data.auditId;

    renderPairSyncUI(data);

    // Se está aguardando o parceiro e a auditoria foi finalizada
    if (sessionState.waitingForPartner && data.status === 'finalizada') {
      const waitStatus = document.getElementById('waitingPartnerStatusText');
      if (waitStatus) {
        waitStatus.className = 'waiting-col-status done';
        waitStatus.innerHTML = '<i class="fas fa-circle-check"></i> Concluído! Finalizando...';
      }
      AudioEngine.playSuccessChime();
      setTimeout(() => {
        const select = document.getElementById('setorSelect');
        const sName = select ? select.value : '';
        window.location.href = `${BASE_URL}?registrado=1&setor=` + encodeURIComponent(sName);
      }, 1200);
    }
  } catch (err) {
    clearTimeout(tId);
  } finally {
    isSyncingPair = false;
  }
}

function renderPairSyncUI(data) {
  const dot = document.getElementById('pairLiveDot');
  const badge = document.getElementById('pairSyncBadge');
  const badgeText = document.getElementById('pairSyncBadgeText');
  const partnerAlert = document.getElementById('partnerFinishedAlert');

  // Atualiza progresso da dupla se retornado pela API
  if (data.progress) {
    const pText = document.getElementById('progressText');
    if (pText) pText.textContent = `${data.progress.totalDupla} de 8 Auditorias`;
    const bar = document.getElementById('progressBarFill');
    if (bar) bar.style.width = `${Math.min(100, Math.round((data.progress.totalDupla / 8) * 100))}%`;

    const myBadge = document.getElementById('cardMyCountBadge');
    if (myBadge) myBadge.textContent = `${data.progress.myCount}/4`;

    const partnerBadge = document.getElementById('cardPartnerCountBadge');
    if (partnerBadge) partnerBadge.textContent = `${data.progress.partnerCount}/4`;
  }

  const partnerIsOnline = data.partner?.online;
  if (partnerIsOnline) {
    if (dot) dot.className = 'chk-pair-live-dot pulse-online';
    if (badge) badge.className = 'chk-pair-sync-badge badge-online';
    if (badgeText) badgeText.textContent = `${data.partner.name} (Online)`;
  } else {
    if (dot) dot.className = 'chk-pair-live-dot pulse-waiting';
    if (badge) badge.className = 'chk-pair-sync-badge badge-waiting';
    if (badgeText) badgeText.textContent = `${data.partner.name || 'Dupla'}`;
  }

  // Atualiza setores atribuídos à dupla caso o admin tenha alterado na tela de admin
  if (data.duplaConfig) {
    const listEl = document.getElementById('chkDuplaSetoresEscala');
    if (listEl) {
      if (Array.isArray(data.duplaConfig.setores) && data.duplaConfig.setores.length > 0) {
        listEl.innerHTML = `<strong style="color: #fef08a;">${data.duplaConfig.setores.join(' • ')}</strong>`;
      } else {
        listEl.innerHTML = `<span style="color: #e2e8f0;">Todos os setores hospitalares autorizados</span>`;
      }
    }
    const subEl = document.getElementById('chkDuplaSetoresEscalaSub');
    if (subEl) {
      if (Array.isArray(data.duplaConfig.setores) && data.duplaConfig.setores.length > 0) {
        subEl.style.display = 'block';
        subEl.innerHTML = `<i class="fas fa-calendar-check"></i> Escala vinculada pelo administrador: ${data.duplaConfig.setores.join(' • ')}`;
      } else {
        subEl.style.display = 'none';
      }
    }
  }

  // Atualiza as opções do select de setores caso os setores disponíveis tenham mudado
  if (Array.isArray(data.availableSectors) && data.availableSectors.length > 0) {
    const select = document.getElementById('setorSelect');
    if (select) {
      const currentVal = select.value;
      const currentOptions = Array.from(select.options).slice(1).map(o => o.value);
      const isSame = currentOptions.length === data.availableSectors.length &&
                     data.availableSectors.every((s, i) => s === currentOptions[i]);

      if (!isSame) {
        const placeholder = select.options[0]?.text || '-- Selecione o setor para auditar --';
        let html = `<option value="">${placeholder}</option>`;
        data.availableSectors.forEach(sec => {
          html += `<option value="${sec}">${sec}</option>`;
        });
        select.innerHTML = html;
        if (currentVal && data.availableSectors.includes(currentVal)) {
          select.value = currentVal;
        }
      }
    }
  }
}

// Clicar para Iniciar Auditoria
async function marcarProntoParaIniciar() {
  const select = document.getElementById('setorSelect');
  if (!select || !select.value) {
    showAlert(`Por favor, selecione primeiro o Setor Auditado antes de iniciar a auditoria.`);
    if (select) select.focus();
    return;
  }

  const selectedOpt = select.options[select.selectedIndex];
  if (selectedOpt && selectedOpt.getAttribute('data-bloqueado') === 'true') {
    showAlert(selectedOpt.getAttribute('data-detalhe') || `Você já realizou o limite máximo de 2 auditorias no setor "${select.value}". Por favor, selecione outro setor.`);
    return;
  }

  const btn = document.getElementById('btnReadyToStart');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Confirmando início...';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/session/ready`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setor: select.value })
    });
    const data = await res.json();
    if (data.success) {
      AudioEngine.playTone(587.33, 'sine', 0.15, 0.15);
      syncPairSession();
    }
  } catch (err) {
    alert('Erro ao confirmar início: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-play"></i> Iniciar Auditoria em Dupla';
    }
  }
}

// Switch Tab
function switchMetaTab(metaId, btn) {
  document.querySelectorAll('.chk-tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) {
    btn.classList.add('active');
    try {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } catch (e) {}
  }

  const targetSec = document.getElementById('sec-' + metaId);
  if (targetSec) {
    const headerOffset = 130;
    const elementPosition = targetSec.getBoundingClientRect().top;
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: offsetPosition,
      behavior: 'smooth'
    });

    targetSec.classList.add('chk-meta-highlight');
    setTimeout(() => {
      targetSec.classList.remove('chk-meta-highlight');
    }, 1200);
  }
}

// Select Question Option
function setQuestionChoice(qId, val, btn, playToneAudio = true, triggerAutoSave = true) {
  const card = document.getElementById('card-' + qId);
  if (!card) return;

  const btnGroup = card.querySelector('.chk-choice-group');
  btnGroup.querySelectorAll('.chk-choice-btn').forEach(b => {
    b.classList.remove('selected-conforme', 'selected-nao-conforme', 'selected-nao-aplica');
  });

  if (val === 'Conforme') {
    if (btn) btn.classList.add('selected-conforme');
    card.classList.remove('status-nao-conforme');
    card.classList.add('status-conforme');
    const actionDiv = card.querySelector('.action-plan-container');
    if (actionDiv) actionDiv.style.display = 'none';
    if (playToneAudio) AudioEngine.playTone(600, 'sine', 0.08, 0.06);
  } else if (val === 'Não Conforme') {
    if (btn) btn.classList.add('selected-nao-conforme');
    card.classList.remove('status-conforme');
    card.classList.add('status-nao-conforme');
    if (playToneAudio) AudioEngine.playTone(320, 'square', 0.1, 0.07);
    
    // Injetar plano de ação seguro sem quebrar se chk-question-body não existir
    let actionDiv = card.querySelector('.action-plan-container');
    if (!actionDiv) {
      actionDiv = document.createElement('div');
      actionDiv.className = 'action-plan-container';
      actionDiv.innerHTML = '<textarea placeholder="Obrigatório: Descreva a ação imediata tomada ou justificativa..." style="margin-top:10px; width:100%; border:1.5px solid #ef4444; border-left:4px solid #dc2626; background:#fef2f2; border-radius:8px; padding:10px 12px; font-size:0.85rem; font-family:inherit; resize:vertical; min-height:60px;" oninput="window.saveActionPlan(\'' + qId + '\', this.value)"></textarea>';
      const targetContainer = card.querySelector('.chk-question-body') || card;
      targetContainer.appendChild(actionDiv);
    }
    const currentPlan = checklistState.respostas[qId]?.plano_acao || '';
    const ta = actionDiv.querySelector('textarea');
    if (ta && currentPlan && !ta.value) {
      ta.value = currentPlan;
    }
    actionDiv.style.display = 'block';
  } else {
    const actionDiv = card.querySelector('.action-plan-container');
    if (actionDiv) actionDiv.style.display = 'none';
    if (btn) btn.classList.add('selected-nao-aplica');
    card.classList.remove('status-conforme', 'status-nao-conforme');
    if (playToneAudio) AudioEngine.playTone(440, 'sine', 0.05, 0.05);
  }

  if (!checklistState.respostas[qId]) {
    checklistState.respostas[qId] = { valor: val };
  } else {
    checklistState.respostas[qId].valor = val;
  }

  updateLiveMetrics();
  if (triggerAutoSave) {
    triggerImmediateAutoSave();
  } else {
    saveLocalDraft();
  }
}

// Quick Actions per Meta
function setMetaAll(metaId, val) {
  const section = document.getElementById('sec-' + metaId);
  if (!section) return;

  const cards = section.querySelectorAll('.chk-question-card');
  cards.forEach(card => {
    const qId = card.getAttribute('data-qid');
    const btn = card.querySelector(`.chk-choice-btn[data-val="${val}"]`);
    if (btn) {
      setQuestionChoice(qId, val, btn, false, false);
    }
  });
  triggerImmediateAutoSave();
}

// Recalculate and update stats
function updateLiveMetrics() {
  let countConforme = 0;
  let countNaoConforme = 0;
  let countNaoAplica = 0;

  Object.values(checklistState.respostas).forEach(r => {
    if (!r || !r.valor) return;
    if (r.valor === 'Conforme') countConforme++;
    else if (r.valor === 'Não Conforme') countNaoConforme++;
    else if (r.valor === 'Não se Aplica') countNaoAplica++;
  });

  const totalAvaliados = countConforme + countNaoConforme;
  const taxa = totalAvaliados > 0 ? ((countConforme / totalAvaliados) * 100).toFixed(1) : '0.0';

  const elConf = document.getElementById('count-conforme');
  const elNconf = document.getElementById('count-naoconforme');
  const elNa = document.getElementById('count-naoaplica');
  const elTaxa = document.getElementById('taxa-geral-val');

  if (elConf) elConf.textContent = countConforme;
  if (elNconf) elNconf.textContent = countNaoConforme;
  if (elNa) elNa.textContent = countNaoAplica;
  if (elTaxa) elTaxa.textContent = taxa + '%';

  // Update Meta badges in navigation tabs
  document.querySelectorAll('.chk-meta-section').forEach(sec => {
    const metaId = sec.getAttribute('data-meta-id');
    const metaCards = sec.querySelectorAll('.chk-question-card');
    let mConf = 0;
    let mNConf = 0;
    metaCards.forEach(c => {
      const qId = c.getAttribute('data-qid');
      const r = checklistState.respostas[qId];
      if (r && r.valor === 'Conforme') mConf++;
      if (r && r.valor === 'Não Conforme') mNConf++;
    });

    const badge = document.getElementById('tab-badge-' + metaId);
    if (badge) {
      if (mNConf > 0) {
        badge.innerHTML = `<span style="color:#ef4444;">${mNConf} NC</span> / ${mConf} C`;
      } else if (mConf > 0) {
        badge.innerHTML = `<span style="color:#22c55e;">${mConf} C</span>`;
      } else {
        badge.textContent = `${metaCards.length} itens`;
      }
    }
  });
}

// Sector Validation
function isPacienteObrigatorio(setor) {
  if (!setor) return false;
  const s = setor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Todos os 6 setores do NQSP exigem dados do paciente
  const keywords = ['pronto atendimento', 'internacao', 'cirurg', 'ambulatori', 'sadt', 'uti', 'exame'];
  return keywords.some(k => s.includes(k));
}

function updatePacienteObrigatoriedadeUI(setor) {
  const isObrigatorio = isPacienteObrigatorio(setor);
  const badge = document.getElementById('pacienteBadgeObrigatorio');
  const reqAsterisks = document.querySelectorAll('.paciente-req-star');
  const content = document.getElementById('patientAccordionContent');
  const icon = document.getElementById('patientAccordionIcon');

  if (isObrigatorio) {
    if (badge) badge.style.display = 'inline-flex';
    reqAsterisks.forEach(el => el.style.display = 'inline');
    if (content) {
      content.style.display = 'block';
      if (icon) icon.className = 'fas fa-chevron-up';
    }
  } else {
    if (badge) badge.style.display = 'none';
    reqAsterisks.forEach(el => el.style.display = 'none');
  }
}

async function checkSetorAuditoriasCount(setor) {
  const btn = document.getElementById('btnVerAuditoriasSetor');
  const countEl = document.getElementById('setorAuditoriasCount');
  if (!setor) {
    if (btn) btn.style.display = 'none';
    return;
  }
  try {
    const res = await fetch(`${BASE_URL}/api/setor-auditorias?setor=${encodeURIComponent(setor)}`);
    const data = await res.json();
    if (data.success) {
      if (countEl) countEl.textContent = data.count || 0;
      if (btn) btn.style.display = 'inline-flex';
    }
  } catch (e) {
    console.warn('Erro ao consultar auditorias do setor:', e);
  }
}

function initSectorValidation() {
  const select = document.getElementById('setorSelect');
  const alertBox = document.getElementById('setorAlertBox');
  if (!select) return;

  const onUpdateSetor = async () => {
    const selectedOpt = select.options[select.selectedIndex];
    const detalhe = selectedOpt ? selectedOpt.getAttribute('data-detalhe') : null;
    const isBloqueado = selectedOpt && selectedOpt.getAttribute('data-bloqueado') === 'true';

    if (isBloqueado) {
      alertBox.style.display = 'flex';
      alertBox.className = 'alert alert-danger';
      alertBox.innerHTML = `<i class="fas fa-ban"></i> <div><strong>Limite Atingido:</strong> ${detalhe || 'Você já realizou o limite de 2 auditorias neste setor. Por favor, selecione outro setor.'}</div>`;
      const btnFinish = document.getElementById('btnOpenModal');
      if (btnFinish) btnFinish.disabled = true;
      return;
    }

    if (detalhe) {
      alertBox.style.display = 'flex';
      alertBox.className = 'alert alert-warning';
      alertBox.innerHTML = `<i class="fas fa-circle-info"></i> <div>${detalhe}</div>`;
    } else {
      alertBox.style.display = 'none';
    }
    const btnFinish = document.getElementById('btnOpenModal');
    if (btnFinish) btnFinish.disabled = false;

    updatePacienteObrigatoriedadeUI(select.value);
    checkSetorAuditoriasCount(select.value);

    // Sincroniza escolha do setor com a sessão da dupla
    if (select.value) {
      try {
        await fetch(`${BASE_URL}/api/session/setor`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ setor: select.value })
        });
        syncPairSession();
      } catch (e) {}
    }
  };

  select.addEventListener('change', onUpdateSetor);

  // Inicializa caso o setor já venha pré-selecionado
  if (select.value) {
    onUpdateSetor();
  }
}

// Toggle Patient Accordion
function togglePatientAccordion() {
  const content = document.getElementById('patientAccordionContent');
  const icon = document.getElementById('patientAccordionIcon');
  if (!content) return;

  if (content.style.display === 'none') {
    content.style.display = 'block';
    if (icon) icon.className = 'fas fa-chevron-up';
  } else {
    content.style.display = 'none';
    if (icon) icon.className = 'fas fa-chevron-down';
  }
}

// Modal Actions
function openSubmitModal() {
  const setorSelect = document.getElementById('setorSelect');
  if (!setorSelect || !setorSelect.value) {
    showAlert(`Por favor, selecione o Setor Auditado antes de finalizar a auditoria.`);
    setorSelect.focus();
    return;
  }

  const selOpt = setorSelect.options[setorSelect.selectedIndex];
  if (selOpt && selOpt.getAttribute('data-bloqueado') === 'true') {
    showAlert(selOpt.getAttribute('data-detalhe') || `Você já realizou o limite máximo de 2 auditorias no setor "${setorSelect.value}". Por favor, selecione outro setor.`);
    return;
  }

  // Validação de obrigatoriedade dos dados do paciente para setores assistenciais/críticos
  if (isPacienteObrigatorio(setorSelect.value)) {
    const prontuario = (document.getElementById('pacienteProntuario')?.value || '').trim();
    const nome = (document.getElementById('pacienteNome')?.value || '').trim();
    const leito = (document.getElementById('pacienteLeito')?.value || '').trim();

    if (!prontuario || !nome || !leito) {
      alert(`Atenção: No setor "${setorSelect.value}", os dados do paciente (Prontuário, Nome completo e Leito/Box) são OBRIGATÓRIOS para registrar a auditoria.\n\nPor favor, preencha os dados do paciente antes de prosseguir.`);
      const content = document.getElementById('patientAccordionContent');
      const icon = document.getElementById('patientAccordionIcon');
      if (content) {
        content.style.display = 'block';
        if (icon) icon.className = 'fas fa-chevron-up';
      }
      if (!prontuario) document.getElementById('pacienteProntuario')?.focus();
      else if (!nome) document.getElementById('pacienteNome')?.focus();
      else if (!leito) document.getElementById('pacienteLeito')?.focus();
      return;
    }
  }

  // Populate Modal Stats
  let conf = 0, nconf = 0, na = 0;
  Object.values(checklistState.respostas).forEach(r => {
    if (!r || !r.valor) return;
    if (r.valor === 'Conforme') conf++;
    else if (r.valor === 'Não Conforme') nconf++;
    else if (r.valor === 'Não se Aplica') na++;
  });

  // VALIDAR PLANOS DE AÇÃO PARA NÃO CONFORMIDADES
  let missingPlan = false;
  Object.values(checklistState.respostas).forEach(r => {
    if (r.valor === 'Não Conforme' && (!r.plano_acao || r.plano_acao.trim() === '')) {
      missingPlan = true;
    }
  });

  if (missingPlan) {
    showAlert('Atenção: Você registrou itens como "Não Conforme" mas não preencheu o Plano de Ação Imediata. Por favor, detalhe a justificativa nas questões marcadas em vermelho.');
    return;
  }

  const avaliados = conf + nconf;
  if (avaliados === 0) {
    showAlert(`Atenção: Nenhuma questão foi avaliada como Conforme ou Não Conforme.\n\nPor favor, realize a avaliação dos itens pertinentes ao setor antes de finalizar a auditoria.`);
    return;
  }
  const taxa = ((conf / avaliados) * 100).toFixed(1);

  if (document.getElementById('modal-stat-setor')) {
    document.getElementById('modal-stat-setor').textContent = setorSelect.value;
  }
  if (document.getElementById('modal-stat-conf')) {
    document.getElementById('modal-stat-conf').textContent = `${conf} C`;
  }
  if (document.getElementById('modal-stat-nconf')) {
    document.getElementById('modal-stat-nconf').textContent = `${nconf} NC`;
  }
  if (document.getElementById('modal-stat-na')) {
    document.getElementById('modal-stat-na').textContent = `${na} N/A`;
  }
  if (document.getElementById('modal-stat-taxa')) {
    document.getElementById('modal-stat-taxa').textContent = `${taxa}%`;
  }

  const modEl = document.getElementById('modal-stat-modalidade');
  if (modEl) {
    modEl.textContent = '👤 Individual (2 por setor)';
  }

  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const nowStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const startStr = window.horaInicioStr || nowStr;
  const durMin = window.checklistStartTime ? Math.max(1, Math.round((now - window.checklistStartTime) / 60000)) : 1;

  const horEl = document.getElementById('modal-stat-horario');
  if (horEl) {
    horEl.textContent = `${startStr} às ${nowStr} (${durMin} min)`;
  }

  isSubmittingChecklist = false;
  const btn = document.getElementById('btnConfirmSubmit');
  if (btn) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.pointerEvents = 'auto';
    btn.innerHTML = '<i class="fas fa-check-circle"></i> Sim, Finalizar e Registrar';
  }
  const cancelBtn = document.querySelector('.chk-modal-btn-cancel');
  if (cancelBtn) {
    cancelBtn.disabled = false;
    cancelBtn.style.pointerEvents = 'auto';
  }

  const modal = document.getElementById('submitModalBackdrop');
  if (modal) modal.classList.add('show');
}

function closeSubmitModal() {
  if (isSubmittingChecklist) return;
  const modal = document.getElementById('submitModalBackdrop');
  if (modal) modal.classList.remove('show');
}

// Controle de envio único e bloqueio de duplo clique
let isSubmittingChecklist = false;

// Final Submit (Salva na memória do navegador antes de enviar ao sistema)
async function submitChecklist(isRetryFromPending = false, retryPayload = null) {
  if (isSubmittingChecklist) {
    console.warn('Submissão já em andamento, ignorando clique duplo...');
    return;
  }

  let payload = retryPayload;
  let setor = '';

  if (!payload) {
    const setorSelect = document.getElementById('setorSelect');
    setor = setorSelect ? setorSelect.value : '';
    if (!setor) {
      showAlert('Por favor, selecione o Setor Auditado antes de finalizar a auditoria.');
      if (setorSelect) setorSelect.focus();
      return;
    }

    const selOpt = setorSelect ? setorSelect.options[setorSelect.selectedIndex] : null;
    if (selOpt && selOpt.getAttribute('data-bloqueado') === 'true') {
      showAlert(selOpt.getAttribute('data-detalhe') || `Você já realizou o limite máximo de 2 auditorias no setor "${setor}". Por favor, selecione outro setor.`);
      return;
    }

    // Validação de dados do paciente
    if (isPacienteObrigatorio(setor)) {
      const prontuario = (document.getElementById('pacienteProntuario')?.value || '').trim();
      const nome = (document.getElementById('pacienteNome')?.value || '').trim();
      const leito = (document.getElementById('pacienteLeito')?.value || '').trim();

      if (!prontuario || !nome || !leito) {
        showAlert(`No setor "${setor}", os dados do paciente (Prontuário, Nome completo e Leito/Box) são OBRIGATÓRIOS para registrar a auditoria.`, true);
        const content = document.getElementById('patientAccordionContent');
        const icon = document.getElementById('patientAccordionIcon');
        if (content) {
          content.style.display = 'block';
          if (icon) icon.className = 'fas fa-chevron-up';
        }
        if (!prontuario) document.getElementById('pacienteProntuario')?.focus();
        else if (!nome) document.getElementById('pacienteNome')?.focus();
        else if (!leito) document.getElementById('pacienteLeito')?.focus();
        return;
      }
    }

    // Validação de Conforme / Não Conforme
    let conf = 0, nconf = 0;
    let missingPlan = false;
    Object.values(checklistState.respostas).forEach(r => {
      if (!r || !r.valor) return;
      if (r.valor === 'Conforme') conf++;
      else if (r.valor === 'Não Conforme') {
        nconf++;
        if (!r.plano_acao || r.plano_acao.trim() === '') {
          missingPlan = true;
        }
      }
    });

    if (missingPlan) {
      showAlert('Atenção: Você registrou itens como "Não Conforme" mas não preencheu o Plano de Ação Imediata. Por favor, detalhe a justificativa nas questões marcadas em vermelho.');
      return;
    }

    if (conf + nconf === 0) {
      showAlert('Atenção: Nenhuma questão foi avaliada como Conforme ou Não Conforme. Avalie os itens pertinentes ao setor antes de registrar.');
      return;
    }

    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const nowStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const startStr = window.horaInicioStr || nowStr;
    const durMin = window.checklistStartTime ? Math.max(1, Math.round((now - window.checklistStartTime) / 60000)) : 1;

    const paciente_prontuario = (document.getElementById('pacienteProntuario')?.value || '').trim();
    const paciente_nome = (document.getElementById('pacienteNome')?.value || '').trim();
    const paciente_nascimento = (document.getElementById('pacienteNascimento')?.value || '').trim();
    const paciente_leito = (document.getElementById('pacienteLeito')?.value || '').trim();
    const observacoes_gerais = (document.getElementById('observacoesGerais')?.value || '').trim();

    const appEl = document.getElementById('checklistApp');
    const currentUser = appEl?.getAttribute('data-user') || '';
    const currentName = appEl?.getAttribute('data-name') || '';
    const currentDupla = appEl?.getAttribute('data-dupla') || '';

    payload = {
      currentUser,
      currentName,
      currentDupla,
      setor,
      tipo_auditoria: 'individual',
      hora_inicio: startStr,
      hora_fim: nowStr,
      duracao_minutos: durMin,
      paciente_prontuario,
      paciente_nome,
      paciente_nascimento,
      paciente_leito,
      observacoes_gerais,
      respostas: checklistState.respostas,
      savedLocallyAt: new Date().toISOString()
    };
  } else {
    setor = payload.setor || '';
  }

  // ═════════════════════════════════════════════════════════════════════════
  // PROTEÇÃO OFFLINE: SE ESTIVER SEM INTERNET, GRAVA DIRETAMENTE NO CACHE
  // ═════════════════════════════════════════════════════════════════════════
  if (!navigator.onLine) {
    ChecklistBrowserStorage.addToOfflineQueue(payload);
    ChecklistBrowserStorage.clearDraft();
    closeSubmitModal();
    if (typeof AudioEngine !== 'undefined') AudioEngine.playSuccessChime();

    if (typeof Swal !== 'undefined') {
      await Swal.fire({
        icon: 'success',
        title: 'Auditoria Salva com Sucesso no Cache!',
        html: `
          <div style="text-align:left; font-size:0.95rem; color:#334155; line-height:1.5;">
            <p><strong>Nenhum dado foi perdido!</strong></p>
            <p>Sua auditoria no setor <b>${setor}</b> foi armazenada com total integridade no cache deste aparelho.</p>
            <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:12px; margin:14px 0; color:#065f46; display:flex; align-items:center; gap:10px;">
              <i class="fas fa-shield-halved" style="font-size:1.4rem; color:#10b981; flex-shrink:0;"></i>
              <span><b>Proteção Anti-Queda de Internet Ativa:</b> Você está sem sinal no momento. O sistema detectará o retorno da conexão e sincronizará automaticamente sem você precisar refazer nada!</span>
            </div>
          </div>
        `,
        confirmButtonText: '<i class="fas fa-check"></i> Concluir e Continuar',
        confirmButtonColor: '#4a0e1b'
      });
    } else {
      alert(`Auditoria no setor ${setor} salva com sucesso no cache deste dispositivo!\nEla será sincronizada automaticamente assim que a internet voltar.`);
    }

    window.location.reload();
    return;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // PASSO 1: SALVAR NA MEMÓRIA DO NAVEGADOR ANTES DO ENVIO AO SISTEMA
  // ═════════════════════════════════════════════════════════════════════════
  ChecklistBrowserStorage.savePendingSubmission(payload);
  setAutoSaveStatus('saved', 'Salvo na memória local!');

  isSubmittingChecklist = true;
  const btn = document.getElementById('btnConfirmSubmit');
  const cancelBtn = document.querySelector('.chk-modal-btn-cancel');
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '0.75';
    btn.style.pointerEvents = 'none';
    btn.innerHTML = '<i class="fas fa-floppy-disk fa-spin"></i> Salvo na memória! Enviando ao sistema...';
  }
  if (cancelBtn) {
    cancelBtn.disabled = true;
    cancelBtn.style.pointerEvents = 'none';
  }

  toastSuccess('Auditoria salva no cache do navegador! Enviando ao sistema...');

  // ═════════════════════════════════════════════════════════════════════════
  // PASSO 2: TRANSMISSÃO AO SISTEMA COM CONTROLE DE TIMEOUT ANTI-TRAVAMENTO
  // ═════════════════════════════════════════════════════════════════════════
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 20000); // 20s timeout

  try {
    const res = await fetch(`${BASE_URL}/salvar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: abortController.signal
    });
    clearTimeout(timeoutId);

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro reportado pelo servidor.');
    }

    // Sucesso: atualiza armazenamento local
    ChecklistBrowserStorage.markSubmissionSuccessful(data.auditId);
    closeSubmitModal();
    if (typeof AudioEngine !== 'undefined') AudioEngine.playSuccessChime();

    if (typeof Swal !== 'undefined') {
      await Swal.fire({
        icon: 'success',
        title: 'Auditoria Registrada com Sucesso!',
        text: data.message || `Auditoria no setor "${setor}" foi gravada com sucesso no sistema.`,
        confirmButtonText: 'Continuar',
        confirmButtonColor: '#1e8449',
        timer: 2500,
        timerProgressBar: true
      });
    }

    window.location.href = `${BASE_URL}?registrado=1&setor=` + encodeURIComponent(setor);

  } catch (err) {
    clearTimeout(timeoutId);
    isSubmittingChecklist = false;

    console.error('[Checklist] Erro na transmissão:', err);

    // Se a falha foi por queda de conexão ou timeout, enfileira automaticamente no cache offline!
    const isNetworkDrop = !navigator.onLine || err.name === 'AbortError' || (err.message && (err.message.includes('Failed to fetch') || err.message.includes('NetworkError') || err.message.includes('aborted')));
    if (isNetworkDrop) {
      ChecklistBrowserStorage.addToOfflineQueue(payload);
      ChecklistBrowserStorage.clearDraft();
      closeSubmitModal();
      if (typeof AudioEngine !== 'undefined') AudioEngine.playSuccessChime();

      if (typeof Swal !== 'undefined') {
        Swal.fire({
          icon: 'info',
          title: 'Conexão Instável — Salvo com Segurança no Cache!',
          html: `
            <div style="text-align:left; font-size:0.95rem; color:#334155; line-height:1.5;">
              <p>Houve uma interrupção na conexão de internet durante a transmissão, mas a sua auditoria do setor <strong>${setor}</strong> <strong>já está 100% gravada no cache deste aparelho</strong>.</p>
              <div style="background:#fefce8; border:1px solid #fef08a; border-radius:10px; padding:12px; margin:14px 0; color:#854d0e; display:flex; align-items:center; gap:10px;">
                <i class="fas fa-rotate fa-spin" style="font-size:1.4rem; color:#eab308; flex-shrink:0;"></i>
                <span><b>Sincronização Automática:</b> O sistema enviará os dados em segundo plano assim que a internet estabilizar.</span>
              </div>
            </div>
          `,
          confirmButtonText: 'Entendido, Concluir',
          confirmButtonColor: '#4a0e1b'
        }).then(() => {
          window.location.reload();
        });
      }
      return;
    }

    // O rascunho e a auditoria permanecem intactos na memória do navegador
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.pointerEvents = 'auto';
      btn.innerHTML = '<i class="fas fa-rotate-right"></i> Reenviar da Memória Local';
    }
    if (cancelBtn) {
      cancelBtn.disabled = false;
      cancelBtn.style.pointerEvents = 'auto';
    }

    const isTimeout = err.name === 'AbortError' || err.message?.includes('aborted');
    const msg = isTimeout 
      ? 'O sistema demorou para responder (tempo limite excedido).'
      : (err.message || 'Falha de comunicação com o servidor.');

    if (typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'warning',
        title: 'Auditoria Salva com Segurança na Memória!',
        html: `
          <div style="text-align:left; font-size:0.92rem; color:#334155; line-height:1.5;">
            <p><strong>Nenhum dado foi perdido!</strong></p>
            <p>Sua auditoria do setor <strong>${setor}</strong> foi gravada com sucesso no armazenamento local deste dispositivo antes do envio.</p>
            <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:10px 12px; margin:12px 0; color:#b91c1c; font-size:0.85rem;">
              <i class="fas fa-triangle-exclamation"></i> <strong>Instabilidade detectada:</strong> ${msg}
            </div>
            <p>Você pode tentar reenviar agora ou a qualquer momento clicando em <b>"Reenviar da Memória Local"</b>.</p>
          </div>
        `,
        confirmButtonText: '<i class="fas fa-paper-plane"></i> Tentar Reenviar Agora',
        confirmButtonColor: '#1e8449',
        showCancelButton: true,
        cancelButtonText: 'Manter Salvo e Revisar',
        cancelButtonColor: '#64748b'
      }).then((result) => {
        if (result.isConfirmed) {
          submitChecklist(true, payload);
        }
      });
    } else {
      alert(`Auditoria salva na memória do navegador!\n${msg}\n\nSeus dados estão protegidos. Clique em Reenviar da Memória Local para tentar novamente.`);
    }

    renderPendingSubmissionBanner();
  }
}

// ── Visualização de Auditorias Realizadas no Setor ────────────────────────
window.abrirAuditoriasDoSetor = async function() {
  const select = document.getElementById('setorSelect');
  const setor = select ? select.value : '';
  if (!setor) {
    showAlert(`Selecione um setor para visualizar as auditorias realizadas.`);
    return;
  }

  const modal = document.getElementById('modalAuditoriasSetorBackdrop');
  const subTitle = document.getElementById('modalSetorNomeSub');
  const body = document.getElementById('modalAuditoriasSetorBody');

  if (subTitle) subTitle.textContent = `Setor: ${setor}`;
  if (modal) modal.style.display = 'flex';
  if (body) {
    body.innerHTML = `
      <div style="text-align:center; padding:30px; color:#64748b;">
        <i class="fas fa-spinner fa-spin fa-2x"></i>
        <p style="margin-top:10px;">Carregando auditorias do setor ${setor}...</p>
      </div>
    `;
  }

  try {
    const res = await fetch(`${BASE_URL}/api/setor-auditorias?setor=${encodeURIComponent(setor)}`);
    const data = await res.json();

    if (!data.success || !data.auditorias || data.auditorias.length === 0) {
      if (body) {
        body.innerHTML = `
          <div style="text-align:center; padding:40px 20px; color:#64748b;">
            <i class="fas fa-clipboard-check fa-3x" style="opacity:0.3; margin-bottom:12px; display:block;"></i>
            <h4 style="color:#0f172a; margin-bottom:6px;">Nenhuma auditoria realizada neste setor ainda</h4>
            <p style="font-size:0.88rem;">Você e sua dupla podem iniciar a primeira auditoria deste setor preenchendo o formulário.</p>
          </div>
        `;
      }
      return;
    }

    let html = `
      <div style="margin-bottom:12px; font-size:0.85rem; color:#475569;">
        Total de <strong>${data.auditorias.length}</strong> auditoria(s) encontrada(s) no setor <strong>${data.setor}</strong>:
      </div>
      <div style="display:flex; flex-direction:column; gap:12px;">
    `;

    data.auditorias.forEach(a => {
      const p = a.paciente || {};
      const tx = a.taxaGeral != null ? a.taxaGeral : 0;
      let badgeBg = '#dcfce7', badgeColor = '#15803d';
      if (tx < 75) { badgeBg = '#fee2e2'; badgeColor = '#b91c1c'; }
      else if (tx < 90) { badgeBg = '#fef3c7'; badgeColor = '#b45309'; }

      html += `
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
            <div>
              <span style="font-size:0.75rem; color:#64748b; font-weight:700;"><i class="fas fa-calendar"></i> ${a.data} às ${a.hora}</span>
              <div style="font-size:0.92rem; font-weight:800; color:#0f172a; margin-top:2px;">
                <i class="fas fa-users" style="color:var(--primary);"></i> ${a.dupla}
              </div>
              <div style="font-size:0.75rem; color:#475569;">Avaliador: ${a.avaliador}</div>
            </div>
            <span style="background:${badgeBg}; color:${badgeColor}; font-weight:900; font-size:0.88rem; padding:4px 12px; border-radius:8px;">
              ${tx}% Conforme
            </span>
          </div>

          <!-- DADOS DO PACIENTE OBRIGATÓRIOS EM DESTAQUE -->
          <div style="background:#ffffff; border:1.5px solid #cbd5e1; border-radius:10px; padding:10px 14px; margin-bottom:8px;">
            <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; color:#0369a1; margin-bottom:4px; display:flex; align-items:center; gap:5px;">
              <i class="fas fa-hospital-user"></i> Identificação do Paciente Auditado:
            </div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px; font-size:0.84rem;">
              <div><strong>Nome:</strong> <span style="color:#0f172a;">${p.nome || 'Não informado'}</span></div>
              <div><strong>Prontuário:</strong> <span style="color:#0f172a;">${p.prontuario || 'Não informado'}</span></div>
              <div><strong>Leito / Box:</strong> <span style="color:#0f172a;">${p.leito || 'Não informado'}</span></div>
              ${p.nascimento ? `<div><strong>Nascimento:</strong> <span>${p.nascimento}</span></div>` : ''}
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; color:#64748b; flex-wrap:wrap; gap:8px;">
            <div>
              <span style="color:#16a34a; font-weight:800;">${a.totalConforme} C</span> · 
              <span style="color:#dc2626; font-weight:800;">${a.totalNaoConforme} NC</span> · 
              <span style="color:#64748b;">${a.totalNaoSeAplica} N/A</span>
            </div>
            ${a.observacoes_gerais ? `<div style="font-style:italic; font-size:0.78rem; max-width:400px; color:#475569;">"${a.observacoes_gerais}"</div>` : ''}
          </div>
        </div>
      `;
    });

    html += `</div>`;
    if (body) body.innerHTML = html;
  } catch (err) {
    if (body) {
      body.innerHTML = `
        <div style="text-align:center; padding:30px; color:#dc2626;">
          <i class="fas fa-circle-exclamation fa-2x"></i>
          <p style="margin-top:10px;">Erro ao carregar auditorias do setor: ${err.message}</p>
        </div>
      `;
    }
  }
};

window.fecharModalAuditoriasSetor = function() {
  const modal = document.getElementById('modalAuditoriasSetorBackdrop');
  if (modal) modal.style.display = 'none';
};

// ── Edição de Auditoria Concluída ──────────────────────────────────────────
let currentEditAuditData = null;

window.abrirEdicaoAuditoria = async function(auditId) {
  const modal = document.getElementById('modalEditAuditBackdrop');
  const subTitle = document.getElementById('modalEditSubtitle');
  const questionsContainer = document.getElementById('modalEditQuestionsList');

  if (modal) modal.style.display = 'flex';
  if (subTitle) subTitle.textContent = `Carregando dados da auditoria ID #${auditId}...`;
  if (questionsContainer) {
    questionsContainer.innerHTML = '<div style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:10px;">Carregando respostas...</p></div>';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/${encodeURIComponent(auditId)}`);
    const data = await res.json();
    if (!data.success || !data.auditoria) {
      alert(data.error || 'Erro ao carregar auditoria.');
      fecharModalEdicaoAuditoria();
      return;
    }

    const a = data.auditoria;
    currentEditAuditData = a;

    document.getElementById('editAuditId').value = a.id;
    if (document.getElementById('editSetor')) document.getElementById('editSetor').value = a.setor || '';
    if (document.getElementById('editPacienteProntuario')) document.getElementById('editPacienteProntuario').value = a.paciente?.prontuario || a.paciente_prontuario || '';
    if (document.getElementById('editPacienteNome')) document.getElementById('editPacienteNome').value = a.paciente?.nome || a.paciente_nome || '';
    if (document.getElementById('editPacienteNascimento')) document.getElementById('editPacienteNascimento').value = a.paciente?.nascimento || a.paciente_nascimento || '';
    if (document.getElementById('editPacienteLeito')) document.getElementById('editPacienteLeito').value = a.paciente?.leito || a.paciente_leito || '';
    if (document.getElementById('editObservacoesGerais')) document.getElementById('editObservacoesGerais').value = a.observacoes_gerais || '';

    if (subTitle) {
      subTitle.textContent = `Auditoria realizada em ${a.data_formatada || a.data} às ${a.hora} por ${a.auditor_avaliador_nome || a.auditor1_nome}`;
    }

    // Renderiza metas e perguntas
    const metas = data.metas || [];
    let qHtml = '';

    metas.forEach(meta => {
      qHtml += `
        <div style="margin-bottom:14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:12px;">
          <h5 style="margin:0 0 8px 0; font-size:0.86rem; font-weight:800; color:#0f172a; border-bottom:1px solid #e2e8f0; padding-bottom:6px;">
            ${meta.codigo}: ${meta.titulo}
          </h5>
      `;

      meta.perguntas.forEach(q => {
        const resp = (a.respostas && a.respostas[q.id]) || {};
        const val = resp.valor || 'Não se Aplica';
        const obs = resp.observacao || '';

        qHtml += `
          <div style="padding:8px 0; border-bottom:1px dashed #e2e8f0;">
            <div style="font-size:0.82rem; font-weight:600; color:#1e293b; margin-bottom:6px;">
              <strong>${q.numero}.</strong> ${q.texto}
            </div>
            <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
              <label style="font-size:0.78rem; font-weight:700; color:#15803d; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="edit_resp_${q.id}" value="Conforme" ${val === 'Conforme' ? 'checked' : ''}>
                Conforme
              </label>
              <label style="font-size:0.78rem; font-weight:700; color:#b91c1c; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="edit_resp_${q.id}" value="Não Conforme" ${val === 'Não Conforme' ? 'checked' : ''}>
                Não Conforme
              </label>
              <label style="font-size:0.78rem; font-weight:700; color:#64748b; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="edit_resp_${q.id}" value="Não se Aplica" ${val === 'Não se Aplica' ? 'checked' : ''}>
                Não se Aplica
              </label>
              <input type="text" id="edit_obs_${q.id}" value="${obs}" placeholder="Observação do item (opcional)" style="flex:1; min-width:180px; font-size:0.75rem; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px;">
            </div>
          </div>
        `;
      });

      qHtml += `</div>`;
    });

    if (questionsContainer) questionsContainer.innerHTML = qHtml;
  } catch (err) {
    alert('Erro ao abrir auditoria: ' + err.message);
    fecharModalEdicaoAuditoria();
  }
};

window.fecharModalEdicaoAuditoria = function() {
  const modal = document.getElementById('modalEditAuditBackdrop');
  if (modal) modal.style.display = 'none';
  currentEditAuditData = null;
};

window.salvarEdicaoAuditoria = async function(e) {
  if (e) e.preventDefault();
  const auditId = document.getElementById('editAuditId').value;
  if (!auditId) return;

  const setor = document.getElementById('editSetor').value;
  const paciente_prontuario = document.getElementById('editPacienteProntuario').value;
  const paciente_nome = document.getElementById('editPacienteNome').value;
  const paciente_nascimento = document.getElementById('editPacienteNascimento').value;
  const paciente_leito = document.getElementById('editPacienteLeito').value;
  const observacoes_gerais = document.getElementById('editObservacoesGerais').value;

  // Validação obrigatória se for setor assistencial
  if (isPacienteObrigatorio(setor)) {
    if (!paciente_prontuario.trim() || !paciente_nome.trim() || !paciente_leito.trim()) {
      alert(`No setor "${setor}", os dados do paciente (Prontuário, Nome completo e Leito) são OBRIGATÓRIOS.`);
      return;
    }
  }

  // Coleta respostas
  const respostas = {};
  if (currentEditAuditData && currentEditAuditData.respostas) {
    Object.keys(currentEditAuditData.respostas).forEach(qId => {
      const checkedRadio = document.querySelector(`input[name="edit_resp_${qId}"]:checked`);
      const obsInput = document.getElementById(`edit_obs_${qId}`);
      respostas[qId] = {
        valor: checkedRadio ? checkedRadio.value : 'Não se Aplica',
        observacao: obsInput ? obsInput.value : ''
      };
    });
  }

  const btn = document.getElementById('btnSalvarEdicaoAudit');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/${encodeURIComponent(auditId)}/editar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        setor,
        paciente_prontuario,
        paciente_nome,
        paciente_nascimento,
        paciente_leito,
        observacoes_gerais,
        respostas
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao salvar alterações.');
    }

    toastSuccess(`Auditoria atualizada com sucesso!`);
    window.location.reload();
  } catch (err) {
    alert('Erro ao salvar alterações da auditoria: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-floppy-disk"></i> Salvar Alterações';
    }
  }
};


window.excluirAuditoria = async function(auditId) {
  if (!confirm('Deseja realmente excluir esta auditoria? Ela será arquivada no banco de dados e removida do histórico do setor para liberar nova avaliação.')) {
    return;
  }
  
  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/${encodeURIComponent(auditId)}/excluir`, {
      method: 'POST'
    });
    const data = await res.json();
    if (data && data.success) {
      toastSuccess('Auditoria excluída com sucesso! Armazenada no banco de dados e setor liberado.');
      setTimeout(() => {
        window.location.reload();
      }, 400);
    } else {
      alert('Erro ao excluir: ' + ((data && data.error) || 'Erro desconhecido.'));
    }
  } catch (err) {
    alert('Erro ao excluir auditoria: ' + err.message);
  }
};

// Helper for action plan
window.saveActionPlan = function(qId, val) {
  if (!checklistState.respostas[qId]) checklistState.respostas[qId] = { valor: 'Não Conforme' };
  checklistState.respostas[qId].plano_acao = val;
  triggerImmediateAutoSave();
};
