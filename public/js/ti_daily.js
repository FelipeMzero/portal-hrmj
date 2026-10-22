const tiDaily = {
  estrutura: null,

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
    });
  },

  tab: function(nome) {
    document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
    document.querySelectorAll('.tab-daily').forEach(function(t) { t.classList.remove('active'); });
    var btn = document.querySelector('.tab-btn[data-tab="' + nome + '"]');
    if (btn) btn.classList.add('active');
    var pane = document.getElementById('tab-' + nome);
    if (pane) {
      pane.classList.add('active');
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
    const data = document.getElementById('daily-data').value;
    if (!data) return;
    const turno = this.getTurno();
    const self = this;
    $.get('/ti/daily/api/get', { data: data, turno: turno }, function(res) {
      self.renderForm(res.respostas || {});
    });
  },

  renderForm: function(respostas) {
    const container = document.getElementById('daily-container');
    container.innerHTML = '';
    const self = this;

    if (!this.estrutura) return;

    this.estrutura.forEach(function(bloco) {
      let html = '<div class="daily-bloco">';
      html += '<div class="daily-bloco-header"><i class="fas ' + bloco.icone + '"></i> ' + bloco.bloco + '</div>';
      html += '<div class="daily-bloco-body">';

      const temDados = Object.keys(respostas).length > 0;
      bloco.perguntas.forEach(function(p) {
        const valor = respostas[p.id] || '';
        html += self.renderPergunta(p, valor, temDados);
      });

      html += '</div></div>';
      container.insertAdjacentHTML('beforeend', html);
    });

    this.applyReveal();
  },

  renderPergunta: function(p, valor, temDados) {
    let html = '<div class="daily-pergunta" data-id="' + p.id + '">';
    html += '<label class="daily-label">' + p.texto + ' <span class="daily-required">*</span></label>';

    switch (p.tipo) {
      case 'tecnico':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '">';
        html += '<option value="">Selecione o técnico...</option>';
        var nomePadrao = (!temDados && typeof TI_DAILY_NOME !== 'undefined') ? TI_DAILY_NOME : '';
        ['FELIPE MONTEIRO', 'CHRISTIAN NARCISO', 'MARCOS PRINTES'].forEach(function(t) {
          var sel = valor === t || (nomePadrao && !valor && t === nomePadrao);
          html += '<option value="' + t + '"' + (sel ? ' selected' : '') + '>' + t + '</option>';
        });
        html += '</select>';
        break;

      case 'numero':
        var defaultVal = '';
        if (!temDados && (valor === null || valor === undefined || valor === '')) {
          if (p.id === '6' || p.id === '7') defaultVal = '2';
          else if (p.id === '15') defaultVal = '0';
        }
        var numClean = (valor !== null && valor !== undefined && valor !== '') ? Math.abs(parseFloat(valor) || 0) : defaultVal;
        html += '<input type="number" step="0.1" min="0" oninput="if(this.value < 0) this.value = 0" class="daily-resposta form-control" data-id="' + p.id + '" value="' + numClean + '" placeholder="' + (p.placeholder || '') + '">';
        break;

      case 'likert':
        html += '<div class="daily-likert" data-id="' + p.id + '">';
        var opcoes = [
          {v: 1, label: 'Crítico', icone: 'fa-circle-exclamation', cor: '#dc2626'},
          {v: 2, label: 'Ruim', icone: 'fa-circle-xmark', cor: '#f97316'},
          {v: 3, label: 'Regular', icone: 'fa-circle-minus', cor: '#eab308'},
          {v: 4, label: 'Bom', icone: 'fa-circle-check', cor: '#22c55e'},
          {v: 5, label: 'Excelente', icone: 'fa-circle-check', cor: '#16a34a'}
        ];
        opcoes.forEach(function(o) {
          var selected = String(valor) === String(o.v);
          html += '<button type="button" class="daily-likert-btn' + (selected ? ' active' : '') + '" data-valor="' + o.v + '" data-cor="' + o.cor + '" style="' + (selected ? 'background:' + o.cor + ';color:#fff;border-color:' + o.cor + ';' : '') + '">';
          html += '<i class="fas ' + o.icone + '"></i>';
          html += '<span>' + o.label + '</span>';
          html += '</button>';
        });
        html += '</div>';
        break;

      case 'texto_longo':
        html += '<textarea class="daily-resposta form-control" data-id="' + p.id + '" rows="3" placeholder="' + (p.placeholder || '') + '">' + valor + '</textarea>';
        break;

      case 'status_backup':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '">';
        html += '<option value="">Selecione...</option>';
        html += '<option value="🟢 100% Sucesso (Todos os Jobs concluídos)"' + (valor === '🟢 100% Sucesso (Todos os Jobs concluídos)' ? ' selected' : '') + '>🟢 100% Sucesso</option>';
        html += '<option value="🟡 Sucesso com Avisos (Warnings)"' + (valor === '🟡 Sucesso com Avisos (Warnings)' ? ' selected' : '') + '>🟡 Sucesso com Avisos</option>';
        html += '<option value="🔴 Falha em um ou mais Jobs"' + (valor === '🔴 Falha em um ou mais Jobs' ? ' selected' : '') + '>🔴 Falha em um ou mais Jobs</option>';
        html += '</select>';
        break;

      case 'sucesso_falha':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '">';
        html += '<option value="">Selecione...</option>';
        html += '<option value="🟢 Sucesso"' + (valor === '🟢 Sucesso' ? ' selected' : '') + '>🟢 Sucesso</option>';
        html += '<option value="🔴 Falha"' + (valor === '🔴 Falha' ? ' selected' : '') + '>🔴 Falha</option>';
        html += '</select>';
        break;

      case 'anomalia':
        html += '<select class="daily-resposta form-control" data-id="' + p.id + '" onchange="tiDaily.toggleChamado(this)">';
        html += '<option value="">Selecione...</option>';
        html += '<option value="🟢 Não (Tudo OK)"' + (valor === '🟢 Não (Tudo OK)' ? ' selected' : '') + '>🟢 Não (Tudo OK)</option>';
        html += '<option value="🔴 Sim (Exige abertura de chamado)"' + (valor === '🔴 Sim (Exige abertura de chamado)' ? ' selected' : '') + '>🔴 Sim (Exige abertura de chamado)</option>';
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
    const blocoChamado = blocos[blocos.length - 1];
    if (!blocoChamado) return;
    if (el.value && el.value.startsWith('🔴')) {
      blocoChamado.style.display = 'block';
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
        });
        this.classList.add('active');
        const cor = this.dataset.cor || '#16a34a';
        this.style.background = cor;
        this.style.color = '#fff';
        this.style.borderColor = cor;
      });
    });

    const anomaliaSelect = document.querySelector('.daily-resposta[data-id="9"]');
    if (anomaliaSelect) {
      this.toggleChamado(anomaliaSelect);
    }
  },

  coletarProxmox: function() {
    const btn = document.querySelector('button[onclick="tiDaily.coletarProxmox()"]');
    if(btn) {
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Coletando...';
      btn.disabled = true;
    }
    $.get('/ti/daily/api/proxmox', function(res) {
      if(res.error) {
        alert(res.error);
      } else {
        const setVal = (id, val) => {
          const el = document.querySelector('.daily-resposta[data-id="' + id + '"]');
          if(el) el.value = val;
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
        alert('Informações do Proxmox coletadas com sucesso!');
      }
      if(btn) {
        btn.innerHTML = '<i class="fas fa-server"></i> Coletar Proxmox';
        btn.disabled = false;
      }
    }).fail(function() {
      alert('Erro de comunicação com servidor ou Proxmox.');
      if(btn) {
        btn.innerHTML = '<i class="fas fa-server"></i> Coletar Proxmox';
        btn.disabled = false;
      }
    });
  },


  salvar: function() {
    const data = document.getElementById('daily-data').value;
    if (!data) { alert('Selecione uma data.'); return; }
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

    if (!respostas['1']) { alert('Selecione o Técnico Responsável.'); return; }
    if (!respostas['2']) { alert('Informe a temperatura da sala.'); return; }
    if (!respostas['3']) { alert('Informe o status dos ares condicionados.'); return; }
    if (!respostas['5']) { alert('Informe o monitoramento da infraestrutura.'); return; }
    if (!respostas['30'] || !respostas['31']) { alert('Informe o storage PVE1 (Local) (total e ocupado).'); return; }
    if (!respostas['32'] || !respostas['33']) { alert('Informe o storage PVE2 (Local) (total e ocupado).'); return; }
    if (!respostas['34'] || !respostas['35']) { alert('Informe o storage hrmj-migration (total e ocupado).'); return; }
    if (!respostas['36'] || !respostas['37']) { alert('Informe o storage hrmj-vm (total e ocupado).'); return; }
    if (!respostas['6']) { alert('Informe o total de jobs executados.'); return; }
    if (!respostas['7']) { alert('Informe o total de jobs com sucesso.'); return; }
    if (!respostas['8']) { alert('Informe a disponibilidade dos serviços.'); return; }
    if (!respostas['9']) { alert('Informe se houve anomalia.'); return; }

    const self = this;
    $.ajax({
      url: '/ti/daily/api/save',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ data: data, turno: turno, respostas: respostas }),
      success: function(res) {
        if (res.success) {
          alert('Daily Check (' + turno + ') salvo com sucesso!');
          self.carregar();
          self.dashCarregar();
        } else {
          alert('Erro: ' + (res.error || 'Falha ao salvar'));
        }
      },
      error: function() { alert('Erro de conexão.'); }
    });
  },

  dashCarregar: function() {
    const elInicio = document.getElementById('filtro-inicio');
    if (!elInicio) return;
    const self = this;
    
    // Update title with the month name
    try {
      const dataFiltro = new Date(elInicio.value + "T12:00:00");
      const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
      const mesNome = meses[dataFiltro.getMonth()];
      const ano = dataFiltro.getFullYear();
      const tituloEl = document.getElementById('dash-titulo-mes');
      if (tituloEl) {
        tituloEl.innerHTML = '<i class="fas fa-history"></i> Registros de ' + mesNome + ' de ' + ano;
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
    document.getElementById('dash-total').textContent = data.total_checkins || 0;
    document.getElementById('dash-anomalias').textContent = data.anomalias || 0;
    document.getElementById('dash-backup-succ').textContent = (data.pct_backup_sucesso || 0) + '%';
    document.getElementById('dash-total-jobs').textContent = data.total_jobs_exec || 0;
    document.getElementById('dash-job-succ').textContent = (data.pct_job_sucesso || 0) + '%';

    // Storage cards
    var storageContainer = document.getElementById('dash-storage-cards');
    if (storageContainer) {
      storageContainer.innerHTML = '';
      var devs = data.storage_devices || [];
      if (devs.length === 0) {
        storageContainer.innerHTML = '<div class="storage-card empty">Nenhum dado de storage informado</div>';
      } else {
        devs.forEach(function(d) {
          var cor = '#22c55e';
          if (d.pct_ocupado >= 85) cor = '#dc2626';
          else if (d.pct_ocupado >= 70) cor = '#f97316';

          var html = '<div class="storage-card">';
          html += '<div class="storage-card-name">' + d.nome + '</div>';
          html += '<div class="storage-card-bar-wrap">';
          html += '<div class="storage-card-bar" style="width:' + d.pct_ocupado + '%;background:' + cor + ';"></div>';
          html += '</div>';
          html += '<div class="storage-card-info">';
          html += '<span class="storage-ocupado">' + d.ocupado.toFixed(1) + ' GB / ' + d.total.toFixed(1) + ' GB</span>';
          html += '<span class="storage-pct" style="color:' + cor + ';">' + d.pct_ocupado + '% ocupado</span>';
          html += '</div>';
          html += '</div>';
          storageContainer.insertAdjacentHTML('beforeend', html);
        });
      }
    }

    // Tabela de últimos
    const tbody = document.getElementById('dash-ultimos-body');
    if (tbody) {
      tbody.innerHTML = '';
      if (data.ultimos && data.ultimos.length > 0) {
        data.ultimos.forEach(function(u) {
          const turnoLabel = '🟢 Entrada (Matutino)';
          const anomaliaClass = u.anomalia && u.anomalia.startsWith('🔴') ? 'dash-anom-sim' : 'dash-anom-nao';
          const anomaliaIcon = u.anomalia && u.anomalia.startsWith('🔴') ? 'fa-circle-exclamation' : 'fa-circle-check';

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
            return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.78rem;margin-bottom:3px;">' +
                   '<span style="font-weight:700;color:#475569;">' + label + ':</span>' +
                   '<span style="font-weight:800;color:' + cor + ';background:' + cor + '15;padding:2px 6px;border-radius:4px;border:1px solid ' + cor + '30;">' + Math.round(o) + ' / ' + Math.round(t) + ' GB (' + pct + '%)</span>' +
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
            ? '<span style="background:#fee2e2;color:#991b1b;font-weight:800;font-size:0.72rem;padding:3px 8px;border-radius:6px;border:1px solid #fca5a5;white-space:nowrap;">🔴 > 08:30 (Atrasado)</span>'
            : '<span style="background:#dcfce7;color:#166534;font-weight:800;font-size:0.72rem;padding:3px 8px;border-radius:6px;border:1px solid #86efac;white-space:nowrap;">🟢 OK (&le; 08:30)</span>';

          const backupJobsText = (u.total_jobs ? u.total_jobs : '0') + ' exec | ' +
                                 '<span style="color:#16a34a;font-weight:800;">' + (u.jobs_sucesso ? u.jobs_sucesso : '0') + ' sucesso</span>' +
                                 (u.jobs_falha && parseInt(u.jobs_falha) > 0 ? ' | <span style="color:#dc2626;font-weight:800;">' + u.jobs_falha + ' falha</span>' : '');

          tbody.insertAdjacentHTML('beforeend',
            '<tr>' +
            '<td>' +
              '<div style="font-weight:800;color:#0f172a;font-size:0.88rem;">' + u.data.split('-').reverse().join('/') + ' <strong style="color:#0284c7;margin-left:4px;">' + hrReg + '</strong></div>' +
              '<div style="margin-top:4px;">' + statusHorarioBadge + '</div>' +
            '</td>' +
            '<td>' +
              '<div style="font-weight:800;color:#0f172a;">' + (u.tecnico || '-') + '</div>' +
              '<div style="font-size:0.75rem;color:#475569;font-weight:700;margin-top:2px;">' + turnoLabel + '</div>' +
            '</td>' +
            '<td>' +
              '<div style="font-weight:800;color:#16a34a;"><i class="fas fa-temperature-three-quarters"></i> ' + (u.temp || '-') + '°C</div>' +
              '<div style="font-size:0.75rem;color:#64748b;margin-top:2px;">AC: ' + acLabel + '</div>' +
            '</td>' +
            '<td>' +
              '<div style="font-size:0.8rem;font-weight:700;color:#0f172a;">Infra: ' + monLabel + '</div>' +
              '<div style="font-size:0.75rem;color:#64748b;margin-top:2px;">Serviços: ' + servLabel + '</div>' +
            '</td>' +
            '<td style="min-width:210px;">' + stHtml + '</td>' +
            '<td><div style="font-weight:700;font-size:0.8rem;">' + backupJobsText + '</div></td>' +
            '<td>' +
              '<div class="' + anomaliaClass + '" style="font-size:0.82rem;font-weight:800;"><i class="fas ' + anomaliaIcon + '"></i> ' + (u.anomalia && u.anomalia.startsWith('🔴') ? 'Sim' : 'Não (Tudo OK)') + '</div>' +
              (u.chamado ? '<div style="font-size:0.74rem;color:#dc2626;font-weight:800;margin-top:3px;">GLPI: ' + u.chamado + '</div>' : '') +
            '</td>' +
            '</tr>'
          );
        });
      } else {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-table">Nenhum registro no período.</td></tr>';
      }
    }

    if (typeof Chart !== 'undefined') {
      if (this.tempChart) { this.tempChart.destroy(); }
      const canvas = document.getElementById('tempChart');
      if (canvas && data.temperaturas && data.temperaturas.length > 0) {
        const ctx = canvas.getContext('2d');
        this.tempChart = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.temperaturas.map(function(t) { return t.data.split('-')[2] + '/' + t.data.split('-')[1]; }),
            datasets: [{
              label: 'Temperatura (°C)',
              data: data.temperaturas.map(function(t) { return t.temp; }),
              borderColor: '#1e8449',
              backgroundColor: 'rgba(30,132,73,0.1)',
              borderWidth: 2,
              tension: 0.3,
              fill: true,
              pointRadius: 3,
              pointBackgroundColor: '#1e8449'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
              duration: 0,
              onComplete: function() {
                var c = document.getElementById('tempChart');
                if(c){
                  var img = document.getElementById('tempChartImg');
                  if (!img) {
                    img = document.createElement('img');
                    img.id = 'tempChartImg';
                    img.className = 'print-only-chart';
                    c.parentNode.insertBefore(img, c);
                  }
                  img.src = c.toDataURL('image/png');
                }
              }
            },
            plugins: { legend: { display: false } },
            scales: {
              y: { beginAtZero: false, title: { display: true, text: '°C' } }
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
        '<div style="text-align:center;font-size:0.75rem;font-weight:800;color:#64748b;background:#f8fafc;padding:6px 0;border-radius:6px;text-transform:uppercase;letter-spacing:0.05em;">' + d + '</div>'
      );
    });

    if (!mapa || Object.keys(mapa).length === 0) {
      grid.insertAdjacentHTML('beforeend', '<div style="grid-column:1/-1;text-align:center;padding:16px;color:#94a3b8;">Nenhum dado de conformidade.</div>');
      return;
    }

    const sortedDates = Object.keys(mapa).sort();
    if (sortedDates.length === 0) return;

    // Pad beginning of month to align days of week
    const firstDate = new Date(sortedDates[0] + 'T00:00:00');
    const startDayOfWeek = firstDate.getDay();
    for (let i = 0; i < startDayOfWeek; i++) {
      grid.insertAdjacentHTML('beforeend', '<div></div>');
    }

    sortedDates.forEach(function(dStr) {
      const item = mapa[dStr];
      const dayNum = dStr.split('-')[2];
      let bg = '#f8fafc', border = '#cbd5e1', color = '#334155', icon = '', statusLabel = 'Sem Registro';
      let horaStr = '';

      if (item.status === 'ok') {
        bg = '#f0fdf4';
        border = '#86efac';
        color = '#166534';
        icon = '<i class="fas fa-circle-check" style="color:#16a34a;"></i>';
        statusLabel = 'Realizado no Prazo';
        horaStr = item.hora || '08:15';
      } else if (item.status === 'atrasado') {
        bg = '#fffbeb';
        border = '#fde68a';
        color = '#92400e';
        icon = '<i class="fas fa-clock" style="color:#d97706;"></i>';
        statusLabel = 'Realizado com Atraso';
        horaStr = item.hora || '10:20';
      } else if (item.status === 'pendente') {
        bg = '#fef2f2';
        border = '#fca5a5';
        color = '#991b1b';
        icon = '<i class="fas fa-triangle-exclamation" style="color:#dc2626;"></i>';
        statusLabel = 'Não Realizado (Pendente)';
      }

      let html = '<div class="cal-day-cell" onclick="tiDaily.selecionarDia(\'' + dStr + '\')" style="min-height:60px;border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;justify-content:space-between;border:1.5px solid ' + border + ';background:' + bg + ';color:' + color + ';cursor:pointer;transition:all 0.2s;" title="' + dStr.split('-').reverse().join('/') + ' - ' + statusLabel + '">';
      html += '<div style="display:flex;justify-content:space-between;align-items:center;">';
      html += '<span style="font-weight:800;font-size:0.85rem;">' + dayNum + '</span>';
      html += icon;
      html += '</div>';

      if (horaStr) {
        html += '<div style="font-size:0.7rem;font-weight:800;text-align:right;opacity:0.9;">' + horaStr + '</div>';
      } else if (item.status === 'pendente') {
        html += '<div style="font-size:0.65rem;font-weight:800;color:#dc2626;text-align:right;">FALTA</div>';
      }

      html += '</div>';
      grid.insertAdjacentHTML('beforeend', html);
    });
  },

  selecionarDia: function(dStr) {
    if (document.getElementById('daily-data')) {
      document.getElementById('daily-data').value = dStr;
      this.tab('form');
    }
  }
};

function DailyCarregar() { tiDaily.carregar(); }
function DailySalvar() { tiDaily.salvar(); }
function DashCarregar() { tiDaily.dashCarregar(); }

$(document).ready(function() {
  tiDaily.init();
});

const originalBeforePrint = window.onbeforeprint;
window.addEventListener('beforeprint', () => {
    try {
        const chart = window.myTempChart;
        if (chart) {
            const base64 = chart.toBase64Image('image/png', 1);
            let img = document.getElementById('tempChartImg');
            if (!img) {
                img = document.createElement('img');
                img.id = 'tempChartImg';
                img.className = 'print-only-chart';
                const canvas = document.getElementById('tempChart');
                canvas.parentNode.insertBefore(img, canvas);
            }
            img.src = base64;
        }
    } catch(e) {
        console.error('Erro no beforeprint do chart:', e);
    }
});
