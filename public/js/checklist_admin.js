
// ==========================================
// SWEETALERT2 HELPERS (ADDED AUTOMATICALLY)
// ==========================================
window.toastSuccess = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: msg, showConfirmButton: false, timer: 3000, timerProgressBar: true });
  } else { alert(msg); }
};
window.toastError = function(msg) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ toast: true, position: 'top-end', icon: 'error', title: msg, showConfirmButton: false, timer: 4000, timerProgressBar: true });
  } else { alert(msg); }
};
window.showAlert = function(msg, isError = false) {
  if (typeof Swal !== 'undefined') {
    Swal.fire({ icon: isError ? 'error' : 'warning', title: isError ? 'Erro' : 'Atenção', text: msg });
  } else { alert(msg); }
};


function animateCounter(id, endVal, isPercent = false) {
  const obj = document.getElementById(id);
  if (!obj) return;
  const duration = 1200;
  const target = parseFloat(endVal) || 0;
  const startVal = parseFloat(obj.getAttribute('data-val')) || 0;
  
  obj.setAttribute('data-val', target);

  let startTime = null;
  const step = (currentTime) => {
    if (!startTime) startTime = currentTime;
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    const currentVal = startVal + (target - startVal) * easeProgress;
    
    obj.textContent = isPercent ? currentVal.toFixed(1) + '%' : Math.round(currentVal);
    
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      obj.textContent = isPercent ? target.toFixed(1) + '%' : target;
    }
  };
  window.requestAnimationFrame(step);
}

// Checklist Admin - KPI Dashboard & Analytics Script
const BASE_URL = window.__CHECKLIST_BASE_URL__ || (window.location.pathname.startsWith('/homologacao/nqsp') ? '/homologacao/nqsp' : '/checklist');

let chartMetasInstance = null;
let chartSetoresInstance = null;
let chartDistribuicaoInstance = null;
let chartTopNCInstance = null;

document.addEventListener('DOMContentLoaded', () => {
  // Inicializa filtro com o MÊS ATUAL se os campos estiverem vazios
  const inputInicio = document.getElementById('filterDataInicio');
  const inputFim = document.getElementById('filterDataFim');
  if (inputInicio && inputFim && (!inputInicio.value || !inputFim.value)) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
    inputInicio.value = `${yyyy}-${mm}-01`;
    inputFim.value = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
  }
  updateQuickButtonsActiveState();

  // Escutar alterações manuais nos inputs de data para aplicação instantânea e validação
  if (inputInicio) {
    inputInicio.addEventListener('change', () => {
      if (inputInicio.value && inputFim && inputFim.value && inputInicio.value > inputFim.value) {
        inputFim.value = inputInicio.value;
      }
      updateQuickButtonsActiveState();
      loadKpis();
    });
  }
  if (inputFim) {
    inputFim.addEventListener('change', () => {
      if (inputInicio && inputInicio.value && inputFim.value && inputFim.value < inputInicio.value) {
        inputInicio.value = inputFim.value;
      }
      updateQuickButtonsActiveState();
      loadKpis();
    });
  }

  // Atualizar automaticamente ao trocar o filtro de setor
  const filterSetor = document.getElementById('filterSetor');
  if (filterSetor) {
    filterSetor.addEventListener('change', () => loadKpis());
  }

  initCharts();
  loadKpis();
  initTableSearch();
  initDuplasMonitoring();
  initAdUserAutocomplete('cfgMembro1', 'cfgMembro1Suggestions', 'cfgMembro1Spinner');
  initAdUserAutocomplete('cfgMembro2', 'cfgMembro2Suggestions', 'cfgMembro2Spinner');
});

function formatBRDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

