/**
 * ═══ CME ADMIN — ENTERPRISE DASHBOARD & OPERATIONS CONTROLLER ═══
 * Hospital Regional Menino Jesus — HRMJ | Central de Material e Esterilização
 */

const cmeAdmin = {
  activeTab: 'tab-dashboard',
  charts: {},
  pollTimer: null,
  cart: [],

  init() {
    this.setupDatePickers();
    this.bindEvents();

    // Restore active tab from URL hash or localStorage on page refresh
    const hashTab = window.location.hash.replace('#', '').trim();
    const savedTab = hashTab || localStorage.getItem('cme_admin_active_tab') || 'tab-dashboard';
    const validTabs = ['tab-dashboard', 'tab-estoque', 'tab-semicriticos', 'tab-relatorio-turnos', 'tab-config', 'tab-kanban'];
    const tabToOpen = validTabs.includes(savedTab) ? savedTab : 'tab-dashboard';

    this.switchTab(tabToOpen, false);
    this.startLivePolling();
  },

  switchTab(tabId, updateState = true) {
    const validTabs = ['tab-dashboard', 'tab-estoque', 'tab-semicriticos', 'tab-relatorio-turnos', 'tab-config', 'tab-kanban'];
    if (!validTabs.includes(tabId)) tabId = 'tab-dashboard';

    this.activeTab = tabId;

    // 1. Immediately toggle active classes and inline display on panes and tab buttons
    document.querySelectorAll('.tab-link').forEach(btn => {
      const match = (btn.getAttribute('data-tab') === tabId);
      btn.classList.toggle('active', match);
      if (match) {
        btn.style.color = '#115e59';
        btn.style.borderBottom = '3px solid #0f766e';
        btn.style.background = 'rgba(15, 118, 110, 0.08)';
      } else {
        btn.style.color = '';
        btn.style.borderBottom = '';
        btn.style.background = '';
      }
    });

    document.querySelectorAll('.tab-pane').forEach(pane => {
      const match = (pane.id === tabId);
      pane.classList.toggle('active', match);
      pane.style.display = match ? 'block' : 'none';
    });

    // 2. Persist tab state
    try {
      localStorage.setItem('cme_admin_active_tab', tabId);
      if (updateState) {
        history.replaceState(null, '', '#' + tabId);
      }
    } catch (e) {}

    // 3. Load data for the selected tab asynchronously
    try {
      if (tabId === 'tab-dashboard') {
        this.loadDashboardData();
      } else if (tabId === 'tab-kanban') {
        this.loadKanbanData();
      } else if (tabId === 'tab-config') {
        this.loadAdSyncData();
      } else if (tabId === 'tab-relatorio-turnos') {
        this.carregarRelatorioTurnos();
      }
    } catch (err) {
      console.error('Erro ao carregar dados da aba:', err);
    }
  },

  setupDatePickers() {
    const today = new Date().toISOString().split('T')[0];
    const past30 = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

    const startInputs = ['dash-date-start', 'export-date-start', 'kanban-date-start'];
    const endInputs = ['dash-date-end', 'export-date-end', 'kanban-date-end'];

    startInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = past30;
    });
    endInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = today;
    });
  },

  bindEvents() {
    // Quick search in tables
    const reqSearch = document.getElementById('searchReqInput');
    if (reqSearch) {
      reqSearch.addEventListener('input', (e) => this.filterTableRows('dash-table-solicitacoes-body', e.target.value));
    }
  },

  startLivePolling() {
    // Connect to real-time SSE stream
    if (window.EventSource) {
      try {
        const es = new EventSource('/cme/api/events');
        es.addEventListener('new_order', (e) => {
          try {
            const data = JSON.parse(e.data);
            const req = data.solicitacao || {};
            this.showAdminToast(`📦 Novo Pedido Aberto: ${req.id} (${req.setor_nome})`, req.is_urgent ? 'urgent' : 'success');
          } catch (err) {}
          if (this.activeTab === 'tab-kanban') this.loadKanbanData(true);
          if (this.activeTab === 'tab-dashboard') this.loadDashboardData(true);
          this.refreshPendingBadge();
        });
        es.addEventListener('order_status_updated', () => {
          if (this.activeTab === 'tab-kanban') this.loadKanbanData(true);
          if (this.activeTab === 'tab-dashboard') this.loadDashboardData(true);
          this.refreshPendingBadge();
        });
        es.addEventListener('new_recolhimento', (e) => {
          try {
            const data = JSON.parse(e.data);
            const r = data.recolhimento || {};
            this.showAdminToast(`♻️ Novo Aviso de Recolhimento: ${r.setor_nome}`, 'info');
          } catch (err) {}
          if (this.activeTab === 'tab-dashboard') this.loadDashboardData(true);
        });
        es.addEventListener('recolhimento_confirmed', () => {
          if (this.activeTab === 'tab-dashboard') this.loadDashboardData(true);
        });
        es.addEventListener('material_updated', () => {
          if (this.activeTab === 'tab-estoque') this.loadEstoqueData();
        });
      } catch (e) {
        console.error('SSE Admin error:', e);
      }
    }

    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => {
      if (this.activeTab === 'tab-kanban') {
        this.loadKanbanData(true);
      } else if (this.activeTab === 'tab-dashboard') {
        this.loadDashboardData(true);
      }
    }, 20000);
  },

  async refreshPendingBadge() {
    try {
      const res = await fetch('/cme/api/solicitacoes?status=PENDENTE');
      const list = await res.json();
      const b = document.getElementById('badge-count-pendente');
      if (b) b.textContent = list.length;
    } catch (e) {}
  },

  showAdminToast(msg, type = 'info') {
    let container = document.getElementById('admin-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'admin-toast-container';
      container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:99999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'urgent' ? '#be123c' : (type === 'success' ? '#0f766e' : '#1e293b');
    toast.style.cssText = `
      background:${bgColor};
      color:white;
      padding:12px 18px;
      border-radius:10px;
      font-size:0.85rem;
      font-weight:700;
      box-shadow:0 10px 25px rgba(0,0,0,0.25);
      display:flex;
      align-items:center;
      gap:10px;
      transform:translateX(100%);
      transition:transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      pointer-events:auto;
    `;
    toast.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
      <span>${msg}</span>
    `;

    container.appendChild(toast);
    setTimeout(() => { toast.style.transform = 'translateX(0)'; }, 20);

    setTimeout(() => {
      toast.style.transform = 'translateX(120%)';
      setTimeout(() => toast.remove(), 350);
    }, 4500);
  },

  // ═══════════════════════════════════════════════════════════════════════
  // DASHBOARD EXECUTIVO & CHARTS
  // ═══════════════════════════════════════════════════════════════════════

  async loadDashboardData(isSilent = false) {
    const start = document.getElementById('dash-date-start')?.value || '';
    const end = document.getElementById('dash-date-end')?.value || '';
    const sector = document.getElementById('dash-sector-filter')?.value || 'todos';

    try {
      const res = await fetch(`/cme/api/dashboard?inicio=${start}&fim=${end}&sectorId=${sector}`);
      const data = await res.json();

      this.updateKPIs(data.kpis);
      this.renderDailyChart(data.dailyTrend);
      this.renderSectorChart(data.sectorStats);
      this.renderHourlyChart(data.hourlyHeatMap);
      this.renderMaterialsChart(data.topMateriais);
      this.renderRankingList(data.sectorStats);
      this.renderSectorTable(data.sectorStats);
      this.renderUrgencyAuditTable(data.urgencyList);
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard CME:', err);
    }
  },

  updateKPIs(kpis) {
    if (!kpis) return;
    document.getElementById('dash-total-geral').textContent = kpis.total || 0;
    document.getElementById('dash-total-entregues').textContent = kpis.entregues || 0;
    document.getElementById('dash-total-urgencias').textContent = kpis.urgencias || 0;
    document.getElementById('dash-taxa-adesao').textContent = `${kpis.taxaAdesao || 100}%`;
    document.getElementById('dash-tma-medio').textContent = `${kpis.tmaMedio || 0} min`;
    document.getElementById('dash-recolhimentos-pendentes').textContent = kpis.recolhimentosPendentes || 0;
  },

  renderDailyChart(dailyTrend) {
    const ctx = document.getElementById('dashChartDaily');
    if (!ctx || typeof Chart === 'undefined') return;

    const labels = (dailyTrend || []).map(d => d.data.split('-').reverse().slice(0, 2).join('/'));
    const rotina = (dailyTrend || []).map(d => d.rotina);
    const urgencia = (dailyTrend || []).map(d => d.urgencia);
    const entregues = (dailyTrend || []).map(d => d.entregues);

    if (this.charts.daily) this.charts.daily.destroy();

    try {
      this.charts.daily = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels.length > 0 ? labels : ['Sem dados'],
          datasets: [
            {
              label: 'Rotina (Janela Oficial)',
              data: rotina.length > 0 ? rotina : [0],
              backgroundColor: '#0f766e',
              borderRadius: 6
            },
            {
              label: 'Urgências (Fora Janela)',
              data: urgencia.length > 0 ? urgencia : [0],
              backgroundColor: '#e11d48',
              borderRadius: 6
            },
            {
              label: 'Entregues / Concluídos',
              data: entregues.length > 0 ? entregues : [0],
              type: 'line',
              borderColor: '#16a34a',
              backgroundColor: 'rgba(22, 163, 74, 0.15)',
              borderWidth: 3,
              fill: false,
              tension: 0.3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { family: 'Outfit', weight: '700' } } }
          },
          scales: {
            x: { stacked: true, grid: { display: false } },
            y: { stacked: true, beginAtZero: true, grid: { color: '#f1f5f9' } }
          }
        }
      });
    } catch(e) {}
  },

  renderSectorChart(sectorStats) {
    const ctx = document.getElementById('dashChartSector');
    if (!ctx || typeof Chart === 'undefined') return;

    const labels = (sectorStats || []).map(s => s.nome);
    const totals = (sectorStats || []).map(s => s.total);
    const colors = ['#0f766e', '#0284c7', '#16a34a', '#d97706', '#7c3aed', '#ec4899', '#64748b'];

    if (this.charts.sector) this.charts.sector.destroy();

    try {
      this.charts.sector = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: labels.length > 0 ? labels : ['Sem dados'],
          datasets: [{
            data: totals.length > 0 ? totals : [1],
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { font: { family: 'Outfit', size: 11, weight: '600' } } }
          },
          cutout: '68%'
        }
      });
    } catch(e) {}
  },

  renderHourlyChart(hourlyData) {
    const ctx = document.getElementById('dashChartHourly');
    if (!ctx || typeof Chart === 'undefined') return;

    if (this.charts.hourly) this.charts.hourly.destroy();

    try {
      this.charts.hourly = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: hourlyData?.labels || [],
          datasets: [
            {
              label: 'Total de Pedidos',
              data: hourlyData?.total || [],
              backgroundColor: '#0284c7',
              borderRadius: 4
            },
            {
              label: 'Urgências fora de Horário',
              data: hourlyData?.urgencias || [],
              backgroundColor: '#e11d48',
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { family: 'Outfit', weight: '700' } } }
          },
          scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true, grid: { color: '#f1f5f9' } }
          }
        }
      });
    } catch(e) {}
  },

  renderMaterialsChart(topMateriais) {
    const ctx = document.getElementById('dashChartMaterials');
    if (!ctx || typeof Chart === 'undefined') return;

    const labels = (topMateriais || []).map(m => m.nome.length > 25 ? m.nome.substring(0, 25) + '...' : m.nome);
    const data = (topMateriais || []).map(m => m.totalQtd);

    if (this.charts.materials) this.charts.materials.destroy();

    try {
      this.charts.materials = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels.length > 0 ? labels : ['Sem dados'],
          datasets: [{
            label: 'Quantidade Total Solicitada',
            data: data.length > 0 ? data : [0],
            backgroundColor: '#14b8a6',
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { beginAtZero: true, grid: { color: '#f1f5f9' } },
            y: { grid: { display: false }, ticks: { font: { family: 'Outfit', size: 11, weight: '600' } } }
          }
        }
      });
    } catch(e) {}
  },

  renderRankingList(sectorStats) {
    const container = document.getElementById('dash-ranking-container');
    if (!container) return;

    if (!sectorStats || sectorStats.length === 0) {
      container.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-light);">Nenhum dado no período.</div>';
      return;
    }

    container.innerHTML = sectorStats.slice(0, 5).map((s, i) => `
      <div class="ranking-item">
        <div class="ranking-pos top-${i+1}">#${i+1}</div>
        <div class="ranking-name">
          ${s.nome}
          <div style="font-size:0.72rem;color:var(--text-light);font-weight:600;">${s.total} pedidos totais</div>
        </div>
        <div class="ranking-metrics">
          <div class="ranking-pct">${s.pct_adesao}% adesão</div>
          <div class="ranking-count">TMA: ${s.tma_medio} min</div>
        </div>
      </div>
    `).join('');
  },

  renderSectorTable(sectorStats) {
    const tbody = document.getElementById('dash-table-setores-body');
    if (!tbody) return;

    if (!sectorStats || sectorStats.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-light);">Nenhum setor registrado.</td></tr>';
      return;
    }

    tbody.innerHTML = sectorStats.map((s, idx) => `
      <tr>
        <td style="font-weight:900;color:var(--primary-deep);">#${idx + 1}</td>
        <td><strong>${s.nome}</strong></td>
        <td style="font-weight:700;">${s.total}</td>
        <td><span style="color:var(--green);font-weight:800;">${s.entregues}</span></td>
        <td><span style="color:${s.pendentes > 0 ? 'var(--red)' : 'var(--text-muted)'};font-weight:800;">${s.pendentes}</span></td>
        <td><span class="status-tag ${s.pct_adesao >= 80 ? 'ENTREGUE' : 'PENDENTE'}">${s.pct_adesao}%</span></td>
        <td style="font-weight:800;color:var(--primary);">${s.tma_medio} min</td>
      </tr>
    `).join('');
  },

  renderUrgencyAuditTable(urgencyList) {
    const tbody = document.getElementById('dash-table-urgencias-body');
    if (!tbody) return;

    if (!urgencyList || urgencyList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-light);">Nenhuma solicitação de urgência fora de horário no período.</td></tr>';
      return;
    }

    tbody.innerHTML = urgencyList.map(u => `
      <tr>
        <td style="font-weight:900;color:var(--red);">${u.protocolo}</td>
        <td>${u.data} ${u.hora}</td>
        <td><strong>${u.setor_nome}</strong></td>
        <td>${u.solicitante_nome}</td>
        <td style="max-width:320px;">
          <div style="background:#fff1f2;padding:6px 10px;border-radius:6px;border:1px solid #fecdd3;color:#9f1239;font-weight:600;font-size:0.8rem;">
            ${u.justificativa}
          </div>
          <div style="font-size:0.74rem;color:var(--text-muted);margin-top:4px;"><strong>Itens:</strong> ${u.itens_resumo}</div>
        </td>
        <td><span class="status-tag ${u.status}">${u.status}</span></td>
      </tr>
    `).join('');
  },

  // ═══════════════════════════════════════════════════════════════════════
  // KANBAN & OPERAÇÃO CME
  // ═══════════════════════════════════════════════════════════════════════

  async loadKanbanData(isSilent = false) {
    const sector = document.getElementById('kanban-sector-filter')?.value || 'todos';

    try {
      const res = await fetch(`/cme/api/solicitacoes?sectorId=${sector}`);
      const solicitacoes = await res.json();

      const cols = {
        PENDENTE: document.getElementById('kanban-col-pendente'),
        EM_SEPARACAO: document.getElementById('kanban-col-separando'),
        PRONTO: document.getElementById('kanban-col-pronto'),
        ENTREGUE: document.getElementById('kanban-col-entregue')
      };

      const counts = { PENDENTE: 0, EM_SEPARACAO: 0, PRONTO: 0, ENTREGUE: 0 };

      Object.values(cols).forEach(col => { if (col) col.innerHTML = ''; });

      solicitacoes.forEach(s => {
        const st = s.status || 'PENDENTE';
        if (cols[st]) {
          counts[st] = (counts[st] || 0) + 1;
          cols[st].insertAdjacentHTML('beforeend', this.createKanbanCardHtml(s));
        }
      });

      // Update counters
      document.getElementById('badge-count-pendente').textContent = counts.PENDENTE;
      document.getElementById('badge-count-separando').textContent = counts.EM_SEPARACAO;
      document.getElementById('badge-count-pronto').textContent = counts.PRONTO;
      document.getElementById('badge-count-entregue').textContent = counts.ENTREGUE;
    } catch (err) {
      console.error('Erro ao carregar fila Kanban CME:', err);
    }
  },

  createKanbanCardHtml(s) {
    const itemsText = (s.itens || []).map(i => `<strong>${i.quantidade}x</strong> ${i.material_nome}`).join('<br>');
    const isUrgent = s.is_urgent;

    let nextBtnHtml = '';
    if (s.status === 'PENDENTE') {
      nextBtnHtml = `<button class="btn-card-action action-next" onclick="cmeAdmin.updateStatus('${s.id}', 'EM_SEPARACAO')">Iniciar Separação &rarr;</button>`;
    } else if (s.status === 'EM_SEPARACAO') {
      nextBtnHtml = `<button class="btn-card-action action-next" onclick="cmeAdmin.updateStatus('${s.id}', 'PRONTO')">Marcar Pronto &rarr;</button>`;
    } else if (s.status === 'PRONTO') {
      nextBtnHtml = `<button class="btn-card-action action-deliver" onclick="cmeAdmin.promptDelivery('${s.id}')">Registrar Entrega &#10003;</button>`;
    }

    return `
      <div class="kanban-card ${isUrgent ? 'is-urgent' : ''}" id="card-${s.id}">
        <div class="card-top-row">
          <span class="card-proto">${s.id}</span>
          <span class="card-time">${s.data} às ${s.hora}</span>
        </div>

        <div class="card-sector" style="font-size:0.92rem;color:var(--primary-deep);font-weight:900;display:flex;align-items:center;gap:5px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          <span>${s.setor_nome}${s.local_especifico ? ` · <strong style="color:var(--primary);">${s.local_especifico}</strong>` : ''}</span>
        </div>
        <div class="card-requester">Solicitante: <strong>${s.solicitante_nome}</strong></div>

        ${isUrgent ? `
          <div class="card-justification-box">
            <strong>URGÊNCIA:</strong> ${s.justificativa_urgencia}
          </div>
        ` : ''}

        <div class="card-items-preview">
          ${itemsText}
        </div>

        ${s.tma_minutos != null ? `
          <div style="font-size:0.74rem;color:var(--green);font-weight:800;">
            Tempo Total de Atendimento: ${s.tma_minutos} min
          </div>
        ` : ''}

        <div class="card-actions-row">
          ${nextBtnHtml}
        </div>
      </div>
    `;
  },

  async updateStatus(id, newStatus, extraData = {}) {
    try {
      const res = await fetch(`/cme/api/solicitacoes/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, ...extraData })
      });
      const data = await res.json();
      if (data.success) {
        this.loadKanbanData(true);
        this.loadDashboardData(true);
      } else {
        alert(data.error || 'Erro ao atualizar status.');
      }
    } catch (err) {
      alert('Erro de conexão ao atualizar pedido.');
    }
  },

  promptDelivery(id) {
    const receiver = prompt('Nome do profissional que está retirando / recebendo o material:');
    if (receiver && receiver.trim()) {
      this.updateStatus(id, 'ENTREGUE', { recebido_por: receiver.trim() });
    }
  },

  // ═══════════════════════════════════════════════════════════════════════
  // RECOLHIMENTO DE CONTAMINADOS & VENCIDOS
  // ═══════════════════════════════════════════════════════════════════════

  async loadRecolhimentosData() {
    try {
      const res = await fetch('/cme/api/recolhimentos');
      const data = await res.json();

      const tbody = document.getElementById('recolhimentos-table-body');
      if (!tbody) return;

      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-light);">Nenhum aviso de recolhimento registrado.</td></tr>';
        return;
      }

      tbody.innerHTML = data.map(r => `
        <tr>
          <td style="font-weight:900;color:var(--primary-deep);">${r.id}</td>
          <td>
            <span class="badge-${r.tipo === 'CONTAMINADO' ? 'urgent' : 'routine'}" style="background:${r.tipo === 'CONTAMINADO' ? '#fff1f2' : '#fef3c7'};color:${r.tipo === 'CONTAMINADO' ? '#be123c' : '#92400e'};">
              ${r.tipo}
            </span>
          </td>
          <td>${r.data} ${r.hora}</td>
          <td><strong>${r.setor_nome}</strong><br><small style="color:var(--text-muted);">${r.local_especifico}</small></td>
          <td style="max-width:300px;">
            ${r.itens_descricao}
            ${r.lote_validade ? `<br><span style="font-size:0.75rem;color:var(--red);font-weight:700;">${r.lote_validade}</span>` : ''}
          </td>
          <td>
            <span class="status-tag ${r.status === 'RECOLHIDO' ? 'ENTREGUE' : 'PENDENTE'}">
              ${r.status === 'RECOLHIDO' ? 'RECOLHIDO' : 'AGUARDANDO RONDA'}
            </span>
          </td>
          <td style="text-align:center;">
            ${r.status !== 'RECOLHIDO' ? `
              <button class="btn-ctrl btn-ctrl-success" style="padding:4px 10px;font-size:0.75rem;" onclick="cmeAdmin.confirmarRecolhimento('${r.id}')">
                Confirmar Recolhimento &#10003;
              </button>
            ` : `<span style="font-size:0.75rem;color:var(--text-muted);">Recolhido por <strong>${r.recolhido_por || 'CME'}</strong></span>`}
          </td>
        </tr>
      `).join('');
    } catch (err) {
      console.error('Erro ao carregar recolhimentos:', err);
    }
  },

  async confirmarRecolhimento(id) {
    if (!confirm('Confirmar o recolhimento deste lote no setor?')) return;
    try {
      const res = await fetch(`/cme/api/recolhimentos/${id}/confirmar`, { method: 'PATCH' });
      const data = await res.json();
      if (data.success) {
        this.loadRecolhimentosData();
        this.loadDashboardData(true);
      }
    } catch (err) {
      alert('Erro ao confirmar recolhimento.');
    }
  },

  // ═══════════════════════════════════════════════════════════════════════
  // ACTIVE DIRECTORY SYNC & PARAMETRIZAÇÃO
  // ═══════════════════════════════════════════════════════════════════════

  async loadAdSyncData() {
    try {
      // 1. OUs
      const resOus = await fetch('/cme/api/ad-sync/configured-ous');
      const dataOus = await resOus.json();
      const tbodyOus = document.getElementById('ad-ous-table-body');
      if (tbodyOus && dataOus.ous) {
        tbodyOus.innerHTML = dataOus.ous.map(o => `
          <tr>
            <td><strong>${o.nome_amigavel}</strong></td>
            <td style="font-size:0.75rem;font-family:monospace;color:var(--text-muted);">${o.dn}</td>
            <td><span class="badge" style="background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:4px;font-weight:700;">${o.setor_vinculado}</span></td>
            <td><span class="badge" style="background:#f1f5f9;color:#334155;padding:3px 8px;border-radius:4px;font-weight:700;">${o.role}</span></td>
            <td>
              <button class="btn-ctrl btn-ctrl-danger" style="padding:3px 8px;font-size:0.72rem;" onclick="cmeAdmin.deleteOu('${o.id}')">Remover</button>
            </td>
          </tr>
        `).join('');
      }

      // 2. Admins
      const resAdmins = await fetch('/cme/api/ad-sync/manual-admins');
      const dataAdmins = await resAdmins.json();
      const adminContainer = document.getElementById('ad-admins-container');
      if (adminContainer && dataAdmins.admins) {
        adminContainer.innerHTML = dataAdmins.admins.map(u => `
          <div style="display:flex;align-items:center;justify-content:space-between;background:#f8fafc;padding:8px 12px;border-radius:6px;border:1px solid #e2e8f0;">
            <span style="font-weight:700;color:var(--text);">@${u}</span>
            <button class="btn-ctrl btn-ctrl-danger" style="padding:2px 6px;font-size:0.7rem;" onclick="cmeAdmin.deleteManualAdmin('${u}')">&times;</button>
          </div>
        `).join('');
      }
    } catch (err) {
      console.error('Erro ao carregar dados AD Sync:', err);
    }
  },

  async addManualAdmin() {
    const input = document.getElementById('input-new-admin');
    const u = input?.value?.trim();
    if (!u) return alert('Digite o usuário do AD.');

    try {
      const res = await fetch('/cme/api/ad-sync/manual-admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u })
      });
      const data = await res.json();
      if (data.success) {
        input.value = '';
        this.loadAdSyncData();
      }
    } catch (e) {
      alert('Erro ao adicionar administrador.');
    }
  },

  async deleteManualAdmin(user) {
    if (!confirm(`Remover privilégios administrativos de @${user}?`)) return;
    try {
      const res = await fetch(`/cme/api/ad-sync/manual-admins/${user}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        alert('Administrador removido com sucesso!');
        window.location.reload();
      }
    } catch (e) {
      alert('Erro ao remover administrador.');
    }
  },

  async deleteOu(id) {
    if (!confirm('Remover autorização desta OU do sistema?')) return;
    try {
      const res = await fetch(`/cme/api/ad-sync/configured-ous/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        alert('OU desvinculada com sucesso!');
        window.location.reload();
      }
    } catch (e) {
      alert('Erro ao desvincular OU.');
    }
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CONTROLE DE ESTOQUE, MONTAGEM E DESMONTAGEM DE KITS (SIG - CME)
  // ═══════════════════════════════════════════════════════════════════════

  estoqueTypeFilter: 'todos',
  currentKitData: null,
  currentKitAllMaterials: [],

  setEstoqueTypeFilter(tipo) {
    this.estoqueTypeFilter = tipo;
    const pills = ['todos', 'ativos', 'inativos', 'kits', 'unitarios', 'baixo'];
    pills.forEach(p => {
      let pillId = `filter-pill-${p}`;
      if (p === 'kit') pillId = 'filter-pill-kits';
      if (p === 'unitario') pillId = 'filter-pill-unitarios';
      const el = document.getElementById(pillId);
      if (el) el.classList.toggle('active', p === tipo || (tipo === 'kit' && p === 'kits') || (tipo === 'unitario' && p === 'unitarios'));
    });
    this.filterEstoqueTable();
  },

  filterEstoqueTable() {
    const q = (document.getElementById('searchEstoqueInput')?.value || '').toLowerCase().trim();
    const tipoFilter = this.estoqueTypeFilter || 'todos';
    const rows = document.querySelectorAll('#estoque-table-body tr[id^="row-mat-"]');

    rows.forEach(tr => {
      const rowTipo = tr.getAttribute('data-tipo');
      const rowStatus = tr.getAttribute('data-status') || 'ativo';
      const isLow = tr.getAttribute('data-low') === 'true';

      let matchFilter = true;
      if (tipoFilter === 'ativos') matchFilter = (rowStatus === 'ativo');
      else if (tipoFilter === 'inativos') matchFilter = (rowStatus === 'inativo');
      else if (tipoFilter === 'kit' || tipoFilter === 'kits') matchFilter = (rowTipo === 'kit');
      else if (tipoFilter === 'unitario' || tipoFilter === 'unitarios') matchFilter = (rowTipo === 'unitario');
      else if (tipoFilter === 'baixo') matchFilter = isLow;

      let matchText = true;
      if (q) {
        const text = tr.textContent.toLowerCase();
        matchText = text.includes(q);
      }

      tr.style.display = (matchFilter && matchText) ? '' : 'none';
    });
  },

  async toggleMaterialStatus(matId) {
    const row = document.getElementById(`row-mat-${matId}`);
    const statusBadge = row?.querySelector('.status-badge-val');
    const toggleBtn = row?.querySelector('.btn-toggle-status');

    try {
      const res = await fetch(`/cme/api/materiais/${matId}/toggle-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        const isAtivo = data.ativo;
        if (row) row.setAttribute('data-status', isAtivo ? 'ativo' : 'inativo');
        
        // Atualiza cache em memória
        if (window.CME_MATERIAIS_CACHE) {
          const item = window.CME_MATERIAIS_CACHE.find(m => m.id === matId);
          if (item) item.ativo = isAtivo;
        }

        if (statusBadge) {
          statusBadge.className = `badge status-badge-val ${isAtivo ? 'badge-status-ativo' : 'badge-status-inativo'}`;
          statusBadge.textContent = isAtivo ? 'ATIVO' : 'INATIVO';
        }

        if (toggleBtn) {
          toggleBtn.title = isAtivo ? 'Inativar item no catálogo' : 'Reativar item no catálogo';
          toggleBtn.className = `btn-ctrl btn-toggle-status ${isAtivo ? 'btn-ctrl-outline' : 'btn-ctrl-success'}`;
          toggleBtn.innerHTML = isAtivo ? 
            `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>` : 
            `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
        }

        this.updateEstoquePillCounters();
      } else {
        alert(data.error || 'Erro ao alterar status do item.');
      }
    } catch (e) {
      alert('Erro de conexão ao alterar status.');
    }
  },

  async deleteMaterial(matId, matNome) {
    if (!confirm(`Tem certeza que deseja EXCLUIR definitivamente o item/kit "${matNome}" do SIG - CME?\n\nEsta ação removerá o material do catálogo e de eventuais receitas de kits.`)) {
      return;
    }

    try {
      const res = await fetch(`/cme/api/materiais/${matId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        const row = document.getElementById(`row-mat-${matId}`);
        if (row) {
          row.style.transition = 'all 0.2s ease';
          row.style.opacity = '0';
          row.style.transform = 'scale(0.95)';
          setTimeout(() => row.remove(), 200);
        }
        if (window.CME_MATERIAIS_CACHE) {
          window.CME_MATERIAIS_CACHE = window.CME_MATERIAIS_CACHE.filter(m => m.id !== matId);
        }
        this.updateEstoquePillCounters();
      } else {
        alert(data.error || 'Erro ao excluir material.');
      }
    } catch (e) {
      alert('Erro de conexão ao excluir material.');
    }
  },

  updateEstoquePillCounters() {
    const rows = document.querySelectorAll('#estoque-table-body tr[id^="row-mat-"]');
    let total = rows.length;
    let ativos = 0;
    let inativos = 0;
    let kits = 0;
    let unitarios = 0;
    let baixo = 0;

    rows.forEach(tr => {
      const st = tr.getAttribute('data-status') || 'ativo';
      const tp = tr.getAttribute('data-tipo');
      const lw = tr.getAttribute('data-low') === 'true';

      if (st === 'inativo') inativos++;
      else ativos++;

      if (tp === 'kit') kits++;
      else unitarios++;

      if (lw) baixo++;
    });

    const setTxt = (id, count) => {
      const el = document.getElementById(id);
      if (el) {
        const span = el.querySelector('.pill-count');
        if (span) span.textContent = count;
      }
    };

    setTxt('filter-pill-todos', total);
    setTxt('filter-pill-ativos', ativos);
    setTxt('filter-pill-inativos', inativos);
    setTxt('filter-pill-kits', kits);
    setTxt('filter-pill-unitarios', unitarios);
    setTxt('filter-pill-baixo', baixo);
  },

  async adjustStock(matId, delta, label) {
    const row = document.getElementById(`row-mat-${matId}`);
    const badge = row?.querySelector('.stock-badge-val');
    
    // Instant Optimistic UI Update (0ms)
    if (window.CME_MATERIAIS_CACHE) {
      const mat = window.CME_MATERIAIS_CACHE.find(m => m.id === matId);
      if (mat) {
        mat.estoque_atual = Math.max(0, (mat.estoque_atual || 0) + delta);
        if (badge) {
          badge.textContent = `${mat.estoque_atual} ${mat.unidade || 'UN'}`;
          const isLow = mat.estoque_atual <= (mat.estoque_minimo || 0);
          badge.style.background = isLow ? '#fee2e2' : '#dcfce7';
          badge.style.color = isLow ? '#991b1b' : '#166534';
          badge.style.borderColor = isLow ? '#fca5a5' : '#bbf7d0';
          row.setAttribute('data-low', isLow ? 'true' : 'false');
          badge.style.transform = 'scale(1.2)';
          setTimeout(() => { badge.style.transform = 'scale(1)'; }, 150);
        }
      }
    }

    try {
      const res = await fetch(`/cme/api/materiais/${matId}/ajustar-saldo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, label })
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.error || 'Erro ao ajustar saldo de estoque.');
        window.location.reload();
      }
    } catch (e) {
      alert('Erro de conexão ao ajustar estoque.');
    }
  },

  // ─── MONTAGEM DE KITS ───
  async openMontarKitModal(kitId) {
    try {
      let list = window.CME_MATERIAIS_CACHE;
      if (!list || list.length === 0) {
        const res = await fetch('/cme/api/materiais');
        list = await res.json();
        window.CME_MATERIAIS_CACHE = list;
      }
      this.currentKitAllMaterials = list;
      
      const kit = list.find(m => m.id === kitId);
      if (!kit) return alert('Kit não encontrado.');
      this.currentKitData = kit;

      document.getElementById('montarKitId').value = kit.id;
      document.getElementById('montarKitTitle').textContent = `Montar: ${kit.nome}`;
      document.getElementById('montarKitEstoqueAtual').textContent = `${kit.estoque_atual || 0} ${kit.unidade || 'KIT'}`;
      
      const maxMont = kit.max_montaveis != null ? kit.max_montaveis : 0;
      document.getElementById('montarKitCapacidadeMax').textContent = `${maxMont} kit(s) possíveis`;
      document.getElementById('montarKitCapacidadeMax').style.color = maxMont > 0 ? 'var(--green)' : 'var(--red)';

      const inputQtd = document.getElementById('montarKitQtdInput');
      inputQtd.value = maxMont > 0 ? 1 : 1;
      inputQtd.max = maxMont > 0 ? maxMont : 999;
      document.getElementById('montarKitObsInput').value = '';

      this.recalcMontagemPreview();
      document.getElementById('modalMontarKit').style.display = 'flex';
    } catch (e) {
      alert('Erro ao carregar dados do kit.');
    }
  },

  setMontarQtdDelta(delta) {
    const el = document.getElementById('montarKitQtdInput');
    if (!el) return;
    const current = parseInt(el.value, 10) || 1;
    el.value = Math.max(1, current + delta);
    this.recalcMontagemPreview();
  },

  setMontarQtdMax() {
    const el = document.getElementById('montarKitQtdInput');
    const max = this.currentKitData?.max_montaveis || 1;
    if (el) {
      el.value = Math.max(1, max);
      this.recalcMontagemPreview();
    }
  },

  recalcMontagemPreview() {
    const kit = this.currentKitData;
    if (!kit) return;

    const qtdMontar = parseInt(document.getElementById('montarKitQtdInput')?.value, 10) || 1;
    const tbody = document.getElementById('montarKitComposicaoBody');
    if (!tbody) return;

    const matMap = {};
    (this.currentKitAllMaterials || []).forEach(m => { matMap[m.id] = m; });

    let allSufficient = true;
    const comps = kit.composicao || [];

    if (comps.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:16px;color:var(--text-muted);">Nenhum componente unitário cadastrado na receita deste kit. Clique em <strong>Composição</strong> para adicionar as peças.</td></tr>';
      document.getElementById('btnConfirmarMontagem').disabled = true;
      return;
    }

    tbody.innerHTML = comps.map(c => {
      const unitMat = matMap[c.material_id];
      const qtdPorKit = parseInt(c.quantidade, 10) || 1;
      const totalReq = qtdPorKit * qtdMontar;
      const estAtual = unitMat ? (unitMat.estoque_atual || 0) : 0;
      const suficiente = estAtual >= totalReq;

      if (!suficiente) allSufficient = false;

      return `
        <tr style="background:${suficiente ? 'transparent' : '#fff1f2'};">
          <td>
            <strong>${unitMat ? unitMat.nome : c.material_nome}</strong>
            <div style="font-size:0.7rem;color:var(--text-muted);">${unitMat ? unitMat.codigo : (c.material_codigo || '')}</div>
          </td>
          <td style="text-align:center;font-weight:700;">${qtdPorKit} ${unitMat ? unitMat.unidade : 'UN'}</td>
          <td style="text-align:center;font-weight:900;color:${suficiente ? 'var(--text)' : 'var(--red)'};">${totalReq}</td>
          <td style="text-align:center;font-weight:800;">${estAtual}</td>
          <td style="text-align:center;">
            ${suficiente 
              ? '<span class="badge" style="background:#dcfce7;color:#166534;font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:4px;">&#10003; Suficiente</span>' 
              : `<span class="badge" style="background:#fee2e2;color:#991b1b;font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:4px;">Faltam ${totalReq - estAtual}</span>`
            }
          </td>
        </tr>
      `;
    }).join('');

    const btn = document.getElementById('btnConfirmarMontagem');
    if (btn) {
      btn.disabled = !allSufficient;
      btn.style.opacity = allSufficient ? '1' : '0.5';
    }
  },

  async confirmarMontagemKit() {
    const kitId = document.getElementById('montarKitId')?.value;
    const qtd = parseInt(document.getElementById('montarKitQtdInput')?.value, 10) || 1;
    const obs = document.getElementById('montarKitObsInput')?.value?.trim() || '';

    if (!confirm(`Confirmar a montagem de ${qtd} kit(s)? As peças unitárias serão debitadas do estoque automaticamente.`)) return;

    try {
      const res = await fetch(`/cme/api/materiais/${kitId}/montar-kit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantidade: qtd, observacao: obs })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Kit montado com sucesso!');
        document.getElementById('modalMontarKit').style.display = 'none';
        window.location.reload();
      } else {
        alert(data.error || 'Erro ao montar kit.');
      }
    } catch (e) {
      alert('Erro de conexão ao montar kit.');
    }
  },

  // ─── DESMONTAGEM DE KITS ───
  async confirmarDesmontagemKit() {
    const kitId = document.getElementById('desmontarKitId')?.value;
    const qtd = parseInt(document.getElementById('desmontarKitQtd')?.value, 10) || 1;
    const motivo = document.getElementById('desmontarKitMotivo')?.value?.trim() || '';

    if (!confirm(`Confirmar a desmontagem de ${qtd} kit(s)? As peças unitárias retornarão ao estoque.`)) return;

    try {
      const res = await fetch(`/cme/api/materiais/${kitId}/desmontar-kit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantidade: qtd, observacao: motivo })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Kit desmontado com sucesso!');
        document.getElementById('modalDesmontarKit').style.display = 'none';
        window.location.reload();
      } else {
        alert(data.error || 'Erro ao desmontar kit.');
      }
    } catch (e) {
      alert('Erro de conexão ao desmontar kit.');
    }
  },

  // ─── COMPOSIÇÃO / RECEITA DO KIT ───
  async openComposicaoModal(kitId) {
    try {
      let list = window.CME_MATERIAIS_CACHE;
      if (!list || list.length === 0) {
        const res = await fetch('/cme/api/materiais');
        list = await res.json();
        window.CME_MATERIAIS_CACHE = list;
      }
      this.currentKitAllMaterials = list;

      const kit = list.find(m => m.id === kitId);
      if (!kit) return alert('Kit não encontrado.');
      this.currentKitData = JSON.parse(JSON.stringify(kit)); // Deep copy

      document.getElementById('compKitId').value = kit.id;
      document.getElementById('compKitTitle').textContent = `Receita de Composição: ${kit.nome}`;

      // Preenche select de materiais unitários
      const select = document.getElementById('compSelectMaterial');
      const unitarios = list.filter(m => m.tipo_item !== 'kit' && m.id !== kit.id);
      
      select.innerHTML = '<option value="">-- Selecione uma peça unitária / instrumental --</option>' + 
        unitarios.map(u => `<option value="${u.id}" data-nome="${u.nome}" data-codigo="${u.codigo}">[${u.codigo}] ${u.nome} (Estoque: ${u.estoque_atual || 0} ${u.unidade || 'UN'})</option>`).join('');

      document.getElementById('compInputQtd').value = 1;

      this.renderComposicaoTable();
      document.getElementById('modalComposicaoKit').style.display = 'flex';
    } catch (e) {
      alert('Erro ao carregar receita do kit.');
    }
  },

  renderComposicaoTable() {
    const kit = this.currentKitData;
    const tbody = document.getElementById('compTableBody');
    if (!tbody || !kit) return;

    const comps = kit.composicao || [];
    if (comps.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--text-muted);">Nenhum item unitário adicionado a este kit ainda. Use o seletor acima para montar a receita.</td></tr>';
      return;
    }

    tbody.innerHTML = comps.map((c, idx) => `
      <tr>
        <td><strong style="color:var(--primary-deep);">${c.material_codigo || ''}</strong></td>
        <td><strong>${c.material_nome}</strong></td>
        <td style="text-align:center;">
          <input type="number" min="1" value="${c.quantidade || 1}" class="form-control-sm" style="width:70px;text-align:center;display:inline-block;" onchange="cmeAdmin.updateComposicaoQtd(${idx}, this.value)">
        </td>
        <td style="text-align:center;">
          <button type="button" class="btn-ctrl btn-ctrl-danger" style="padding:2px 8px;font-size:0.75rem;" onclick="cmeAdmin.removerItemReceita(${idx})">&times;</button>
        </td>
      </tr>
    `).join('');
  },

  adicionarItemReceita() {
    const select = document.getElementById('compSelectMaterial');
    const matId = select?.value;
    const qtd = parseInt(document.getElementById('compInputQtd')?.value, 10) || 1;

    if (!matId) return alert('Selecione uma peça unitária.');

    const opt = select.selectedOptions[0];
    const nome = opt.getAttribute('data-nome');
    const codigo = opt.getAttribute('data-codigo');

    if (!this.currentKitData.composicao) this.currentKitData.composicao = [];

    const existingIdx = this.currentKitData.composicao.findIndex(c => c.material_id === matId);
    if (existingIdx !== -1) {
      this.currentKitData.composicao[existingIdx].quantidade += qtd;
    } else {
      this.currentKitData.composicao.push({
        material_id: matId,
        material_codigo: codigo,
        material_nome: nome,
        quantidade: qtd
      });
    }

    select.value = '';
    document.getElementById('compInputQtd').value = 1;
    this.renderComposicaoTable();
  },

  updateComposicaoQtd(idx, val) {
    if (!this.currentKitData?.composicao?.[idx]) return;
    this.currentKitData.composicao[idx].quantidade = Math.max(1, parseInt(val, 10) || 1);
  },

  removerItemReceita(idx) {
    if (!this.currentKitData?.composicao) return;
    this.currentKitData.composicao.splice(idx, 1);
    this.renderComposicaoTable();
  },

  async salvarReceitaKit() {
    const kit = this.currentKitData;
    if (!kit) return;

    try {
      const res = await fetch(`/cme/api/materiais/${kit.id}/composicao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ composicao: kit.composicao || [] })
      });
      const data = await res.json();
      if (data.success) {
        alert('Receita do kit atualizada com sucesso!');
        document.getElementById('modalComposicaoKit').style.display = 'none';
        window.location.reload();
      } else {
        alert(data.error || 'Erro ao salvar composição.');
      }
    } catch (e) {
      alert('Erro de conexão ao salvar receita do kit.');
    }
  },

  // ═══════════════════════════════════════════════════════════════════════
  // ARTIGOS SEMI-CRÍTICOS & CRÍTICOS (SIG - CME)
  // ═══════════════════════════════════════════════════════════════════════

  scCurrentFilter: 'todos',

  setSemicriticoFilter(filterType) {
    this.scCurrentFilter = filterType;
    document.querySelectorAll('.btn-filter-pill').forEach(btn => btn.classList.remove('active'));
    const btn = document.getElementById(`sc-pill-${filterType}`);
    if (btn) btn.classList.add('active');
    this.filterSemicriticosTable();
  },

  filterSemicriticosTable() {
    const q = (document.getElementById('searchSemicriticoInput')?.value || '').toLowerCase().trim();
    const filter = this.scCurrentFilter || 'todos';
    const rows = document.querySelectorAll('#semicriticos-table-body tr');

    rows.forEach(r => {
      if (!r.id || !r.id.startsWith('row-sc-')) return;
      const text = r.textContent.toLowerCase();
      const matchText = !q || text.includes(q);

      let matchFilter = true;
      if (filter === 'compra') matchFilter = r.getAttribute('data-compra') === 'true';
      else if (filter === 'reparo') matchFilter = r.getAttribute('data-reparo') === 'true';
      else if (filter === 'avaria') matchFilter = r.getAttribute('data-avaria') === 'true';
      else if (filter === 'almox') matchFilter = r.getAttribute('data-almox') === 'true';

      r.style.display = (matchText && matchFilter) ? '' : 'none';
    });
  },

  async deleteSemicritico(id) {
    if (!confirm('Deseja realmente excluir este artigo semi-crítico do inventário?')) return;
    try {
      const res = await fetch(`/cme/api/semicriticos/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        alert('Item excluído com sucesso!');
        const row = document.getElementById(`row-sc-${id}`);
        if (row) row.remove();
      } else {
        alert(data.error || 'Erro ao excluir item.');
      }
    } catch (e) {
      alert('Erro de comunicação ao excluir.');
    }
  },

  // ═══════════════════════════════════════════════════════════════════════
  // RELATÓRIO DIÁRIO POR TURNO (07:00 às 19:00 e 19:00 às 07:00)
  // ═══════════════════════════════════════════════════════════════════════

  async carregarRelatorioTurnos() {
    const data = document.getElementById('turno-date-select')?.value || '';
    const turno = document.getElementById('turno-shift-select')?.value || 'todos';
    const setor = document.getElementById('turno-sector-select')?.value || 'todos';

    try {
      const res = await fetch(`/cme/api/relatorio-turnos?data=${data}&turno=${turno}&setor=${setor}`);
      const rep = await res.json();

      if (!rep.success) throw new Error(rep.error || 'Erro ao buscar dados do turno');

      // 1. Atualizar Cabeçalho Oficial de Impressão
      const dateFormatted = data ? data.split('-').reverse().join('/') : 'Hoje';
      let turnoLabel = 'Ciclo 24 Horas (07:00 às 19:00 e 19:00 às 07:00)';
      if (turno === 'diurno') turnoLabel = 'Turno Diurno (07:00 às 19:00)';
      else if (turno === 'noturno') turnoLabel = 'Turno Noturno (19:00 às 07:00)';

      const printLabel = document.getElementById('print-turno-date-label');
      if (printLabel) printLabel.textContent = `Data: ${dateFormatted} | Turno: ${turnoLabel}`;

      // 2. Atualizar KPIs
      document.getElementById('rep-total-distribuido').textContent = rep.kpis.total_pedidos || 0;
      document.getElementById('rep-total-itens').textContent = rep.kpis.total_itens_distribuidos || 0;
      document.getElementById('rep-total-recolhido').textContent = rep.kpis.total_recolhimentos || 0;
      document.getElementById('rep-total-vencidos').textContent = rep.kpis.total_vencidos || 0;

      // 3. Tabela Distribuição Diária
      const tbDist = document.getElementById('rep-table-distribuicao');
      const badgeDist = document.getElementById('rep-badge-dist-count');
      if (badgeDist) badgeDist.textContent = `${rep.distribuicao.length} pedidos (${rep.kpis.total_itens_distribuidos} itens)`;

      if (tbDist) {
        if (!rep.distribuicao || rep.distribuicao.length === 0) {
          tbDist.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:16px;color:var(--text-muted);">Nenhuma distribuição de material estéril registrada neste turno/data.</td></tr>';
        } else {
          tbDist.innerHTML = rep.distribuicao.map(s => {
            const h = parseInt(s.hora.split(':')[0], 10);
            const t = (h >= 7 && h < 19) ? 'Diurno (07h-19h)' : 'Noturno (19h-07h)';
            const matList = (s.itens || []).map(i => `<span style="display:inline-block;background:#f1f5f9;padding:2px 6px;border-radius:4px;margin:2px 0;font-size:0.75rem;font-weight:700;"><strong>${i.quantidade}x</strong> ${i.material_nome}</span>`).join(' ');
            return `
              <tr>
                <td><strong>${s.id}</strong></td>
                <td>${s.hora}</td>
                <td><span class="badge" style="background:${t.startsWith('Diurno') ? '#fef3c7' : '#e0e7ff'};color:${t.startsWith('Diurno') ? '#92400e' : '#3730a3'};font-weight:800;font-size:0.7rem;padding:2px 6px;border-radius:4px;">${t}</span></td>
                <td><strong>${s.setor_nome}</strong></td>
                <td>${s.solicitante_nome}</td>
                <td>${matList}</td>
                <td><span class="badge ${s.is_urgent ? 'badge-urgent' : 'badge-routine'}">${s.is_urgent ? 'URGÊNCIA' : 'ROTINA'}</span></td>
                <td><span class="badge badge-${(s.status || 'pendente').toLowerCase()}">${s.status}</span></td>
              </tr>
            `;
          }).join('');
        }
      }

      // 4. Tabela Recolhimento de Contaminados
      const tbRec = document.getElementById('rep-table-recolhimento');
      const badgeRec = document.getElementById('rep-badge-rec-count');
      if (badgeRec) badgeRec.textContent = `${rep.recolhimentos.length} rondas (${rep.kpis.total_volumes_recolhidos} volumes)`;

      if (tbRec) {
        if (!rep.recolhimentos || rep.recolhimentos.length === 0) {
          tbRec.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:16px;color:var(--text-muted);">Nenhum recolhimento de materiais realizado no turno/data selecionado.</td></tr>';
        } else {
          tbRec.innerHTML = rep.recolhimentos.map(r => {
            const h = parseInt((r.hora || '00:00').split(':')[0], 10);
            const t = (h >= 7 && h < 19) ? 'Diurno (07h-19h)' : 'Noturno (19h-07h)';
            return `
              <tr>
                <td><strong>${r.id}</strong></td>
                <td>${r.hora || '-'}</td>
                <td><span class="badge" style="background:${t.startsWith('Diurno') ? '#fef3c7' : '#e0e7ff'};color:${t.startsWith('Diurno') ? '#92400e' : '#3730a3'};font-weight:800;font-size:0.7rem;padding:2px 6px;border-radius:4px;">${t}</span></td>
                <td><strong>${r.setor_nome}</strong></td>
                <td>${r.solicitante_nome || r.solicitante || '-'}</td>
                <td>${r.descricao_itens || r.observacoes || 'Materiais contaminados para expurgo'}</td>
                <td><strong>${r.quantidade_volumes || 1} volume(s)</strong></td>
                <td><span class="badge" style="background:#ecfdf5;color:#065f46;font-weight:800;padding:2px 6px;border-radius:4px;">${r.status || 'RECOLHIDO'}</span></td>
              </tr>
            `;
          }).join('');
        }
      }

      // 5. Tabela de Vencidos
      const tbVenc = document.getElementById('rep-table-vencidos');
      const badgeVenc = document.getElementById('rep-badge-venc-count');
      if (badgeVenc) badgeVenc.textContent = `${rep.vencidos.length} notificações`;

      if (tbVenc) {
        if (!rep.vencidos || rep.vencidos.length === 0) {
          tbVenc.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:16px;color:var(--text-muted);">Nenhum material com esterilização vencida registrado neste turno.</td></tr>';
        } else {
          tbVenc.innerHTML = rep.vencidos.map(v => {
            const h = parseInt((v.hora || '00:00').split(':')[0], 10);
            const t = (h >= 7 && h < 19) ? 'Diurno (07h-19h)' : 'Noturno (19h-07h)';
            return `
              <tr>
                <td><strong>${v.id}</strong></td>
                <td>${v.hora || '-'}</td>
                <td><span class="badge" style="background:#fee2e2;color:#991b1b;font-weight:800;font-size:0.7rem;padding:2px 6px;border-radius:4px;">${t}</span></td>
                <td><strong>${v.setor_nome}</strong></td>
                <td>${v.descricao_itens || v.observacoes || 'Esterilização vencida'}</td>
                <td><strong>${v.quantidade_volumes || 1}</strong></td>
                <td>${v.recolhido_por || v.solicitante_nome || '-'}</td>
              </tr>
            `;
          }).join('');
        }
      }

      // 6. Quadro Consolidado dos 7 Setores
      const tbSet = document.getElementById('rep-table-setores-consolidado');
      if (tbSet) {
        tbSet.innerHTML = (rep.setores_resumo || []).map(s => `
          <tr>
            <td><strong>${s.sectorName}</strong></td>
            <td style="text-align:center;font-weight:700;color:#0284c7;">${s.distribuicao_diurno} itens</td>
            <td style="text-align:center;font-weight:700;color:#6366f1;">${s.distribuicao_noturno} itens</td>
            <td style="text-align:center;font-weight:900;color:var(--primary-deep);">${s.distribuicao_total_itens} itens</td>
            <td style="text-align:center;font-weight:700;color:#059669;">${s.recolhimento_diurno} vol</td>
            <td style="text-align:center;font-weight:700;color:#059669;">${s.recolhimento_noturno} vol</td>
            <td style="text-align:center;font-weight:800;color:${s.vencidos_total > 0 ? 'var(--red)' : 'var(--text-muted)'};">${s.vencidos_total}</td>
          </tr>
        `).join('');
      }

    } catch (err) {
      console.error('Erro ao carregar relatório por turno:', err);
    }
  },

  imprimirRelatorioTurno() {
    window.print();
  },

  exportarExcelTurno() {
    const data = document.getElementById('turno-date-select')?.value || '';
    const sector = document.getElementById('turno-sector-select')?.value || 'todos';
    window.location.href = `/cme/api/export/excel?inicio=${data}&fim=${data}&sectorId=${sector}`;
  },

  // ═══════════════════════════════════════════════════════════════════════
  // EXPORTAÇÃO & RELATÓRIOS OFICIAIS
  // ═══════════════════════════════════════════════════════════════════════

  async gerarRelatorioOficial() {
    return this.carregarRelatorioTurnos();
  },

  imprimirRelatorio() {
    window.print();
  },

  exportarExcel() {
    const start = document.getElementById('export-date-start')?.value || '';
    const end = document.getElementById('export-date-end')?.value || '';
    const sector = document.getElementById('export-sector-select')?.value || 'todos';
    window.location.href = `/cme/api/export/excel?inicio=${start}&fim=${end}&sectorId=${sector}`;
  },

  exportarCSV() {
    window.location.href = '/cme/api/export/csv';
  },

  filterTableRows(tbodyId, query) {
    const q = query.toLowerCase().trim();
    const rows = document.querySelectorAll(`#${tbodyId} tr`);
    rows.forEach(r => {
      const txt = r.textContent.toLowerCase();
      r.style.display = txt.includes(q) ? '' : 'none';
    });
  }
};

// Global instance setup
window.cmeAdmin = cmeAdmin;
document.addEventListener('DOMContentLoaded', () => cmeAdmin.init());
