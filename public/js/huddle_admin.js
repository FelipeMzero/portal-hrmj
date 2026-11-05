/* ═══ SAFETY HUDDLE ADMIN — ENTERPRISE DASHBOARD LOGIC ═══ */

(function () {
  'use strict';

  // Global State Storage
  window.huddleAdmin = {
    activeTab: 'tab-dashboard',
    dashData: null,
    prazosFilter: 'todos',
    chartDaily: null,
    chartSector: null,
    chartResp: null,

    switchTab: function (tabId) {
      const isPautaOnly = (window.huddlePermissions && window.huddlePermissions.isPautaOnly);
      if (isPautaOnly && tabId !== 'tab-pauta') {
        return;
      }

      document.querySelectorAll('.tab-pane').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.tab-link').forEach(el => el.classList.remove('active'));

      const targetPane = document.getElementById(tabId);
      const targetLink = document.querySelector(`.tab-link[data-tab="${tabId}"]`);

      if (targetPane) targetPane.classList.add('active');
      if (targetLink) targetLink.classList.add('active');

      this.activeTab = tabId;

      if (tabId === 'tab-dashboard' && typeof DashCarregar === 'function') {
        DashCarregar();
      } else if (tabId === 'tab-pauta' && typeof PautaCarregar === 'function') {
        PautaCarregar();
      }
    }
  };

  // SVGs for Top Ranking Medals
  const MEDAL_SVGS = {
    gold: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#fef08a" stroke="#eab308" stroke-width="1.8"/><text x="12" y="16" font-size="10" font-weight="900" text-anchor="middle" fill="#854d0e">1</text></svg>`,
    silver: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1.8"/><text x="12" y="16" font-size="10" font-weight="900" text-anchor="middle" fill="#475569">2</text></svg>`,
    bronze: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#ffedd5" stroke="#ea580c" stroke-width="1.8"/><text x="12" y="16" font-size="10" font-weight="900" text-anchor="middle" fill="#9a3412">3</text></svg>`
  };

  // Initialization on DOM Ready
  document.addEventListener('DOMContentLoaded', function () {
    const isPautaOnly = (window.huddlePermissions && window.huddlePermissions.isPautaOnly) || !document.getElementById('tab-dashboard');

    const today = new Date().toISOString().split('T')[0];
    const past30 = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

    const dStart = document.getElementById('dash-date-start');
    const dEnd = document.getElementById('dash-date-end');
    const pData = document.getElementById('pauta-data');
    const dExpStart = document.getElementById('export-date-start');
    const dExpEnd = document.getElementById('export-date-end');
    const dFreqStart = document.getElementById('export-freq-date-start');
    const dFreqEnd = document.getElementById('export-freq-date-end');

    if (dStart) dStart.value = past30;
    if (dEnd) dEnd.value = today;
    if (pData) pData.value = today;
    if (dExpStart) dExpStart.value = past30;
    if (dExpEnd) dExpEnd.value = today;
    if (dFreqStart) dFreqStart.value = past30;
    if (dFreqEnd) dFreqEnd.value = today;

    // Load appropriate initial tab
    if (isPautaOnly) {
      window.huddleAdmin.activeTab = 'tab-pauta';
      if (typeof PautaCarregar === 'function') {
        PautaCarregar();
      }
    } else {
      DashCarregar();
      InitSearchFilter();
    }
  });

  // ═══ DASHBOARD LOADER & CHART RENDERER ═══
  window.DashCarregar = function () {
    const inicio = document.getElementById('dash-date-start')?.value || '';
    const fim = document.getElementById('dash-date-end')?.value || '';

    $.getJSON(`/huddle/pauta/dashboard?inicio=${inicio}&fim=${fim}`, function (res) {
      window.huddleAdmin.dashData = res;

      // 1. Update KPI Values
      $('#dash-total-geral').text(res.total_geral || 0);
      $('#dash-total-resolvidas').text(res.total_resolvidas || 0);
      $('#dash-total-pendentes').text(res.total_pendentes || 0);
      $('#dash-taxa-resolucao').text((res.taxa_critica_24h !== undefined ? res.taxa_critica_24h : (res.taxa_mensal || 0)) + '%');
      $('#dash-taxa-critica').text((res.taxa_critica_24h !== undefined ? res.taxa_critica_24h : 100) + '%');
      $('#dash-taxa-geral').text((res.taxa_mensal || 0) + '%');
      $('#dash-total-criticas-sub').text(`${res.total_criticas || 0} Crítica(s) | ${(res.total_geral || 0) - (res.total_criticas || 0)} Rotina`);
      $('#dash-resolvidas-sub').text(`${res.total_resolvidas || 0} resolvidas (${res.criticas_no_prazo || 0} no prazo 24h)`);
      $('#dash-pendentes-sub').text(`${res.total_pendentes || 0} aguardando solução`);

      // Update Export tab copy
      $('#export-total-geral').text(res.total_geral || 0);
      $('#export-total-resolvidas').text(res.total_resolvidas || 0);
      $('#export-total-pendentes').text(res.total_pendentes || 0);
      const now = new Date();
      const nowStr = `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
      $('#print-date-label').text(`Gerado em: ${nowStr} | Período: ${inicio ? inicio.split('-').reverse().join('/') : '--'} até ${fim ? fim.split('-').reverse().join('/') : '--'}`);

      // 2. Render Charts
      RenderChartDaily(res.diario || []);
      RenderChartSector(res.setores || []);
      RenderChartResp(res.por_responsavel || []);

      // 3. Render Top e Menos Resolutivos
      RenderRanking(res.setores || [], res.menos_resolutivos || []);

      // 4. Render Sector Detail Table
      RenderSectorTable(res.setores || []);

      // 5. Render Responsible Detail Table
      RenderRespTable(res.por_responsavel || []);

      // 6. Render Prazos Table
      RenderPrazosTable(res.prazos || []);

      // 7. Render Export Tables
      RenderExportTables(res.setores || [], res.prazos || []);
    }).fail(function () {
      console.warn('Erro ao carregar dados do dashboard.');
    });
  };

  // Chart 1: Daily Evolution
  function RenderChartDaily(diario) {
    const ctx = document.getElementById('dashChartDaily');
    if (!ctx) return;

    if (window.huddleAdmin.chartDaily) window.huddleAdmin.chartDaily.destroy();

    const labels = diario.map(d => d.data.split('-').reverse().slice(0, 2).join('/'));
    const demandas = diario.map(d => d.demandas);
    const resolvidas = diario.map(d => d.resolvidas);
    const taxas = diario.map(d => d.taxa);

    window.huddleAdmin.chartDaily = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Demandas Identificadas',
            data: demandas,
            backgroundColor: 'rgba(225, 29, 72, 0.75)',
            borderRadius: 6
          },
          {
            label: 'Resolvidas',
            data: resolvidas,
            backgroundColor: 'rgba(5, 150, 105, 0.85)',
            borderRadius: 6
          },
          {
            label: 'Taxa Solução (%)',
            data: taxas,
            type: 'line',
            borderColor: '#dfa82a',
            backgroundColor: '#c69214',
            borderWidth: 3,
            pointRadius: 4,
            pointBackgroundColor: '#dfa82a',
            yAxisID: 'y1'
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
          y: { beginAtZero: true, title: { display: true, text: 'Qtd. Demandas' } },
          y1: { beginAtZero: true, max: 100, position: 'right', grid: { display: false }, title: { display: true, text: 'Taxa (%)' } }
        }
      }
    });
  }

  // Chart 2: Sector Distribution / Performance por Setor Responsável
  function RenderChartSector(setores) {
    const ctx = document.getElementById('dashChartSector');
    if (!ctx) return;

    if (window.huddleAdmin.chartSector) window.huddleAdmin.chartSector.destroy();

    const topSetores = (setores || []).filter(s => s.total > 0).slice(0, 8);
    const labels = topSetores.map(s => s.setor.length > 25 ? s.setor.substring(0, 23) + '...' : s.setor);
    const resolvidas = topSetores.map(s => s.resolvidas);
    const pendentes = topSetores.map(s => s.pendentes);

    window.huddleAdmin.chartSector = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'Resolvidas', data: resolvidas, backgroundColor: '#059669', borderRadius: 4 },
          { label: 'Pendentes', data: pendentes, backgroundColor: '#e11d48', borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Outfit', weight: '700' } } }
        },
        scales: {
          x: { stacked: true, beginAtZero: true, title: { display: true, text: 'Qtd. Demandas' } },
          y: { stacked: true, grid: { display: false } }
        }
      }
    });
  }

  // Chart 3: Performance por Responsável
  function RenderChartResp(responsaveis) {
    const ctx = document.getElementById('dashChartResp');
    if (!ctx) return;

    if (window.huddleAdmin.chartResp) window.huddleAdmin.chartResp.destroy();

    const list = (responsaveis || []).filter(r => r.total > 0).slice(0, 8);
    const labels = list.map(r => r.responsavel.length > 25 ? r.responsavel.substring(0, 23) + '...' : r.responsavel);
    const resolvidas = list.map(r => r.resolvidas);
    const pendentes = list.map(r => r.pendentes);

    window.huddleAdmin.chartResp = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'Resolvidas', data: resolvidas, backgroundColor: '#0284c7', borderRadius: 4 },
          { label: 'Pendentes', data: pendentes, backgroundColor: '#d97706', borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Outfit', weight: '700' } } }
        },
        scales: {
          x: { stacked: true, beginAtZero: true },
          y: { stacked: true, grid: { display: false } }
        }
      }
    });
  }

  // Render Rankings (Top e Menos Resolutivos)
  function RenderRanking(setores, menosResolutivos) {
    const container = document.getElementById('dash-ranking-container');
    const containerMenos = document.getElementById('dash-ranking-menos-container');

    if (container) {
      const sorted = [...(setores || [])].filter(s => s.total > 0).sort((a, b) => b.pct_resolucao - a.pct_resolucao || b.resolvidas - a.resolvidas).slice(0, 5);

      if (sorted.length === 0) {
        container.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:1rem;">Nenhum dado de setor no período.</div>`;
      } else {
        let html = '';
        sorted.forEach((item, idx) => {
          let medalSvg = `<span class="ranking-pos-num">#${idx + 1}</span>`;
          if (idx === 0) medalSvg = MEDAL_SVGS.gold;
          else if (idx === 1) medalSvg = MEDAL_SVGS.silver;
          else if (idx === 2) medalSvg = MEDAL_SVGS.bronze;

          html += `
            <div class="ranking-item">
              <div class="ranking-left">
                <div class="ranking-pos">${medalSvg}</div>
                <div class="ranking-info">
                  <span class="ranking-setor">${item.setor}</span>
                  <span class="ranking-stats">${item.resolvidas} de ${item.total} demandas solucionadas</span>
                </div>
              </div>
              <div class="ranking-right">
                <div class="ranking-pct-bar">
                  <div class="ranking-pct-fill" style="width:${item.pct_resolucao}%"></div>
                </div>
                <span class="ranking-pct-num">${item.pct_resolucao}%</span>
              </div>
            </div>
          `;
        });
        container.innerHTML = html;
      }
    }

    if (containerMenos) {
      const listMenos = (menosResolutivos && menosResolutivos.length > 0)
        ? menosResolutivos.slice(0, 5)
        : [...(setores || [])].filter(s => s.pendentes > 0).sort((a, b) => b.pendentes - a.pendentes || a.pct_resolucao - b.pct_resolucao).slice(0, 5);

      if (listMenos.length === 0) {
        containerMenos.innerHTML = `
          <div style="text-align:center;color:#059669;padding:1.2rem;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            Excelente! 100% das demandas foram resolvidas, sem pendências em aberto.
          </div>`;
      } else {
        let html = '';
        listMenos.forEach((item, idx) => {
          html += `
            <div class="ranking-item" style="border-left: 3px solid #e11d48;">
              <div class="ranking-left">
                <div class="ranking-pos" style="color:#e11d48;font-weight:800;">#${idx + 1}</div>
                <div class="ranking-info">
                  <span class="ranking-setor" style="color:#991b1b;font-weight:700;">${item.setor}</span>
                  <span class="ranking-stats" style="color:#b91c1c;">${item.pendentes} pendência(s) de ${item.total} demanda(s)</span>
                </div>
              </div>
              <div class="ranking-right">
                <div class="ranking-pct-bar" style="background:#fee2e2;">
                  <div class="ranking-pct-fill" style="width:${item.pct_resolucao}%;background:#e11d48;"></div>
                </div>
                <span class="ranking-pct-num" style="color:#e11d48;">${item.pct_resolucao}%</span>
              </div>
            </div>
          `;
        });
        containerMenos.innerHTML = html;
      }
    }
  }

  // Render Sector Table
  function RenderSectorTable(setores) {
    const tbody = document.getElementById('dash-table-body');
    if (!tbody) return;

    if (setores.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-table">Nenhum setor registrado.</td></tr>`;
      return;
    }

    let html = '';
    setores.forEach((s, idx) => {
      html += `
        <tr>
          <td><strong>#${idx + 1}</strong></td>
          <td><strong>${s.setor}</strong></td>
          <td>${s.total}</td>
          <td><span style="color:#16a34a;font-weight:700;">${s.resolvidas}</span></td>
          <td><span style="color:#dc2626;font-weight:700;">${s.pendentes}</span></td>
          <td>
            <div class="pct-bar">
              <div class="pct-fill" style="width:${s.pct_resolucao}%"></div>
              <span>${s.pct_resolucao}%</span>
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  // Render Responsible Table
  function RenderRespTable(responsaveis) {
    const tbody = document.getElementById('dash-table-responsavel-body');
    if (!tbody) return;

    if (responsaveis.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-table">Nenhum responsável registrado.</td></tr>`;
      return;
    }

    let html = '';
    responsaveis.forEach(r => {
      const total = r.total || 0;
      const res = r.resolvidas || 0;
      const pct = total > 0 ? Math.round((res / total) * 100) : 0;

      html += `
        <tr>
          <td><strong>${r.responsavel}</strong></td>
          <td>${total}</td>
          <td><span style="color:#16a34a;font-weight:700;">${res}</span></td>
          <td><span style="color:#dc2626;font-weight:700;">${r.pendentes || 0}</span></td>
          <td>
            <div class="pct-bar">
              <div class="pct-fill" style="width:${pct}%"></div>
              <span>${pct}%</span>
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  // Render Prazos Table
  function RenderPrazosTable(prazos) {
    const tbody = document.getElementById('dash-table-prazos-body');
    const counter = document.getElementById('prazos-counter');
    if (!tbody) return;

    const currentFilter = window.huddleAdmin.prazosFilter;
    const filtered = (prazos || []).filter(p => {
      if (currentFilter === 'todos') return true;
      return p.status === currentFilter;
    });

    if (counter) counter.innerText = (prazos || []).filter(p => p.status !== 'Resolvido').length || '';

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="11" class="empty-table">Nenhuma demanda encontrada no filtro selecionado.</td></tr>`;
      return;
    }

    let html = '';
    filtered.forEach(p => {
      let statusBadge = `<span class="status-pill status-andamento">Em Andamento</span>`;
      if (p.status === 'Resolvido') statusBadge = `<span class="status-pill status-resolvido">Resolvido</span>`;
      else if (p.status === 'Pendente') statusBadge = `<span class="status-pill status-pendente">Pendente</span>`;

      // Criticidade Badge
      const isCritica = (p.critica === 'SIM' || p.critica === true);
      const criticaBadge = isCritica
        ? `<span class="status-pill" style="background:#fee2e2;color:#b91c1c;font-weight:700;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:middle;margin-right:2px;"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/></svg> Crítica (24h)</span>`
        : `<span class="status-pill" style="background:#f1f5f9;color:#64748b;">Rotina</span>`;

      // SLA 24 Horas Badge
      let slaBadge = `<span class="tempo-badge tempo-pending">-</span>`;
      if (p.status === 'Resolvido') {
        if (p.resolvido_no_prazo) {
          slaBadge = `<span class="tempo-badge tempo-fast" title="Resolvido no prazo de 24h">No Prazo (≤24h)</span>`;
        } else {
          const dText = p.tempo_resolucao_dias !== null && p.tempo_resolucao_dias !== undefined ? `${p.tempo_resolucao_dias}d` : 'fora';
          slaBadge = `<span class="tempo-badge tempo-slow" title="Resolvido fora da meta de 24h">Fora do Prazo (${dText})</span>`;
        }
      } else {
        if (isCritica) {
          slaBadge = `<span class="tempo-badge tempo-slow" title="Demanda crítica com prazo de 24h">Atenção Crítica</span>`;
        } else {
          slaBadge = `<span class="tempo-badge tempo-warn" title="Em acompanhamento normal">Em Aberto</span>`;
        }
      }

      const dFormatted = p.data ? p.data.split('-').reverse().join('/') : '-';
      const dResFormatted = p.data_resolucao ? p.data_resolucao.split('-').reverse().join('/') : '-';

      const actionCell = p.status === 'Resolvido'
        ? `<span style="color:#16a34a;font-weight:700;font-size:0.8rem;display:inline-flex;align-items:center;gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Resolvido</span>`
        : `<button type="button" class="btn-ctrl btn-ctrl-success" style="padding:4px 10px;font-size:0.78rem;" onclick="resolverDemandaMatriz('${p.data}', '${(p.area || '').replace(/'/g, "\\'")}', ${p.index !== undefined ? p.index : 0}, this)" title="Fechar e salvar com a data e hora atual">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Fechar & Salvar
           </button>`;

      html += `
        <tr>
          <td><strong>${dFormatted}</strong></td>
          <td><span class="status-pill" style="background:#f1f5f9;color:#334155;">${p.area}</span></td>
          <td><strong>${p.setor_responsavel || p.responsavel || '-'}</strong></td>
          <td>${criticaBadge}</td>
          <td style="max-width:280px;line-height:1.3;">${p.demanda}</td>
          <td>${p.prazo || '24h (Padrão)'}</td>
          <td>${statusBadge}</td>
          <td>${dResFormatted}</td>
          <td>${slaBadge}</td>
          <td style="max-width:220px;font-size:0.78rem;color:#64748b;">${p.retorno || '-'}</td>
          <td style="text-align:center;">${actionCell}</td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  // Filter Prazos Matrix
  window.FiltrarPrazos = function (status) {
    window.huddleAdmin.prazosFilter = status;

    document.querySelectorAll('.prazos-filter-btn').forEach(btn => {
      if (btn.getAttribute('data-filter') === status) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    const dashData = window.huddleAdmin.dashData;
    if (dashData && dashData.prazos) {
      RenderPrazosTable(dashData.prazos);
    }
  };

  // Render Export Tables
  function RenderExportTables(setores, prazos) {
    const tSetores = document.getElementById('export-table-setores');
    const tPrazos = document.getElementById('export-table-prazos');

    if (tSetores) {
      let html = '';
      setores.forEach(s => {
        html += `
          <tr>
            <td><strong>${s.setor}</strong></td>
            <td>${s.total}</td>
            <td>${s.resolvidas}</td>
            <td>${s.pendentes}</td>
            <td><strong>${s.pct_resolucao}%</strong></td>
          </tr>
        `;
      });
      tSetores.innerHTML = html || `<tr><td colspan="5" class="empty-table">Sem dados.</td></tr>`;
    }

    if (tPrazos) {
      let html = '';
      prazos.forEach(p => {
        html += `
          <tr>
            <td>${p.data ? p.data.split('-').reverse().join('/') : '-'}</td>
            <td>${p.area}</td>
            <td>${p.setor_responsavel || p.responsavel || '-'}</td>
            <td>${p.critica === 'SIM' ? 'Crítica (24h)' : 'Rotina'}</td>
            <td>${p.demanda}</td>
            <td>${p.prazo || '24h'}</td>
            <td>${p.status || '-'}</td>
            <td>${p.retorno || '-'}</td>
          </tr>
        `;
      });
      tPrazos.innerHTML = html || `<tr><td colspan="8" class="empty-table">Sem demandas.</td></tr>`;
    }
  }

  // ═══ PAUTA DIÁRIA ENGINE (FULL TABLES) ═══
  window.PautaCarregar = function () {
    const dataStr = document.getElementById('pauta-data')?.value || new Date().toISOString().split('T')[0];

    $.getJSON('/huddle/pauta/estrutura', function (estrutura) {
      $.getJSON(`/huddle/pauta/get?data=${dataStr}`, function (res) {
        RenderPautaForm(estrutura || [], res.pauta || {}, dataStr, res.locked);
      });
    });
  };

  function RenderPautaForm(estrutura, pautaSalva, pautaDate, isLocked) {
    const container = document.getElementById('pauta-container');
    if (!container) return;

    let html = '';
    const areasMap = (pautaSalva && pautaSalva.areas) || pautaSalva || {};

    (estrutura || []).forEach(grupo => {
      const isAssistencial = (grupo.tipo || '').toUpperCase().includes('ASSISTENCIAL');

      html += `
        <div class="pauta-grupo-block">
          <div class="pauta-grupo-title-banner">${grupo.tipo || 'GERAL'}</div>
      `;

      (grupo.areas || []).forEach(area => {
        const areaDados = areasMap[area.nome] || {};
        const perguntasSalvas = areaDados.perguntas || [];

        html += `
          <div class="pauta-area-table-card">
            <div class="pauta-area-name-bar">${area.nome}</div>
            <div class="table-responsive">
              <table class="pauta-table-inputs">
                <thead>
                  <tr>
                    <th style="width:20%;">Pergunta</th>
                    <th style="width:8%;">Confirmação</th>
                    <th style="width:7%;">Crítica?</th>
                    <th style="width:12%;">Responsável</th>
                    <th style="width:9%;">Status</th>
                    <th style="width:7%;">Prazo</th>
                    <th style="width:15%;">Demanda / Problema</th>
                    <th style="width:8%;">Retorno / Feedback</th>
                    <th style="width:7%;">Data Resolução</th>
                    <th style="width:7%;text-align:center;">Ação</th>
                  </tr>
                </thead>
                <tbody>
        `;

        (area.perguntas || []).forEach((qObj, qIdx) => {
          const salva = perguntasSalvas[qIdx] || {};
          const perguntaText = typeof qObj === 'string' ? qObj : (qObj.texto || '');
          const isApenasInformativo = !!qObj.apenasInformativo;
          const isNumero = qObj.tipo === 'numero';
          const isPorcentagem = qObj.tipo === 'porcentagem';
          const isSimNaoQtd = qObj.tipo === 'simnao_qtd';

          const confirmacaoVal = salva.confirmacao || '';
          const quantidadeVal = salva.quantidade || '';
          const respostaVal = salva.resposta || '';

          const demandaVal = salva.demanda || '';
          const responsavelVal = salva.responsavel || '';
          const rawStatus = salva.status || '';
          const statusVal = isAssistencial ? '' : rawStatus;
          const criticaVal = salva.critica || 'NAO';
          const prazoVal = salva.prazo || '';
          const retornoVal = salva.retorno || '';
          const dataResolucaoVal = salva.data_resolucao || '';

          const dis = isLocked ? 'disabled' : '';

          let confirmacaoCellHtml = '';
          if (isSimNaoQtd) {
            confirmacaoCellHtml = `
              <div style="display:flex;gap:4px;align-items:center;">
                <select class="pauta-confirmacao" data-area="${area.nome}" data-idx="${qIdx}" style="flex:1;" ${dis}>
                  <option value="" ${!confirmacaoVal ? 'selected' : ''}></option>
                  <option value="SIM" ${confirmacaoVal === 'SIM' ? 'selected' : ''}>SIM</option>
                  <option value="NAO" ${confirmacaoVal === 'NAO' ? 'selected' : ''}>NAO</option>
                  <option value="Ausente" ${confirmacaoVal === 'Ausente' ? 'selected' : ''}>Ausente</option>
                </select>
                <input type="number" class="pauta-quantidade" data-area="${area.nome}" data-idx="${qIdx}" value="${quantidadeVal}" placeholder="Qtd" min="0" style="width:58px;" ${dis}>
              </div>
            `;
          } else if (isPorcentagem) {
            confirmacaoCellHtml = `
              <div style="display:flex;align-items:center;gap:4px;">
                <input type="number" class="pauta-confirmacao" data-area="${area.nome}" data-idx="${qIdx}" value="${confirmacaoVal || respostaVal}" placeholder="0" min="0" max="100" style="flex:1;" ${dis}>
                <span style="font-weight:800;color:var(--text-muted);">%</span>
              </div>
            `;
          } else if (isNumero) {
            confirmacaoCellHtml = `
              <input type="number" class="pauta-confirmacao" data-area="${area.nome}" data-idx="${qIdx}" value="${confirmacaoVal || respostaVal}" placeholder="0" min="0" ${dis}>
            `;
          } else {
            confirmacaoCellHtml = `
              <select class="pauta-confirmacao" data-area="${area.nome}" data-idx="${qIdx}" ${dis}>
                <option value="" ${!confirmacaoVal && !respostaVal ? 'selected' : ''}></option>
                <option value="SIM" ${confirmacaoVal === 'SIM' || respostaVal === 'SIM' ? 'selected' : ''}>SIM</option>
                <option value="NAO" ${confirmacaoVal === 'NAO' || respostaVal === 'NAO' ? 'selected' : ''}>NAO</option>
                <option value="Ausente" ${confirmacaoVal === 'Ausente' || respostaVal === 'Ausente' ? 'selected' : ''}>Ausente</option>
              </select>
            `;
          }

          if (isApenasInformativo) {
            html += `
              <tr class="pauta-row-item pauta-row-informativo" data-area="${area.nome}" data-idx="${qIdx}" data-informativo="true" data-is-assistencial="${isAssistencial ? 'true' : 'false'}">
                <td class="pauta-q-text" style="font-weight:600;line-height:1.3;color:var(--text);">${perguntaText}</td>
                <td>${confirmacaoCellHtml}</td>
                <td colspan="8" style="background:#f8fafc;color:#64748b;font-size:0.8rem;font-style:italic;text-align:center;padding:10px;">
                  <span style="display:inline-flex;align-items:center;gap:5px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    Comunicação assistencial / informativo diário (não gera demanda)
                  </span>
                </td>
              </tr>
            `;
            return;
          }

          const SETORES_CENTROS_CUSTO = [
            'Agência Transfusional - HRMJ',
            'Almoxarifado - HRMJ',
            'Auditoria de Prontuários - HRMJ',
            'CAF - Central de Abastecimento Farmacêutico - HRMJ',
            'CCIH - Serviço de Controle de Infecção Hospitalar - HRMJ',
            'Centro Cirúrgico - HRMJ',
            'CME - Central de Materiais Esterilizados - HRMJ',
            'Diretoria Geral - HRMJ',
            'Diretoria Técnica - HRMJ',
            'Engenharia Clínica - HRMJ',
            'Farmácia Centro Cirúrgico - HRMJ',
            'Farmácia Satélite UI - HRMJ',
            'Farmácia UTI - HRMJ',
            'Faturamento - HRMJ',
            'Fisioterapia - HRMJ',
            'Gente e Gestão RH - HRMJ',
            'Gente e Gestão - NEP - HRMJ',
            'Gestão Administrativa / Financeiro - HRMJ',
            'Gestão Assistencial - HRMJ',
            'Higienização / Limpeza - HRMJ',
            'Laboratório - HRMJ',
            'Lavanderia - HRMJ',
            'Manutenção - HRMJ',
            'NIR - Núcleo Interno de Regulação - HRMJ',
            'NQSP - Núcleo de Qualidade e Segurança do Paciente - HRMJ',
            'Núcleo Técnico Farmacêutico - HRMJ',
            'Nutrição / Produção - HRMJ',
            'Operações - HRMJ',
            'Pronto Atendimento - HRMJ',
            'Psicologia - HRMJ',
            'Recepção Ambulatório - HRMJ',
            'Recepção Pronto Atendimento - HRMJ',
            'Recepção Unidade de Internação - HRMJ',
            'SADT - HRMJ',
            'SAME - Serviço de Arquivo Médico e Estatística - HRMJ',
            'SAU - Serviço de Atendimento ao Usuário - HRMJ',
            'Serviço Social - HRMJ',
            'TI - Tecnologia da Informação - HRMJ',
            'Unidade de Internação - HRMJ',
            'UTI Adulto - HRMJ'
          ];

          let respSelectOptions = `<option value="">Selecione o Centro de Custo / Setor...</option>`;
          SETORES_CENTROS_CUSTO.forEach(s => {
            const selectedStr = (responsavelVal && (responsavelVal === s || responsavelVal.toLowerCase() === s.toLowerCase())) ? 'selected' : '';
            respSelectOptions += `<option value="${s}" ${selectedStr}>${s}</option>`;
          });
          if (responsavelVal && !SETORES_CENTROS_CUSTO.some(s => s.toLowerCase() === responsavelVal.toLowerCase())) {
            respSelectOptions += `<option value="${responsavelVal}" selected>${responsavelVal}</option>`;
          }

          let dotColor = '#ffffff';
          let dotBorder = '#cbd5e1';
          if (!isAssistencial) {
            if (statusVal === 'Resolvido') { dotColor = '#10b981'; dotBorder = '#059669'; }
            else if (statusVal === 'Pendente') { dotColor = '#ef4444'; dotBorder = '#dc2626'; }
            else if (statusVal === 'Em Andamento') { dotColor = '#f59e0b'; dotBorder = '#d97706'; }
          }

          html += `
            <tr class="pauta-row-item" data-area="${area.nome}" data-idx="${qIdx}" data-is-assistencial="${isAssistencial ? 'true' : 'false'}" data-saved-status="${rawStatus}">
              <td class="pauta-q-text" style="font-weight:600;line-height:1.3;color:var(--text);">${perguntaText}</td>
              <td>${confirmacaoCellHtml}</td>
              <td>
                <select class="pauta-critica" ${dis} style="font-size:0.8rem;">
                  <option value="NAO" ${criticaVal !== 'SIM' ? 'selected' : ''}>Não</option>
                  <option value="SIM" ${criticaVal === 'SIM' ? 'selected' : ''} style="color:#b91c1c;font-weight:700;">Sim (24h)</option>
                </select>
              </td>
              <td><select class="pauta-responsavel" ${dis}>${respSelectOptions}</select></td>
              <td>
                <div style="display:flex;align-items:center;gap:5px;">
                  <span class="pauta-status-dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${dotColor};border:1.5px solid ${dotBorder};flex-shrink:0;" title="${isAssistencial ? 'Status em branco (oculto para visualização)' : (statusVal || 'Em branco')}"></span>
                  <select class="pauta-status" ${dis} style="flex:1;">
                    <option value="" ${!statusVal ? 'selected' : ''}>⚪ Em branco</option>
                    <option value="Pendente" ${statusVal === 'Pendente' ? 'selected' : ''}>🔴 Pendente</option>
                    <option value="Em Andamento" ${statusVal === 'Em Andamento' ? 'selected' : ''}>🟡 Em Andamento</option>
                    <option value="Resolvido" ${statusVal === 'Resolvido' ? 'selected' : ''}>🟢 Resolvido</option>
                  </select>
                </div>
              </td>
              <td><input type="text" class="pauta-prazo" value="${prazoVal}" placeholder="Prazo..." ${dis}></td>
              <td><textarea class="pauta-demanda" rows="2" style="min-height:54px;resize:vertical;" placeholder="Descrever demandas/problemas..." ${dis}>${demandaVal}</textarea></td>
              <td><input type="text" class="pauta-retorno" value="${retornoVal}" placeholder="Retorno / Feedback..." ${dis}></td>
              <td><input type="date" class="pauta-data-resolucao" value="${dataResolucaoVal}" ${dis}></td>
              <td style="text-align:center;">
                <button type="button" class="btn-ctrl btn-ctrl-success" style="padding:4px 8px;font-size:0.75rem;" onclick="fecharESalvarLinha(this)" title="Marcar como Resolvido e Salvar com a Data e Hora Atual" ${dis}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Fechar & Salvar
                </button>
              </td>
            </tr>
          `;
        });

        html += `
                </tbody>
              </table>
            </div>
          </div>
        `;
      });

      html += `</div>`;
    });

    container.innerHTML = html;
  }

  // ═══ MANUAL RESOLUTIVIDADE RESOLUTION HANDLERS ═══
  window.fecharESalvarLinha = function (btn) {
    const now = new Date();
    const row = btn.closest('.pauta-row-item');
    if (!row) return;

    const statusSel = row.querySelector('.pauta-status');
    const dataInput = row.querySelector('.pauta-data-resolucao');
    const retornoInput = row.querySelector('.pauta-retorno');

    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const horaStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

    if (statusSel) statusSel.value = 'Resolvido';
    row.setAttribute('data-saved-status', 'Resolvido');
    if (dataInput) dataInput.value = todayStr;
    if (retornoInput && !retornoInput.value.trim()) {
      retornoInput.value = `Resolvido em ${todayStr.split('-').reverse().join('/')} às ${horaStr}`;
    }

    PautaSalvar();
  };

  window.resolverDemandaMatriz = function (dataPauta, areaNome, perguntaIdx, btn) {
    if (btn) btn.disabled = true;

    $.ajax({
      url: '/huddle/pauta/resolver',
      type: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({
        data: dataPauta,
        area: areaNome,
        index: perguntaIdx
      }),
      success: function (res) {
        if (res.error) {
          alert('Erro: ' + res.error);
          if (btn) btn.disabled = false;
          return;
        }
        DashCarregar();
      },
      error: function () {
        alert('Erro ao fechar demanda.');
        if (btn) btn.disabled = false;
      }
    });
  };

  // Save Pauta Form
  window.PautaSalvar = function () {
    const now = new Date();
    const dataStr = document.getElementById('pauta-data')?.value || now.toISOString().split('T')[0];

    const areasObj = {};

    document.querySelectorAll('.pauta-row-item').forEach(row => {
      const area = row.getAttribute('data-area');
      const idx = parseInt(row.getAttribute('data-idx'));

      if (!areasObj[area]) areasObj[area] = { perguntas: [] };

      const confirmacao = row.querySelector('.pauta-confirmacao')?.value || '';
      const quantidade = row.querySelector('.pauta-quantidade')?.value || '';
      const isInformativo = row.getAttribute('data-informativo') === 'true';
      const isAssistencial = row.getAttribute('data-is-assistencial') === 'true';
      const savedStatus = row.getAttribute('data-saved-status') || '';

      const critica = row.querySelector('.pauta-critica')?.value || 'NAO';
      const responsavel = row.querySelector('.pauta-responsavel')?.value || '';
      let status = row.querySelector('.pauta-status')?.value || '';
      const prazo = row.querySelector('.pauta-prazo')?.value || '';
      const demanda = row.querySelector('.pauta-demanda')?.value || '';
      const retorno = row.querySelector('.pauta-retorno')?.value || '';
      const dataResolucao = row.querySelector('.pauta-data-resolucao')?.value || '';

      if (isAssistencial) {
        if (!demanda.trim()) {
          status = '';
          row.setAttribute('data-saved-status', '');
        } else if (status) {
          // O usuário selecionou ativamente um status no dropdown para salvar
          row.setAttribute('data-saved-status', status);
        } else if (savedStatus) {
          // O dropdown estava na opção "⚪ Em branco", preserva o status gravado no banco
          status = savedStatus;
        }
      }

      areasObj[area].perguntas[idx] = {
        confirmacao,
        quantidade,
        resposta: confirmacao,
        critica: isInformativo ? 'NAO' : critica,
        responsavel: isInformativo ? '' : responsavel,
        status: isInformativo ? '' : status,
        prazo: isInformativo ? '' : prazo,
        demanda: isInformativo ? '' : demanda,
        retorno: isInformativo ? '' : retorno,
        data_resolucao: isInformativo ? '' : dataResolucao
      };
    });

    const payload = { data: dataStr, pauta: { areas: areasObj } };

    $.ajax({
      url: '/huddle/pauta/save',
      type: 'POST',
      contentType: 'application/json',
      data: JSON.stringify(payload),
      success: function (res) {
        if (res.error) {
          alert(res.error);
          return;
        }

        // Na parte de ASSISTENCIAL & GESTÃO CLÍNICA:
        // O status volta imediatamente a ficar branco (ícone branco) mesmo após salvar
        document.querySelectorAll('.pauta-row-item[data-is-assistencial="true"]').forEach(r => {
          const sel = r.querySelector('.pauta-status');
          if (sel) sel.value = '';
          const dot = r.querySelector('.pauta-status-dot');
          if (dot) {
            dot.style.background = '#ffffff';
            dot.style.borderColor = '#cbd5e1';
          }
        });

        const msgSuccess = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Pauta Salva com Sucesso!`;
        const msgDefault = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Dados Atualizados`;
        $('#pauta-save-indicator, #pauta-save-indicator-mob').html(msgSuccess);
        setTimeout(() => {
          $('#pauta-save-indicator, #pauta-save-indicator-mob').html(msgDefault);
        }, 3000);
        const canDash = window.huddlePermissions ? window.huddlePermissions.canViewPendencias : !!document.getElementById('tab-dashboard');
        if (canDash && typeof DashCarregar === 'function') {
          DashCarregar();
        }
      }
    });
  };

  // Listener para capturar quando o usuário altera o status na área assistencial
  $(document).on('change', '.pauta-row-item[data-is-assistencial="true"] .pauta-status', function () {
    const row = this.closest('.pauta-row-item');
    if (!row) return;
    if (this.value === '') {
      row.setAttribute('data-saved-status', '');
    } else {
      row.setAttribute('data-saved-status', this.value);
    }
  });

  // ═══ SESSION CONTROLS ═══
  window.openSession = function () {
    const inputVal = document.getElementById('session-time-input')?.value || document.getElementById('session-time-select')?.value;
    const minutes = Math.max(1, parseInt(inputVal) || 30);
    $.post('/huddle/admin/open', { minutes }, function () {
      location.reload();
    });
  };

  window.closeSession = function () {
    $.post('/huddle/admin/close', function () {
      location.reload();
    });
  };

  // ═══ SEARCH & GROUPING CONTROLS FOR CHECK-INS ═══
  function InitSearchFilter() {
    const input = document.getElementById('searchInput');
    if (!input) return;

    input.addEventListener('input', function () {
      const q = this.value.toLowerCase().trim();
      document.querySelectorAll('.record-row').forEach(row => {
        const name = row.getAttribute('data-name') || '';
        const user = row.getAttribute('data-user') || '';
        if (name.includes(q) || user.includes(q)) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }

  // ═══ EXPORT & PRINT HANDLERS ═══
  window.GerarRelatorioOficial = function () {
    const inicio = document.getElementById('export-date-start')?.value || '';
    const fim = document.getElementById('export-date-end')?.value || '';
    const statusFiltro = document.getElementById('export-status-select')?.value || 'todos';

    $.getJSON(`/huddle/pauta/dashboard?inicio=${inicio}&fim=${fim}`, function (res) {
      let prazos = res.prazos || [];
      if (statusFiltro !== 'todos') {
        prazos = prazos.filter(p => p.status === statusFiltro);
      }

      const totalPrazos = prazos.length;
      const totalResolvidas = prazos.filter(p => p.status === 'Resolvido').length;
      const totalPendentes = prazos.filter(p => p.status === 'Pendente').length;
      const taxa = totalPrazos > 0 ? Math.round((totalResolvidas / totalPrazos) * 100) : (res.taxa_mensal || 0);

      $('#export-total-geral').text(totalPrazos);
      $('#export-total-resolvidas').text(totalResolvidas);
      $('#export-total-pendentes').text(totalPendentes);
      $('#export-taxa-resolucao').text(taxa + '%');

      const now = new Date();
      const nowStr = `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
      $('#print-date-label').text(`Gerado em: ${nowStr} | Período: ${inicio ? inicio.split('-').reverse().join('/') : '--'} até ${fim ? fim.split('-').reverse().join('/') : '--'} | Status: ${statusFiltro === 'todos' ? 'Todos os Status' : statusFiltro}`);

      RenderExportTables(res.setores || [], prazos);

      document.querySelector('.printable-report-card')?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  // ═══ EXPORT & PRINT HANDLERS ═══

  // PAUTAS & DEMANDAS
  window.ExportPautasPDF = function () {
    const inicio = document.getElementById('export-date-start')?.value || '';
    const fim = document.getElementById('export-date-end')?.value || '';
    const status = document.getElementById('export-status-select')?.value || 'todos';
    window.open(`/huddle/pauta/relatorio/imprimir?inicio=${inicio}&fim=${fim}&status=${status}`, '_blank');
  };

  window.ExportPautasExcel = function () {
    const inicio = document.getElementById('export-date-start')?.value || '';
    const fim = document.getElementById('export-date-end')?.value || '';
    const status = document.getElementById('export-status-select')?.value || 'todos';
    window.location.href = `/huddle/pauta/export/excel?inicio=${inicio}&fim=${fim}&status=${status}&t=${Date.now()}`;
  };

  window.ExportPautasCSV = function () {
    const inicio = document.getElementById('export-date-start')?.value || '';
    const fim = document.getElementById('export-date-end')?.value || '';
    const status = document.getElementById('export-status-select')?.value || 'todos';
    window.location.href = `/huddle/pauta/export/csv?inicio=${inicio}&fim=${fim}&status=${status}&t=${Date.now()}`;
  };

  // FREQUÊNCIAS (PRESENÇAS)
  window.ExportFreqPDF = function () {
    const inicio = document.getElementById('export-freq-date-start')?.value || document.getElementById('att-filter-start')?.value || '';
    const fim = document.getElementById('export-freq-date-end')?.value || document.getElementById('att-filter-end')?.value || '';
    window.open(`/huddle/frequencias/relatorio/imprimir?inicio=${inicio}&fim=${fim}`, '_blank');
  };

  window.ExportFreqExcel = function () {
    const inicio = document.getElementById('export-freq-date-start')?.value || document.getElementById('att-filter-start')?.value || '';
    const fim = document.getElementById('export-freq-date-end')?.value || document.getElementById('att-filter-end')?.value || '';
    window.location.href = `/huddle/frequencias/export/excel?inicio=${inicio}&fim=${fim}&t=${Date.now()}`;
  };

  window.ExportFreqCSV = function () {
    const inicio = document.getElementById('export-freq-date-start')?.value || document.getElementById('att-filter-start')?.value || '';
    const fim = document.getElementById('export-freq-date-end')?.value || document.getElementById('att-filter-end')?.value || '';
    window.location.href = `/huddle/frequencias/export/csv?inicio=${inicio}&fim=${fim}&t=${Date.now()}`;
  };

  // Aliases for compatibility
  window.ExportImprimir = function () {
    window.ExportPautasPDF();
  };

  window.ExportCSV = function () {
    window.ExportPautasCSV();
  };

  window.toggleModoTablet = function () {
    const container = document.getElementById('pauta-container');
    const btn = document.getElementById('btn-modo-tablet');
    if (container) {
      container.classList.toggle('modo-round-tablet');
      if (btn) btn.classList.toggle('btn-ctrl-primary');
    }
  };

})();