function updateQuickButtonsActiveState() {
  const ini = document.getElementById('filterDataInicio')?.value || '';
  const fim = document.getElementById('filterDataFim')?.value || '';
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;
  const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
  const mesIni = `${yyyy}-${mm}-01`;
  const mesFim = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;

  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const py = prevMonth.getFullYear();
  const pm = String(prevMonth.getMonth() + 1).padStart(2, '0');
  const pLast = new Date(py, prevMonth.getMonth() + 1, 0).getDate();
  const prevMesIni = `${py}-${pm}-01`;
  const prevMesFim = `${py}-${pm}-${String(pLast).padStart(2, '0')}`;

  const d7 = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000)).toISOString().slice(0, 10);

  let match = null;
  if (!ini && !fim) match = 'todos';
  else if (ini === mesIni && fim === mesFim) match = 'mes';
  else if (ini === prevMesIni && fim === prevMesFim) match = 'mes_anterior';
  else if (ini === d7 && fim === todayStr) match = '7dias';
  else if (ini === todayStr && fim === todayStr) match = 'hoje';

  document.querySelectorAll('.filter-btn-quick').forEach(btn => {
    const p = btn.getAttribute('data-period');
    if (match && p === match) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Quick period button
window.setQuickPeriod = function(period, btn) {
  document.querySelectorAll('.filter-btn-quick').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const inputInicio = document.getElementById('filterDataInicio');
  const inputFim = document.getElementById('filterDataFim');
  const monthSelect = document.getElementById('filterMonthSelect');
  const searchInput = document.getElementById('tableSearch');
  if (searchInput) searchInput.value = '';

  if (period === 'hoje') {
    inputInicio.value = todayStr;
    inputFim.value = todayStr;
    if (monthSelect) monthSelect.value = '';
  } else if (period === '7dias') {
    const d7 = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
    inputInicio.value = d7.toISOString().slice(0, 10);
    inputFim.value = todayStr;
    if (monthSelect) monthSelect.value = '';
  } else if (period === 'mes') {
    const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
    inputInicio.value = `${yyyy}-${mm}-01`;
    inputFim.value = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
    if (monthSelect) monthSelect.value = `${yyyy}-${mm}`;
  } else if (period === 'mes_anterior') {
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const py = prevMonth.getFullYear();
    const pm = String(prevMonth.getMonth() + 1).padStart(2, '0');
    const pLast = new Date(py, prevMonth.getMonth() + 1, 0).getDate();
    inputInicio.value = `${py}-${pm}-01`;
    inputFim.value = `${py}-${pm}-${String(pLast).padStart(2, '0')}`;
    if (monthSelect) monthSelect.value = `${py}-${pm}`;
  } else if (period === 'todos') {
    inputInicio.value = '';
    inputFim.value = '';
    if (monthSelect) monthSelect.value = '';
  }

  loadKpis(period === 'todos' ? 'todos' : null);
};

// Seletor rápido de ciclo mensal histórico
window.onSelectMonthYear = function(monthVal) {
  if (!monthVal) return;
  const parts = monthVal.split('-');
  if (parts.length !== 2) return;
  const yyyy = parseInt(parts[0], 10);
  const mm = parseInt(parts[1], 10);
  const lastDay = new Date(yyyy, mm, 0).getDate();

  const inputInicio = document.getElementById('filterDataInicio');
  const inputFim = document.getElementById('filterDataFim');
  if (inputInicio) inputInicio.value = `${yyyy}-${String(mm).padStart(2, '0')}-01`;
  if (inputFim) inputFim.value = `${yyyy}-${String(mm).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const searchInput = document.getElementById('tableSearch');
  if (searchInput) searchInput.value = '';

  // Atualizar visual dos botões rápidos
  document.querySelectorAll('.filter-btn-quick').forEach(b => b.classList.remove('active'));
  const now = new Date();
  const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  if (monthVal === curMonthKey) {
    document.querySelector('.filter-btn-quick[data-period="mes"]')?.classList.add('active');
  } else if (monthVal === prevMonthKey) {
    document.querySelector('.filter-btn-quick[data-period="mes_anterior"]')?.classList.add('active');
  }

  loadKpis();
};

window.resetFilters = function() {
  const filterSetor = document.getElementById('filterSetor');
  if (filterSetor) filterSetor.value = 'todos';
  const monthSelect = document.getElementById('filterMonthSelect');
  if (monthSelect) monthSelect.value = '';
  const searchInput = document.getElementById('tableSearch');
  if (searchInput) searchInput.value = '';
  setQuickPeriod('mes');
};

// Fetch & reload KPI data
async function loadKpis(forcedPeriod = null) {
  const data_inicio = document.getElementById('filterDataInicio')?.value || '';
  const data_fim = document.getElementById('filterDataFim')?.value || '';
  const setor = document.getElementById('filterSetor')?.value || 'todos';

  const params = new URLSearchParams();
  if (data_inicio) params.append('data_inicio', data_inicio);
  if (data_fim) params.append('data_fim', data_fim);
  if (setor && setor !== 'todos') params.append('setor', setor);
  if (forcedPeriod === 'todos' || (!data_inicio && !data_fim)) {
    params.append('periodo', 'todos');
  }

  // Update Excel & CSV Export Links dynamically
  const excelBtn = document.querySelector('.btn-export-excel');
  if (excelBtn) {
    excelBtn.href = `${BASE_URL}/admin/export/excel?` + params.toString();
  }
  const csvBtn = document.querySelector('.btn-export-csv');
  if (csvBtn) {
    csvBtn.href = `${BASE_URL}/admin/export/csv?` + params.toString();
  }

  try {
    const res = await fetch(`${BASE_URL}/admin/api/kpis?` + params.toString());
    const data = await res.json();

    // Update Summary Counters with Animation
    if (typeof animateCounter === 'function') {
      animateCounter('kpi-total-audits', data.totalAuditorias);
      animateCounter('kpi-taxa-geral', data.taxaGeral, true);
      animateCounter('kpi-total-conf', data.totalConformes);
      animateCounter('kpi-total-nconf', data.totalNaoConformes);
      animateCounter('kpi-total-na', data.totalNaoSeAplica);
    } else {
      document.getElementById('kpi-total-audits').textContent = data.totalAuditorias;
      document.getElementById('kpi-taxa-geral').textContent = data.taxaGeral + '%';
      document.getElementById('kpi-total-conf').textContent = data.totalConformes;
      document.getElementById('kpi-total-nconf').textContent = data.totalNaoConformes;
      document.getElementById('kpi-total-na').textContent = data.totalNaoSeAplica;
    }

    // Update Setores Auditados sub-indicator if present
    const setoresSubEl = document.getElementById('kpi-setores-auditados-sub');
    if (setoresSubEl && data.totalSetoresAuditados !== undefined) {
      setoresSubEl.innerHTML = `${data.totalSetoresAuditados} setores auditados`;
    }

    // Atualiza o resumo visual de filtros ativos
    const summaryEl = document.getElementById('activeFilterSummary');
    if (summaryEl) {
      let periodDesc = '';
      if (!data_inicio && !data_fim) {
        periodDesc = 'Todo o histórico';
      } else if (data_inicio && data_fim) {
        const activeBtn = document.querySelector('.filter-btn-quick.active');
        const activeLabel = activeBtn ? ` (${activeBtn.textContent.trim()})` : '';
        periodDesc = `${formatBRDate(data_inicio)} a ${formatBRDate(data_fim)}${activeLabel}`;
      } else if (data_inicio) {
        periodDesc = `A partir de ${formatBRDate(data_inicio)}`;
      } else {
        periodDesc = `Até ${formatBRDate(data_fim)}`;
      }

      const setorDesc = (setor && setor !== 'todos') ? setor : 'Todos os Setores';
      const countAudits = (data.totalAuditorias !== undefined) ? data.totalAuditorias : 0;
      const emAndamentoCount = data.totalEmAndamento || 0;

      summaryEl.innerHTML = `
        <span class="summary-pill period"><i class="fas fa-calendar-check"></i> ${escapeHtml(periodDesc)}</span>
        <span class="summary-pill sector"><i class="fas fa-hospital"></i> ${escapeHtml(setorDesc)}</span>
        <span class="summary-pill count"><i class="fas fa-clipboard-check"></i> <b>${countAudits}</b> auditorias concluídas</span>
        ${emAndamentoCount > 0 ? `<span class="summary-pill pending" style="background:#fefce8; color:#b45309; border:1px solid #fde68a;"><i class="fas fa-spinner fa-spin"></i> <b>${emAndamentoCount}</b> em andamento</span>` : ''}
      `;
    }

    // Update Charts
    updateCharts(data);

    // Update Auditorias Table
    if (Array.isArray(data.auditorias)) {
      renderAuditoriasTable(data.auditorias);
    }
    
    // Synchronize duplas table with the filtered period
    await refreshDuplasStatus(true);
    await refreshDuplasConfig(data_inicio, data_fim);
  } catch (err) {
    console.error('Error loading KPIs:', err);
  }
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Initialize Chart.js
function initCharts() {
  Chart.defaults.font.family = "Outfit";
  // Chart 1: Conformidade por Meta
  const ctxMetas = document.getElementById('chartMetas')?.getContext('2d');
  if (ctxMetas) {
    chartMetasInstance = new Chart(ctxMetas, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Taxa de Conformidade (%)',
            data: [],
            backgroundColor: 'rgba(156, 56, 79, 0.85)',
            borderColor: '#7c2538',
            borderWidth: 1.5,
            borderRadius: 8
          },
          {
            type: 'line',
            label: 'Meta Institucional (90%)',
            data: [],
            borderColor: '#ef4444',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            max: 100,
            ticks: { callback: v => v + '%' },
            grid: { color: '#f1f5f9' }
          },
          x: { grid: { display: false } }
        },
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Outfit', weight: '700' } } }
        }
      }
    });
  }

  // Chart 2: Ranking por Setor
  const ctxSetores = document.getElementById('chartSetores')?.getContext('2d');
  if (ctxSetores) {
    chartSetoresInstance = new Chart(ctxSetores, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [{
          label: 'Conformidade Média (%)',
          data: [],
          backgroundColor: '#0284c7',
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { min: 0, max: 100, ticks: { callback: v => v + '%' }, grid: { color: '#f1f5f9' } },
          y: { grid: { display: false } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }

  // Chart 3: Distribuição de Respostas
  const ctxDist = document.getElementById('chartDistribuicao')?.getContext('2d');
  if (ctxDist) {
    chartDistribuicaoInstance = new Chart(ctxDist, {
      type: 'doughnut',
      data: {
        labels: ['Conforme', 'Não Conforme', 'Não se Aplica'],
        datasets: [{
          data: [0, 0, 0],
          backgroundColor: ['#16a34a', '#dc2626', '#64748b'],
          borderWidth: 3,
          borderColor: '#ffffff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { font: { family: 'Outfit', weight: '700' } } }
        },
        cutout: '68%'
      }
    });
  }

  // Chart 4: Top Não Conformidades
  const ctxTopNC = document.getElementById('chartTopNC')?.getContext('2d');
  if (ctxTopNC) {
    chartTopNCInstance = new Chart(ctxTopNC, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [{
          label: 'Qtd. Não Conformidades',
          data: [],
          backgroundColor: '#ef4444',
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { stepSize: 1 }, grid: { color: '#f1f5f9' } },
          y: {
            grid: { display: false },
            ticks: {
              callback: function(val, index) {
                const label = this.getLabelForValue(val);
                return label.length > 35 ? label.substring(0, 32) + '...' : label;
              }
            }
          }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }
}

// Update charts data
function updateCharts(data) {
  // 1. Metas Chart
  if (chartMetasInstance && data.conformidadePorMeta) {
    const labels = data.conformidadePorMeta.map(m => m.codigo);
    const values = data.conformidadePorMeta.map(m => m.taxa);
    const targetLine = new Array(labels.length).fill(90);

    chartMetasInstance.data.labels = labels;
    chartMetasInstance.data.datasets[0].data = values;
    chartMetasInstance.data.datasets[1].data = targetLine;
    chartMetasInstance.update();

    // Populate the metas table
    const tbody = document.getElementById('metasDesempenhoBody');
    const tfoot = document.getElementById('metasDesempenhoFoot');
    if (tbody && tfoot) {
      let sumConf = 0;
      let sumNaoConf = 0;
      let sumNA = 0;
      let sumTaxa = 0;
      let countValidas = 0;
      let htmlRows = '';

      data.conformidadePorMeta.forEach(m => {
        const avaliados = m.conforme + m.nao_conforme;
        sumConf += m.conforme;
        sumNaoConf += m.nao_conforme;
        sumNA += m.nao_se_aplica;
        if (avaliados > 0) {
          sumTaxa += m.taxa;
          countValidas++;
        }
        const badgeClass = m.taxa >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
        htmlRows += `
          <tr>
            <td><strong>${m.codigo}</strong> - ${m.titulo || m.codigo}</td>
            <td class="num-col" style="text-align: center;">${m.conforme}</td>
            <td class="num-col" style="text-align: center;">${m.nao_conforme}</td>
            <td class="num-col" style="text-align: center;">${m.nao_se_aplica}</td>
            <td class="num-col" style="text-align: center;">${avaliados}</td>
            <td style="text-align: center;">
              <span class="badge-meta-taxa ${badgeClass}">${m.taxa.toFixed(2)}%</span>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = htmlRows;

      const mediaTaxa = countValidas > 0 ? (sumTaxa / countValidas).toFixed(2) : '0.00';
      const footBadgeClass = mediaTaxa >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
      
      tfoot.innerHTML = `
        <tr>
          <td>RESULTADO GERAL</td>
          <td class="num-col" style="text-align: center; color:#0f172a;">${sumConf}</td>
          <td class="num-col" style="text-align: center; color:#0f172a;">${sumNaoConf}</td>
          <td class="num-col" style="text-align: center; color:#0f172a;">${sumNA}</td>
          <td class="num-col" style="text-align: center; color:#0f172a;">${sumConf + sumNaoConf}</td>
          <td style="text-align: center;">
            <span class="badge-meta-taxa ${footBadgeClass}" style="box-shadow: 0 2px 4px rgba(0,0,0,0.1);">${mediaTaxa}%</span>
          </td>
        </tr>
      `;
      // Populate the setores table
      const tbodySetores = document.getElementById('setoresDesempenhoBody');
      const tfootSetores = document.getElementById('setoresDesempenhoFoot');
      if (tbodySetores && data.rankingSetores) {
        let htmlSetores = '';
        let s_sumConf = 0;
        let s_sumNaoConf = 0;
        let s_sumNA = 0;
        let s_sumTaxa = 0;
        let s_countValidas = 0;

        data.rankingSetores.forEach(s => {
          const sAvaliados = s.conforme + s.nao_conforme;
          const sBadgeClass = s.taxaMedia >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
          
          s_sumConf += s.conforme;
          s_sumNaoConf += s.nao_conforme;
          s_sumNA += s.nao_se_aplica;
          if (sAvaliados > 0) {
            s_sumTaxa += s.taxaMedia;
            s_countValidas++;
          }

          htmlSetores += `
            <tr>
              <td><strong>${s.setor}</strong></td>
              <td class="num-col" style="text-align: center;">${s.conforme}</td>
              <td class="num-col" style="text-align: center;">${s.nao_conforme}</td>
              <td class="num-col" style="text-align: center;">${s.nao_se_aplica}</td>
              <td class="num-col" style="text-align: center;">${sAvaliados}</td>
              <td style="text-align: center;">
                <span class="badge-meta-taxa ${sBadgeClass}">${s.taxaMedia.toFixed(2)}%</span>
              </td>
            </tr>
          `;
        });
        tbodySetores.innerHTML = htmlSetores;

        if (tfootSetores) {
          const mediaTaxaSetor = s_countValidas > 0 ? (s_sumTaxa / s_countValidas).toFixed(2) : '0.00';
          const setFootBadgeClass = mediaTaxaSetor >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
          tfootSetores.innerHTML = `
            <tr>
              <td>RESULTADO GERAL</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">${s_sumConf}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">${s_sumNaoConf}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">${s_sumNA}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">${s_sumConf + s_sumNaoConf}</td>
              <td style="text-align: center;">
                <span class="badge-meta-taxa ${setFootBadgeClass}" style="box-shadow: 0 2px 4px rgba(0,0,0,0.1);">${mediaTaxaSetor}%</span>
              </td>
            </tr>
          `;
        }
      }
    }
  }

  // 2. Setores Ranking Chart
  if (chartSetoresInstance && data.rankingSetores) {
    const topSetores = data.rankingSetores.slice(0, 8);
    chartSetoresInstance.data.labels = topSetores.map(s => s.setor.length > 25 ? s.setor.substring(0, 22) + '...' : s.setor);
    chartSetoresInstance.data.datasets[0].data = topSetores.map(s => s.taxaMedia);
    chartSetoresInstance.update();
  }

  // 3. Distribuição Doughnut
  if (chartDistribuicaoInstance) {
    chartDistribuicaoInstance.data.datasets[0].data = [
      data.totalConformes || 0,
      data.totalNaoConformes || 0,
      data.totalNaoSeAplica || 0
    ];
    chartDistribuicaoInstance.update();
  }

  // 4. Top NC Chart
  if (chartTopNCInstance && data.topNaoConformidades) {
    const topItems = data.topNaoConformidades.slice(0, 6);
    chartTopNCInstance.data.labels = topItems.map(it => `${it.metaCodigo} Item ${it.numero}: ${it.texto}`);
    chartTopNCInstance.data.datasets[0].data = topItems.map(it => it.count);
    chartTopNCInstance.update();
  }
}

