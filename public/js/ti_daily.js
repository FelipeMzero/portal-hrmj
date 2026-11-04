const tiDaily = {
  estrutura: null,
  tempChart: null,

  toastTimeout: null,
  showToast: function(msg, type = 'info') {
    const el = document.getElementById('ti-toast');
    const textEl = document.getElementById('ti-toast-text');
    if (!el || !textEl) return;

    if (this.toastTimeout) clearTimeout(this.toastTimeout);

    el.className = 'toast-' + type;
    textEl.textContent = msg;

    const iconEl = el.querySelector('i');
    if (iconEl) {
      if (type === 'success') iconEl.className = 'fas fa-circle-check';
      else if (type === 'error') iconEl.className = 'fas fa-circle-exclamation';
      else iconEl.className = 'fas fa-circle-info';
    }

    el.classList.add('show');
    this.toastTimeout = setTimeout(() => {
      el.classList.remove('show');
    }, 3800);
  },

  detectarDataTurno: function() {
    let hoje;
    try {
      hoje = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (e) {
      const agora = new Date();
      const pad = n => String(n).padStart(2, '0');
      hoje = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`;
    }
    return { data: hoje, turno: 'entrada' };
  },

  setHoje: function() {
    const dt = this.detectarDataTurno();
    const el = document.getElementById('daily-data');
    if (el) {
      el.value = dt.data;
      this.carregar();
    }
  },

  filtroMesAtual: function() {
    const dt = this.detectarDataTurno();
    const [ano, mes] = dt.data.split('-');
    const lastDay = new Date(parseInt(ano, 10), parseInt(mes, 10), 0).getDate();
    const elIni = document.getElementById('filtro-inicio');
    const elFim = document.getElementById('filtro-fim');
    if (elIni) elIni.value = `${ano}-${mes}-01`;
    if (elFim) elFim.value = `${ano}-${mes}-${String(lastDay).padStart(2, '0')}`;
    const elMes = document.getElementById('cal-mes');
    if (elMes) {
      elMes.value = `${ano}-${mes}`;
      this.carregarCalendario();
    }
    this.dashCarregar();
  },

  filtroMesPassado: function() {
    const dt = this.detectarDataTurno();
    const [anoStr, mesStr] = dt.data.split('-');
    const prev = new Date(parseInt(anoStr, 10), parseInt(mesStr, 10) - 2, 1);
    const prevAno = prev.getFullYear();
    const prevMes = String(prev.getMonth() + 1).padStart(2, '0');
    const lastDay = new Date(prevAno, prev.getMonth() + 1, 0).getDate();
    const elIni = document.getElementById('filtro-inicio');
    const elFim = document.getElementById('filtro-fim');
    if (elIni) elIni.value = `${prevAno}-${prevMes}-01`;
    if (elFim) elFim.value = `${prevAno}-${prevMes}-${String(lastDay).padStart(2, '0')}`;
    const elMes = document.getElementById('cal-mes');
    if (elMes) {
      elMes.value = `${prevAno}-${prevMes}`;
      this.carregarCalendario();
    }
    this.dashCarregar();
  },

  exportarExcel: function() {
    const elIni = document.getElementById('filtro-inicio')?.value || '';
    const elFim = document.getElementById('filtro-fim')?.value || '';
    window.location.href = `/ti/daily/export/excel?inicio=${encodeURIComponent(elIni)}&fim=${encodeURIComponent(elFim)}`;
  },

  init: function() {
    const dt = this.detectarDataTurno();
    const elInicio = document.getElementById('filtro-inicio');
    const elFim = document.getElementById('filtro-fim');
    if (elInicio) {
      const [ano, mes] = dt.data.split('-');
      elInicio.value = `${ano}-${mes}-01`;
    }
    if (elFim) elFim.value = dt.data;
    const elMes = document.getElementById('cal-mes');
    if (elMes) elMes.value = dt.data.substring(0, 7);

    // Check if initial tab was specified via URL param, sessionStorage, or admin route
    const urlParams = new URLSearchParams(window.location.search);
    let savedTab = null;
    try { savedTab = sessionStorage.getItem('hrmj_tidaily_active_tab'); } catch (e) {}
    const targetTab = urlParams.get('tab') || savedTab || (window.location.pathname.includes('/adm/daily') ? 'dash' : 'form');

    const self = this;
    $.get('/ti/daily/api/estrutura', function(data) {
      self.estrutura = data;
      if (document.getElementById('daily-data')) {
        document.getElementById('daily-data').value = dt.data;
        const turnoEl = document.getElementById('daily-turno');
        if (turnoEl) turnoEl.value = dt.turno;
        self.carregar();
      }
      self.dashCarregar();

      if (targetTab && targetTab !== 'form') {
        self.tab(targetTab);
      }
    }).fail(function() {
      self.showToast('Erro ao carregar estrutura do Daily Check', 'error');
    });
  },

  tab: function(nome) {
    document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
    document.querySelectorAll('.tab-daily').forEach(function(t) { t.classList.remove('active'); });
    
    const btn = document.querySelector('.tab-btn[data-tab="' + nome + '"]');
    if (btn) btn.classList.add('active');
    
    const pane = document.getElementById('tab-' + nome);
    if (pane) {
      pane.classList.add('active');
      try {
        sessionStorage.setItem('hrmj_tidaily_active_tab', nome);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', nome);
        window.history.replaceState({ tab: nome }, '', url.pathname + url.search);
      } catch (e) {}
      if (nome === 'dash') this.dashCarregar();
      if (nome === 'cal') this.carregarCalendario();
      if (nome === 'form') this.carregar();
    }
  },

  getTurno: function() {
    const el = document.getElementById('daily-turno');
    return el ? el.value : 'entrada';
  },

  carregar: function() {
    const data = document.getElementById('daily-data')?.value;
    if (!data) return;
    const turno = this.getTurno();
    const self = this;

    const container = document.getElementById('daily-container');
    if (container) {
      container.style.opacity = '0.5';
    }

    $.get('/ti/daily/api/get', { data: data, turno: turno }, function(res) {
      if (container) container.style.opacity = '1';
      self.renderForm(res.respostas || {});
      self.atualizarSlaPill(data, res.hora || res.hora_registro);
    }).fail(function() {
      if (container) container.style.opacity = '1';
      self.showToast('Erro ao carregar dados do dia', 'error');
    });
  },

  atualizarSlaPill: function(dataStr, horaStr) {
    const pill = document.getElementById('status-sla-pill');
    if (!pill) return;

    if (!horaStr) {
      pill.innerHTML = '<i class="fas fa-clock"></i> Limite SLA: 08:30 AM (Pendente)';
      pill.style.background = '#fef2f2';
      pill.style.color = '#991b1b';
      pill.style.borderColor = '#fca5a5';
      return;
    }

    const hr = parseInt(horaStr.split(':')[0], 10);
    const min = parseInt(horaStr.split(':')[1], 10);
    const atrasado = (hr > 8 || (hr === 8 && min > 30));

    if (atrasado) {
      pill.innerHTML = '<i class="fas fa-triangle-exclamation"></i> Registrado às ' + horaStr + ' (Com Atraso)';
      pill.style.background = '#fffbeb';
      pill.style.color = '#92400e';
      pill.style.borderColor = '#fde68a';
    } else {
      pill.innerHTML = '<i class="fas fa-circle-check"></i> Registrado às ' + horaStr + ' (No Prazo SLA)';
      pill.style.background = '#f0fdf4';
      pill.style.color = '#166534';
      pill.style.borderColor = '#86efac';
    }
  },

  renderForm: function(respostas) {
    const container = document.getElementById('daily-container');
    if (!container) return;
    container.innerHTML = '';
    const self = this;

    if (!this.estrutura || !Array.isArray(this.estrutura)) return;

    // Bento Grid Container
    let gridHtml = '<div class="daily-grid">';

    this.estrutura.forEach(function(bloco, index) {
      // Determine grid span based on content
      let colClass = 'grid-col-6';
      if (bloco.bloco.includes('Infraestrutura') || bloco.bloco.includes('Storage')) {
        colClass = 'grid-col-12';
      } else if (bloco.bloco.includes('Tratativa') || bloco.bloco.includes('Ação Corretiva')) {
        colClass = 'grid-col-12';
      }

      let blocoCard = '<div class="daily-bloco ' + colClass + '" data-bloco-index="' + index + '">';
      blocoCard += '<div class="daily-bloco-header">';
      blocoCard += '  <div class="bloco-title-wrap">';
      blocoCard += '    <i class="fas ' + bloco.icone + '"></i>';
      blocoCard += '    <span>' + bloco.bloco + '</span>';
      blocoCard += '  </div>';
      blocoCard += '  <span class="bloco-badge">Etapa ' + (index + 1) + '</span>';
      blocoCard += '</div>';
      
      blocoCard += '<div class="daily-bloco-body">';

      const temDados = Object.keys(respostas).length > 0;

      // Group storage / Veeam inputs if in Infrastructure block
      if (bloco.bloco.includes('Infraestrutura Virtual')) {
        blocoCard += self.renderBlocoInfra(bloco.perguntas, respostas, temDados);
      } else if (bloco.bloco.includes('Backup')) {
        blocoCard += self.renderBlocoBackup(bloco.perguntas, respostas, temDados);
      } else {
        bloco.perguntas.forEach(function(p) {
          const valor = respostas[p.id] || '';
          blocoCard += self.renderPergunta(p, valor, temDados);
        });
      }

      blocoCard += '</div></div>';
      gridHtml += blocoCard;
    });

    gridHtml += '</div>';
    container.innerHTML = gridHtml;

    this.applyReveal();
    this.atualizarCalculoBackup();
    if (respostas['2'] !== undefined && respostas['2'] !== '') {
      this.atualizarTempBadge(respostas['2']);
    }
  },

  renderBlocoInfra: function(perguntas, respostas, temDados) {
    const likertP = perguntas.find(p => p.tipo === 'likert');
    const numPs = perguntas.filter(p => p.tipo === 'numero');

    let html = '';
    if (likertP) {
      const valor = respostas[likertP.id] || '';
      html += this.renderPergunta(likertP, valor, temDados);
    }

    html += '<div style="margin-top:10px;">';
    html += '<div style="font-size:0.78rem;font-weight:800;color:#1e293b;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;">';
    html += '  <span><i class="fas fa-server" style="color:var(--gold);"></i> Capacidade Storage & Máquinas Virtuais (Proxmox)</span>';
    html += '  <button type="button" class="btn btn-outline" style="padding:4px 10px;font-size:0.72rem;" onclick="tiDaily.coletarProxmox()"><i class="fas fa-rotate"></i> Atualizar do PVE</button>';
    html += '</div>';

    html += '<div class="telemetry-mini-grid">';
    const self = this;
    numPs.forEach(function(p) {
      const valor = respostas[p.id] || '';
      var defaultVal = '';
      var numClean = (valor !== null && valor !== undefined && valor !== '') ? Math.abs(parseFloat(valor) || 0) : defaultVal;
      
      html += '<div class="telemetry-field-box">';
      html += '<label>' + p.texto + '</label>';
      html += '<input type="number" step="0.1" min="0" oninput="if(this.value < 0) this.value = 0" class="daily-resposta form-control" data-id="' + p.id + '" value="' + numClean + '" placeholder="' + (p.placeholder || '0') + '">';
      html += '</div>';
    });
    html += '</div></div>';

    return html;
  },

  renderBlocoBackup: function(perguntas, respostas, temDados) {
    let html = '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:8px;">';
    html += '  <span style="font-size:0.80rem;font-weight:700;color:var(--text-muted);"><i class="fas fa-shield-halved" style="color:var(--green);"></i> Rotinas diárias automatizadas via Veeam Backup & Replication</span>';
    html += '  <div id="backup-rate-display" class="backup-calc-badge"><i class="fas fa-calculator"></i> Sucesso: <strong>100%</strong></div>';
    html += '</div>';

    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:14px;">';
    const self = this;
    perguntas.forEach(function(p) {
      const valor = respostas[p.id] || '';
      var defaultVal = '';
      if (!temDados && (valor === null || valor === undefined || valor === '')) {
        if (p.id === '6' || p.id === '7') defaultVal = '2';
        else if (p.id === '15') defaultVal = '0';
      }
      var numClean = (valor !== null && valor !== undefined && valor !== '') ? Math.abs(parseFloat(valor) || 0) : defaultVal;

      html += '<div class="daily-pergunta" data-id="' + p.id + '">';
      html += '<label class="daily-label">' + p.texto + ' <span class="daily-required">*</span></label>';
      html += '<input type="number" step="1" min="0" oninput="tiDaily.atualizarCalculoBackup()" class="daily-resposta form-control" data-id="' + p.id + '" value="' + numClean + '" placeholder="' + (p.placeholder || '') + '">';
      html += '</div>';
    });
    html += '</div>';

    return html;
  },

  atualizarCalculoBackup: function() {
    const elTotal = document.querySelector('.daily-resposta[data-id="6"]');
    const elSucc = document.querySelector('.daily-resposta[data-id="7"]');
    const elFail = document.querySelector('.daily-resposta[data-id="15"]');
    const badge = document.getElementById('backup-rate-display');
    const nocVeeam = document.getElementById('noc-veeam-val');
    if (!badge || !elTotal || !elSucc) return;

    const t = parseFloat(elTotal.value) || 0;
    const s = parseFloat(elSucc.value) || 0;
    const f = parseFloat(elFail?.value) || 0;

    if (t <= 0) {
      badge.innerHTML = '<i class="fas fa-calculator"></i> Sucesso: <strong>-</strong>';
      badge.style.background = 'var(--gold-surface)';
      badge.style.color = '#78350f';
      return;
    }

    const pct = Math.round((s / t * 100));
    if (nocVeeam) {
      nocVeeam.textContent = pct + '% Sucesso (' + s + '/' + t + ' Jobs)';
    }

    if (pct >= 100 && f === 0) {
      badge.innerHTML = '<i class="fas fa-circle-check"></i> Sucesso: <strong>' + pct + '%</strong> (Tudo OK)';
      badge.style.background = 'var(--green-bg)';
      badge.style.color = 'var(--green)';
      badge.style.borderColor = 'var(--green-border)';
    } else if (pct >= 75) {
      badge.innerHTML = '<i class="fas fa-triangle-exclamation"></i> Sucesso: <strong>' + pct + '%</strong> (Avisos)';
      badge.style.background = 'var(--amber-bg)';
      badge.style.color = 'var(--amber)';
      badge.style.borderColor = 'var(--amber-border)';
    } else {
      badge.innerHTML = '<i class="fas fa-circle-xmark"></i> Sucesso: <strong>' + pct + '%</strong> (Falhas Detectadas)';
      badge.style.background = 'var(--red-bg)';
      badge.style.color = 'var(--red)';
      badge.style.borderColor = 'var(--red-border)';
    }
  },

  setTemperatura: function(val) {
    const input = document.querySelector('.daily-resposta[data-id="2"]');
    if (input) {
      input.value = val;
      input.focus();
    }
    this.atualizarTempBadge(val);
    document.querySelectorAll('.temp-preset-chip').forEach(function(btn) {
      btn.classList.toggle('active', parseFloat(btn.getAttribute('data-temp')) === parseFloat(val));
    });
  },

  atualizarTempBadge: function(val) {
    const pill = document.getElementById('temp-gauge-pill');
    const nocCpd = document.getElementById('noc-cpd-val');
    const t = parseFloat(String(val).replace(',', '.'));
    document.querySelectorAll('.temp-preset-chip').forEach(function(btn) {
      btn.classList.toggle('active', !isNaN(t) && Math.abs(parseFloat(btn.getAttribute('data-temp')) - t) < 0.05);
    });
    if (!isNaN(t) && t > 0) {
      if (nocCpd) nocCpd.textContent = t.toFixed(1) + '°C · Dual A/C OK';
      if (pill) {
        if (t >= 18 && t <= 22) {
          pill.innerHTML = '<i class="fas fa-snowflake"></i> ' + t.toFixed(1) + '°C (Climatização Ideal)';
          pill.style.background = 'var(--green-bg)';
          pill.style.color = 'var(--green)';
          pill.style.borderColor = 'var(--green-border)';
        } else if (t < 18) {
          pill.innerHTML = '<i class="fas fa-icicles"></i> ' + t.toFixed(1) + '°C (Abaixo de 18°C)';
          pill.style.background = '#eff6ff';
          pill.style.color = '#1d4ed8';
          pill.style.borderColor = '#bfdbfe';
        } else if (t <= 24) {
          pill.innerHTML = '<i class="fas fa-temperature-arrow-up"></i> ' + t.toFixed(1) + '°C (Atenção)';
          pill.style.background = 'var(--amber-bg)';
          pill.style.color = 'var(--amber)';
          pill.style.borderColor = 'var(--amber-border)';
        } else {
          pill.innerHTML = '<i class="fas fa-fire"></i> ' + t.toFixed(1) + '°C (Alerta Térmico)';
          pill.style.background = 'var(--red-bg)';
          pill.style.color = 'var(--red)';
          pill.style.borderColor = 'var(--red-border)';
        }
      }
    }
  },

  renderPergunta: function(p, valor, temDados) {
    let html = '<div class="daily-pergunta" data-id="' + p.id + '">';
    html += '<label class="daily-label"><span>' + p.texto + ' <span class="daily-required">*</span></span></label>';

    switch (p.tipo) {
      case 'tecnico':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '">';
        html += '<option value="">Selecione o técnico responsável...</option>';
        var nomePadrao = (!temDados && typeof TI_DAILY_NOME !== 'undefined') ? TI_DAILY_NOME : '';
        ['FELIPE MONTEIRO', 'CHRISTIAN NARCISO', 'MARCOS PRINTES', 'MARCUS FERREIRA'].forEach(function(t) {
          var sel = valor === t || (nomePadrao && !valor && t === nomePadrao);
          html += '<option value="' + t + '"' + (sel ? ' selected' : '') + '>' + t + '</option>';
        });
        html += '</select>';
        break;

      case 'numero':
        var numClean = (valor !== null && valor !== undefined && valor !== '') ? Math.abs(parseFloat(valor) || 0) : '';
        if (p.id === 2 || p.id === '2') {
          html = '<div class="daily-pergunta" data-id="' + p.id + '">';
          html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">';
          html += '  <label class="daily-label" style="margin:0;"><span>' + p.texto + ' <span class="daily-required">*</span></span></label>';
          html += '  <button type="button" id="temp-gauge-pill" class="temp-status-pill" onclick="document.querySelector(\'.daily-resposta[data-id=\\\'2\\\']\')?.focus()" title="Clique para informar ou ajustar a temperatura da sala" style="background:var(--green-bg);color:var(--green);border:1px solid var(--green-border);cursor:pointer;"><i class="fas fa-snowflake"></i> Climatização Ideal</button>';
          html += '</div>';
          html += '<input type="number" step="0.5" min="0" oninput="tiDaily.atualizarTempBadge(this.value)" class="daily-resposta form-control" data-id="' + p.id + '" value="' + numClean + '" placeholder="' + (p.placeholder || 'Ex: 19.5') + '">';
          html += '<div class="temp-presets-bar">';
          html += '  <span style="font-size:0.70rem;font-weight:700;color:#64748b;margin-right:2px;">Ajuste rápido:</span>';
          [18.0, 19.0, 20.0, 21.0, 22.0].forEach(function(preset) {
            var isPresetActive = numClean !== '' && Math.abs(parseFloat(numClean) - preset) < 0.05;
            html += '<button type="button" class="temp-preset-chip' + (isPresetActive ? ' active' : '') + '" data-temp="' + preset.toFixed(1) + '" onclick="tiDaily.setTemperatura(\'' + preset.toFixed(1) + '\')">' + preset.toFixed(1) + '°C</button>';
          });
          html += '</div>';
          html += '</div>';
          return html;
        }
        html += '<input type="number" step="0.1" min="0" oninput="if(this.value < 0) this.value = 0" class="daily-resposta form-control" data-id="' + p.id + '" value="' + numClean + '" placeholder="' + (p.placeholder || '') + '">';
        break;

      case 'likert':
        html += '<div class="daily-likert" data-id="' + p.id + '">';
        var opcoes = [
          {v: 1, label: 'Crítico', icone: 'fa-circle-exclamation', cor: '#dc2626'},
          {v: 2, label: 'Ruim', icone: 'fa-circle-xmark', cor: '#ea580c'},
          {v: 3, label: 'Regular', icone: 'fa-circle-minus', cor: '#d97706'},
          {v: 4, label: 'Bom', icone: 'fa-circle-check', cor: '#16a34a'},
          {v: 5, label: 'Excelente', icone: 'fa-circle-check', cor: '#15803d'}
        ];
        opcoes.forEach(function(o) {
          var selected = String(valor) === String(o.v);
          html += '<button type="button" class="daily-likert-btn' + (selected ? ' active' : '') + '" data-valor="' + o.v + '" data-cor="' + o.cor + '" style="' + (selected ? 'background:' + o.cor + ';color:#fff;border-color:' + o.cor + ';' : '') + '">';
          html += '<i class="fas ' + o.icone + '" style="' + (selected ? 'color:#fff;' : '') + '"></i>';
          html += '<span style="' + (selected ? 'color:#fff;' : '') + '">' + o.label + '</span>';
          html += '</button>';
        });
        html += '</div>';
        break;

      case 'texto_longo':
        html += '<textarea class="daily-resposta form-control" data-id="' + p.id + '" rows="3" placeholder="' + (p.placeholder || 'Insira observações relevantes da rotina...') + '">' + valor + '</textarea>';
        break;

      case 'anomalia':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '" onchange="tiDaily.toggleChamado(this)">';
        html += '<option value="">Selecione a situação...</option>';
        html += '<option value="🟢 Não (Tudo OK)"' + (valor === '🟢 Não (Tudo OK)' || (!valor && !temDados) ? ' selected' : '') + '>🟢 Não (Tudo OK — Rotina em conformidade)</option>';
        html += '<option value="🔴 Sim (Exige abertura de chamado)"' + (valor && valor.startsWith('🔴') ? ' selected' : '') + '>🔴 Sim (Exige abertura de chamado no GLPI)</option>';
        html += '</select>';
        break;

      default:
        html += '<input type="text" class="daily-resposta form-control" data-id="' + p.id + '" value="' + valor + '" placeholder="' + (p.placeholder || '') + '">';
    }

    html += '</div>';
    return html;
  },

  toggleChamado: function(el) {
    const blocos = document.querySelectorAll('.daily-bloco');
    if (blocos.length < 2) return;
    const blocoChamado = blocos[blocos.length - 1]; // Last block is "Descrição da Ação Corretiva"
    if (!blocoChamado) return;

    if (el.value && el.value.startsWith('🔴')) {
      blocoChamado.style.display = 'flex';
      blocoChamado.style.border = '2px solid var(--gold)';
    } else {
      blocoChamado.style.display = 'none';
    }
  },

  applyReveal: function() {
    const self = this;
    document.querySelectorAll('.daily-likert-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const parent = this.closest('.daily-likert');
        parent.querySelectorAll('.daily-likert-btn').forEach(function(b) {
          b.classList.remove('active');
          b.style.background = '';
          b.style.color = '';
          b.style.borderColor = '';
          const icon = b.querySelector('i');
          if (icon) icon.style.color = '';
          const span = b.querySelector('span');
          if (span) span.style.color = '';
        });
        this.classList.add('active');
        const cor = this.dataset.cor || '#15803d';
        this.style.background = cor;
        this.style.color = '#fff';
        this.style.borderColor = cor;
        const icon = this.querySelector('i');
        if (icon) icon.style.color = '#fff';
        const span = this.querySelector('span');
        if (span) span.style.color = '#fff';
      });
    });

    const anomaliaSelect = document.querySelector('.daily-resposta[data-id="9"]');
    if (anomaliaSelect) {
      this.toggleChamado(anomaliaSelect);
    }
  },

  coletarProxmox: function() {
    const btns = document.querySelectorAll('button[onclick="tiDaily.coletarProxmox()"]');
    btns.forEach(b => {
      b.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Conectando PVE...';
      b.disabled = true;
    });

    const self = this;
    $.get('/ti/daily/api/proxmox', function(res) {
      if (res.error) {
        self.showToast(res.error, 'error');
      } else {
        const setVal = (id, val) => {
          const el = document.querySelector('.daily-resposta[data-id="' + id + '"]');
          if (el) el.value = val;
        };
        setVal('30', res.pve1_local.total);
        setVal('31', res.pve1_local.used);
        setVal('32', res.pve2_local.total);
        setVal('33', res.pve2_local.used);
        setVal('34', res.hrmj_migration.total);
        setVal('35', res.hrmj_migration.used);
        setVal('36', res.hrmj_vm.total);
        setVal('37', res.hrmj_vm.used);
        setVal('38', res.pve1_ram.total);
        setVal('39', res.pve1_ram.used);
        setVal('40', res.pve2_ram.total);
        setVal('41', res.pve2_ram.used);
        setVal('42', res.pve1_cpu);
        setVal('43', res.pve2_cpu);
        setVal('44', res.vmsLigadas);
        setVal('45', res.vmsDesligadas);
        
        const nocPve = document.getElementById('noc-proxmox-val');
        if (nocPve) {
          nocPve.textContent = `PVE1 & PVE2 Online (${res.vmsLigadas} VMs On / ${res.vmsDesligadas} Off)`;
        }

        self.showToast('Telemetria Proxmox coletada com sucesso!', 'success');
      }
      btns.forEach(b => {
        b.innerHTML = '<i class="fas fa-bolt"></i> Coletar Proxmox ao Vivo';
        b.disabled = false;
      });
    }).fail(function() {
      self.showToast('Erro de conexão SSH ao nó Proxmox 10.172.0.30', 'error');
      btns.forEach(b => {
        b.innerHTML = '<i class="fas fa-bolt"></i> Coletar Proxmox ao Vivo';
        b.disabled = false;
      });
    });
  },

  salvar: function() {
    const data = document.getElementById('daily-data')?.value;
    if (!data) { this.showToast('Selecione uma data para o registro.', 'error'); return; }
    const turno = this.getTurno();

    const respostas = {};
    const selects = document.querySelectorAll('.daily-resposta');
    selects.forEach(function(el) {
      const id = el.dataset.id;
      respostas[id] = el.value;
    });

    document.querySelectorAll('.daily-likert').forEach(function(group) {
      const id = group.dataset.id;
      const activeBtn = group.querySelector('.daily-likert-btn.active');
      if (activeBtn) {
        respostas[id] = activeBtn.dataset.valor;
      }
    });

    // Validations
    if (!respostas['1']) { this.showToast('Selecione o Técnico Responsável.', 'error'); return; }
    if (!respostas['2']) { this.showToast('Informe a temperatura ambiente da sala de servidores.', 'error'); return; }
    if (!respostas['3']) { this.showToast('Informe o status dos ares condicionados.', 'error'); return; }
    if (!respostas['5']) { this.showToast('Informe a avaliação de monitoramento da infraestrutura.', 'error'); return; }
    if (!respostas['30'] || !respostas['31']) { this.showToast('Informe os dados de Storage PVE1 Local (total e ocupado).', 'error'); return; }
    if (!respostas['32'] || !respostas['33']) { this.showToast('Informe os dados de Storage PVE2 Local (total e ocupado).', 'error'); return; }
    if (!respostas['34'] || !respostas['35']) { this.showToast('Informe os dados de Storage hrmj-migration.', 'error'); return; }
    if (!respostas['36'] || !respostas['37']) { this.showToast('Informe os dados de Storage hrmj-vm.', 'error'); return; }
    if (!respostas['6']) { this.showToast('Informe o total de jobs Veeam executados.', 'error'); return; }
    if (!respostas['7']) { this.showToast('Informe o total de jobs Veeam com sucesso.', 'error'); return; }
    if (!respostas['8']) { this.showToast('Informe a disponibilidade geral dos serviços.', 'error'); return; }
    if (!respostas['9']) { this.showToast('Informe se houve identificação de anomalia.', 'error'); return; }

    const saveBtn = document.querySelector('button[onclick="tiDaily.salvar()"]');
    if (saveBtn) {
      saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gravando...';
      saveBtn.disabled = true;
    }

    const self = this;
    $.ajax({
      url: '/ti/daily/api/save',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ data: data, turno: turno, respostas: respostas }),
      success: function(res) {
        if (saveBtn) {
          saveBtn.innerHTML = '<i class="fas fa-circle-check"></i> Salvar Daily Check';
          saveBtn.disabled = false;
        }

        if (res.success) {
          self.showToast('Daily Check (' + turno + ') salvo com sucesso!', 'success');
          self.carregar();
          self.dashCarregar();
          self.carregarCalendario();
        } else {
          self.showToast('Erro: ' + (res.error || 'Falha ao salvar'), 'error');
        }
      },
      error: function() {
        if (saveBtn) {
          saveBtn.innerHTML = '<i class="fas fa-circle-check"></i> Salvar Daily Check';
          saveBtn.disabled = false;
        }
        self.showToast('Erro de conexão ao salvar Daily Check.', 'error');
      }
    });
  },

  dashCarregar: function() {
    const elInicio = document.getElementById('filtro-inicio');
    if (!elInicio) return;
    const self = this;
    
    // Update title with month name
    try {
      const dataFiltro = new Date(elInicio.value + "T12:00:00");
      const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
      const mesNome = meses[dataFiltro.getMonth()];
      const ano = dataFiltro.getFullYear();
      const tituloEl = document.getElementById('dash-titulo-mes');
      if (tituloEl) {
        tituloEl.innerHTML = '<i class="fas fa-clock-rotate-left"></i> Registros de ' + mesNome + ' de ' + ano;
      }

      // Sync calendar input
      const calMes = document.getElementById('cal-mes');
      if (calMes && calMes.value !== elInicio.value.substring(0, 7)) {
        calMes.value = elInicio.value.substring(0, 7);
        self.carregarCalendario();
      }
    } catch(e) {}

    $.get('/ti/daily/api/dashboard', { inicio: elInicio.value, fim: document.getElementById('filtro-fim').value }, function(res) {
      self.renderDashboard(res);
    });
  },

  renderDashboard: function(data) {
    // Basic KPIs
    const elTotal = document.getElementById('dash-total');
    if (elTotal) elTotal.textContent = data.total_checkins || 0;
    
    const elAnom = document.getElementById('dash-anomalias');
    if (elAnom) elAnom.textContent = data.anomalias || 0;

    const elBkSucc = document.getElementById('dash-backup-succ');
    if (elBkSucc) elBkSucc.textContent = (data.pct_backup_sucesso || 0) + '%';

    const elTotJobs = document.getElementById('dash-total-jobs');
    if (elTotJobs) elTotJobs.textContent = data.total_jobs_exec || 0;

    const elJobSucc = document.getElementById('dash-job-succ');
    if (elJobSucc) elJobSucc.textContent = (data.pct_job_sucesso || 0) + '%';

    // Calculate SLA Rate from ultimos
    let onTimeCount = 0;
    let totalRealizados = 0;
    let totalFaltas = data.total_faltas || 0;
    const ultimos = data.ultimos || [];
    ultimos.forEach(u => {
      if (u.faltou) return;
      totalRealizados++;
      if (!u.atrasado) onTimeCount++;
    });
    const slaRate = totalRealizados > 0 ? Math.round((onTimeCount / totalRealizados) * 100) : 100;
    const elSla = document.getElementById('dash-sla-rate');
    if (elSla) {
      elSla.textContent = slaRate + '%';
      if (slaRate < 80) elSla.className = 'num red';
      else if (slaRate < 95) elSla.className = 'num gold';
      else elSla.className = 'num green';
    }

    const elCount = document.getElementById('dash-table-count');
    if (elCount) {
      elCount.textContent = totalRealizados + ' realizado(s)' + (totalFaltas > 0 ? ' · ' + totalFaltas + ' falta(s)' : '');
    }

    // Temperature Statistics & Room Average KPIs
    const tempsList = data.temperaturas || [];
    const tempStats = data.temp_stats || {};
    const validTemps = tempsList.filter(t => !t.faltou && t.temp !== null).map(t => parseFloat(t.temp)).filter(n => !isNaN(n) && n > 0);
    const mediaTempSala = (tempStats.media !== undefined && tempStats.media !== null)
      ? parseFloat(tempStats.media)
      : (validTemps.length > 0 ? Number((validTemps.reduce((a, b) => a + b, 0) / validTemps.length).toFixed(1)) : null);
    const minTempSala = (tempStats.minima !== undefined && tempStats.minima !== null)
      ? parseFloat(tempStats.minima)
      : (validTemps.length > 0 ? Number(Math.min(...validTemps).toFixed(1)) : null);
    const maxTempSala = (tempStats.maxima !== undefined && tempStats.maxima !== null)
      ? parseFloat(tempStats.maxima)
      : (validTemps.length > 0 ? Number(Math.max(...validTemps).toFixed(1)) : null);
    const pctConfTemp = (tempStats.pct_conformidade !== undefined && tempStats.pct_conformidade !== null)
      ? tempStats.pct_conformidade
      : (validTemps.length > 0 ? Math.round((validTemps.filter(v => v >= 18 && v <= 22).length / validTemps.length) * 100) : 100);

    const elTempAvgKpi = document.getElementById('dash-temp-avg-kpi');
    if (elTempAvgKpi) {
      if (mediaTempSala !== null && !isNaN(mediaTempSala)) {
        elTempAvgKpi.textContent = mediaTempSala.toFixed(1) + '°C';
        elTempAvgKpi.className = (mediaTempSala >= 18 && mediaTempSala <= 22) ? 'num green' : (mediaTempSala <= 24 ? 'num gold' : 'num red');
      } else {
        elTempAvgKpi.textContent = '--°C';
        elTempAvgKpi.className = 'num green';
      }
    }

    const elTempRangeKpi = document.getElementById('dash-temp-range-kpi');
    if (elTempRangeKpi) {
      if (minTempSala !== null && maxTempSala !== null && !isNaN(minTempSala) && !isNaN(maxTempSala)) {
        elTempRangeKpi.textContent = 'Mín: ' + minTempSala.toFixed(1) + '°C · Máx: ' + maxTempSala.toFixed(1) + '°C';
      } else {
        elTempRangeKpi.textContent = 'Meta CPD: 18.0°C a 22.0°C';
      }
    }

    const elTempHeaderBadge = document.getElementById('dash-temp-header-badge');
    if (elTempHeaderBadge) {
      if (mediaTempSala !== null && !isNaN(mediaTempSala)) {
        elTempHeaderBadge.innerHTML = '<i class="fas fa-scale-balanced"></i> Média da Sala: ' + mediaTempSala.toFixed(1) + '°C (Meta: 18°C–22°C)';
      } else {
        elTempHeaderBadge.textContent = 'Meta: 18.0°C – 22.0°C';
      }
    }

    const elStatMedia = document.getElementById('dash-temp-stat-media');
    if (elStatMedia) elStatMedia.textContent = (mediaTempSala !== null && !isNaN(mediaTempSala)) ? mediaTempSala.toFixed(1) + ' °C' : '-- °C';

    const elStatMin = document.getElementById('dash-temp-stat-min');
    if (elStatMin) elStatMin.textContent = (minTempSala !== null && !isNaN(minTempSala)) ? minTempSala.toFixed(1) + ' °C' : '-- °C';

    const elStatMax = document.getElementById('dash-temp-stat-max');
    if (elStatMax) elStatMax.textContent = (maxTempSala !== null && !isNaN(maxTempSala)) ? maxTempSala.toFixed(1) + ' °C' : '-- °C';

    const elStatConf = document.getElementById('dash-temp-stat-conf');
    if (elStatConf) elStatConf.textContent = validTemps.length > 0 ? (pctConfTemp + '% (' + validTemps.length + ' leituras)') : 'Sem leituras';

    const elTempAvgPill = document.getElementById('dash-temp-avg-pill');
    if (elTempAvgPill) {
      elTempAvgPill.innerHTML = '<i class="fas fa-scale-balanced"></i> Média Geral da Sala: <strong>' + ((mediaTempSala !== null && !isNaN(mediaTempSala)) ? mediaTempSala.toFixed(1) + ' °C' : '-- °C') + '</strong>';
    }

    const elTempHistCount = document.getElementById('dash-temp-history-count');
    if (elTempHistCount) {
      elTempHistCount.textContent = validTemps.length + ' medição(ões)' + (totalFaltas > 0 ? ' · ' + totalFaltas + ' falta(s)' : '');
    }

    // Temperature History Table & Average Footer
    const tempHistBody = document.getElementById('dash-temp-history-body');
    const tempHistFoot = document.getElementById('dash-temp-history-foot');
    if (tempHistBody) {
      tempHistBody.innerHTML = '';
      if (tempsList.length > 0) {
        const likertLabels = {'1': 'Crítico', '2': 'Ruim', '3': 'Regular', '4': 'Bom', '5': 'Excelente'};
        const turnoLabels = {'entrada': 'Matutino (Entrada)', 'tarde': 'Vespertino (Tarde)', 'noite': 'Noturno (Noite)'};
        // Display newest first in table
        const sortedTemps = tempsList.slice().reverse();
        sortedTemps.forEach(function(item) {
          const dParts = (item.data || '').split('-');
          const dFmt = dParts.length === 3 ? (dParts[2] + '/' + dParts[1] + '/' + dParts[0]) : (item.data || '-');
          const turnoFmt = turnoLabels[item.turno] || item.turno || 'Matutino';

          if (item.faltou) {
            tempHistBody.insertAdjacentHTML('beforeend',
              '<tr style="background:#fef2f2;">' +
                '<td><strong style="color:#991b1b;">' + dFmt + '</strong> <span style="color:#dc2626;font-weight:800;font-size:0.76rem;margin-left:4px;">--:--</span></td>' +
                '<td><span style="font-size:0.78rem;font-weight:700;color:#991b1b;">' + turnoFmt + '</span></td>' +
                '<td><span style="font-weight:800;color:#dc2626;"><i class="fas fa-user-xmark"></i> NÃO REGISTRADO (FALTA)</span></td>' +
                '<td><span style="font-weight:900;font-size:0.82rem;color:#dc2626;background:#fee2e2;padding:2px 8px;border-radius:6px;border:1px solid #fca5a5;">FALTA</span></td>' +
                '<td><span style="font-weight:800;color:#1e293b;background:#f1f5f9;padding:2px 8px;border-radius:6px;">' + (mediaTempSala !== null ? mediaTempSala.toFixed(1) + ' °C' : '-') + '</span></td>' +
                '<td><span style="font-weight:700;color:#991b1b;font-size:0.76rem;">Sem medição</span></td>' +
                '<td><span style="font-size:0.78rem;font-weight:700;color:#991b1b;">-</span></td>' +
                '<td><span style="background:var(--red-bg);color:var(--red);border:1px solid var(--red-border);padding:3px 9px;border-radius:99px;font-size:0.73rem;font-weight:800;white-space:nowrap;"><i class="fas fa-circle-xmark"></i> FALTA (Não Realizado)</span></td>' +
              '</tr>'
            );
            return;
          }

          const tVal = parseFloat(item.temp);
          const diff = (mediaTempSala !== null && !isNaN(tVal)) ? (tVal - mediaTempSala) : 0;
          const diffStr = (diff > 0 ? '+' : '') + diff.toFixed(1) + ' °C';
          const diffColor = Math.abs(diff) <= 1.5 ? '#15803d' : (Math.abs(diff) <= 3.0 ? '#b45309' : '#dc2626');

          let statusBadge = '<span style="background:var(--green-bg);color:var(--green);border:1px solid var(--green-border);padding:3px 9px;border-radius:99px;font-size:0.73rem;font-weight:800;white-space:nowrap;"><i class="fas fa-snowflake"></i> Ideal (18°C–22°C)</span>';
          let tempValColor = '#15803d';
          if (tVal < 18) {
            statusBadge = '<span style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;padding:3px 9px;border-radius:99px;font-size:0.73rem;font-weight:800;white-space:nowrap;"><i class="fas fa-icicles"></i> Abaixo (&lt; 18°C)</span>';
            tempValColor = '#1d4ed8';
          } else if (tVal > 22 && tVal <= 24) {
            statusBadge = '<span style="background:var(--amber-bg);color:var(--amber);border:1px solid var(--amber-border);padding:3px 9px;border-radius:99px;font-size:0.73rem;font-weight:800;white-space:nowrap;"><i class="fas fa-temperature-arrow-up"></i> Atenção (22°C–24°C)</span>';
            tempValColor = '#b45309';
          } else if (tVal > 24) {
            statusBadge = '<span style="background:var(--red-bg);color:var(--red);border:1px solid var(--red-border);padding:3px 9px;border-radius:99px;font-size:0.73rem;font-weight:800;white-space:nowrap;"><i class="fas fa-fire"></i> Alerta (&gt; 24°C)</span>';
            tempValColor = '#dc2626';
          }

          const hFmt = item.hora || '08:00';
          const acFmt = likertLabels[String(item.ac)] || item.ac || 'Operacional';

          tempHistBody.insertAdjacentHTML('beforeend',
            '<tr>' +
              '<td><strong style="color:var(--primary-dark);">' + dFmt + '</strong> <span style="color:var(--gold);font-weight:800;font-size:0.78rem;margin-left:4px;">' + hFmt + '</span></td>' +
              '<td><span style="font-size:0.78rem;font-weight:700;color:#475569;">' + turnoFmt + '</span></td>' +
              '<td><span style="font-weight:800;color:#0f172a;">' + (item.tecnico || '-') + '</span></td>' +
              '<td><span style="font-weight:900;font-size:0.92rem;color:' + tempValColor + ';"><i class="fas fa-temperature-half"></i> ' + tVal.toFixed(1) + ' °C</span></td>' +
              '<td><span style="font-weight:800;color:#1e293b;background:#f1f5f9;padding:2px 8px;border-radius:6px;">' + (mediaTempSala !== null ? mediaTempSala.toFixed(1) + ' °C' : '-') + '</span></td>' +
              '<td><span style="font-weight:800;color:' + diffColor + ';">' + diffStr + '</span></td>' +
              '<td><span style="font-size:0.78rem;font-weight:700;color:#334155;">' + acFmt + '</span></td>' +
              '<td>' + statusBadge + '</td>' +
            '</tr>'
          );
        });

        if (tempHistFoot && mediaTempSala !== null) {
          tempHistFoot.innerHTML =
            '<tr style="background:#f0fdf4;border-top:2px solid #86efac;">' +
              '<td colspan="3" style="font-weight:900;color:#14532d;font-size:0.84rem;padding:12px 14px;">' +
                '<i class="fas fa-calculator" style="margin-right:6px;color:#15803d;"></i> MÉDIA GERAL DE TEMPERATURA DA SALA DE SERVIDORES (CPD) NO PERÍODO' +
              '</td>' +
              '<td style="font-weight:900;color:#15803d;font-size:0.98rem;padding:12px 14px;">' + mediaTempSala.toFixed(1) + ' °C</td>' +
              '<td colspan="2" style="font-weight:800;color:#166534;font-size:0.80rem;padding:12px 14px;">' +
                'Mín: ' + (minTempSala !== null ? minTempSala.toFixed(1) : '-') + ' °C · Máx: ' + (maxTempSala !== null ? maxTempSala.toFixed(1) : '-') + ' °C' +
              '</td>' +
              '<td colspan="2" style="font-weight:800;color:#15803d;font-size:0.80rem;padding:12px 14px;">' +
                'Conformidade: ' + pctConfTemp + '% (' + validTemps.length + ' medições' + (totalFaltas > 0 ? ' · ' + totalFaltas + ' falta(s)' : '') + ')' +
              '</td>' +
            '</tr>';
        }
      } else {
        tempHistBody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:#94a3b8;">Nenhuma medição de temperatura encontrada para o período selecionado.</td></tr>';
        if (tempHistFoot) tempHistFoot.innerHTML = '';
      }
    }

    // Proxmox Storage Cards
    const storageContainer = document.getElementById('dash-storage-cards');
    if (storageContainer) {
      storageContainer.innerHTML = '';
      const devs = data.storage_devices || [];
      if (devs.length === 0) {
        storageContainer.innerHTML = '<div style="text-align:center;padding:24px;color:#94a3b8;">Nenhum registro de storage encontrado no período selecionado.</div>';
      } else {
        devs.forEach(function(d) {
          let cor = '#16a34a';
          let badgeStatus = 'Normal';
          let badgeBg = '#dcfce7';
          let badgeColor = '#15803d';

          if (d.pct_ocupado >= 85) {
            cor = '#dc2626';
            badgeStatus = 'Crítico';
            badgeBg = '#fee2e2';
            badgeColor = '#b91c1c';
          } else if (d.pct_ocupado >= 70) {
            cor = '#d97706';
            badgeStatus = 'Atenção';
            badgeBg = '#fef3c7';
            badgeColor = '#b45309';
          }

          let html = '<div class="storage-card">';
          html += '  <div class="storage-card-header">';
          html += '    <span class="storage-card-name"><i class="fas fa-hard-drive"></i> ' + d.nome + '</span>';
          html += '    <span style="font-size:0.72rem;font-weight:800;background:' + badgeBg + ';color:' + badgeColor + ';padding:2px 8px;border-radius:99px;">' + badgeStatus + '</span>';
          html += '  </div>';
          html += '  <div class="storage-card-bar-wrap">';
          html += '    <div class="storage-card-bar" style="width:' + d.pct_ocupado + '%;background:' + cor + ';"></div>';
          html += '  </div>';
          html += '  <div class="storage-card-info">';
          html += '    <span class="storage-ocupado">' + d.ocupado.toFixed(1) + ' GB de ' + d.total.toFixed(1) + ' GB (' + d.pct_livre + '% livre)</span>';
          html += '    <span class="storage-pct" style="color:' + cor + ';background:' + cor + '15;">' + d.pct_ocupado + '% ocupado</span>';
          html += '  </div>';
          html += '</div>';
          storageContainer.insertAdjacentHTML('beforeend', html);
        });
      }
    }

    // Historical Table
    const tbody = document.getElementById('dash-ultimos-body');
    if (tbody) {
      tbody.innerHTML = '';
      if (ultimos && ultimos.length > 0) {
        ultimos.forEach(function(u) {
          if (u.faltou) {
            tbody.insertAdjacentHTML('beforeend',
              '<tr style="background:#fef2f2;">' +
              '<td>' +
                '<div style="font-weight:800;color:#991b1b;font-size:0.88rem;">' + u.data.split('-').reverse().join('/') + ' <span style="color:#dc2626;font-weight:800;margin-left:4px;">--:--</span></div>' +
                '<div style="margin-top:4px;"><span style="background:var(--red-bg);color:var(--red);font-weight:800;font-size:0.72rem;padding:3px 8px;border-radius:6px;border:1px solid var(--red-border);white-space:nowrap;"><i class="fas fa-circle-xmark"></i> FALTA (Não Realizado)</span></div>' +
              '</td>' +
              '<td>' +
                '<div style="display:flex;align-items:center;gap:8px;">' +
                '  <div style="width:28px;height:28px;border-radius:50%;background:#fee2e2;border:1px solid #fca5a5;color:#dc2626;font-size:0.75rem;font-weight:800;display:flex;align-items:center;justify-content:center;"><i class="fas fa-user-xmark"></i></div>' +
                '  <div><div style="font-weight:800;color:#dc2626;">NÃO REGISTRADO (FALTA)</div>' +
                '  <div style="font-size:0.72rem;color:#991b1b;font-weight:600;">Sem Check-in na Data</div></div>' +
                '</div>' +
              '</td>' +
              '<td>' +
                '<div style="font-weight:800;color:#dc2626;"><i class="fas fa-temperature-empty"></i> FALTA</div>' +
                '<div style="font-size:0.75rem;color:#991b1b;margin-top:2px;">Sem medição</div>' +
              '</td>' +
              '<td><span style="color:#991b1b;font-weight:700;font-size:0.78rem;">Não verificado (Falta)</span></td>' +
              '<td><span style="color:#991b1b;font-weight:700;font-size:0.78rem;">Não verificado (Falta)</span></td>' +
              '<td><span style="color:#991b1b;font-weight:700;font-size:0.78rem;">Não verificado (Falta)</span></td>' +
              '<td>' +
                '<div style="font-size:0.80rem;font-weight:800;color:#dc2626;display:flex;align-items:center;gap:5px;">' +
                '  <i class="fas fa-circle-xmark"></i> FALTA DE REGISTRO' +
                '</div>' +
              '</td>' +
              '</tr>'
            );
            return;
          }

          const anomaliaClass = u.anomalia && u.anomalia.startsWith('🔴') ? 'dash-anom-sim' : 'dash-anom-nao';
          const anomaliaIcon = u.anomalia && u.anomalia.startsWith('🔴') ? 'fa-triangle-exclamation' : 'fa-circle-check';

          const likertLabels = {'1': 'Crítico', '2': 'Ruim', '3': 'Regular', '4': 'Bom', '5': 'Excelente'};
          const acLabel = likertLabels[u.ac] || u.ac || '-';
          const monLabel = likertLabels[u.monitoramento] || u.monitoramento || '-';
          const servLabel = likertLabels[u.servicos] || u.servicos || '-';

          function formatStorageMiniBadge(label, total, ocupado) {
            if (!total || !ocupado) return '';
            var t = parseFloat(String(total).replace(',', '.'));
            var o = parseFloat(String(ocupado).replace(',', '.'));
            if (isNaN(t) || isNaN(o) || t <= 0) return '';
            var pct = (o / t * 100).toFixed(0);
            var cor = '#16a34a';
            if (pct >= 85) cor = '#dc2626';
            else if (pct >= 70) cor = '#d97706';
            return '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:0.75rem;margin-bottom:2px;">' +
                   '<span style="font-weight:700;color:#475569;">' + label + ':</span>' +
                   '<span style="font-weight:800;color:' + cor + ';background:' + cor + '12;padding:1px 6px;border-radius:4px;border:1px solid ' + cor + '25;">' + Math.round(o) + ' / ' + Math.round(t) + ' GB (' + pct + '%)</span>' +
                   '</div>';
          }

          var stHtml = formatStorageMiniBadge('PVE1', u.storage_pve1_total, u.storage_pve1_ocupado) +
                       formatStorageMiniBadge('PVE2', u.storage_pve2_total, u.storage_pve2_ocupado) +
                       formatStorageMiniBadge('Migration', u.storage_migration_total, u.storage_migration_ocupado) +
                       formatStorageMiniBadge('VMs', u.storage_vm_total, u.storage_vm_ocupado);
          if (!stHtml) stHtml = '<span style="color:#94a3b8;">-</span>';

          const hrReg = u.hora_registro || '08:15';
          const isAtrasado = u.atrasado;
          const statusHorarioBadge = isAtrasado
            ? '<span style="background:var(--amber-bg);color:var(--amber);font-weight:800;font-size:0.72rem;padding:3px 8px;border-radius:6px;border:1px solid var(--amber-border);white-space:nowrap;"><i class="fas fa-clock"></i> > 08:30 (Atrasado)</span>'
            : '<span style="background:var(--green-bg);color:var(--green);font-weight:800;font-size:0.72rem;padding:3px 8px;border-radius:6px;border:1px solid var(--green-border);white-space:nowrap;"><i class="fas fa-circle-check"></i> ≤ 08:30 (No Prazo)</span>';

          const backupJobsText = (u.total_jobs ? u.total_jobs : '0') + ' exec | ' +
                                 '<span style="color:#16a34a;font-weight:800;">' + (u.jobs_sucesso ? u.jobs_sucesso : '0') + ' sucesso</span>' +
                                 (u.jobs_falha && parseInt(u.jobs_falha) > 0 ? ' | <span style="color:#dc2626;font-weight:800;">' + u.jobs_falha + ' falha</span>' : '');

          const tecNome = u.tecnico || '-';
          const tecInitials = tecNome.split(' ').map(n => n[0]).join('').substring(0, 2);

          tbody.insertAdjacentHTML('beforeend',
            '<tr>' +
            '<td>' +
              '<div style="font-weight:800;color:var(--primary-dark);font-size:0.88rem;">' + u.data.split('-').reverse().join('/') + ' <span style="color:var(--gold);font-weight:800;margin-left:4px;">' + hrReg + '</span></div>' +
              '<div style="margin-top:4px;">' + statusHorarioBadge + '</div>' +
            '</td>' +
            '<td>' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
              '  <div style="width:28px;height:28px;border-radius:50%;background:var(--primary-surface);border:1px solid rgba(74,14,23,0.15);color:var(--primary);font-size:0.75rem;font-weight:800;display:flex;align-items:center;justify-content:center;">' + tecInitials + '</div>' +
              '  <div><div style="font-weight:800;color:#0f172a;">' + tecNome + '</div>' +
              '  <div style="font-size:0.72rem;color:#64748b;font-weight:600;">Plantão Matutino</div></div>' +
              '</div>' +
            '</td>' +
            '<td>' +
              '<div style="font-weight:800;color:#16a34a;"><i class="fas fa-temperature-three-quarters"></i> ' + (u.temp || '-') + '°C</div>' +
              '<div style="font-size:0.75rem;color:#64748b;margin-top:2px;">AC: ' + acLabel + '</div>' +
            '</td>' +
            '<td>' +
              '<div style="font-size:0.80rem;font-weight:700;color:#0f172a;">Infra: ' + monLabel + '</div>' +
              '<div style="font-size:0.74rem;color:#64748b;margin-top:2px;">Serviços: ' + servLabel + '</div>' +
            '</td>' +
            '<td style="min-width:200px;">' + stHtml + '</td>' +
            '<td><div style="font-weight:700;font-size:0.80rem;">' + backupJobsText + '</div></td>' +
            '<td>' +
              '<div style="font-size:0.80rem;font-weight:800;color:' + (u.anomalia && u.anomalia.startsWith('🔴') ? '#dc2626' : '#16a34a') + ';display:flex;align-items:center;gap:5px;">' +
              '  <i class="fas ' + anomaliaIcon + '"></i> ' + (u.anomalia && u.anomalia.startsWith('🔴') ? 'Sim' : 'Tudo OK') +
              '</div>' +
              (u.chamado ? '<div style="font-size:0.74rem;color:#dc2626;font-weight:800;margin-top:4px;background:#fee2e2;padding:2px 6px;border-radius:4px;display:inline-block;">GLPI: #' + u.chamado + '</div>' : '') +
            '</td>' +
            '</tr>'
          );
        });
      } else {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:32px;color:#94a3b8;">Nenhum registro encontrado no período selecionado.</td></tr>';
      }
    }

    // Climatização Line Chart
    if (typeof Chart !== 'undefined') {
      if (this.tempChart) { this.tempChart.destroy(); }
      const canvas = document.getElementById('tempChart');
      const chartTemps = (data.temperaturas || []).filter(function(t) { return !t.faltou && t.temp !== null && !isNaN(parseFloat(t.temp)); });
      if (canvas && chartTemps.length > 0) {
        const ctx = canvas.getContext('2d');
        
        // Gradient fill for chart
        const gradient = ctx.createLinearGradient(0, 0, 0, 240);
        gradient.addColorStop(0, 'rgba(74, 14, 23, 0.22)');
        gradient.addColorStop(1, 'rgba(74, 14, 23, 0.00)');

        const chartDatasets = [{
          label: 'Temperatura da Sala (°C)',
          data: chartTemps.map(function(t) { return t.temp; }),
          borderColor: '#4a0e17',
          backgroundColor: gradient,
          borderWidth: 2.5,
          tension: 0.35,
          fill: true,
          pointRadius: 4,
          pointBackgroundColor: '#c69214',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointHoverRadius: 6
        }];

        if (mediaTempSala !== null && !isNaN(mediaTempSala)) {
          chartDatasets.push({
            label: 'Média da Sala (' + mediaTempSala.toFixed(1) + ' °C)',
            data: chartTemps.map(function() { return mediaTempSala; }),
            borderColor: '#15803d',
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 0,
            fill: false
          });
        }

        this.tempChart = new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartTemps.map(function(t) { return t.data.split('-')[2] + '/' + t.data.split('-')[1]; }),
            datasets: chartDatasets
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                display: true,
                position: 'top',
                labels: {
                  font: { family: 'Outfit', size: 11, weight: 'bold' },
                  color: '#334155',
                  usePointStyle: true,
                  boxWidth: 8
                }
              },
              tooltip: {
                backgroundColor: '#0f172a',
                titleFont: { family: 'Outfit', size: 12, weight: 'bold' },
                bodyFont: { family: 'Outfit', size: 12 },
                padding: 10,
                cornerRadius: 8,
                callbacks: {
                  label: function(ctx) { return ctx.dataset.label + ': ' + ctx.raw + ' °C'; }
                }
              }
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { font: { family: 'Outfit', size: 10 }, color: '#64748b' }
              },
              y: {
                beginAtZero: false,
                grid: { color: '#f1f5f9' },
                ticks: {
                  font: { family: 'Outfit', size: 10 },
                  color: '#64748b',
                  callback: function(v) { return v + '°C'; }
                }
              }
            }
          }
        });
      }
    }
  },

  carregarCalendario: function() {
    const mesVal = document.getElementById('cal-mes')?.value;
    if (!mesVal) return;
    const self = this;
    $.get('/ti/daily/api/calendario', { mes: mesVal }, function(res) {
      self.renderComplianceCalendar(res.mapa_compliance || {});
    });
  },

  renderComplianceCalendar: function(mapa) {
    const grid = document.getElementById('compliance-calendar-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    diasSemana.forEach(function(d) {
      grid.insertAdjacentHTML('beforeend',
        '<div style="text-align:center;font-size:0.75rem;font-weight:800;color:var(--primary);background:var(--primary-surface);padding:8px 0;border-radius:var(--radius-sm);text-transform:uppercase;letter-spacing:0.05em;border:1px solid rgba(74,14,23,0.08);">' + d + '</div>'
      );
    });

    if (!mapa || Object.keys(mapa).length === 0) {
      grid.insertAdjacentHTML('beforeend', '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#94a3b8;">Nenhum dado de conformidade registrado para este mês.</div>');
      return;
    }

    const sortedDates = Object.keys(mapa).sort();
    if (sortedDates.length === 0) return;

    // Pad beginning of month to align days of week
    const firstDate = new Date(sortedDates[0] + 'T00:00:00');
    const startDayOfWeek = firstDate.getDay();
    for (let i = 0; i < startDayOfWeek; i++) {
      grid.insertAdjacentHTML('beforeend', '<div style="background:transparent;border:none;"></div>');
    }

    sortedDates.forEach(function(dStr) {
      const item = mapa[dStr];
      const dayNum = dStr.split('-')[2];
      let bg = '#f8fafc', border = '#cbd5e1', color = '#334155', icon = '', statusLabel = 'Sem Registro';
      let horaStr = '';

      if (item.status === 'ok') {
        bg = 'var(--green-bg)';
        border = 'var(--green-border)';
        color = 'var(--green)';
        icon = '<i class="fas fa-circle-check" style="color:var(--green);font-size:0.85rem;"></i>';
        statusLabel = 'Realizado no Prazo (≤ 08:30)';
        horaStr = item.hora || '08:15';
      } else if (item.status === 'atrasado') {
        bg = 'var(--amber-bg)';
        border = 'var(--amber-border)';
        color = 'var(--amber)';
        icon = '<i class="fas fa-clock" style="color:var(--amber);font-size:0.85rem;"></i>';
        statusLabel = 'Realizado com Atraso (> 08:30)';
        horaStr = item.hora || '10:20';
      } else if (item.status === 'pendente') {
        bg = 'var(--red-bg)';
        border = 'var(--red-border)';
        color = 'var(--red)';
        icon = '<i class="fas fa-circle-xmark" style="color:var(--red);font-size:0.85rem;"></i>';
        statusLabel = 'Não Realizado (Pendente)';
      } else if (item.status === 'futuro') {
        bg = '#ffffff';
        border = '#e2e8f0';
        color = '#94a3b8';
        icon = '<i class="fas fa-calendar" style="color:#cbd5e1;font-size:0.80rem;"></i>';
        statusLabel = 'Dia Futuro';
      }

      let html = '<div class="cal-day-cell" onclick="tiDaily.selecionarDia(\'' + dStr + '\')" style="border-color:' + border + ';background:' + bg + ';color:' + color + ';" title="' + dStr.split('-').reverse().join('/') + ' · ' + statusLabel + '">';
      html += '<div style="display:flex;justify-content:space-between;align-items:center;">';
      html += '  <span style="font-weight:900;font-size:0.92rem;color:' + (item.status === 'futuro' ? '#94a3b8' : '#0f172a') + ';">' + dayNum + '</span>';
      html += '  ' + icon;
      html += '</div>';

      if (horaStr) {
        html += '<div style="font-size:0.72rem;font-weight:800;text-align:right;opacity:0.95;"><i class="fas fa-clock" style="font-size:0.65rem;"></i> ' + horaStr + '</div>';
        if (item.tecnico) {
          const tecFirst = item.tecnico.split(' ')[0];
          html += '<div style="font-size:0.65rem;font-weight:700;color:#475569;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + tecFirst + '</div>';
        }
      } else if (item.status === 'pendente') {
        html += '<div style="font-size:0.65rem;font-weight:800;color:var(--red);text-align:right;">FALTA</div>';
      }

      html += '</div>';
      grid.insertAdjacentHTML('beforeend', html);
    });
  },

  selecionarDia: function(dStr) {
    const el = document.getElementById('daily-data');
    if (el) {
      el.value = dStr;
      this.tab('form');
    }
  },

  prepararImpressao: function() {
    // 1. Convert Chart.js to Base64 image for sharp printing
    try {
      const canvas = document.getElementById('tempChart');
      if (canvas && this.tempChart) {
        let img = document.getElementById('tempChartImg');
        if (!img) {
          img = document.createElement('img');
          img.id = 'tempChartImg';
          img.className = 'print-only-chart';
          canvas.parentNode.insertBefore(img, canvas);
        }
        img.src = this.tempChart.toBase64Image('image/png', 1);
      }
    } catch (e) {
      console.warn('Erro ao converter gráfico para impressão:', e);
    }

    // 2. Set dynamic subtitle in print header
    try {
      const elIni = document.getElementById('filtro-inicio')?.value || '';
      const elFim = document.getElementById('filtro-fim')?.value || '';
      const sub = document.getElementById('print-subtitulo');
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const dataHoraStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} às ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      
      const elSla = document.getElementById('dash-sla-rate')?.textContent || '100%';
      const elTempMedia = document.getElementById('dash-temp-avg-kpi')?.textContent || '--°C';

      if (sub && elIni && elFim) {
        const d1 = elIni.split('-').reverse().join('/');
        const d2 = elFim.split('-').reverse().join('/');
        sub.innerHTML = `Período Auditado: <strong>${d1} a ${d2}</strong> · Emitido em: ${dataHoraStr} · Conformidade SLA: <strong>${elSla}</strong> · Média Temp. Sala (CPD): <strong>${elTempMedia}</strong>`;
      }

      // Update timestamp in footnote
      document.querySelectorAll('.print-timestamp-span').forEach(sp => {
        sp.textContent = dataHoraStr;
      });
    } catch (e) {}
  },

  imprimir: function() {
    this.prepararImpressao();
    window.print();
  }
};

function DailyCarregar() { tiDaily.carregar(); }
function DailySalvar() { tiDaily.salvar(); }
function DashCarregar() { tiDaily.dashCarregar(); }

window.addEventListener('beforeprint', function() {
  if (typeof tiDaily !== 'undefined') {
    tiDaily.prepararImpressao();
  }
});

$(document).ready(function() {
  tiDaily.init();
});
