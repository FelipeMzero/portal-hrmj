// Live Scoreboard Controller (/pontuação)
// Updates immediately via Server-Sent Events (SSE) with automatic fallback polling

const API_BASE = window.location.pathname.startsWith('/quiz-seguranca')
  ? '/quiz-seguranca'
  : (window.location.pathname.startsWith('/quiz') ? '/quiz' : '');

class LiveScoreboardApp {
  constructor() {
    this.eventSource = null;
    this.fallbackPollTimer = null;
    this.seenIds = new Set();
    this.hasInitialized = false;

    this.cacheDOM();
    this.bindEvents();
    this.loadInitial();
    this.connectStream();
  }

  cacheDOM() {
    this.liveStatusBadge = document.getElementById('liveStatusBadge');
    this.liveStatusText = document.getElementById('liveStatusText');
    this.lastUpdatedText = document.getElementById('lastUpdatedText');
    this.btnToggleFullscreen = document.getElementById('btnToggleFullscreen');

    this.statTotalGames = document.getElementById('statTotalGames');
    this.statTopScore = document.getElementById('statTopScore');
    this.statAvgScore = document.getElementById('statAvgScore');
    this.statTotalSectors = document.getElementById('statTotalSectors');

    this.podiumContainer = document.getElementById('podiumContainer');
    this.rankingCountBadge = document.getElementById('rankingCountBadge');
    this.individualBoardBody = document.getElementById('individualBoardBody');
    this.sectorBoardBody = document.getElementById('sectorBoardBody');
    this.recentGamesBody = document.getElementById('recentGamesBody');
  }