// Render Complete Historical Audits Table dynamically
function renderAuditoriasTable(auditorias) {
  const tbody = document.getElementById('auditoriasTableBody');
  if (!tbody) return;

  if (!auditorias || auditorias.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align:center; padding:2.5rem; color:var(--text-muted);">
          <i class="fas fa-inbox fa-2x" style="display:block; margin-bottom:8px; opacity:0.4;"></i>
          <span style="font-size:0.95rem; font-weight:700; color:#334155;">Nenhuma auditoria concluída encontrada para os filtros selecionados.</span>
          <p style="font-size:0.82rem; color:#64748b; margin-top:4px;">No ciclo atual as duplas podem estar com auditorias em andamento ou você pode consultar o histórico de ciclos anteriores.</p>
          <div style="margin-top:12px; display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn-table-action" onclick="setQuickPeriod('mes_anterior')" style="background:#f0fdf4; color:#166534; border:1px solid #bbf7d0; padding:6px 14px; font-weight:700;">
              <i class="fas fa-clock-rotate-left"></i> Ver Ciclo Anterior (Outubro/2026)
            </button>
            <button type="button" class="btn-table-action" onclick="setQuickPeriod('todos')" style="background:#f0f9ff; color:#0369a1; border:1px solid #bae6fd; padding:6px 14px; font-weight:700;">
              <i class="fas fa-list-check"></i> Ver Todo o Histórico
            </button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  let html = '';
  auditorias.forEach(a => {
    const isDraft = !!a.isDraft || a.status === 'em_andamento';
    const isInactive = a.status === 'inativo';
    const tx = a.taxaGeral != null ? a.taxaGeral : 0;
    let badgeClass = 'badge-green';
    if (tx < 75) badgeClass = 'badge-red';
    else if (tx < 90) badgeClass = 'badge-yellow';
    const hIni = a.hora_inicio || a.hora || '';
    const hFim = a.hora_fim || a.hora || '';
    const dMin = a.duracao_minutos || 0;

    let modalidadeHtml = '';
    if (isDraft) {
      modalidadeHtml = `
        <span style="background:#fef3c7; color:#92400e; border:1px solid #fde68a; padding:4px 8px; border-radius:6px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
          <i class="fas fa-file-pen"></i> Rascunho / Em Curso
        </span>
        ${a.auditor_avaliador_nome ? `<div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(a.auditor_avaliador_nome || "N/A")}</div>` : ''}
      `;
    } else if (a.tipo_auditoria === 'conjunto') {
      modalidadeHtml = `
        <span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:4px 8px; border-radius:6px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
          <i class="fas fa-users"></i> Em Conjunto
        </span>
      `;
    } else {
      modalidadeHtml = `
        <span style="background:#f0fdf4; color:#7c2538; border:1px solid #bbf7d0; padding:4px 8px; border-radius:6px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:4px; white-space:nowrap;">
          <i class="fas fa-user"></i> Individual
        </span>
        ${a.auditor_avaliador_nome ? `<div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(a.auditor_avaliador_nome || "N/A")}</div>` : ''}
      `;
    }

    let horarioHtml = '';
    if (isDraft) {
      horarioHtml = `<strong style="color:#0f172a; font-size:0.82rem;">${escapeHtml(hIni)}</strong> <span style="font-size:0.73rem; color:#b45309; font-weight:700;">(em curso)</span>`;
    } else {
      horarioHtml = `<strong style="color:#0f172a; font-size:0.82rem;">${escapeHtml(hIni)}${hFim && hFim !== hIni ? ' às ' + escapeHtml(hFim) : ''}</strong>`;
      if (dMin > 0) {
        horarioHtml += `<div style="font-size:0.73rem; color:#64748b;"><i class="fas fa-stopwatch"></i> ${dMin} min</div>`;
      }
    }

    let statusBadge = '';
    if (isDraft) {
      statusBadge = `
        <span style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; padding:4px 9px; border-radius:6px; font-weight:800; font-size:0.75rem; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
          <i class="fas fa-spinner fa-spin"></i> EM ANDAMENTO
        </span>
      `;
    } else if (isInactive) {
      statusBadge = `
        <span style="background:#fee2e2; color:#b91c1c; padding:3px 8px; border-radius:6px; font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; gap:4px;">
          <i class="fas fa-ban"></i> INATIVO
        </span>
      `;
    } else {
      statusBadge = `
        <span style="background:#dcfce7; color:#7c2538; padding:3px 8px; border-radius:6px; font-weight:800; font-size:0.72rem; display:inline-flex; align-items:center; gap:4px;">
          <i class="fas fa-circle-check"></i> CONCLUÍDO
        </span>
      `;
    }

    let pacienteHtml = escapeHtml(a.paciente_nome || (isDraft ? 'Em preenchimento...' : '-'));
    if (a.paciente_leito) {
      pacienteHtml += `<span style="font-size:0.75rem; color:var(--text-muted); display:block;">Leito: ${escapeHtml(a.paciente_leito)}</span>`;
    }

    let taxaHtml = '';
    if (isDraft) {
      if (a.itensRascunho > 0 && tx > 0) {
        taxaHtml = `<span class="badge-taxa badge-yellow">${tx}% (${a.itensRascunho} itens)</span>`;
      } else {
        taxaHtml = `<span style="font-size:0.78rem; color:#b45309; font-weight:700;"><i class="fas fa-clock"></i> ${a.itensRascunho || 0} itens</span>`;
      }
    } else {
      taxaHtml = `<span class="badge-taxa ${badgeClass}">${tx}%</span>`;
    }

    let acoesHtml = '';
    if (isDraft) {
      acoesHtml = `
        <a href="${BASE_URL}/admin/continuar/${encodeURIComponent(a.pairKey || '')}" class="btn-table-action" style="background:#16a34a; color:#fff; border-color:#16a34a; font-weight:800; display:inline-flex; align-items:center; gap:5px;" title="Assumir sessão e continuar o preenchimento">
          <i class="fas fa-play"></i> Continuar
        </a>
        <button type="button" class="btn-table-action" onclick="viewAuditDetail('${a.id}')" title="Ver respostas preenchidas até o momento">
          <i class="fas fa-eye"></i> Detalhes
        </button>
        <form action="${BASE_URL}/admin/descartar-sessao/${encodeURIComponent(a.pairKey || '')}" method="POST" style="display:inline;" onsubmit="return confirm('Deseja descartar este rascunho em andamento? O progresso não finalizado desta dupla será limpo.');">
          <button type="submit" class="btn-table-action btn-table-delete" title="Descartar rascunho em andamento">
            <i class="fas fa-trash-can"></i>
          </button>
        </form>
      `;
    } else {
      acoesHtml = `
        <button type="button" class="btn-table-action" onclick="viewAuditDetail('${a.id}')" title="Ver todas as respostas">
          <i class="fas fa-eye"></i> Detalhes
        </button>
        <button type="button" class="btn-table-action" style="color:#7c2538; border-color:#f3d9df;" onclick="abrirEdicaoAuditoriaAdmin(\'${a.id}\')" title="Editar">
          <i class="fas fa-pen-to-square"></i> Editar
        </button>
        <form action="${BASE_URL}/admin/toggle-status/${a.id}" method="POST" style="display:inline;" onsubmit="return confirm('${isInactive ? 'Deseja reativar esta auditoria?' : 'Deseja inativar esta auditoria? O setor será liberado para novo preenchimento.'}');">
          <button type="submit" class="btn-table-action" style="${isInactive ? 'color:#7c2538; border-color:#bbf7d0;' : 'color:#d97706; border-color:#fde68a;'}" title="${isInactive ? 'Reativar Auditoria' : 'Inativar Preenchimento'}">
            <i class="fas ${isInactive ? 'fa-rotate-left' : 'fa-ban'}"></i> ${isInactive ? 'Reativar' : 'Inativar'}
          </button>
        </form>
        <form action="${BASE_URL}/admin/delete/${a.id}" method="POST" style="display:inline;" onsubmit="return confirm('Tem certeza que deseja excluir esta auditoria permanentemente?');">
          <button type="submit" class="btn-table-action btn-table-delete" title="Excluir auditoria permanentemente">
            <i class="fas fa-trash-can"></i>
          </button>
        </form>
      `;
    }

    const rowStyle = isDraft 
      ? 'background:#fffdf2; border-left:4px solid #f59e0b;' 
      : (isInactive ? 'opacity:0.65; background:#fef2f2;' : '');

    html += `
      <tr style="${rowStyle}">
        <td>
          <strong>${escapeHtml(a.data_formatada || a.data)}</strong>
          ${isDraft ? `<div style="font-size:0.75rem; color:#b45309; font-weight:700;"><i class="fas fa-spinner fa-spin"></i> Em andamento (${escapeHtml(hIni)})</div>` : `<div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(hIni)}${hFim && hFim !== hIni ? ' às ' + escapeHtml(hFim) : ''}</div>`}
        </td>
        <td>
          <strong style="color:#0f172a;">${escapeHtml(a.setor)}</strong>
        </td>
        <td>
          <div>${escapeHtml(a.auditor1_nome || "N/A")}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">Dupla: ${escapeHtml(a.auditor2_nome || "N/A")}</div>
        </td>
        <td>
          ${statusBadge}
          <div style="margin-top:4px;">${modalidadeHtml}</div>
        </td>
        <td>${pacienteHtml}</td>
        <td>
          <span style="color:#16a34a; font-weight:800;">${a.conforme}</span> C <br>
          <span style="color:#dc2626; font-weight:800;">${a.nao_conforme}</span> NC
        </td>
        <td>${taxaHtml}</td>
        <td style="text-align:right; white-space:nowrap;">
          ${acoesHtml}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  // Re-apply table search filter if active
  const searchInput = document.getElementById('tableSearch');
  if (searchInput && searchInput.value.trim()) {
    const val = searchInput.value.toLowerCase();
    const rows = tbody.querySelectorAll('tr');
    rows.forEach(r => {
      r.style.display = r.textContent.toLowerCase().includes(val) ? '' : 'none';
    });
  }
}

// Table Search Filter
function initTableSearch() {
  const input = document.getElementById('tableSearch');
  if (!input) return;

  input.addEventListener('keyup', () => {
    const val = input.value.toLowerCase();
    const rows = document.querySelectorAll('#auditoriasTableBody tr');

    rows.forEach(r => {
      const text = r.textContent.toLowerCase();
      r.style.display = text.includes(val) ? '' : 'none';
    });
  });
}

// Open Audit Inspector Modal
async function viewAuditDetail(auditId) {
  const modal = document.getElementById('auditDetailModal');
  const body = document.getElementById('modalAuditBody');
  if (!modal || !body) return;

  body.innerHTML = '<div style="text-align:center; padding:3rem;"><i class="fas fa-spinner fa-spin fa-2x" style="color:var(--primary);"></i><p style="margin-top:10px;">Carregando detalhes da auditoria...</p></div>';
  modal.classList.add('show');

  try {
    const res = await fetch(`${BASE_URL}/admin/api/auditoria/` + auditId);
    if (!res.ok) throw new Error('Não foi possível carregar a auditoria.');
    const data = await res.json();
    const audit = data.auditoria || data;
    const hIni = audit.hora_inicio || audit.horarios_dupla?.inicio || audit.hora;
    const hFim = audit.hora_fim || audit.horarios_dupla?.fim || audit.hora;
    const dMin = audit.duracao_minutos || audit.horarios_dupla?.duracao || 0;
    const modalidadeLabel = audit.tipo_auditoria === 'conjunto' 
      ? '👥 Em Conjunto (3º Setor)' 
      : `👤 Individual (${audit.auditor_avaliador_nome || audit.auditor1_nome || "N/A"})`;

    let html = '';
    const isDraft = !!audit.isDraft || audit.status === 'em_andamento';
    if (isDraft) {
      const respCount = audit.itensRascunho || (audit.respostas ? Object.keys(audit.respostas).length : 0);
      html += `
        <div style="background:#fffdf2; border:1.5px solid #fde68a; border-radius:12px; padding:14px 18px; margin-bottom:1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <div style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:#b45309; letter-spacing:0.5px;">
              <i class="fas fa-spinner fa-spin"></i> Auditoria em Andamento (Rascunho)
            </div>
            <strong style="color:#0f172a; font-size:1.05rem; display:block; margin:3px 0;">
              ${escapeHtml(audit.setor || 'Setor')} — ${escapeHtml(audit.auditor1_nome || "N/A")} &amp; ${escapeHtml(audit.auditor2_nome || "N/A")}
            </strong>
            <span style="font-size:0.83rem; color:#64748b;">
              Foram salvas <strong>${respCount}</strong> respostas até o momento.
            </span>
          </div>
          <a href="${BASE_URL}/admin/continuar/${encodeURIComponent(audit.pairKey || '')}" class="btn-table-action" style="background:#16a34a; color:#fff; border-color:#16a34a; font-weight:800; font-size:0.9rem; padding:8px 16px; border-radius:8px; display:inline-flex; align-items:center; gap:6px;">
            <i class="fas fa-play"></i> Continuar Preenchimento
          </a>
        </div>
      `;
    }

    html += `
      <div class="modal-info-bar">
        <div class="modal-info-item">
          <span>Setor Auditado</span>
          <strong>${audit.setor}</strong>
        </div>
        <div class="modal-info-item">
          <span>Data e Hora</span>
          <strong>${audit.data_formatada || "-"} às ${audit.hora || "-"}</strong>
        </div>
        <div class="modal-info-item">
          <span>Modalidade</span>
          <strong style="color:var(--primary);">${modalidadeLabel}</strong>
        </div>
        <div class="modal-info-item">
          <span>Horário da Dupla</span>
          <strong>${hIni}${hFim && hFim !== hIni ? ' às ' + hFim : ''} ${dMin > 0 ? '(' + dMin + ' min)' : ''}</strong>
        </div>
        <div class="modal-info-item">
          <span>Auditor 1</span>
          <strong>${audit.auditor1_nome || "N/A"} (${audit.auditor1_username || "N/A"})</strong>
        </div>
        <div class="modal-info-item">
          <span>Auditor 2 (Dupla)</span>
          <strong>${audit.auditor2_nome || "N/A"}</strong>
        </div>
        <div class="modal-info-item">
          <span>Taxa de Conformidade</span>
          <strong style="color:var(--primary); font-size:1.1rem;">${audit.estatisticas?.taxaGeral || 0}%</strong>
        </div>
        <div class="modal-info-item">
          <span>Paciente / Leito</span>
          <strong>${audit.paciente?.nome || audit.paciente?.prontuario || 'Não informado'} ${audit.paciente?.leito ? '(' + audit.paciente.leito + ')' : ''}</strong>
        </div>
      </div>
    `;

    if (audit.observacoes_gerais) {
      html += `
        <div style="background:#fffbeb; border:1px solid #fef3c7; border-radius:10px; padding:12px; margin-bottom:1.25rem; font-size:0.88rem;">
          <strong style="color:#b45309; display:block; margin-bottom:4px;"><i class="fas fa-comment-dots"></i> Observações Gerais:</strong>
          ${audit.observacoes_gerais}
        </div>
      `;
    }

    // Render Metas and questions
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
      let badgeClass = 'badge-green';
      if (tx < 75) badgeClass = 'badge-red';
      else if (tx < 90) badgeClass = 'badge-yellow';

      html += `
        <div class="modal-meta-box">
          <div class="modal-meta-header">
            <span><i class="fas fa-folder-open" style="color:var(--primary);"></i> ${metaObj.codigo}: ${pMeta.titulo || ''}</span>
            <span class="badge-taxa ${badgeClass}">${tx}% Conforme</span>
          </div>
          <div class="modal-meta-content">
      `;

      metaObj.items.forEach(q => {
        let respBadge = '<span class="badge-taxa badge-green"><i class="fas fa-check"></i> Conforme</span>';
        if (q.valor === 'Não Conforme') {
          respBadge = '<span class="badge-taxa badge-red"><i class="fas fa-xmark"></i> Não Conforme</span>';
        } else if (q.valor === 'Não se Aplica') {
          respBadge = '<span class="badge-taxa" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;"><i class="fas fa-minus"></i> Não se Aplica</span>';
        }

        let qNum = q.numero;
        let qTex = q.texto;
        if (!qTex && data.metas) {
          const metaFound = data.metas.find(m => m.id === q.metaId);
          if (metaFound) {
            const perg = metaFound.perguntas.find(p => p.id === q.perguntaId);
            if (perg) {
              qNum = perg.numero;
              qTex = perg.texto;
            }
          }
        }

        html += `
          <div class="modal-q-item">
            <div style="flex:1;">
              <strong>${qNum || '?'}.</strong> ${qTex || 'Pergunta não encontrada'}
              ${q.observacao ? `<div style="margin-top:4px; font-size:0.8rem; color:#dc2626; background:#fef2f2; padding:4px 8px; border-radius:6px;"><strong>Obs:</strong> ${q.observacao}</div>` : ''}
              ${q.plano_acao ? `<div style="margin-top:4px; font-size:0.8rem; color:#881337; background:#fff1f2; padding:4px 8px; border-left:3px solid #e11d48; border-radius:0 6px 6px 0;"><strong>Plano de Ação:</strong> ${q.plano_acao}</div>` : ''}
            </div>
            <div>${respBadge}</div>
          </div>
        `;
      });

      html += `</div></div>`;
    });

    body.innerHTML = html;
  } catch (err) {
    body.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
  }
}

function closeAuditModal() {
  const modal = document.getElementById('auditDetailModal');
  if (modal) { modal.classList.remove('show'); modal.style.display = 'none'; }
}

// ─────────────────────────────────────────────────────────────
// Duplas Monitoring Controller
// ─────────────────────────────────────────────────────────────
let currentDuplasFilter = 'todos';

function initDuplasMonitoring() {
  // Polling automático das duplas a cada 10 segundos
  setInterval(() => {
    refreshDuplasStatus(true);
  }, 10000);
}

function filterDuplasStatus(filter, btn) {
  currentDuplasFilter = filter;
  document.querySelectorAll('.duplas-filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  applyDuplasFilters();
}

function onDuplaSearch() {
  applyDuplasFilters();
}

function applyDuplasFilters() {
  const query = (document.getElementById('duplaSearchInput')?.value || '').trim().toLowerCase();
  const globalSetor = (document.getElementById('filterSetor')?.value || 'todos').toLowerCase();
  const rows = document.querySelectorAll('.dupla-row');

  rows.forEach(row => {
    const status = row.getAttribute('data-status');
    const searchData = row.getAttribute('data-search') || '';

    const matchesFilter = (currentDuplasFilter === 'todos') || (status === currentDuplasFilter);
    const matchesSearch = !query || searchData.includes(query);
    const matchesGlobalSetor = (globalSetor === 'todos') || searchData.includes(globalSetor);

    if (matchesFilter && matchesSearch && matchesGlobalSetor) {
      row.style.display = '';
    } else {
      row.style.display = 'none';
    }
  });
}

async function refreshDuplasStatus(silent = false) {
  const icon = document.getElementById('refreshDuplasIcon');
  if (!silent && icon) icon.classList.add('fa-spin');

  const data_inicio = document.getElementById('filterDataInicio')?.value || '';
  const data_fim    = document.getElementById('filterDataFim')?.value || '';
  const setor       = document.getElementById('filterSetor')?.value || 'todos';

  const params = new URLSearchParams();
  if (data_inicio) params.append('data_inicio', data_inicio);
  if (data_fim)    params.append('data_fim', data_fim);
  if (setor && setor !== 'todos') params.append('setor', setor);

  try {
    const res = await fetch(`${BASE_URL}/admin/api/duplas-status?` + params.toString());
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success || !Array.isArray(data.duplas)) return;

    renderDuplasTable(data.duplas);
    applyDuplasFilters();
  } catch (err) {
    console.warn('Erro ao atualizar duplas:', err);
  } finally {
    if (!silent && icon) {
      setTimeout(() => icon.classList.remove('fa-spin'), 400);
    }
  }
}

function renderDuplasTable(duplas) {
  const tbody = document.getElementById('duplasTableBody');
  if (!tbody) return;

  if (duplas.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:2rem; color:var(--text-muted);">
          <i class="fas fa-users-slash fa-2x" style="display:block; margin-bottom:8px; opacity:0.4;"></i>
          Nenhuma dupla registrada ou em atividade até o momento.
        </td>
      </tr>
    `;
    return;
  }

  let html = '';
  duplas.forEach(d => {
    let iconStatus = '<i class="fas fa-clock"></i>';
    if (d.status === 'irregular') iconStatus = '<i class="fas fa-triangle-exclamation"></i>';
    else if (d.status === 'concluido') iconStatus = '<i class="fas fa-trophy"></i>';
    else if (d.status === 'preenchendo') iconStatus = '<i class="fas fa-pen-to-square"></i>';
    else if (d.status === 'parcial') iconStatus = '<i class="fas fa-spinner fa-spin"></i>';

    let tClass = 'badge-green';
    if (d.taxaMedia != null) {
      if (d.taxaMedia < 75) tClass = 'badge-red';
      else if (d.taxaMedia < 90) tClass = 'badge-yellow';
    }

    const searchStr = `${d.duplaNome || ''} ${d.auditor1_nome || "N/A"} ${d.auditor2_nome || "N/A"} ${d.setorAtual || ''} ${(d.setoresAuditados || []).join(' ')}`.toLowerCase();

    // Render Setores Breakdown Pills
    let setoresHtml = '<span style="color:#94a3b8; font-size:0.8rem;">Nenhum ainda</span>';
    if (Array.isArray(d.setoresBreakdown) && d.setoresBreakdown.length > 0) {
      setoresHtml = d.setoresBreakdown.map(s => `
        <span class="sector-tag ${s.irregular ? 'excess' : 'ok'}" title="${escapeHtml(s.detalhe || (s.total + '/4 auditorias da dupla'))}">
          <i class="fas ${s.irregular ? 'fa-triangle-exclamation' : 'fa-check'}"></i> ${escapeHtml(s.setor)} (${s.total}/4)
        </span>
      `).join('');
    } else if (Array.isArray(d.setoresAuditados) && d.setoresAuditados.length > 0) {
      setoresHtml = d.setoresAuditados.map(s => `<span class="sector-tag"><i class="fas fa-check"></i> ${escapeHtml(s)}</span>`).join('');
    }

    // Render Irregular Warnings List
    let irregHtml = '';
    if (d.temInconsistencia && Array.isArray(d.irregularidades) && d.irregularidades.length > 0) {
      irregHtml = `
        <div class="irregular-details-box">
          <strong>⚠️ Inconsistências Detectadas:</strong>
          <ul>
            ${d.irregularidades.map(irr => `<li>${escapeHtml(irr)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    html += `
      <tr class="dupla-row" data-status="${d.status}" data-search="${searchStr}">
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            ${d.onlineAgora ? '<span class="duplas-live-dot" title="Auditor conectado agora" style="flex-shrink:0;"></span>' : ''}
            <div>
              ${d.duplaNome ? `<span style="font-size:0.72rem; font-weight:800; background:#e0f2fe; color:#034078; padding:2px 7px; border-radius:6px; display:inline-block; margin-bottom:3px;">${escapeHtml(d.duplaNome)}</span>` : ''}
              <strong style="color:#0f172a; font-size:0.92rem; display:block;">${escapeHtml(d.auditor1_nome || "N/A")}</strong>
              <div style="font-size:0.8rem; color:#475569; display:flex; align-items:center; gap:4px; margin-top:2px;">
                <i class="fas fa-user-group" style="color:var(--text-muted); font-size:0.75rem;"></i>
                <span>${escapeHtml(d.auditor2_nome || "N/A")}</span>
              </div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge-stts ${d.badgeClass}">
            ${iconStatus}
            ${escapeHtml(d.statusDesc)}
          </span>
        </td>
        <td>
          <div class="dupla-prog-box">
            <div class="dupla-prog-header">
              <span><strong>${d.auditoriasRealizadas != null ? d.auditoriasRealizadas : d.auditoriasHoje}</strong> de 8 · <strong>${d.setoresCount || 0}</strong> de 4 setores</span>
              <span style="font-weight:800; color:var(--primary); font-size:0.92rem;">${d.progressoPct}%</span>
            </div>
            <div class="dupla-prog-track">
              <div class="dupla-prog-fill ${d.status}" style="width: ${d.progressoPct}%;"></div>
            </div>
            <div class="dupla-auditor-breakdown">
              <span>👤 ${(d.auditor1_nome || '').split(' ')[0]}: ${d.auditor1Count != null ? d.auditor1Count : d.auditor1CountHoje}/4</span>
              <span>👥 ${(d.auditor2_nome || '').split(' ')[0]}: ${d.auditor2Count != null ? d.auditor2Count : d.auditor2CountHoje}/4</span>
            </div>
            ${irregHtml}
          </div>
        </td>
        <td>
          ${d.setorAtual ? `<div style="font-size:0.75rem; color:#1e293b; font-weight:700; margin-bottom:6px;"><i class="fas fa-location-dot" style="color:#64748b;"></i> Atual: ${escapeHtml(d.setorAtual)}</div>` : ''}
          <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:5px;">
            ${setoresHtml}
          </div>
        </td>
        <td>
          ${d.taxaMedia != null ? `<div style="margin-bottom:6px;"><span class="badge-taxa ${tClass}">Taxa: ${d.taxaMedia}%</span></div>` : ''}
          <div style="font-size:0.8rem; color:#475569; font-weight:600;"><i class="fas fa-clock" style="color:#94a3b8;"></i> ${escapeHtml(d.ultimaAtividade || 'Sem registro')}</div>
          ${d.emPreenchimentoAgora ? '<div style="font-size:0.7rem; color:#b45309; font-weight:700; margin-top:4px;"><i class="fas fa-spinner fa-spin"></i> Preenchendo</div>' : ''}
          ${d.itensRascunho > 0 && !d.emPreenchimentoAgora ? `<div style="font-size:0.7rem; color:#b45309; margin-top:2px; font-weight:700;"><i class="fas fa-file-pen"></i> Rascunho (${d.itensRascunho})</div>` : ''}
        </td>
        <td style="text-align:right; white-space:nowrap;">
          ${(d.pairKey && (d.setorAtual || d.itensRascunho > 0 || d.emPreenchimentoAgora)) ? `
            <a href="${BASE_URL}/admin/continuar/${encodeURIComponent(d.pairKey)}" class="btn-table-action" style="background:#16a34a; color:#fff; border-color:#16a34a; font-weight:800; display:inline-flex; align-items:center; gap:5px; margin-right:4px;" title="Continuar preenchimento desta dupla">
              <i class="fas fa-play"></i> Continuar
            </a>
          ` : ''}
          ${d.auditoriasTotal > 0 ? `
            <button type="button" class="btn-table-action" onclick="filterDuplaAudits('${escapeHtml(d.auditor1_nome || "N/A")}')" title="Filtrar histórico por esta dupla">
              <i class="fas fa-list-check"></i> Ver ${d.auditoriasTotal} Auditoria(s)
            </button>
          ` : (!d.setorAtual && d.itensRascunho === 0 ? '<span style="color:#94a3b8; font-size:0.8rem;">Aguardando início</span>' : '')}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// Filtra a tabela de histórico pela dupla e rola até ela
function filterDuplaAudits(auditorName) {
  const searchInput = document.getElementById('tableSearch');
  if (searchInput) {
    searchInput.value = auditorName;
    searchInput.dispatchEvent(new Event('keyup'));
  }
  const tableCard = document.querySelector('.table-card');
  if (tableCard) {
    tableCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// ── Sincroniza a Tabela de Gestão de Duplas e Escala com o Período Filtrado ──────
async function refreshDuplasConfig(data_inicio, data_fim) {
  const tbody = document.getElementById('duplasConfigTableBody');
  if (!tbody) return;

  const params = new URLSearchParams();
  if (data_inicio) params.append('data_inicio', data_inicio);
  if (data_fim)    params.append('data_fim', data_fim);

  try {
    const res = await fetch(`${BASE_URL}/admin/api/duplas-config?` + params.toString());
    if (!res.ok) return;
    const data = await res.json();
    if (!data.success || !Array.isArray(data.duplas)) return;

    renderDuplasConfigTable(data.duplas, data.isCurrentCycle, data.targetMonth);
  } catch (err) {
    console.warn('Erro ao atualizar tabela de gestão de duplas:', err);
  }
}

function renderDuplasConfigTable(duplas, isCurrentCycle, targetMonth) {
  const tbody = document.getElementById('duplasConfigTableBody');
  if (!tbody) return;

  // Atualiza badge de período na barra de título
  const badge = document.getElementById('duplasConfigPeriodBadge');
  if (badge) {
    if (isCurrentCycle) {
      badge.style.background = '#e0f2fe';
      badge.style.color = '#0369a1';
      badge.innerHTML = '<i class="fas fa-calendar-days"></i> Ciclo Atual (Novembro/2026)';
    } else {
      let monthLabel = targetMonth || '';
      if (monthLabel.includes('-')) {
        const parts = monthLabel.split('-');
        const monthNames = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        const mIdx = parseInt(parts[1], 10);
        monthLabel = `${monthNames[mIdx] || parts[1]}/${parts[0]}`;
      }
      badge.style.background = '#fef3c7';
      badge.style.color = '#92400e';
      badge.innerHTML = `<i class="fas fa-clock-rotate-left"></i> Histórico: ${escapeHtml(monthLabel)}`;
    }
  }

  if (!duplas || duplas.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted);">
          <i class="fas fa-users-slash fa-2x" style="display:block; margin-bottom:8px; opacity:0.4;"></i>
          Nenhuma configuração de dupla encontrada para o período selecionado.
        </td>
      </tr>
    `;
    return;
  }

  let html = '';
  duplas.forEach(d => {
    const dNome = d.nome || ('Dupla ' + (d.numero || ''));
    const m1Name = escapeHtml(d.membro1?.name || d.membro1?.username || 'Não informado');
    const m1User = escapeHtml(d.membro1?.username || '');
    const m2Name = escapeHtml(d.membro2?.name || d.membro2?.username || 'Não informado');
    const m2User = escapeHtml(d.membro2?.username || '');

    let setoresHtml = '<span style="font-size:0.78rem; color:#94a3b8; font-style:italic;">Todos os setores hospitalares livres</span>';
    if (Array.isArray(d.setores) && d.setores.length > 0) {
      setoresHtml = `<div style="display:flex; flex-wrap:wrap; gap:5px;">` +
        d.setores.map(sec => `
          <span style="background:#f1f5f9; color:#334155; font-size:0.75rem; font-weight:700; padding:3px 8px; border-radius:6px; border:1px solid #cbd5e1;">
            <i class="fas fa-location-dot" style="color:var(--primary); font-size:0.7rem;"></i> ${escapeHtml(sec)}
          </span>
        `).join('') + `</div>`;
    }

    let statusHtml = '';
    if (isCurrentCycle) {
      statusHtml = (d.ativo !== false)
        ? '<span style="background:#dcfce7; color:#15803d; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:6px;">Ativo</span>'
        : '<span style="background:#fee2e2; color:#b91c1c; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:6px;">Inativo</span>';
    } else {
      statusHtml = '<span style="background:#e0f2fe; color:#0369a1; font-size:0.75rem; font-weight:800; padding:3px 8px; border-radius:6px; display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-clock-rotate-left"></i> Histórico</span>';
    }

    let acoesHtml = '';
    if (isCurrentCycle) {
      acoesHtml = `
        <button type="button" class="btn-table-action" onclick="editarDuplaConfig('${escapeHtml(d.id)}')" title="Editar membros ou setores desta dupla">
          <i class="fas fa-pen-to-square"></i> Editar
        </button>
        <button type="button" class="btn-table-action btn-table-delete" onclick="excluirDuplaConfig('${escapeHtml(d.id)}')" title="Excluir dupla">
          <i class="fas fa-trash-can"></i>
        </button>
      `;
    } else {
      acoesHtml = `
        <button type="button" class="btn-table-action" onclick="filterDuplaAudits('${m1Name}')" title="Filtrar auditorias desta dupla no histórico" style="color:#0284c7; border-color:#bae6fd; background:#f0f9ff;">
          <i class="fas fa-eye"></i> Ver Auditorias
        </button>
      `;
    }

    html += `
      <tr id="duplaRow_${escapeHtml(d.id)}">
        <td>
          <span style="background:#0284c7; color:#ffffff; font-weight:900; font-size:0.82rem; padding:4px 10px; border-radius:8px; display:inline-block;">
            ${escapeHtml(dNome)}
          </span>
        </td>
        <td>
          <strong style="color:#0f172a;">${m1Name}</strong>
          ${m1User ? `<div style="font-size:0.75rem; color:#64748b;">@${m1User}</div>` : ''}
        </td>
        <td>
          <strong style="color:#0f172a;">${m2Name}</strong>
          ${m2User ? `<div style="font-size:0.75rem; color:#64748b;">@${m2User}</div>` : ''}
        </td>
        <td>
          ${setoresHtml}
        </td>
        <td>
          ${statusHtml}
        </td>
        <td style="text-align:right; white-space:nowrap;">
          ${acoesHtml}
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// ─────────────────────────────────────────────────────────────
// Modal de Logs de Auditoria & Alterações das Duplas
// ─────────────────────────────────────────────────────────────
async function openAuditLogsModal() {
  const modal = document.getElementById('auditLogsModal');
  const body = document.getElementById('modalAuditLogsBody');
  if (!modal || !body) return;

  modal.classList.add('show');
  body.innerHTML = '<div style="text-align:center; padding:3rem;"><i class="fas fa-spinner fa-spin fa-2x" style="color:var(--primary);"></i><p style="margin-top:10px;">Carregando histórico de logs...</p></div>';

  try {
    const res = await fetch(`${BASE_URL}/admin/api/logs`);
    if (!res.ok) throw new Error('Não foi possível carregar os logs.');
    const data = await res.json();
    const logs = data.logs || [];

    if (logs.length === 0) {
      body.innerHTML = '<div style="text-align:center; padding:2.5rem; color:#64748b;"><i class="fas fa-file-lines fa-2x" style="margin-bottom:8px; opacity:0.4;"></i><p>Nenhum registro de log encontrado.</p></div>';
      return;
    }

    let html = `
      <div style="margin-bottom:1.25rem; font-size:0.88rem; color:#475569; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <span>Exibindo <strong>${logs.length}</strong> registros de alteração e eventos para auditoria.</span>
        <button type="button" class="btn-table-action" onclick="openAuditLogsModal()"><i class="fas fa-rotate"></i> Atualizar Logs</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:12px; max-height: 60vh; overflow-y: auto; padding-right: 4px;">
    `;

    logs.forEach(l => {
      let badgeBg = '#f1f5f9';
      let badgeCol = '#475569';
      if (l.evento === 'AJUSTE_HISTORICO_PREENCHIMENTO') { badgeBg = '#eff6ff'; badgeCol = '#1d4ed8'; }
      else if (l.evento === 'SUBMISSAO_AUDITORIA') { badgeBg = '#f0fdf4'; badgeCol = '#7c2538'; }
      else if (l.evento === 'DESCARTE_RASCUNHO') { badgeBg = '#fff1f2'; badgeCol = '#be123c'; }
      else if (l.evento === 'STATUS_ALTERADO') { badgeBg = '#fef3c7'; badgeCol = '#92400e'; }
      else if (l.evento === 'EXCLUSAO_AUDITORIA') { badgeBg = '#fee2e2'; badgeCol = '#b91c1c'; }

      html += `
        <div style="border:1px solid #e2e8f0; border-radius:12px; padding:14px; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
            <div>
              <span style="background:${badgeBg}; color:${badgeCol}; font-weight:800; font-size:0.75rem; padding:3px 8px; border-radius:6px; text-transform:uppercase;">
                ${escapeHtml(l.evento || l.tipo || 'EVENTO')}
              </span>
              <strong style="margin-left:8px; color:#0f172a; font-size:0.95rem;">${escapeHtml(l.dupla || l.dupla_identificador || l.setor || 'Geral')}</strong>
            </div>
            <span style="font-size:0.78rem; color:#64748b; white-space:nowrap;">
              <i class="fas fa-clock"></i> ${escapeHtml(l.data_hora || l.timestamp || '')}
            </span>
          </div>

          <div style="font-size:0.85rem; color:#334155; margin-bottom:6px; line-height:1.4;">
            ${escapeHtml(l.motivo || '')}
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px; background:#f8fafc; border-radius:8px; padding:10px; font-size:0.8rem; margin-top:8px;">
            <div><span style="color:#64748b;">Avaliador:</span> <strong>${escapeHtml(l.auditor_avaliador || '-')}</strong></div>
            <div><span style="color:#64748b;">Setor:</span> <strong>${escapeHtml(l.setor || '-')}</strong></div>
            ${l.dados_ajustados ? `
              <div><span style="color:#64748b;">Taxa Ajustada:</span> <strong style="color:#16a34a;">${l.dados_ajustados.taxaGeral}% (${l.dados_ajustados.totalConforme} C, ${l.dados_ajustados.totalNaoConforme} NC, ${l.dados_ajustados.totalNaoSeAplica} NA)</strong></div>
            ` : ''}
            ${l.dados_auditoria ? `
              <div><span style="color:#64748b;">Taxa:</span> <strong style="color:#16a34a;">${l.dados_auditoria.taxaGeral}% (${l.dados_auditoria.totalConforme} C, ${l.dados_auditoria.totalNaoConforme} NC, ${l.dados_auditoria.totalNaoSeAplica} NA)</strong></div>
            ` : ''}
            <div><span style="color:#64748b;">Origem / IP:</span> <code>${escapeHtml(l.ip_origem || l.responsavel || '-')}</code></div>
          </div>
        </div>
      `;
    });

    html += '</div>';
    body.innerHTML = html;
  } catch (err) {
    body.innerHTML = `<div class="alert alert-danger" style="color:#b91c1c; background:#fee2e2; padding:12px; border-radius:8px;">${err.message}</div>`;
  }
}

function closeAuditLogsModal() {
  const modal = document.getElementById('auditLogsModal');
  if (modal) { modal.classList.remove('show'); modal.style.display = 'none'; }
}

// ── Gestão de Duplas e Escala de Cronograma (Admin) ────────────────────────
function atualizarContadorSetoresDupla() {
  const checkboxes = document.querySelectorAll('input[name="cfgSetorItem"]:checked');
  const countEl = document.getElementById('cfgSetoresContador');
  if (countEl) {
    countEl.textContent = `${checkboxes.length} selecionado(s)`;
    if (checkboxes.length > 4) {
      countEl.style.background = '#fee2e2';
      countEl.style.color = '#b91c1c';
    } else {
      countEl.style.background = '#e0f2fe';
      countEl.style.color = '#034078';
    }
  }
}

function selecionarTodosSetores(checked) {
  const checkboxes = document.querySelectorAll('input[name="cfgSetorItem"]');
  checkboxes.forEach(cb => cb.checked = checked);
  atualizarContadorSetoresDupla();
}

// ── Autocomplete com busca aproximada no Active Directory (AD) ───────────
function initAdUserAutocomplete(inputId, suggestionsId, spinnerId) {
  const input = document.getElementById(inputId);
  const suggestionsBox = document.getElementById(suggestionsId);
  const spinner = spinnerId ? document.getElementById(spinnerId) : null;
  if (!input || !suggestionsBox) return;

  let debounceTimer = null;

  input.addEventListener('input', function() {
    const val = (this.value || '').trim();
    clearTimeout(debounceTimer);

    // Se o usuário alterar manualmente o campo e divergir do selecionado, limpa datasets
    if (input.dataset.username) {
      const expectedFull = `${input.dataset.name} (${input.dataset.username})`;
      if (val !== expectedFull && val !== input.dataset.name && val !== input.dataset.username) {
        delete input.dataset.username;
        delete input.dataset.name;
      }
    }

    if (val.length < 2) {
      suggestionsBox.innerHTML = '';
      suggestionsBox.style.display = 'none';
      if (spinner) spinner.style.display = 'none';
      return;
    }

    if (spinner) spinner.style.display = 'block';

    debounceTimer = setTimeout(async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/users/search?q=${encodeURIComponent(val)}`);
        const data = await res.json();
        if (spinner) spinner.style.display = 'none';

        if (!data.success || !Array.isArray(data.users) || data.users.length === 0) {
          suggestionsBox.innerHTML = `
            <div style="padding:10px 12px; font-size:0.82rem; color:#64748b; text-align:center;">
              <i class="fas fa-magnifying-glass" style="margin-right:4px;"></i> Nenhum usuário AD encontrado para "<strong>${val}</strong>"
            </div>
          `;
          suggestionsBox.style.display = 'block';
          return;
        }

        let html = '';
        data.users.forEach(u => {
          const name = u.fullName || u.displayName || u.name || u.username;
          const username = u.username || '';
          const ou = u.ou || u.department || '';
          const safeUserJson = JSON.stringify({ name, username, ou }).replace(/"/g, '&quot;');

          html += `
            <div class="ad-user-suggestion-item" data-user="${safeUserJson}" style="padding:10px 14px; cursor:pointer; border-bottom:1px solid #f1f5f9; display:flex; flex-direction:column; gap:3px; transition:all 0.15s ease;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="font-size:0.88rem; font-weight:800; color:#0f172a;">${escapeHtml(name)}</span>
                <span style="font-size:0.75rem; font-weight:700; background:#f1f5f9; color:#1e293b; padding:2px 8px; border-radius:6px; font-family:monospace;">@${escapeHtml(username)}</span>
              </div>
              ${ou ? `
                <div style="font-size:0.74rem; color:#475569; margin-top:2px; display:flex; align-items:center; gap:5px;">
                  <span style="background:#f0fdf4; color:#166534; padding:2px 8px; border-radius:6px; font-weight:700; border:1px solid #bbf7d0; display:inline-flex; align-items:center; gap:5px;">
                    <i class="fas fa-sitemap" style="color:#0f766e; font-size:0.72rem;"></i> OU: ${escapeHtml(ou)}
                  </span>
                </div>` : ''}
            </div>
          `;
        });

        suggestionsBox.innerHTML = html;
        suggestionsBox.style.display = 'block';

        suggestionsBox.querySelectorAll('.ad-user-suggestion-item').forEach(item => {
          item.addEventListener('mouseenter', () => { item.style.background = '#f0fdf4'; });
          item.addEventListener('mouseleave', () => { item.style.background = '#ffffff'; });
          item.addEventListener('click', () => {
            try {
              const uData = JSON.parse(item.getAttribute('data-user'));
              input.value = uData.username ? `${uData.name} (${uData.username})` : uData.name;
              input.dataset.username = uData.username || '';
              input.dataset.name = uData.name || '';
              input.dataset.ou = uData.ou || '';
              suggestionsBox.innerHTML = '';
              suggestionsBox.style.display = 'none';
            } catch (e) {
              console.error(e);
            }
          });
        });
      } catch (err) {
        if (spinner) spinner.style.display = 'none';
        console.error('Erro na busca de usuários AD:', err);
      }
    }, 250);
  });

  document.addEventListener('click', function(e) {
    if (!input.contains(e.target) && !suggestionsBox.contains(e.target)) {
      suggestionsBox.style.display = 'none';
    }
  });

  input.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      suggestionsBox.style.display = 'none';
    }
  });
}

