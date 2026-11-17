// App Game Controller: Simulador Beira-Leito & LGPD
// Hospital Regional de Oriximiná Menino Jesus

const API_BASE = window.location.pathname.startsWith('/quiz-seguranca')
  ? '/quiz-seguranca'
  : (window.location.pathname.startsWith('/quiz') ? '/quiz' : '');

class GameApp {
  constructor() {
    this.playerName = '';
    this.playerSector = '';
    this.participantType = 'colaborador';
    this.hospitalStage = 'internacao';
    this.playerLocation = '';
    this.currentCases = [];
    this.currentIndex = 0;
    this.score = 0;
    this.correctCount = 0;
    this.totalCases = 8; // 8 cases per round (100% aleatório do banco)
    this.questionTimeSeconds = 35; // 35s per case
    this.roundTimer = null;
    this.timeLeft = this.questionTimeSeconds;
    this.currentShuffledOptions = [];
    this.hasAnsweredCurrentCase = false;
    this.totalTimeSeconds = 0;
    this.startTime = null;
    this.isMuted = false;

    this.cacheDOM();
    this.bindEvents();
    this.loadLeaderboardPreview();
  }

  cacheDOM() {
    // Screens
    this.screenWelcome = document.getElementById('screenWelcome');
    this.screenGame = document.getElementById('screenGame');
    this.screenResults = document.getElementById('screenResults');

    // Welcome Screen Elements
    this.formPlayer = document.getElementById('formPlayer');
    this.inputName = document.getElementById('playerName');
    this.labelPlayerName = document.getElementById('labelPlayerName');
    this.selectSector = document.getElementById('playerSector');
    this.groupSector = document.getElementById('groupSector');
    
    // Dynamic Location & Stage Elements
    this.groupLocationField = document.getElementById('groupLocationField');
    this.labelLocation = document.getElementById('labelLocation');
    this.inputLocation = document.getElementById('playerLocation');
    this.hintLocation = document.getElementById('hintLocation');
    this.radioQuickRoles = document.querySelectorAll('input[name="quickRole"]');
    
    this.lgpdSafetyText = document.getElementById('lgpdSafetyText');
    this.btnOpenRanking = document.getElementById('btnOpenRanking');
    this.btnHeaderRanking = document.getElementById('btnHeaderRanking');
    this.btnAudioToggle = document.getElementById('btnAudioToggle');

    // Visual Identity Checker Elements (Meta 1)
    this.wbLabelTag = document.getElementById('wbLabelTag');
    this.wbVisualName = document.getElementById('wbVisualName');
    this.wbVisualDetails = document.getElementById('wbVisualDetails');
    this.pepLabelTag = document.getElementById('pepLabelTag');
    this.pepVisualName = document.getElementById('pepVisualName');
    this.pepVisualDetails = document.getElementById('pepVisualDetails');
    this.pepStatusTxt = document.getElementById('pepStatusTxt');
    this.checkerMatchAlert = document.getElementById('checkerMatchAlert');
    this.checkerStatusBadge = document.getElementById('checkerStatusBadge');

    // HUD Elements
    this.hudName = document.getElementById('hudName');
    this.hudSector = document.getElementById('hudSector');
    this.hudAvatarLetter = document.getElementById('hudAvatarLetter');
    this.hudScore = document.getElementById('hudScore');
    this.hudTimer = document.getElementById('hudTimer');
    this.hudCaseProgress = document.getElementById('hudCaseProgress');
    this.progressBarFill = document.getElementById('progressBarFill');

    // Case Card Elements
    this.caseCategoryBadge = document.getElementById('caseCategoryBadge');
    this.caseIdTag = document.getElementById('caseIdTag');
    this.patientName = document.getElementById('patientName');
    this.patientMeta = document.getElementById('patientMeta');
    this.patientAllergyBox = document.getElementById('patientAllergyBox');
    this.barcodeStatus = document.getElementById('barcodeStatus');
    this.scenarioTitle = document.getElementById('scenarioTitle');
    this.scenarioDesc = document.getElementById('scenarioDesc');
    this.systemAlertContainer = document.getElementById('systemAlertContainer');

    // Action Options Container
    this.decisionActionsContainer = document.getElementById('decisionActionsContainer');

    // Feedback Overlay
    this.feedbackOverlay = document.getElementById('feedbackOverlay');
    this.feedbackCard = document.getElementById('feedbackCard');
    this.feedbackIcon = document.getElementById('feedbackIcon');
    this.feedbackTitle = document.getElementById('feedbackTitle');
    this.feedbackPoints = document.getElementById('feedbackPoints');
    this.feedbackExplanation = document.getElementById('feedbackExplanation');
    this.btnNextCase = document.getElementById('btnNextCase');

    // Results Screen Elements
    this.resultPlayerName = document.getElementById('resultPlayerName');
    this.resultPlayerSector = document.getElementById('resultPlayerSector');
    this.resultScore = document.getElementById('resultScore');
    this.resultAccuracy = document.getElementById('resultAccuracy');
    this.resultRankPill = document.getElementById('resultRankPill');
    this.resultRankPosition = document.getElementById('resultRankPosition');
    this.btnPlayAgain = document.getElementById('btnPlayAgain');
    this.btnViewFullRanking = document.getElementById('btnViewFullRanking');

    // Ranking Modal
    this.rankingModal = document.getElementById('rankingModal');
    this.btnCloseRanking = document.getElementById('btnCloseRanking');
    this.tabIndividual = document.getElementById('tabIndividual');
    this.tabSectors = document.getElementById('tabSectors');
    this.rankingListContainer = document.getElementById('rankingListContainer');
    this.rankingRecentAlert = document.getElementById('rankingRecentAlert');
    this.btnRankingNewGame = document.getElementById('btnRankingNewGame');
    this.btnRankingCloseModal = document.getElementById('btnRankingCloseModal');
    this.lastFinishedPlayer = null;
    this.lastFinishedRecordId = null;
  }