  bindEvents() {
    if (this.btnToggleFullscreen) {
      this.btnToggleFullscreen.addEventListener('click', () => this.toggleFullscreen());
      document.addEventListener('fullscreenchange', () => this.updateFullscreenLabel());
    }

    window.addEventListener('beforeunload', () => {
      if (this.eventSource) {
        this.eventSource.close();
      }
      clearInterval(this.fallbackPollTimer);
    });
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  updateFullscreenLabel() {
    if (!this.btnToggleFullscreen) return;
    if (document.fullscreenElement) {
      this.btnToggleFullscreen.innerHTML = '<i class="fa-solid fa-compress"></i> Sair da Tela Cheia';
    } else {
      this.btnToggleFullscreen.innerHTML = '<i class="fa-solid fa-expand"></i> Tela Cheia';
    }
  }

  setConnectionStatus(state) {
    if (!this.liveStatusBadge || !this.liveStatusText) return;
    this.liveStatusBadge.className = `live-pill ${state}`;
    if (state === 'online') {
      this.liveStatusText.textContent = 'Ao Vivo';
    } else if (state === 'connecting') {
      this.liveStatusText.textContent = 'Conectando...';
    } else {
      this.liveStatusText.textContent = 'Reconectando';
    }
  }

  async loadInitial() {
    try {
      const res = await fetch(`${API_BASE}/api/ranking?limit=50`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      this.renderAll(data);
    } catch {
      // SSE or fallback polling will retry
    }
  }

  connectStream() {
    if (typeof EventSource === 'undefined') {
      this.setConnectionStatus('online');
      this.startFallbackPolling();
      return;
    }

    this.setConnectionStatus('connecting');
    this.eventSource = new EventSource(`${API_BASE}/api/ranking/stream`);

    this.eventSource.addEventListener('open', () => {
      this.setConnectionStatus('online');
      clearInterval(this.fallbackPollTimer);
      this.fallbackPollTimer = null;
    });

    this.eventSource.addEventListener('ranking', (event) => {
      this.setConnectionStatus('online');
      try {
        const data = JSON.parse(event.data);
        this.renderAll(data);
      } catch {
        // Ignore malformed frame
      }
    });

    this.eventSource.addEventListener('error', () => {
      this.setConnectionStatus('offline');
      this.startFallbackPolling();
    });
  }

  startFallbackPolling() {
    if (this.fallbackPollTimer) return;
    this.fallbackPollTimer = setInterval(() => {
      this.loadInitial();
    }, 4000);
  }

  renderAll(data) {
    if (!data) return;
    const ranking = Array.isArray(data.ranking) ? data.ranking : [];
    const sectorStats = Array.isArray(data.sectorStats) ? data.sectorStats : [];
    const recentGames = Array.isArray(data.recentGames) ? data.recentGames : [];
    const summary = data.summary || {
      totalGames: ranking.length,
      topScore: ranking[0]?.score || 0,
      avgScore: ranking.length
        ? Math.round(ranking.reduce((acc, r) => acc + (r.score || 0), 0) / ranking.length)
        : 0
    };

    const newlyArrivedIds = new Set();
    if (this.hasInitialized) {
      for (const item of ranking) {
        if (item.id && !this.seenIds.has(item.id)) {
          newlyArrivedIds.add(item.id);
        }
      }
    }
    this.seenIds = new Set(ranking.map(r => r.id).filter(Boolean));
    this.hasInitialized = true;

    this.renderKPIs(summary, sectorStats);
    this.renderPodium(ranking);
    this.renderIndividualBoard(ranking, newlyArrivedIds);
    this.renderSectorBoard(sectorStats);
    this.renderRecentGames(recentGames, newlyArrivedIds);

    if (this.lastUpdatedText) {
      const now = new Date();
      this.lastUpdatedText.textContent = `Atualizado às ${now.toLocaleTimeString('pt-BR')}`;
    }
  }

  renderKPIs(summary, sectorStats) {
    if (this.statTotalGames) this.statTotalGames.textContent = summary.totalGames || 0;
    if (this.statTopScore) this.statTopScore.textContent = `${summary.topScore || 0} pts`;
    if (this.statAvgScore) this.statAvgScore.textContent = `${summary.avgScore || 0} pts`;
    if (this.statTotalSectors) this.statTotalSectors.textContent = sectorStats.length;
  }

  formatParticipantDetail(item) {
    const stageEmoji = item.stage === 'portaria' ? '🚪' : item.stage === 'ambulatorio' ? '🩺' : '🛏️';
    if (item.participant_type === 'paciente') {
      return `${stageEmoji} Paciente • ${item.bed || 'Atendimento'}`;
    }
    if (item.participant_type === 'acompanhante') {
      return `${stageEmoji} Acompanhante • ${item.bed || 'Atendimento'}`;
    }
    return `${stageEmoji} ${item.sector}`;
  }

  renderPodium(ranking) {
    if (!this.podiumContainer) return;
    // Display order: 2nd (left), 1st (center), 3rd (right)
    const slots = [
      { pos: 2, medal: '🥈', item: ranking[1] || null },
      { pos: 1, medal: '🥇', item: ranking[0] || null },
      { pos: 3, medal: '🥉', item: ranking[2] || null }
    ];

    this.podiumContainer.innerHTML = slots.map(({ pos, medal, item }) => {
      if (!item) {
        return `
          <div class="podium-card pos-${pos} placeholder">
            <div class="podium-medal">${medal}</div>
            <div class="podium-name">${pos}º Lugar Disponível</div>
            <div class="podium-sector">Aguardando participante</div>
            <div class="podium-score-pill">-- pts</div>
          </div>
        `;
      }

      return `
        <div class="podium-card pos-${pos}">
          <div class="podium-medal">${medal}</div>
          <div class="podium-name">${this.escapeHtml(item.name)}</div>
          <div class="podium-sector">${this.escapeHtml(this.formatParticipantDetail(item))}</div>
          <div class="podium-score-pill">${item.score} pts</div>
          <div class="podium-meta">${item.correct_count}/${item.total_count} acertos • ${item.time_seconds}s</div>
        </div>
      `;
    }).join('');
  }

  renderIndividualBoard(ranking, newlyArrivedIds) {
    if (!this.individualBoardBody) return;
    if (this.rankingCountBadge) {
      this.rankingCountBadge.textContent = `${ranking.length} ${ranking.length === 1 ? 'registro' : 'registros'}`;
    }

    if (ranking.length === 0) {
      this.individualBoardBody.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-hourglass-start" style="font-size: 1.6rem; color: var(--primary); margin-bottom: 8px; display: block;"></i>
          Nenhuma pontuação registrada ainda.<br>Assim que um participante concluir a simulação, o placar aparecerá aqui instantaneamente!
        </div>
      `;
      return;
    }

    const rows = ranking.map((item, idx) => {
      const pos = idx + 1;
      let badge = `${pos}º`;
      let posClass = '';
      if (pos === 1) { badge = '🥇 1º'; posClass = 'top1'; }
      else if (pos === 2) { badge = '🥈 2º'; posClass = 'top2'; }
      else if (pos === 3) { badge = '🥉 3º'; posClass = 'top3'; }

      const isNew = item.id && newlyArrivedIds.has(item.id);
      const typeIcon = item.participant_type === 'paciente'
        ? 'fa-bed-pulse'
        : item.participant_type === 'acompanhante'
          ? 'fa-hands-holding-child'
          : 'fa-hospital-user';

      return `
        <tr class="${isNew ? 'row-new-flash' : ''}">
          <td class="rank-col-num ${posClass}">${badge}</td>
          <td>
            <div class="rank-player-name">${this.escapeHtml(item.name)}</div>
            <div class="rank-player-sector"><i class="fa-solid ${typeIcon}"></i> ${this.escapeHtml(this.formatParticipantDetail(item))} • ${item.time_seconds}s</div>
          </td>
          <td>
            <span style="font-weight: 700; color: #059669;">${item.correct_count}/${item.total_count}</span>
          </td>
          <td style="text-align: right;">
            <span class="rank-score-val">${item.score} pts</span>
          </td>
        </tr>
      `;
    }).join('');

    this.individualBoardBody.innerHTML = `
      <table class="ranking-table">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Participante & Setor</th>
            <th>Acertos</th>
            <th style="text-align: right;">Pontos</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  renderSectorBoard(sectorStats) {
    if (!this.sectorBoardBody) return;
    if (sectorStats.length === 0) {
      this.sectorBoardBody.innerHTML = '<div class="empty-state">Sem dados de setores ainda.</div>';
      return;
    }

    const maxAvg = Math.max(...sectorStats.map(s => Number(s.avg_score) || 0), 1);
    const itemsHtml = sectorStats.map((item, idx) => {
      const pos = idx + 1;
      const medal = pos === 1 ? '🏆 1º' : pos === 2 ? '🥈 2º' : pos === 3 ? '🥉 3º' : `${pos}º`;
      const avg = Math.round(Number(item.avg_score) || 0);
      const pct = Math.max(8, Math.round((avg / maxAvg) * 100));

      return `
        <div class="sector-item">
          <div class="sector-item-top">
            <span class="sector-item-name">${medal} • ${this.escapeHtml(item.sector)}</span>
            <span class="sector-item-score">${avg} pts média</span>
          </div>
          <div class="sector-bar-track">
            <div class="sector-bar-fill" style="width: ${pct}%;"></div>
          </div>
          <div class="sector-item-sub">
            <span>${item.participants} ${item.participants === 1 ? 'partida' : 'partidas'}</span>
            <span>Recorde: ${item.top_score} pts</span>
          </div>
        </div>
      `;
    }).join('');

    this.sectorBoardBody.innerHTML = `<div class="sector-list">${itemsHtml}</div>`;
  }

  renderRecentGames(recentGames, newlyArrivedIds) {
    if (!this.recentGamesBody) return;
    if (recentGames.length === 0) {
      this.recentGamesBody.innerHTML = '<div class="empty-state">Nenhuma rodada concluída até o momento.</div>';
      return;
    }

    this.recentGamesBody.innerHTML = `
      <div class="recent-feed">
        ${recentGames.map(item => {
          const isFresh = item.id && newlyArrivedIds.has(item.id);
          return `
            <div class="recent-item ${isFresh ? 'is-fresh' : ''}">
              <div>
                <div class="recent-name">${this.escapeHtml(item.name)}</div>
                <div class="recent-meta">${this.escapeHtml(item.sector)} • ${item.time_seconds}s</div>
              </div>
              <div class="recent-score">
                <span class="recent-pts">${item.score} pts</span>
                <span class="recent-acc">${item.correct_count}/${item.total_count} acertos</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.liveScoreboard = new LiveScoreboardApp();
});