window.abrirModalNovaDupla = async function() {
  const modal = document.getElementById('modalDuplaConfigBackdrop');
  const title = document.getElementById('modalDuplaConfigTitle');
  if (title) title.textContent = 'Adicionar Nova Dupla & Escala de Setores';

  document.getElementById('duplaConfigId').value = '';
  document.getElementById('cfgNomeDupla').value = 'Calculando...';

  const m1 = document.getElementById('cfgMembro1');
  const m2 = document.getElementById('cfgMembro2');
  if (m1) {
    m1.value = '';
    delete m1.dataset.username;
    delete m1.dataset.name;
  }
  if (m2) {
    m2.value = '';
    delete m2.dataset.username;
    delete m2.dataset.name;
  }

  const s1 = document.getElementById('cfgMembro1Suggestions');
  const s2 = document.getElementById('cfgMembro2Suggestions');
  if (s1) { s1.innerHTML = ''; s1.style.display = 'none'; }
  if (s2) { s2.innerHTML = ''; s2.style.display = 'none'; }

  document.getElementById('cfgDuplaAtiva').checked = true;
  selecionarTodosSetores(false);

  if (modal) { 
    modal.classList.add('show');
    modal.style.display = 'flex'; // Force display flex just in case CSS fails
  } else {
    showAlert(`Erro: Modal de edição não encontrado na página.`, true);
  }

  // Numeração automática da dupla em ordem sequencial (Ex: Dupla 1, Dupla 2, ... Dupla 6)
  try {
    const res = await fetch(`${BASE_URL}/admin/api/duplas-config`);
    const data = await res.json();
    let maxNum = 0;
    if (data.success && Array.isArray(data.duplas)) {
      data.duplas.forEach(d => {
        if (typeof d.numero === 'number' && d.numero > maxNum) {
          maxNum = d.numero;
        } else if (d.nome) {
          const match = String(d.nome).match(/\d+/);
          if (match) {
            const n = parseInt(match[0], 10);
            if (!isNaN(n) && n > maxNum) maxNum = n;
          }
        }
      });
    }
    const nextNum = maxNum + 1;
    document.getElementById('cfgNomeDupla').value = `Dupla ${nextNum}`;
  } catch (err) {
    document.getElementById('cfgNomeDupla').value = 'Dupla';
  }
};

