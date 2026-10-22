// Checklist Login - Active Directory Autocomplete for Auditor 2 (Dupla)

document.addEventListener('DOMContentLoaded', () => {
  const inputDupla = document.getElementById('dupla');
  const dropdown = document.getElementById('adDropdown');
  if (!inputDupla || !dropdown) return;

  const ALL_USERS = window.AD_USERS_PRELOADED || [];
  let selectedIndex = -1;
  let currentResults = [];

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalize(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function highlightText(text, query) {
    if (!query || !text) return escapeHtml(text || '');
    try {
      const cleanQ = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!cleanQ) return escapeHtml(text);
      const regex = new RegExp('(' + cleanQ + ')', 'gi');
      return escapeHtml(text).replace(regex, '<span class="ad-highlight">$1</span>');
    } catch (e) {
      return escapeHtml(text || '');
    }
  }

  function getInitials(name) {
    if (!name) return 'HR';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function filterUsersLocally(query) {
    const q = (query || '').trim();
    if (!q) {
      return ALL_USERS.slice(0, 30);
    }
    const qNorm = normalize(q);
    const qWords = qNorm.split(/\s+/).filter(Boolean);

    return ALL_USERS.filter(u => {
      const nameNorm = normalize(u.name || u.displayName || '');
      const userNorm = normalize(u.username || '');
      const deptNorm = normalize(u.department || '');

      return qWords.every(w => {
        return nameNorm.includes(w) || userNorm.includes(w) || deptNorm.includes(w);
      });
    }).slice(0, 30);
  }

  function renderResults(users, query) {
    currentResults = Array.isArray(users) ? users : [];
    selectedIndex = -1;

    if (!currentResults.length) {
      dropdown.style.display = 'none';
      dropdown.innerHTML = '';
      return;
    }

    let html = '<div class="ad-items-list">';

    currentResults.forEach((u, idx) => {
      const rawName = u.name || u.displayName || u.username || 'Colaborador';
      const initials = getInitials(rawName);
      const nameHtml = highlightText(rawName, query);
      const userHtml = u.username ? highlightText(u.username, query) : '';
      const deptHtml = u.department ? escapeHtml(u.department) : 'HRMJ';

      html +=
        '<div class="ad-item" data-index="' + idx + '" role="button" tabindex="0">' +
          '<div class="ad-avatar">' + initials + '</div>' +
          '<div class="ad-info">' +
            '<div class="ad-name">' + nameHtml + '</div>' +
            '<div class="ad-meta">' +
              (userHtml ? '<span class="ad-user"><i class="fas fa-at" style="font-size:0.65rem;"></i> ' + userHtml + '</span>' : '') +
              '<span class="ad-dept">' + deptHtml + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ad-select-hint"><i class="fas fa-check"></i></div>' +
        '</div>';
    });

    html += '</div>';

    dropdown.innerHTML = html;
    dropdown.style.display = 'block';

    dropdown.querySelectorAll('.ad-item').forEach(item => {
      item.addEventListener('mousedown', function(e) {
        e.preventDefault();
        const idx = parseInt(this.getAttribute('data-index'), 10);
        selectUser(currentResults[idx]);
      });

      item.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const idx = parseInt(this.getAttribute('data-index'), 10);
        selectUser(currentResults[idx]);
      });
    });
  }

  const form = inputDupla.closest('form');
  if (form) {
    form.addEventListener('submit', function(e) {
      const adminInput = form.querySelector('input[name="adminMode"]');
      const isAdminMode = adminInput && (adminInput.value === 'true' || adminInput.value === '1');
      if (!isAdminMode) {
        const duplaVal = (inputDupla.value || '').trim();
        if (!duplaVal || duplaVal.length < 2) {
          e.preventDefault();
          inputDupla.focus();
          inputDupla.style.borderColor = '#e11d48';
          inputDupla.style.boxShadow = '0 0 0 4px rgba(225, 29, 72, 0.25)';

          let hint = document.getElementById('duplaValidationMsg');
          if (!hint) {
            hint = document.createElement('div');
            hint.id = 'duplaValidationMsg';
            hint.className = 'alert';
            hint.style.marginTop = '10px';
            hint.style.marginBottom = '0';
            hint.innerHTML = '<i class="fas fa-circle-exclamation"></i><div>Para iniciar a auditoria, é <strong>obrigatório selecionar ou preencher o nome da Dupla (Auditor 2)</strong>.</div>';
            inputDupla.closest('.form-group').appendChild(hint);
          }
          hint.style.display = 'flex';
          return false;
        }
      }
    });
  }

  function clearValidation() {
    inputDupla.style.borderColor = '';
    inputDupla.style.boxShadow = '';
    const hint = document.getElementById('duplaValidationMsg');
    if (hint) hint.style.display = 'none';
  }

  function selectUser(user) {
    if (!user) return;
    const finalName = user.name || user.displayName || user.username || '';
    inputDupla.value = finalName;
    clearValidation();
    dropdown.style.display = 'none';
    inputDupla.focus();
  }

  function performSearch(query) {
    const localResults = filterUsersLocally(query);
    renderResults(localResults, query);
  }

  inputDupla.addEventListener('input', function() {
    clearValidation();
    performSearch(this.value);
  });

  inputDupla.addEventListener('focus', function() {
    performSearch(this.value);
  });

  inputDupla.addEventListener('click', function() {
    performSearch(this.value);
  });

  const btnToggle = document.getElementById('btnToggleDupla');
  if (btnToggle) {
    btnToggle.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      if (dropdown.style.display === 'block') {
        dropdown.style.display = 'none';
      } else {
        clearValidation();
        performSearch(inputDupla.value);
        inputDupla.focus();
      }
    });
  }

  inputDupla.addEventListener('keydown', function(e) {
    if (dropdown.style.display !== 'block' || !currentResults.length) return;

    const items = dropdown.querySelectorAll('.ad-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIndex = (selectedIndex + 1) % items.length;
      updateActiveItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIndex = (selectedIndex - 1 + items.length) % items.length;
      updateActiveItem(items);
    } else if (e.key === 'Enter') {
      if (selectedIndex >= 0 && selectedIndex < currentResults.length) {
        e.preventDefault();
        selectUser(currentResults[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
    }
  });

  function updateActiveItem(items) {
    items.forEach((it, idx) => {
      if (idx === selectedIndex) {
        it.classList.add('active');
        it.scrollIntoView({ block: 'nearest' });
      } else {
        it.classList.remove('active');
      }
    });
  }

  dropdown.addEventListener('mousedown', function(e) {
    e.stopPropagation();
  });

  document.addEventListener('click', function(e) {
    if (!inputDupla.contains(e.target) && !dropdown.contains(e.target) && (!btnToggle || !btnToggle.contains(e.target))) {
      dropdown.style.display = 'none';
    }
  });
});