  bindEvents() {
    // Quick Role 1-Click Selector (Paciente Internado, Acompanhante, Ambulatório, Colaborador)
    this.radioQuickRoles.forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.handleQuickRoleChange(e.target.value);
      });
    });

    this.formPlayer.addEventListener('submit', (e) => {
      e.preventDefault();
      this.startGame();
    });

    this.btnAudioToggle.addEventListener('click', () => {
      this.isMuted = window.soundManager.toggleMute();
      this.btnAudioToggle.innerHTML = this.isMuted 
        ? '<i class="fa-solid fa-volume-xmark"></i> Mudo' 
        : '<i class="fa-solid fa-volume-high"></i> Áudio';
    });

    if (this.decisionActionsContainer) {
      this.decisionActionsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-option');
        if (!btn || btn.disabled) return;
        const optionIndex = parseInt(btn.dataset.optionIndex, 10);
        if (Number.isInteger(optionIndex)) {
          this.handleDecision(optionIndex);
        }
      });
    }
    this.btnNextCase.addEventListener('click', () => this.nextCase());

    this.btnOpenRanking.addEventListener('click', () => this.openRankingModal());
    this.btnHeaderRanking.addEventListener('click', () => this.openRankingModal());
    this.btnViewFullRanking.addEventListener('click', () => this.openRankingModal());
    this.btnCloseRanking.addEventListener('click', () => this.closeRankingModal());

    if (this.btnRankingNewGame) {
      this.btnRankingNewGame.addEventListener('click', () => this.resetToWelcome());
    }
    if (this.btnRankingCloseModal) {
      this.btnRankingCloseModal.addEventListener('click', () => this.closeRankingModal());
    }

    this.rankingModal.addEventListener('click', (e) => {
      if (e.target === this.rankingModal) this.closeRankingModal();
    });

    this.tabIndividual.addEventListener('click', () => {
      this.tabIndividual.classList.add('active');
      this.tabSectors.classList.remove('active');
      this.renderIndividualRanking();
    });

    this.tabSectors.addEventListener('click', () => {
      this.tabSectors.classList.add('active');
      this.tabIndividual.classList.remove('active');
      this.renderSectorRanking();
    });

    this.btnPlayAgain.addEventListener('click', () => {
      this.resetToWelcome();
    });
  }

  resetToWelcome() {
    clearInterval(this.roundTimer);
    this.closeRankingModal();
    if (this.formPlayer) {
      this.formPlayer.reset();
    }
    if (this.inputName) {
      this.inputName.value = '';
    }
    if (this.inputLocation) {
      this.inputLocation.value = '';
    }
    const defaultRadio = document.querySelector('input[name="quickRole"][value="paciente_internado"]');
    if (defaultRadio) {
      defaultRadio.checked = true;
      this.handleQuickRoleChange('paciente_internado');
    }
    this.lastFinishedPlayer = null;
    this.lastFinishedRecordId = null;
    this.showScreen(this.screenWelcome);
    this.loadLeaderboardPreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      if (this.inputName) {
        this.inputName.focus();
      }
    }, 250);
  }

  handleQuickRoleChange(role) {
    if (role === 'paciente_internado') {
      this.participantType = 'paciente';
      this.hospitalStage = 'internacao';
      this.groupLocationField.style.display = 'block';
      this.labelLocation.innerHTML = '<i class="fa-solid fa-bed"></i> Seu Leito / Quarto:';
      this.inputLocation.placeholder = 'Ex: Leito 14-A, UTI Leito 02';
      this.hintLocation.innerHTML = '<i class="fa-solid fa-circle-info"></i> Indique o leito em que você está internado.';
      this.groupSector.style.display = 'none';
      this.labelPlayerName.innerHTML = '<i class="fa-solid fa-user-injured"></i> Seu Nome (ou como prefere ser chamado):';
      this.lgpdSafetyText.innerHTML = '<strong>Fácil de lembrar (Meta 1):</strong> O leito identifica a cama, <em>nunca o paciente</em>! Antes de qualquer remédio ou exame, confira sempre o seu <strong>Nome Completo</strong> e a <strong>Pulseira com Código de Barras</strong>.';
    } else if (role === 'acompanhante') {
      this.participantType = 'acompanhante';
      this.hospitalStage = 'internacao';
      this.groupLocationField.style.display = 'block';
      this.labelLocation.innerHTML = '<i class="fa-solid fa-bed"></i> Leito do Familiar Acompanhado:';
      this.inputLocation.placeholder = 'Ex: Leito 08, Clínica Cirúrgica';
      this.hintLocation.innerHTML = '<i class="fa-solid fa-circle-info"></i> Indique o leito do paciente que você está acompanhando.';
      this.groupSector.style.display = 'none';
      this.labelPlayerName.innerHTML = '<i class="fa-solid fa-hands-holding-child"></i> Seu Nome (Acompanhante / Visitante):';
      this.lgpdSafetyText.innerHTML = '<strong>Atenção Acompanhante:</strong> Você é essencial! Se chamarem seu familiar apenas pelo número do leito sem checar o nome ou bipar a pulseira, alerte a equipe imediatamente!';
    } else if (role === 'paciente_ambulatorio') {
      this.participantType = 'paciente';
      this.hospitalStage = 'ambulatorio';
      this.groupLocationField.style.display = 'none';
      this.groupSector.style.display = 'none';
      this.labelPlayerName.innerHTML = '<i class="fa-solid fa-user"></i> Seu Nome:';
      this.lgpdSafetyText.innerHTML = '<strong>No Ambulatório (LGPD & Qualidade):</strong> Painéis eletrônicos devem chamar por <strong>Senha</strong> ou primeiro nome, sem expor diagnósticos no telão! Na coleta de exames, o tubo deve ser etiquetado na sua frente.';
    } else {
      this.participantType = 'colaborador';
      this.hospitalStage = 'internacao';
      this.groupLocationField.style.display = 'none';
      this.groupSector.style.display = 'block';
      this.labelPlayerName.innerHTML = '<i class="fa-solid fa-user-nurse"></i> Seu Nome Completo ou Apelido:';
      this.lgpdSafetyText.innerHTML = '<strong>Profissional Menino Jesus:</strong> Os 5 Certos com bipagem de pulseira, apoio de decisão clínica da TI e bloqueio de terminal (`Win + L`) salvam vidas e cumprem a LGPD.';
    }
  }

  showScreen(targetScreen) {
    [this.screenWelcome, this.screenGame, this.screenResults].forEach(s => s.classList.remove('active'));
    targetScreen.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startGame() {
    const name = this.inputName.value.trim();
    if (!name) return;

    this.playerName = name;
    
    if (this.participantType === 'paciente') {
      if (this.hospitalStage === 'ambulatorio') {
        this.playerLocation = 'Ambulatório / Exames';
        this.playerSector = 'Pacientes (Ambulatório)';
      } else {
        this.playerLocation = this.inputLocation.value.trim() || 'Leito Hospitalar';
        this.playerSector = 'Pacientes Internados';
      }
    } else if (this.participantType === 'acompanhante') {
      this.playerLocation = this.inputLocation.value.trim() || 'Leito Acompanhado';
      this.playerSector = 'Acompanhantes / Visitantes';
    } else {
      this.playerLocation = '';
      this.playerSector = this.selectSector.value;
    }

    this.score = 0;
    this.correctCount = 0;
    this.currentIndex = 0;
    this.startTime = Date.now();

    // Sorteia 8 casos 100% no aleatório de todo o banco de perguntas
    this.currentCases = this.shuffleArray(window.GAME_CASES).slice(0, this.totalCases);

    // Update HUD
    this.hudName.textContent = this.playerName;
    if (this.playerLocation) {
      this.hudSector.textContent = `${this.playerSector} • ${this.playerLocation}`;
    } else {
      this.hudSector.textContent = this.playerSector;
    }
    this.hudAvatarLetter.textContent = this.playerName.charAt(0).toUpperCase();
    this.hudScore.textContent = '0';

    this.showScreen(this.screenGame);
    this.loadCase(this.currentIndex);
  }

  shuffleArray(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  loadCase(index) {
    if (index >= this.currentCases.length) {
      this.finishGame();
      return;
    }

    const item = this.currentCases[index];
    this.hasAnsweredCurrentCase = false;

    // Sound scan bip
    window.soundManager.playBeep();

    // Progress updates
    this.hudCaseProgress.textContent = `${index + 1} de ${this.totalCases}`;
    const progressPercent = (index / this.totalCases) * 100;
    this.progressBarFill.style.width = `${progressPercent}%`;

    // Category & Tags
    this.caseCategoryBadge.innerHTML = item.categoryLabel;
    this.caseIdTag.textContent = `Caso #${item.id} • ${item.patient.recordId}`;

    // Patient PEP Info
    this.patientName.textContent = item.patient.name;
    this.patientMeta.innerHTML = `
      <span><i class="fa-solid fa-bed-pulse"></i> ${this.escapeHtml(item.patient.bed)}</span>
      <span><i class="fa-solid fa-cake-candles"></i> ${this.escapeHtml(item.patient.age)}</span>
      <span><i class="fa-solid fa-stethoscope"></i> ${this.escapeHtml(item.patient.diagnosis)}</span>
    `;

    // Allergies / Context Badge
    if (Array.isArray(item.patient.allergies) && item.patient.allergies.length > 0) {
      this.patientAllergyBox.innerHTML = item.patient.allergies.map(a => {
        const isSafe = /nenhum|sem alergia|sem restri/i.test(a);
        const isInfo = item.patient.tagType === 'info';
        const tagClass = isInfo ? 'info' : (isSafe ? 'safe' : '');
        const iconClass = isInfo
          ? 'fa-circle-info'
          : (isSafe ? 'fa-shield-halved' : 'fa-triangle-exclamation');
        return `
          <span class="allergy-tag ${tagClass}">
            <i class="fa-solid ${iconClass}"></i> ${this.escapeHtml(a)}
          </span>
        `;
      }).join(' ');
    } else {
      this.patientAllergyBox.innerHTML = `<span class="allergy-tag safe"><i class="fa-solid fa-shield-halved"></i> Nenhuma Alergia Registrada</span>`;
    }

    // Barcode status
    this.barcodeStatus.textContent = 'BIPAGEM CONCLUÍDA';

    // Visual Identity Checker (Meta 1: Pulseira/Documento vs PEP) - SEM DICAS DE GABARITO
    if (item.wristband && this.wbVisualName) {
      if (this.wbLabelTag && item.wristband.label) {
        this.wbLabelTag.innerHTML = `<i class="fa-solid fa-barcode"></i> ${this.escapeHtml(item.wristband.label)}`;
      }
      this.wbVisualName.textContent = item.wristband.name;
      this.wbVisualDetails.textContent = `${item.wristband.idCode} • ${item.wristband.location}`;

      if (this.pepLabelTag && item.pepRecord.label) {
        this.pepLabelTag.innerHTML = `<i class="fa-solid fa-laptop-medical"></i> ${this.escapeHtml(item.pepRecord.label)}`;
      }
      this.pepVisualName.textContent = item.pepRecord.name;
      this.pepVisualDetails.textContent = `${item.pepRecord.idCode} • ${item.pepRecord.location}`;

      // Indicadores neutros para o participante comparar com seus próprios olhos
      this.checkerMatchAlert.className = 'checker-match-alert neutral';
      this.checkerMatchAlert.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i> Compare os dados de identificação e do sistema acima antes de escolher sua conduta.';

      this.checkerStatusBadge.style.color = '#334155';
      this.checkerStatusBadge.style.background = '#f1f5f9';
      this.checkerStatusBadge.style.borderColor = '#cbd5e1';
      this.checkerStatusBadge.innerHTML = '<i class="fa-solid fa-id-card-clip"></i> Conferência de Dados (Meta 1)';
    }

    // Scenario description
    this.scenarioTitle.textContent = item.title;
    this.scenarioDesc.textContent = item.actionProposal;

    // Remove alerta prévio com gabarito (a explicação pedagógica aparece após a resposta)
    this.systemAlertContainer.innerHTML = '';

    // Embaralha aleatoriamente as 4 alternativas de resposta
    const letters = ['A', 'B', 'C', 'D'];
    const shuffledOptions = this.shuffleArray((item.options || []).map(opt => ({ ...opt })));
    this.currentShuffledOptions = shuffledOptions;

    this.decisionActionsContainer.innerHTML = shuffledOptions.map((opt, idx) => `
      <button type="button" class="btn-decision btn-option" data-option-index="${idx}">
        <span class="option-letter">${letters[idx] || idx + 1}</span>
        <span class="option-text">${this.escapeHtml(opt.text)}</span>
      </button>
    `).join('');

    // Start round timer
    this.startTimer();
  }

  startTimer() {
    clearInterval(this.roundTimer);
    this.timeLeft = this.questionTimeSeconds;
    this.updateTimerUI();

    this.roundTimer = setInterval(() => {
      this.timeLeft--;
      this.updateTimerUI();

      if (this.timeLeft <= 0) {
        clearInterval(this.roundTimer);
        this.handleTimeout();
      }
    }, 1000);
  }

  updateTimerUI() {
    this.hudTimer.innerHTML = `<i class="fa-solid fa-clock"></i> ${this.timeLeft}s`;
    if (this.timeLeft <= 10) {
      this.hudTimer.classList.add('urgent');
    } else {
      this.hudTimer.classList.remove('urgent');
    }
  }

  markOptionButtons(selectedIndex = null) {
    const buttons = this.decisionActionsContainer.querySelectorAll('.btn-option');
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      const opt = this.currentShuffledOptions[idx];
      if (opt && opt.isCorrect) {
        btn.classList.add('is-correct');
      } else if (selectedIndex !== null && idx === selectedIndex) {
        btn.classList.add('is-wrong');
      }
    });
  }

  handleTimeout() {
    if (this.hasAnsweredCurrentCase) return;
    this.hasAnsweredCurrentCase = true;

    window.soundManager.playError();
    this.markOptionButtons(null);

    const currentCase = this.currentCases[this.currentIndex];
    const letters = ['A', 'B', 'C', 'D'];
    const correctIndex = this.currentShuffledOptions.findIndex(o => o.isCorrect);
    const correctOpt = this.currentShuffledOptions[correctIndex];
    const answerBanner = correctOpt
      ? `<div class="feedback-correct-answer"><strong>Conduta correta (${letters[correctIndex]}):</strong> ${this.escapeHtml(correctOpt.text)}</div>`
      : '';

    this.showFeedback({
      isCorrect: false,
      title: 'Tempo Esgotado!',
      points: 0,
      icon: '⏳',
      explanation: `${answerBanner}No beira-leito hospitalar, a tomada de decisão ágil e segura é fundamental.<br><br>${this.escapeHtml(currentCase.explanation)}`
    });
  }

  handleDecision(optionIndex) {
    if (this.hasAnsweredCurrentCase) return;
    this.hasAnsweredCurrentCase = true;

    clearInterval(this.roundTimer);
    const currentCase = this.currentCases[this.currentIndex];
    const selectedOption = this.currentShuffledOptions[optionIndex];
    const isCorrect = Boolean(selectedOption && selectedOption.isCorrect);

    this.markOptionButtons(optionIndex);

    let roundPoints = 0;
    if (isCorrect) {
      // Base points + time bonus
      const timeBonus = Math.floor(this.timeLeft * 4);
      roundPoints = 150 + timeBonus;
      this.score += roundPoints;
      this.correctCount++;
      window.soundManager.playSuccess();
    } else {
      roundPoints = 0;
      window.soundManager.playError();
    }

    this.hudScore.textContent = this.score;

    let explanationHtml = this.escapeHtml(currentCase.explanation);
    if (!isCorrect) {
      const letters = ['A', 'B', 'C', 'D'];
      const correctIndex = this.currentShuffledOptions.findIndex(o => o.isCorrect);
      const correctOpt = this.currentShuffledOptions[correctIndex];
      if (correctOpt) {
        explanationHtml = `<div class="feedback-correct-answer"><strong>Conduta correta (${letters[correctIndex]}):</strong> ${this.escapeHtml(correctOpt.text)}</div>${explanationHtml}`;
      }
    }

    this.showFeedback({
      isCorrect,
      title: isCorrect ? 'Excelente Decisão!' : 'Atenção aos Detalhes!',
      points: roundPoints,
      icon: isCorrect ? '🎯' : '⚠️',
      explanation: explanationHtml
    });
  }

  showFeedback({ isCorrect, title, points, icon, explanation }) {
    this.feedbackCard.className = `feedback-card ${isCorrect ? 'correct' : 'wrong'}`;
    this.feedbackIcon.textContent = icon;
    this.feedbackTitle.textContent = title;
    this.feedbackPoints.textContent = isCorrect ? `+${points} PONTOS` : '0 PONTOS';
    this.feedbackExplanation.innerHTML = explanation;

    if (this.currentIndex + 1 >= this.totalCases) {
      this.btnNextCase.innerHTML = 'Ver Resultado e Ranking Geral 🏆';
    } else {
      this.btnNextCase.innerHTML = 'Próximo Caso Beira-Leito <i class="fa-solid fa-arrow-right"></i>';
    }

    this.feedbackOverlay.classList.add('active');
  }

  nextCase() {
    this.feedbackOverlay.classList.remove('active');
    this.currentIndex++;
    this.loadCase(this.currentIndex);
  }

  async finishGame() {
    clearInterval(this.roundTimer);
    this.progressBarFill.style.width = '100%';
    this.totalTimeSeconds = Math.max(1, Math.round((Date.now() - this.startTime) / 1000));

    window.soundManager.playFanfare();

    // Populate Results Screen (Safely)
    if (this.resultPlayerName) {
      this.resultPlayerName.textContent = this.playerName;
    }
    
    let sectorText = `Setor: ${this.playerSector}`;
    if (this.playerLocation) {
      sectorText += ` (${this.playerLocation})`;
    }
    this.resultPlayerSector.textContent = `${sectorText} • Tempo: ${this.totalTimeSeconds}s`;
    
    this.resultScore.textContent = this.score;
    this.resultAccuracy.textContent = `${this.correctCount}/${this.totalCases} (${Math.round((this.correctCount / this.totalCases) * 100)}%)`;
    this.resultRankPosition.textContent = 'Gravando pontuação no ranking...';

    this.showScreen(this.screenResults);

    // Save score to SQLite / Portal API
    let rankPos = null;
    try {
      const res = await fetch(`${API_BASE}/api/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.playerName,
          sector: this.playerSector,
          participantType: this.participantType,
          stage: this.hospitalStage,
          bed: this.playerLocation,
          score: this.score,
          correctCount: this.correctCount,
          totalCount: this.totalCases,
          timeSeconds: this.totalTimeSeconds
        })
      });
      const data = await res.json();
      if (data && data.rank) {
        rankPos = data.rank;
        this.lastFinishedRecordId = data.id || null;
        this.resultRankPosition.textContent = `${data.rank}º Lugar no Ranking Geral`;
        await this.openRankingModal(this.playerName, rankPos, this.score);
        return;
      }
    } catch (e) {
      this.resultRankPosition.textContent = `Pontuação Registrada com Sucesso`;
    }

    // Direciona imediatamente para a visualização do Ranking Geral
    await this.openRankingModal(this.playerName, rankPos, this.score);
  }

  async loadLeaderboardPreview() {
    try {
      const res = await fetch(`${API_BASE}/api/ranking?limit=5`);
      const data = await res.json();
      this.rankingData = data;
    } catch (e) {}
  }

  async openRankingModal(highlightPlayer = null, rankPos = null, score = null) {
    if (highlightPlayer) {
      this.lastFinishedPlayer = highlightPlayer;
      if (this.rankingRecentAlert) {
        this.rankingRecentAlert.style.display = 'flex';
        this.rankingRecentAlert.innerHTML = `
          <i class="fa-solid fa-trophy" style="color: #f59e0b; font-size: 1.4rem;"></i>
          <div>
            Parabéns, <strong>${this.escapeHtml(highlightPlayer)}</strong>! Você conquistou <strong>${score !== null ? score : this.score} pontos</strong>
            ${rankPos ? ` e está na <strong>${rankPos}ª posição</strong> do Ranking Geral!` : ' e sua pontuação está no Ranking!'}
          </div>
        `;
      }
    } else {
      if (this.rankingRecentAlert) {
        this.rankingRecentAlert.style.display = 'none';
      }
    }

    this.rankingModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    this.rankingListContainer.innerHTML = '<div style="text-align:center; padding: 20px;"><i class="fa-solid fa-spinner fa-spin fa-2x"></i><br>Carregando ranking...</div>';
    
    try {
      const res = await fetch(`${API_BASE}/api/ranking?limit=50`);
      this.rankingData = await res.json();
      if (this.tabSectors.classList.contains('active')) {
        this.renderSectorRanking();
      } else {
        this.renderIndividualRanking();
      }
    } catch (e) {
      this.rankingListContainer.innerHTML = '<div style="text-align:center; color: red;">Não foi possível carregar o ranking.</div>';
    }
  }

  closeRankingModal() {
    this.rankingModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  renderIndividualRanking() {
    if (!this.rankingData || !this.rankingData.ranking || this.rankingData.ranking.length === 0) {
      this.rankingListContainer.innerHTML = '<div style="text-align:center; padding: 30px; color: #64748b;">Nenhuma pontuação registrada ainda. Seja o primeiro a jogar!</div>';
      return;
    }

    const rows = this.rankingData.ranking.map((item, idx) => {
      const pos = idx + 1;
      let badge = `${pos}º`;
      let posClass = '';
      if (pos === 1) { badge = '🥇 1º'; posClass = 'top1'; }
      else if (pos === 2) { badge = '🥈 2º'; posClass = 'top2'; }
      else if (pos === 3) { badge = '🥉 3º'; posClass = 'top3'; }

      let typeIcon = 'fa-hospital-user';
      let tagDetail = item.sector;
      
      const stageEmoji = item.stage === 'portaria' ? '🚪' : item.stage === 'ambulatorio' ? '🩺' : '🛏️';
      
      if (item.participant_type === 'paciente') {
        typeIcon = 'fa-bed-pulse';
        tagDetail = `${stageEmoji} Paciente • ${item.bed || 'Atendimento'}`;
      } else if (item.participant_type === 'acompanhante') {
        typeIcon = 'fa-hands-holding-child';
        tagDetail = `${stageEmoji} Acompanhante • ${item.bed || 'Atendimento'}`;
      } else {
        tagDetail = `${stageEmoji} ${item.sector}`;
      }

      const isCurrentPlayer = this.lastFinishedRecordId
        ? (item.id === this.lastFinishedRecordId)
        : (this.lastFinishedPlayer && item.name === this.lastFinishedPlayer);
      const rowClass = isCurrentPlayer ? 'highlight-recent-player' : '';
      const youBadge = isCurrentPlayer ? '<span class="player-you-badge"><i class="fa-solid fa-star"></i> Você</span>' : '';

      return `
        <tr class="${rowClass}">
          <td class="rank-col-num ${posClass}">${badge}</td>
          <td>
            <div class="rank-player-name">${this.escapeHtml(item.name)}${youBadge}</div>
            <div class="rank-player-sector"><i class="fa-solid ${typeIcon}"></i> ${this.escapeHtml(tagDetail)} • ${item.time_seconds}s</div>
          </td>
          <td>
            <span style="font-weight: 600; color: #059669;">${item.correct_count}/${item.total_count} acertos</span>
          </td>
          <td style="text-align: right;">
            <span class="rank-score-val">${item.score} pts</span>
          </td>
        </tr>
      `;
    }).join('');

    this.rankingListContainer.innerHTML = `
      <table class="ranking-table">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Participante & Setor</th>
            <th>Desempenho</th>
            <th style="text-align: right;">Pontos</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  renderSectorRanking() {
    if (!this.rankingData || !this.rankingData.sectorStats || this.rankingData.sectorStats.length === 0) {
      this.rankingListContainer.innerHTML = '<div style="text-align:center; padding: 30px; color: #64748b;">Sem dados de setores ainda.</div>';
      return;
    }

    const rows = this.rankingData.sectorStats.map((item, idx) => {
      const pos = idx + 1;
      let medal = `${pos}º`;
      if (pos === 1) medal = '🏆 1º';
      else if (pos === 2) medal = '🥈 2º';
      else if (pos === 3) medal = '🥉 3º';

      return `
        <tr>
          <td class="rank-col-num">${medal}</td>
          <td>
            <div class="rank-player-name"><i class="fa-solid fa-sitemap" style="color: var(--primary);"></i> ${this.escapeHtml(item.sector)}</div>
            <div class="rank-player-sector">${item.participants} participante(s)</div>
          </td>
          <td>
            <span style="font-weight: 700; color: var(--primary-deep);">${Math.round(item.avg_score)} pts média</span>
          </td>
          <td style="text-align: right;">
            <span class="rank-score-val">Top: ${item.top_score}</span>
          </td>
        </tr>
      `;
    }).join('');

    this.rankingListContainer.innerHTML = `
      <table class="ranking-table">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Setor</th>
            <th>Média do Setor</th>
            <th style="text-align: right;">Maior Score</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}

// Initialize on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
  window.app = new GameApp();
});