window.fecharModalDuplaConfig = function() {
  const modal = document.getElementById('modalDuplaConfigBackdrop');
  if (modal) { modal.classList.remove('show'); modal.style.display = 'none'; }
};

window.editarDuplaConfig = async function(id) {
  try {
    const res = await fetch(`${BASE_URL}/admin/api/duplas-config`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Erro ao carregar duplas');

    const dupla = (data.duplas || []).find(d => d.id === id);
    if (!dupla) {
      showAlert(`Configuração da dupla não encontrada.`);
      return;
    }

    const modal = document.getElementById('modalDuplaConfigBackdrop');
    const title = document.getElementById('modalDuplaConfigTitle');
    if (title) title.textContent = `Editar ${dupla.nome || 'Dupla'}`;

    document.getElementById('duplaConfigId').value = dupla.id;
    document.getElementById('cfgNomeDupla').value = dupla.nome || '';

    const m1 = document.getElementById('cfgMembro1');
    const m2 = document.getElementById('cfgMembro2');
    if (m1) {
      const u1 = dupla.membro1?.username || '';
      const n1 = dupla.membro1?.name || u1;
      m1.value = u1 ? `${n1} (${u1})` : n1;
      m1.dataset.username = u1;
      m1.dataset.name = n1;
    }
    if (m2) {
      const u2 = dupla.membro2?.username || '';
      const n2 = dupla.membro2?.name || u2;
      m2.value = u2 ? `${n2} (${u2})` : n2;
      m2.dataset.username = u2;
      m2.dataset.name = n2;
    }

    const s1 = document.getElementById('cfgMembro1Suggestions');
    const s2 = document.getElementById('cfgMembro2Suggestions');
    if (s1) { s1.innerHTML = ''; s1.style.display = 'none'; }
    if (s2) { s2.innerHTML = ''; s2.style.display = 'none'; }

    document.getElementById('cfgDuplaAtiva').checked = (dupla.ativo !== false);

    const assigned = new Set(dupla.setores || []);
    const checkboxes = document.querySelectorAll('input[name="cfgSetorItem"]');
    checkboxes.forEach(cb => {
      cb.checked = assigned.has(cb.value);
    });

    atualizarContadorSetoresDupla();

    if (modal) { 
    modal.classList.add('show');
    modal.style.display = 'flex'; // Force display flex just in case CSS fails
  } else {
    showAlert(`Erro: Modal de edição não encontrado na página.`, true);
  }
  } catch (err) {
    alert('Erro ao carregar dados da dupla: ' + err.message);
  }
};

window.salvarDuplaConfig = async function(e) {
  if (e) e.preventDefault();
  const id = document.getElementById('duplaConfigId').value;
  const nome = document.getElementById('cfgNomeDupla').value.trim();
  const m1Input = document.getElementById('cfgMembro1');
  const m2Input = document.getElementById('cfgMembro2');

  const membro1Val = m1Input ? m1Input.value.trim() : '';
  let membro1User = (m1Input && m1Input.dataset.username) || '';
  let membro1Name = (m1Input && m1Input.dataset.name) || '';

  if (!membro1User && membro1Val) {
    const match = membro1Val.match(/^(.*?)\s*\(([^)]+)\)$/);
    if (match) {
      membro1Name = match[1].trim();
      membro1User = match[2].trim();
    } else {
      membro1User = membro1Val;
      membro1Name = membro1Val;
    }
  }

  const membro2Val = m2Input ? m2Input.value.trim() : '';
  let membro2User = (m2Input && m2Input.dataset.username) || '';
  let membro2Name = (m2Input && m2Input.dataset.name) || '';

  if (!membro2User && membro2Val) {
    const match = membro2Val.match(/^(.*?)\s*\(([^)]+)\)$/);
    if (match) {
      membro2Name = match[1].trim();
      membro2User = match[2].trim();
    } else {
      membro2User = membro2Val;
      membro2Name = membro2Val;
    }
  }

  const ativo = document.getElementById('cfgDuplaAtiva').checked;

  if (!membro1Val || !membro2Val) {
    showAlert(`Por favor, informe ambos os membros da dupla.`);
    return;
  }

  const setores = [];
  document.querySelectorAll('input[name="cfgSetorItem"]:checked').forEach(cb => {
    setores.push(cb.value);
  });

  const btn = document.getElementById('btnSalvarDuplaConfig');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
  }

  try {
    const url = id ? `${BASE_URL}/admin/api/duplas-config/${encodeURIComponent(id)}` : `${BASE_URL}/admin/api/duplas-config`;
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome: nome || undefined,
        membro1: { username: membro1User, name: membro1Name },
        membro2: { username: membro2User, name: membro2Name },
        setores,
        ativo
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao salvar configuração da dupla.');
    }

    toastSuccess(`Configuração da dupla salva com sucesso!`);
    fecharModalDuplaConfig();
    await refreshDuplasConfig();
    await refreshDuplasStatus(true);
  } catch (err) {
    alert('Erro ao salvar dupla: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-check-circle"></i> Confirmar e Salvar Dupla';
    }
  }
};

