const huddle = {
  timerInterval: null,

  init: function() {
    const formEl = document.getElementById('registration-form');
    if (!formEl) return;

    const expiresAt = formEl.dataset.expires;
    if (!expiresAt) return;

    const expirationTime = new Date(expiresAt).getTime();
    if (isNaN(expirationTime)) return;

    const now = new Date().getTime();
    if (expirationTime <= now) {
      const timerEl = document.getElementById('timer');
      if (timerEl) timerEl.textContent = '00:00';
      $('#registration-form').hide();
      $('.session-indicator').addClass('closed').html('<span class="indicator-dot"></span> Sessão Fechada (Tempo Expirado)');
      return;
    }

    this.startTimer(expirationTime);
  },

  startTimer: function(expirationTime) {
    const timerEl = document.getElementById('timer');
    if (!timerEl) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const distance = expirationTime - now;

      if (distance <= 0) {
        if (this.timerInterval) clearInterval(this.timerInterval);
        timerEl.textContent = '00:00';
        $('#registration-form').fadeOut(400, function() {
          $('.session-indicator').addClass('closed').html('<span class="indicator-dot"></span> Sessão Fechada (Tempo Expirado)');
        });
        return;
      }

      const hours = Math.floor(distance / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      let timeStr = '';
      if (hours > 0) {
        timeStr = hours + ':' + minutes.toString().padStart(2, '0') + ':' + seconds.toString().padStart(2, '0');
      } else {
        timeStr = minutes.toString().padStart(2, '0') + ':' + seconds.toString().padStart(2, '0');
      }
      timerEl.textContent = timeStr;
    };

    updateTimer();
    this.timerInterval = setInterval(updateTimer, 1000);
  },

  confirmar: function() {
    const btn = $('.btn-confirm');
    btn.prop('disabled', true).html('<i class="fas fa-spinner fa-spin"></i> Processando...');

    $.post('/huddle/confirmar')
      .done(function(data) {
        if (data.success) {
          if (huddle.timerInterval) clearInterval(huddle.timerInterval);
          $('#registration-form').fadeOut(400, function() {
            const agora = new Date();
            const horaStr = data.time || (agora.getHours().toString().padStart(2, '0') + ':' + agora.getMinutes().toString().padStart(2, '0'));
            $('#reg-time').text(horaStr);
            $('#success-message').css('display', 'flex').hide().fadeIn(500);
          });
        } else {
          alert('Erro: ' + (data.error || 'Falha ao registrar.'));
          btn.prop('disabled', false).html('<i class="fas fa-check-circle"></i> Confirmar Presença');
        }
      })
      .fail(function(err) {
        alert('Erro de conexão ou sessão expirada.');
      });
  }
};

function confirmarPresenca() {
  huddle.confirmar();
}

$(document).ready(function() {
  huddle.init();
});