window.excluirDuplaConfig = async function(id) {
  if (!confirm('Deseja realmente remover esta dupla da escala de cronograma?')) {
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/admin/api/duplas-config/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao excluir dupla.');
    }

    toastSuccess(`Dupla removida com sucesso!`);
    await refreshDuplasConfig();
    await refreshDuplasStatus(true);
  } catch (err) {
    alert('Erro ao excluir dupla: ' + err.message);
  }
};

// ── Edição de Auditorias Clínicas pelo Administrador ────────────────────────
let adminCurrentEditAudit = null;

function isPacienteObrigatorioSetorLocal(setor) {
  if (!setor) return false;
  const s = setor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Todos os 6 setores do NQSP exigem dados do paciente
  const keywords = ['pronto atendimento', 'internacao', 'cirurg', 'ambulatori', 'sadt', 'uti', 'exame'];
  return keywords.some(k => s.includes(k));
}

window.abrirEdicaoAuditoriaAdmin = async function(auditId) {
  const modal = document.getElementById('modalEditAuditAdminBackdrop');
  const questionsContainer = document.getElementById('adminModalEditQuestionsList');

  if (modal) { 
    modal.classList.add('show');
    modal.style.display = 'flex'; // Force display flex just in case CSS fails
  } else {
    showAlert(`Erro: Modal de edição não encontrado na página.`, true);
  }
  if (questionsContainer) {
    questionsContainer.innerHTML = '<div style="text-align:center; padding:30px; color:#64748b;"><i class="fas fa-spinner fa-spin fa-2x"></i><p style="margin-top:10px;">Carregando respostas da auditoria...</p></div>';
  }

  try {
    const res = await fetch(`${BASE_URL}/api/auditoria/${encodeURIComponent(auditId)}`);
    const data = await res.json();
    if (!data.success || !data.auditoria) {
      alert(data.error || 'Erro ao carregar auditoria.');
      fecharModalEdicaoAuditoriaAdmin();
      return;
    }

    const a = data.auditoria;
    adminCurrentEditAudit = a;

    document.getElementById('adminEditAuditId').value = a.id;
    if (document.getElementById('adminEditSetor')) document.getElementById('adminEditSetor').value = a.setor || '';
    if (document.getElementById('adminEditPacienteProntuario')) document.getElementById('adminEditPacienteProntuario').value = a.paciente?.prontuario || a.paciente_prontuario || '';
    if (document.getElementById('adminEditPacienteNome')) document.getElementById('adminEditPacienteNome').value = a.paciente?.nome || a.paciente_nome || '';
    if (document.getElementById('adminEditPacienteNascimento')) document.getElementById('adminEditPacienteNascimento').value = a.paciente?.nascimento || a.paciente_nascimento || '';
    if (document.getElementById('adminEditPacienteLeito')) document.getElementById('adminEditPacienteLeito').value = a.paciente?.leito || a.paciente_leito || '';
    if (document.getElementById('adminEditObservacoesGerais')) document.getElementById('adminEditObservacoesGerais').value = a.observacoes_gerais || '';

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
              <label style="font-size:0.78rem; font-weight:700; color:#7c2538; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="admin_resp_${q.id}" value="Conforme" ${val === 'Conforme' ? 'checked' : ''}>
                Conforme
              </label>
              <label style="font-size:0.78rem; font-weight:700; color:#b91c1c; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="admin_resp_${q.id}" value="Não Conforme" ${val === 'Não Conforme' ? 'checked' : ''}>
                Não Conforme
              </label>
              <label style="font-size:0.78rem; font-weight:700; color:#64748b; cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                <input type="radio" name="admin_resp_${q.id}" value="Não se Aplica" ${val === 'Não se Aplica' ? 'checked' : ''}>
                Não se Aplica
              </label>
              <input type="text" id="admin_obs_${q.id}" value="${obs}" placeholder="Observação do item (opcional)" style="flex:1; min-width:180px; font-size:0.75rem; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px;">
            </div>
            <div style="margin-top:4px; width:100%;">
              <input type="text" id="admin_plano_${q.id}" value="${q.plano_acao || ''}" placeholder="Plano de Ação / Justificativa (obrigatório se Não Conforme)" style="width:100%; font-size:0.75rem; padding:6px 8px; border:1px solid #fca5a5; background:#fef2f2; border-radius:6px;">
            </div>
          </div>
        `;
      });

      qHtml += `</div>`;
    });

    if (questionsContainer) questionsContainer.innerHTML = qHtml;
  } catch (err) {
    alert('Erro ao abrir auditoria para edição: ' + err.message);
    fecharModalEdicaoAuditoriaAdmin();
  }
};

window.fecharModalEdicaoAuditoriaAdmin = function() {
  const modal = document.getElementById('modalEditAuditAdminBackdrop');
  if (modal) { modal.classList.remove('show'); modal.style.display = 'none'; }
  adminCurrentEditAudit = null;
};

window.salvarEdicaoAuditoriaAdmin = async function(e) {
  if (e) e.preventDefault();
  const auditId = document.getElementById('adminEditAuditId').value;
  if (!auditId) return;

  const setor = document.getElementById('adminEditSetor').value;
  const paciente_prontuario = document.getElementById('adminEditPacienteProntuario').value;
  const paciente_nome = document.getElementById('adminEditPacienteNome').value;
  const paciente_nascimento = document.getElementById('adminEditPacienteNascimento').value;
  const paciente_leito = document.getElementById('adminEditPacienteLeito').value;
  const observacoes_gerais = document.getElementById('adminEditObservacoesGerais').value;

  if (isPacienteObrigatorioSetorLocal(setor)) {
    if (!paciente_prontuario.trim() || !paciente_nome.trim() || !paciente_leito.trim()) {
      alert(`No setor "${setor}", os dados do paciente (Prontuário, Nome e Leito) são OBRIGATÓRIOS.`);
      return;
    }
  }

  const respostas = {};
  if (adminCurrentEditAudit && adminCurrentEditAudit.respostas) {
    Object.keys(adminCurrentEditAudit.respostas).forEach(qId => {
      const checkedRadio = document.querySelector(`input[name="admin_resp_${qId}"]:checked`);
      const obsInput = document.getElementById(`admin_obs_${qId}`);
      const planoInput = document.getElementById(`admin_plano_${qId}`);
      respostas[qId] = {
        valor: checkedRadio ? checkedRadio.value : 'Não se Aplica',
        observacao: obsInput ? obsInput.value : '',
        plano_acao: planoInput ? planoInput.value : (adminCurrentEditAudit.respostas[qId].plano_acao || '')
      };
    });
  }

  const btn = document.getElementById('btnSalvarEdicaoAuditAdmin');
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

    toastSuccess(`Auditoria atualizada com sucesso pelo Administrador!`);
    fecharEdicaoAuditoriaAdmin();
    if (typeof loadKPIs === 'function') {
      await loadKPIs();
    }
  } catch (err) {
    alert('Erro ao salvar alterações da auditoria: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-floppy-disk"></i> Salvar Alterações';
    }
  }
};




// ── Gestão de Ciclos Mensais ───────────────────────────────────────────────
window.abrirModalCiclos = async function() {
  const modal = document.getElementById('modalCiclosBackdrop');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
  
  const container = document.getElementById('ciclosListContainer');
  if (container) container.innerHTML = '<div style="text-align:center; padding:20px;"><i class="fas fa-spinner fa-spin"></i> Carregando...</div>';
  
  try {
    const res = await fetch(`${BASE_URL}/admin/api/ciclos-fechados`);
    const data = await res.json();
    
    if (data.success && data.ciclos.length > 0) {
      let html = '';
      data.ciclos.forEach(c => {
        // Format timestamp 2026-09-24T12-30-00-000Z
        const d = new Date(c.timestamp.replace(/-/g, ':').replace('T', ' '));
        const dataStr = c.timestamp; // Raw for now if parsing fails
        
        html += `
          <div style="background:#f8fafc; border:1px solid #cbd5e1; padding:12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong>Ciclo Arquivado em:</strong> ${dataStr}
            </div>
            <div style="display:flex; gap:6px;">
              ${c.arquivos.map(f => {
                if (f.includes('seguranca')) {
                  return `
                    <a href="${BASE_URL}/admin/export/excel?archive=${f}" class="btn-table-action" style="background:#15803d; color:#fff; padding:5px 10px; text-decoration:none;" title="Baixar Completo em Excel"><i class="fas fa-file-excel"></i> Excel</a>
                    <a href="${BASE_URL}/admin/export/csv?archive=${f}" class="btn-table-action" style="background:#0ea5e9; color:#fff; padding:5px 10px; text-decoration:none;" title="Baixar em CSV"><i class="fas fa-file-csv"></i> CSV</a>
                    <a href="${BASE_URL}/admin/download-archive/${f}" class="btn-table-action" style="background:#e2e8f0; color:#334155; padding:5px 10px; text-decoration:none;" title="Baixar JSON original"><i class="fas fa-file-code"></i> JSON</a>
                  `;
                } else {
                  return `<a href="${BASE_URL}/admin/download-archive/${f}" class="btn-table-action" style="background:#e2e8f0; color:#334155; padding:5px 10px; text-decoration:none;" title="Baixar ${f}"><i class="fas fa-download"></i> ${f.split('_')[1] === 'duplas' ? 'Duplas' : 'Rascunhos'}</a>`;
                }
              }).join('')}
            </div>
          </div>
        `;
      });
      container.innerHTML = html;
    } else {
      container.innerHTML = '<div style="padding:20px; text-align:center; color:#64748b;">Nenhum ciclo arquivado ainda.</div>';
    }
  } catch (err) {
    if (container) container.innerHTML = '<div style="color:red; padding:10px;">Erro ao carregar ciclos.</div>';
  }
};

window.fecharModalCiclos = function() {
  const modal = document.getElementById('modalCiclosBackdrop');
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
};

window.fecharCicloAtual = async function() {
  if (!confirm('ATENÇÃO: Você tem certeza que deseja FECHAR O CICLO? Isso vai arquivar todas as auditorias e duplas e limpar o sistema para o próximo mês!')) return;
  
  try {
    const res = await fetch(`${BASE_URL}/admin/api/fechar-ciclo`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      toastSuccess(`Ciclo fechado com sucesso! O sistema foi zerado para o novo mês.`);
      window.location.reload();
    } else {
      alert('Erro: ' + data.error);
    }
  } catch (err) {
    alert('Erro ao fechar ciclo: ' + err.message);
  }
};

// ─────────────────────────────────────────────────────────────
// Modal de Catálogo de Usuários AD (Memória Prisma)
// ─────────────────────────────────────────────────────────────
let gAdUsersList = [];

window.openAdUsersModal = async function() {
  const modal = document.getElementById('adUsersModal');
  if (!modal) return;
  modal.classList.add('show');
  modal.style.display = 'flex';
  await carregarUsuariosAdModal();
};

window.closeAdUsersModal = function() {
  const modal = document.getElementById('adUsersModal');
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
};

window.carregarUsuariosAdModal = async function(query = '') {
  const tbody = document.getElementById('adUsersTableBody');
  const countBadge = document.getElementById('adModalTotalCount');
  const headerBadge = document.getElementById('adUsersCountBadge');
  const secBadge = document.getElementById('adUsersCountBadgeSec');
  if (!tbody) return;

  tbody.innerHTML = `
    <tr>
      <td colspan="5" style="text-align: center; padding: 2.5rem; color: #64748b;">
        <i class="fas fa-spinner fa-spin fa-2x" style="color: #0f766e; display: block; margin-bottom: 8px;"></i>
        Consultando memória temporária do Prisma...
      </td>
    </tr>
  `;

  try {
    const url = `${BASE_URL}/admin/api/ad-users` + (query ? `?q=${encodeURIComponent(query)}` : '');
    const res = await fetch(url);
    const data = await res.json();

    if (!data.success || !Array.isArray(data.users)) {
      throw new Error(data.error || 'Erro ao carregar catálogo.');
    }

    gAdUsersList = data.users;
    if (countBadge) countBadge.textContent = data.total || gAdUsersList.length;
    if (headerBadge) headerBadge.textContent = data.total || gAdUsersList.length;
    if (secBadge) secBadge.textContent = data.total || gAdUsersList.length;

    renderAdUsersTable(gAdUsersList);
  } catch (err) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 2rem; color: #dc2626;">
          <i class="fas fa-circle-exclamation fa-2x" style="display: block; margin-bottom: 8px;"></i>
          ${escapeHtml(err.message)}
        </td>
      </tr>
    `;
  }
};

function renderAdUsersTable(users) {
  const tbody = document.getElementById('adUsersTableBody');
  if (!tbody) return;

  if (users.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 2.5rem; color: #64748b;">
          <i class="fas fa-inbox fa-2x" style="display: block; margin-bottom: 8px; opacity: 0.4;"></i>
          Nenhum usuário encontrado na memória do Prisma.
        </td>
      </tr>
    `;
    return;
  }

  let html = '';
  users.forEach((u, idx) => {
    const nome = escapeHtml(u.name || u.displayName || u.username);
    const username = escapeHtml(u.username || '');
    const dept = escapeHtml(u.department || 'Geral / Não informado');

    html += `
      <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s ease;">
        <td style="padding: 10px 14px; color: #64748b; font-weight: 700;">#${idx + 1}</td>
        <td style="padding: 10px 14px;">
          <strong style="color: #0f172a; font-size: 0.9rem;">${nome}</strong>
          ${u.mail ? `<div style="font-size: 0.74rem; color: #64748b;"><i class="fas fa-envelope" style="font-size: 0.7rem;"></i> ${escapeHtml(u.mail)}</div>` : ''}
        </td>
        <td style="padding: 10px 14px;">
          <span style="font-size: 0.82rem; font-weight: 700; background: #f1f5f9; color: #1e293b; padding: 3px 8px; border-radius: 6px; font-family: monospace;">
            <i class="fas fa-id-badge" style="color: #0f766e;"></i> @${username}
          </span>
        </td>
        <td style="padding: 10px 14px;">
          <span style="font-size: 0.8rem; color: #475569; font-weight: 600;">
            <i class="fas fa-building" style="color: #94a3b8; font-size: 0.75rem;"></i> ${dept}
          </span>
        </td>
        <td style="padding: 10px 14px; text-align: right;">
          <span style="background: #dcfce7; color: #15803d; font-size: 0.72rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; display: inline-flex; align-items: center; gap: 4px;">
            <i class="fas fa-circle-check"></i> Sincronizado
          </span>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

window.filtrarUsuariosAdModal = function() {
  const input = document.getElementById('adUserFilterInput');
  const term = (input ? input.value : '').toLowerCase().trim();
  if (!term) {
    renderAdUsersTable(gAdUsersList);
    return;
  }
  const filtered = gAdUsersList.filter(u => {
    const n = (u.name || u.displayName || '').toLowerCase();
    const un = (u.username || '').toLowerCase();
    const d = (u.department || '').toLowerCase();
    return n.includes(term) || un.includes(term) || d.includes(term);
  });
  renderAdUsersTable(filtered);
};

window.sincronizarAdAgora = async function() {
  const btn = document.getElementById('btnSyncAdNow');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando com AD...';
  }

  try {
    const res = await fetch(`${BASE_URL}/admin/api/sync-ad-now`, { method: 'POST' });
    const data = await res.json();

    if (data.success) {
      if (typeof showAlert === 'function') showAlert(data.message);
      else alert(data.message);
      await carregarUsuariosAdModal();
    } else {
      if (typeof showAlert === 'function') showAlert(data.error || 'Erro ao sincronizar com AD.', true);
      else alert('Erro: ' + (data.error || 'Falha ao sincronizar'));
    }
  } catch (err) {
    if (typeof showAlert === 'function') showAlert('Erro de conexão ao sincronizar: ' + err.message, true);
    else alert('Erro: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }
};

// ─────────────────────────────────────────────────────────────
// Gestão de Perguntas das Metas de Segurança do Paciente
// ─────────────────────────────────────────────────────────────
let gMetasData = [];
let gCurrentMetaId = 'meta1';

window.abrirModalGerenciarPerguntas = async function() {
  const modal = document.getElementById('modalPerguntasMetas');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
  await carregarMetasParaGestao();
};

window.fecharModalGerenciarPerguntas = function() {
  const modal = document.getElementById('modalPerguntasMetas');
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
};

window.carregarMetasParaGestao = async function() {
  const tbody = document.getElementById('tabelaPerguntasBody');
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2.5rem; color:#64748b;"><i class="fas fa-spinner fa-spin fa-2x" style="color:#4338ca; display:block; margin-bottom:8px;"></i>Carregando perguntas das metas...</td></tr>`;
  }
  try {
    const res = await fetch(`${BASE_URL}/admin/api/metas`);
    const data = await res.json();
    if (data.success && Array.isArray(data.metas)) {
      gMetasData = data.metas;
      if (!gMetasData.some(m => m.id === gCurrentMetaId) && gMetasData.length > 0) {
        gCurrentMetaId = gMetasData[0].id;
      }
      popularSelectMetas();
      renderizarPerguntasDaMeta(gCurrentMetaId);
    } else {
      throw new Error(data.error || 'Falha ao obter lista de metas');
    }
  } catch (err) {
    console.error('Erro ao carregar metas:', err);
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem; color:#ef4444;"><i class="fas fa-triangle-exclamation"></i> Erro ao carregar perguntas: ${err.message}</td></tr>`;
    }
  }
};

function popularSelectMetas() {
  const sel = document.getElementById('selectMetaFiltro');
  if (!sel) return;
  sel.innerHTML = gMetasData.map(m => `
    <option value="${m.id}" ${m.id === gCurrentMetaId ? 'selected' : ''}>
      ${m.codigo} — ${m.titulo} (${(m.perguntas || []).length} perguntas)
    </option>
  `).join('');
}

window.aoMudarMetaPerguntas = function(metaId) {
  gCurrentMetaId = metaId;
  const inputFiltro = document.getElementById('filtroTextoPergunta');
  if (inputFiltro) inputFiltro.value = '';
  renderizarPerguntasDaMeta(metaId);
};

function renderizarPerguntasDaMeta(metaId) {
  const meta = gMetasData.find(m => m.id === metaId);
  const tbody = document.getElementById('tabelaPerguntasBody');
  const bannerCodigo = document.getElementById('metaCodigoBadge');
  const bannerTitulo = document.getElementById('metaTituloDisplay');
  const bannerTotal = document.getElementById('metaTotalBadge');

  if (!meta) return;

  if (bannerCodigo) bannerCodigo.textContent = meta.codigo || meta.id;
  if (bannerTitulo) bannerTitulo.textContent = meta.titulo || '';
  if (bannerTotal) bannerTotal.textContent = `${(meta.perguntas || []).length} perguntas cadastradas`;

  if (!tbody) return;

  if (!meta.perguntas || meta.perguntas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2.5rem; color:#94a3b8;"><i class="fas fa-inbox fa-2x" style="display:block; margin-bottom:8px; opacity:0.5;"></i>Nenhuma pergunta cadastrada nesta meta. Clique em "+ Nova Pergunta" para adicionar.</td></tr>`;
    return;
  }

  tbody.innerHTML = meta.perguntas.map((p, idx) => `
    <tr class="item-pergunta-row" data-texto="${escapeHtml(p.texto).toLowerCase()}" style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
      <td style="padding: 12px; font-weight: 800; text-align: center; color: #4338ca; vertical-align: top;">
        ${p.numero || (idx + 1)}
      </td>
      <td style="padding: 12px; color: #1e293b; line-height: 1.45;">
        <div style="font-size: 0.88rem; font-weight: 600; color: #0f172a;">${escapeHtml(p.texto)}</div>
        <div style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px; display: flex; gap: 8px;">
          <span>Código: <b>${p.id}</b></span>
          ${p.numeroGlobal ? `<span>• Posição Global: <b>#${p.numeroGlobal}</b></span>` : ''}
        </div>
      </td>
      <td style="padding: 12px; text-align: center; vertical-align: top;">
        <span style="background: #f1f5f9; color: #475569; font-size: 0.75rem; font-weight: 700; padding: 4px 8px; border-radius: 6px; border: 1px solid #e2e8f0; white-space: nowrap; display: inline-block;">
          <i class="fas fa-list-ol"></i> ${(p.opcoes || []).length} opções
        </span>
      </td>
      <td style="padding: 12px; text-align: center; vertical-align: top; white-space: nowrap;">
        <div style="display: inline-flex; gap: 6px;">
          <button type="button" onclick="abrirModalEditarPergunta('${meta.id}', '${p.id}')" title="Editar redação da pergunta" style="background: #3b82f6; color: #fff; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 700; transition: transform 0.1s;" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
            <i class="fas fa-pen-to-square"></i>
          </button>
          <button type="button" onclick="excluirPerguntaMeta('${meta.id}', '${p.id}')" title="Excluir pergunta permanentemente" style="background: #ef4444; color: #fff; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 700; transition: transform 0.1s;" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'">
            <i class="fas fa-trash-can"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

window.filtrarTabelaPerguntas = function() {
  const query = (document.getElementById('filtroTextoPergunta')?.value || '').toLowerCase().trim();
  const rows = document.querySelectorAll('#tabelaPerguntasBody .item-pergunta-row');
  rows.forEach(r => {
    const texto = r.getAttribute('data-texto') || '';
    r.style.display = texto.includes(query) ? '' : 'none';
  });
};

window.abrirModalNovaPergunta = function() {
  const meta = gMetasData.find(m => m.id === gCurrentMetaId);
  if (!meta) return;
  document.getElementById('formPerguntaId').value = '';
  document.getElementById('formPerguntaMetaId').value = meta.id;
  document.getElementById('modalFormPerguntaTitle').innerHTML = `<i class="fas fa-plus"></i> Nova Pergunta — ${meta.codigo}`;
  document.getElementById('formPerguntaMetaNome').textContent = `${meta.codigo} — ${meta.titulo}`;
  document.getElementById('formPerguntaTexto').value = '';

  const modal = document.getElementById('modalFormPergunta');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
};

window.abrirModalEditarPergunta = function(metaId, perguntaId) {
  const meta = gMetasData.find(m => m.id === metaId);
  if (!meta) return;
  const p = (meta.perguntas || []).find(q => q.id === perguntaId);
  if (!p) return;

  document.getElementById('formPerguntaId').value = p.id;
  document.getElementById('formPerguntaMetaId').value = meta.id;
  document.getElementById('modalFormPerguntaTitle').innerHTML = `<i class="fas fa-pen-to-square"></i> Editar Pergunta #${p.numero} — ${meta.codigo}`;
  document.getElementById('formPerguntaMetaNome').textContent = `${meta.codigo} — ${meta.titulo}`;
  document.getElementById('formPerguntaTexto').value = p.texto || '';

  const modal = document.getElementById('modalFormPergunta');
  if (modal) {
    modal.classList.add('show');
    modal.style.display = 'flex';
  }
};

window.fecharModalFormPergunta = function() {
  const modal = document.getElementById('modalFormPergunta');
  if (modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
  }
};

window.salvarPerguntaAdmin = async function(e) {
  e.preventDefault();
  const id = document.getElementById('formPerguntaId').value;
  const metaId = document.getElementById('formPerguntaMetaId').value;
  const texto = document.getElementById('formPerguntaTexto').value.trim();
  const btn = document.getElementById('btnSalvarPergunta');

  if (!texto) {
    alert('Por favor, informe a redação da pergunta.');
    return;
  }

  const isEdit = !!id;
  const url = isEdit
    ? `${BASE_URL}/admin/api/metas/${encodeURIComponent(metaId)}/perguntas/${encodeURIComponent(id)}`
    : `${BASE_URL}/admin/api/metas/${encodeURIComponent(metaId)}/perguntas`;
  const method = isEdit ? 'PUT' : 'POST';

  try {
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Salvando...`;
    }
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao salvar pergunta.');
    }

    if (typeof toastSuccess === 'function') {
      toastSuccess(isEdit ? 'Pergunta atualizada com sucesso!' : 'Nova pergunta criada com sucesso!');
    } else {
      alert(isEdit ? 'Pergunta atualizada com sucesso!' : 'Nova pergunta criada com sucesso!');
    }

    fecharModalFormPergunta();
    await carregarMetasParaGestao();
    if (typeof loadKPIs === 'function') {
      loadKPIs().catch(() => {});
    }
  } catch (err) {
    alert('Erro ao salvar pergunta: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i class="fas fa-floppy-disk"></i> Salvar Pergunta`;
    }
  }
};

window.excluirPerguntaMeta = async function(metaId, perguntaId) {
  const meta = gMetasData.find(m => m.id === metaId);
  const p = meta ? (meta.perguntas || []).find(q => q.id === perguntaId) : null;
  const textoResumo = p ? `\n\n"${p.texto}"` : '';

  if (!confirm(`Tem certeza que deseja EXCLUIR permanentemente esta pergunta da ${meta?.codigo || metaId}?${textoResumo}`)) {
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/admin/api/metas/${encodeURIComponent(metaId)}/perguntas/${encodeURIComponent(perguntaId)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Erro ao excluir pergunta.');
    }

    if (typeof toastSuccess === 'function') {
      toastSuccess('Pergunta excluída com sucesso!');
    } else {
      alert('Pergunta excluída com sucesso!');
    }

    await carregarMetasParaGestao();
    if (typeof loadKPIs === 'function') {
      loadKPIs().catch(() => {});
    }
  } catch (err) {
    alert('Erro ao excluir pergunta: ' + err.message);
  }
};
