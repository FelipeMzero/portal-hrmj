'use strict';

function showModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function hideModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'none';
    document.body.style.overflow = '';
}

window.addEventListener('click', (e) => {
    if (e.target === document.getElementById('modalImagem')) fecharImagemTreinamento();
    if (e.target === document.getElementById('modalTelefonia')) fecharTelefonia();
    if (e.target === document.getElementById('modalCardapio')) fecharCardapio();
    if (e.target === document.getElementById('modalAniversariantes')) fecharAniversariantes();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        hideModal('modalCardapio');
        hideModal('modalTelefonia');
        hideModal('modalAniversariantes');
        fecharImagemTreinamento();
    }
    if (e.key === 'ArrowLeft') mudarSlide(-1);
    if (e.key === 'ArrowRight') mudarSlide(1);
});

let slideIndex = 0;
const pastaInformativos = '/images/';

function obterImagensFiltradas() {
    const imagens = (typeof imagensDisponiveis !== 'undefined') ? imagensDisponiveis : [];
    if (imagens.length > 1) {
        const filtradas = imagens.filter(img => !img.toLowerCase().includes('no_treinamento'));
        if (filtradas.length > 0) return filtradas;
    }
    return imagens.length > 0 ? imagens : ['no_treinamento.jpg'];
}

function abrirImagemTreinamento() {
    const imagens = obterImagensFiltradas();
    if (!imagens.length) return;
    slideIndex = 0;
    mostrarSlide(slideIndex);
    showModal('modalImagem');
}

function fecharImagemTreinamento() {
    hideModal('modalImagem');
}

function mudarSlide(n) {
    mostrarSlide(slideIndex += n);
}

function mostrarSlide(n) {
    const img = document.getElementById('imgTreinamento');
    const counter = document.getElementById('carouselCounter');
    const btnPrev = document.querySelector('.carousel-prev');
    const btnNext = document.querySelector('.carousel-next');
    const imagens = obterImagensFiltradas();

    if (n >= imagens.length) slideIndex = 0;
    if (n < 0) slideIndex = imagens.length - 1;

    if (img) {
        img.style.opacity = '0';
        setTimeout(() => {
            img.src = pastaInformativos + imagens[slideIndex];
            img.onload = () => { img.style.opacity = '1'; };
        }, 120);
    }

    if (counter) counter.textContent = slideIndex + 1 + ' / ' + imagens.length;

    const visivel = imagens.length > 1 ? 'flex' : 'none';
    if (btnPrev) btnPrev.style.display = visivel;
    if (btnNext) btnNext.style.display = visivel;
}

(function setupSwipe() {
    let startX = 0;
    document.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
    document.addEventListener('touchend', e => {
        const diff = startX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 48) mudarSlide(diff > 0 ? 1 : -1);
    }, { passive: true });
})();

let painelSemanalAberto = false;
let diaSelecionado = 0;

const DIAS_SEMANA = [
    { sigla: 'DOM', nome: 'Domingo' },
    { sigla: 'SEG', nome: 'Segunda' },
    { sigla: 'TER', nome: 'Terça' },
    { sigla: 'QUA', nome: 'Quarta' },
    { sigla: 'QUI', nome: 'Quinta' },
    { sigla: 'SEX', nome: 'Sexta' },
    { sigla: 'SAB', nome: 'Sábado' },
];

function abrirCardapio() {
    const conteudo = document.getElementById('conteudoCardapio');
    if (conteudo) conteudo.innerHTML = formatarCardapio(
        typeof textoBrutoCardapio !== 'undefined' ? textoBrutoCardapio : ''
    );
    painelSemanalAberto = false;
    const painel = document.getElementById('painelSemanal');
    const btn = document.getElementById('btnPrevia');
    if (painel) painel.classList.remove('aberto');
    if (btn) btn.classList.remove('ativo');
    showModal('modalCardapio');
}

function fecharCardapio() {
    hideModal('modalCardapio');
    painelSemanalAberto = false;
}

function togglePreviaSemanal() {
    const painel = document.getElementById('painelSemanal');
    const btn = document.getElementById('btnPrevia');
    if (!painel) return;

    painelSemanalAberto = !painelSemanalAberto;
    painel.classList.toggle('aberto', painelSemanalAberto);
    btn.classList.toggle('ativo', painelSemanalAberto);

    if (painelSemanalAberto) {
        const hoje = new Date().getDate();
        diaSelecionado = hoje;
        renderizarDiasNav();
        renderizarDiaConteudo(diaSelecionado);
    }
}

function renderCardapio() {
    const conteudo = document.getElementById('conteudoCardapio');
    if (conteudo) conteudo.innerHTML = formatarCardapio(
        typeof textoBrutoCardapio !== 'undefined' ? textoBrutoCardapio : ''
    );
}

function renderPreviaSemanal() {
    togglePreviaSemanal();
}

function initCardapio() {
    const btnCardapio = document.getElementById('btnCardapio');
    if (btnCardapio) btnCardapio.addEventListener('click', abrirCardapio);
}

function getDiasDoMes() {
    const data = new Date();
    const ano = data.getFullYear();
    const mes = data.getMonth();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    const dias = [];
    const nomesSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    for (let i = 1; i <= diasNoMes; i++) {
        const d = new Date(ano, mes, i);
        dias.push({
            dia: i,
            sigla: nomesSemana[d.getDay()],
            nome: `Dia ${String(i).padStart(2, '0')}`
        });
    }
    return dias;
}

function renderizarDiasNav() {
    const nav = document.getElementById('diasNav');
    const hoje = new Date().getDate();
    if (!nav) return;

    const dados = (typeof previaSemanal !== 'undefined') ? previaSemanal : {};
    const diasDoMes = getDiasDoMes();

    nav.innerHTML = diasDoMes.map(d => {
        const temConteudo = dados[d.dia] && dados[d.dia].trim() !== '';
        const ehHoje = d.dia === hoje;
        const ativo = d.dia === diaSelecionado ? 'ativo' : '';
        return '<button class="dia-btn ' + ativo + '" onclick="selecionarDia(' + d.dia + ')">' +
            '<span class="dia-sigla">' + d.sigla + '</span>' +
            d.nome +
            '<span class="dia-status">' + (ehHoje ? '\u00B7 hoje' : temConteudo ? '\u00B7 ok' : '') + '</span>' +
            '</button>';
    }).join('');
}

function selecionarDia(idx) {
    diaSelecionado = idx;
    renderizarDiasNav();
    renderizarDiaConteudo(idx);
}

function renderizarDiaConteudo(idx) {
    const container = document.getElementById('diaConteudo');
    if (!container) return;

    const dados = (typeof previaSemanal !== 'undefined') ? previaSemanal : {};
    const texto = dados[idx] ? dados[idx].trim() : '';

    if (!texto) {
        container.innerHTML = '<div class="dia-vazio">' +
            '<i class="fas fa-calendar-xmark"></i>' +
            '<span>Sem card\u00E1pio cadastrado para o Dia ' + String(idx).padStart(2, '0') + '.</span>' +
            '</div>';
        return;
    }

    container.innerHTML = formatarCardapio(texto);
}

function formatarCardapio(texto) {
    if (!texto || texto.trim() === '' || texto.includes('n\u00E3o dispon\u00EDvel') || texto.includes('indispon\u00EDvel')) {
        return '<p style="text-align:center;padding:24px;color:#999;">' + (texto || 'Card\u00E1pio indispon\u00EDvel no momento.') + '</p>';
    }

    const ICONS = {
        almo\u00E7o: 'fa-bowl-food', almoco: 'fa-bowl-food',
        jantar: 'fa-moon', lanche: 'fa-cookie-bite',
        caf\u00E9: 'fa-mug-hot', cafe: 'fa-mug-hot',
        sobremesa: 'fa-ice-cream', sopa: 'fa-fire-burner',
        desjejum: 'fa-sun', ceia: 'fa-star',
    };

    const linhas = texto.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    let html = '';

    for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i];
        const lower = linha.toLowerCase();

        if (lower.includes('almo\u00E7o') || lower.includes('almoco') ||
            lower.includes('jantar') || lower.includes('dia ')) {
            const iconKey = Object.keys(ICONS).find(function (k) { return lower.includes(k); }) || 'utensils';
            const icon = ICONS[iconKey] || 'fa-utensils';
            html += '<div class="cardapio-section-title"><i class="fas ' + icon + '"></i> ' + linha + '</div>';
        } else if (linha.endsWith(':') || ['PRATO PRINCIPAL', 'ACOMPANHAMENTO', 'SOBREMESA', 'PROTE\u00CDNA', 'GUARNI\u00C7\u00C3O'].includes(linha.toUpperCase())) {
            html += '<div class="cardapio-section-title" style="color:var(--vinho,#8a1b3d);font-size:0.78rem;margin-top:10px;">' + linha + '</div>';
        } else if (/^[\u2022\-\*]/.test(linha)) {
            html += '<div class="cardapio-item">' + linha.replace(/^[\u2022\-\*]\s*/, '') + '</div>';
        } else {
            html += '<div class="cardapio-item">' + linha + '</div>';
        }
    }

    return html || '<p style="color:#999;text-align:center;padding:16px;">Sem itens cadastrados.</p>';
}

const NOMES_MESES = [
    'Janeiro', 'Fevereiro', 'Mar\u00E7o', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function abrirAniversariantes() {
    renderizarAniversariantes(
        typeof dadosAniversariantes !== 'undefined' ? dadosAniversariantes : []
    );
    showModal('modalAniversariantes');

    const busca = document.getElementById('buscaAniversariante');
    if (busca) {
        busca.value = '';
        busca.oninput = function (e) {
            const termo = e.target.value.toLowerCase();
            const dados = typeof dadosAniversariantes !== 'undefined' ? dadosAniversariantes : [];
            renderizarAniversariantes(
                dados.filter(function (p) { return p.nome.toLowerCase().includes(termo); })
            );
        };
        setTimeout(function () { busca.focus(); }, 150);
    }
}

function fecharAniversariantes() { hideModal('modalAniversariantes'); }

function renderizarAniversariantes(dados) {
    const container = document.getElementById('listaAniversariantes');
    if (!container) return;

    if (!dados.length) {
        container.innerHTML = '<div class="aniv-empty">' +
            '<i class="fas fa-birthday-cake"></i>' +
            'Nenhum aniversariante cadastrado.' +
            '</div>';
        return;
    }

    const hoje = new Date();
    const hojeM = hoje.getMonth() + 1;
    const hojeD = hoje.getDate();

    let html = '';
    let mesAtual = null;

    for (let i = 0; i < dados.length; i++) {
        const p = dados[i];
        const ehHoje = (p.mes === hojeM && p.dia === hojeD);

        if (p.mes !== mesAtual) {
            mesAtual = p.mes;
            const nomeMes = NOMES_MESES[p.mes - 1] || '';
            const ehMesAtual = p.mes === hojeM;
            html += '<div class="aniv-mes-header">' + nomeMes + (ehMesAtual ? ' \u00B7 m\u00EAs atual' : '') + '</div>';
        }

        const inicial = (p.nome || '?')[0].toUpperCase();
        const dataFormatada = String(p.dia).padStart(2, '0') + '/' + String(p.mes).padStart(2, '0');

        html += '<div class="aniv-row ' + (ehHoje ? 'aniv-hoje' : '') + '">' +
            '<div class="aniv-avatar">' + (ehHoje ? '\uD83C\uDF82' : inicial) + '</div>' +
            '<div class="aniv-info">' +
            '<div class="aniv-nome">' + escapeHtml(p.nome) + '</div>' +
            '<div class="aniv-data"><i class="fas fa-calendar-day" style="opacity:0.5;margin-right:4px;"></i>' + dataFormatada + '</div>' +
            '</div>' +
            (ehHoje ? '<span class="aniv-badge-hoje">\uD83C\uDF89 Hoje!</span>' : '') +
            '</div>';
    }

    container.innerHTML = html;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

const listaRamais = [
    { n: '6601', s: 'DIRETORIA HOSPITALAR' },
    { n: '6602', s: 'ASSESSORIA' },
    { n: '6603', s: 'DEPARTAMENTO PESSOAL / RH' },
    { n: '6604', s: 'POSTO DE ENFERMAGEM UI' },
    { n: '6605', s: 'POSTO DE ENFERMAGEM UTI' },
    { n: '6606', s: 'POSTO DE ENFERMAGEM PRONTO ATENDIMENTO' },
    { n: '6607', s: 'POSTO DE ENFERMAGEM CENTRO CIRURGICO' },
    { n: '6608', s: 'FARM\u00C1CIA SATELITE UTI' },
    { n: '6609', s: 'FARM\u00C1CIA SATELITE UI' },
    { n: '6610', s: 'FARM\u00C1CIA SATELITE CENTRO CIRURGICO' },
    { n: '6611', s: 'FARM\u00C1CIA SATELITE PRONTO ATENDIMENTO' },
    { n: '6612', s: 'SHL' },
    { n: '6613', s: 'LAVANDERIA' },
    { n: '6614', s: 'CME' },
    { n: '6615', s: 'SADT' },
    { n: '6616', s: 'RECEP\u00C7\u00C3O DA UTI / EQUIPE MULTIPROFISSIONAL' },
    { n: '6617', s: 'ALMOXARIFADO' },
    { n: '6618', s: 'LABORAT\u00D3RIO' },
    { n: '6619', s: 'RECEP\u00C7\u00D5ES UI' },
    { n: '6620', s: 'RECEP\u00C7\u00C3O AMBULAT\u00D3RIO' },
    { n: '6621', s: 'RECEP\u00C7\u00D5ES PRONTO ATENDIMENTO' },
    { n: '6622', s: 'SAU/OUVIDORIA' },
    { n: '6623', s: 'SERVI\u00C7O SOCIAL' },
    { n: '6624', s: 'N\u00DACLEO INTERNO DE REGULA\u00C7\u00C3O (NIR)' },
    { n: '6625', s: 'COMUNICA\u00C7\u00C3O' },
    { n: '6626', s: 'CONTRATOS' },
    { n: '6627', s: 'AG\u00CANCIA TRANSFUSIONAL' },
    { n: '6628', s: 'SND (NUTRI\u00C7\u00C3O)' },
    { n: '6629', s: 'TECNOLOGIA DA INFORMA\u00C7\u00C3O (TI)' },
    { n: '6630', s: 'CAF (CENTRAL DE ABASTECIMENTO FARMAC\u00CATICO)' },
    { n: '6631', s: 'PORTARIA' },
    { n: '6632', s: 'SAME' },
    { n: '6633', s: 'GUARITA' },
    { n: '6634', s: 'TRIAGEM AMBULAT\u00D3RIO' },
];

function abrirTelefonia() {
    renderTabelaRamais(listaRamais);
    showModal('modalTelefonia');

    const busca = document.getElementById('buscaRamal');
    if (busca) {
        busca.value = '';
        busca.oninput = function (e) {
            const termo = e.target.value.toUpperCase();
            renderTabelaRamais(listaRamais.filter(function (r) {
                return r.s.includes(termo) || r.n.includes(termo);
            }));
        };
        setTimeout(function () { busca.focus(); }, 150);
    }
}

function fecharTelefonia() { hideModal('modalTelefonia'); }

function renderTabelaRamais(dados) {
    const corpo = document.getElementById('corpoTabela');
    if (!corpo) return;

    if (!dados.length) {
        corpo.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#bbb;padding:20px;">Nenhum resultado encontrado.</td></tr>';
        return;
    }

    corpo.innerHTML = dados.map(function (r) {
        return '<tr>' +
            '<td style="width:90px;font-weight:700;color:var(--vinho,#8a1b3d);font-size:1rem;letter-spacing:0.04em;">' + r.n + '</td>' +
            '<td style="font-weight:500;color:#333;">' + r.s + '</td>' +
            '</tr>';
    }).join('');
}

document.addEventListener('DOMContentLoaded', function () {
    const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -30px 0px' };
    const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('reveal-visible');
            }
        });
    }, observerOptions);

    document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(function (el) {
        observer.observe(el);
    });

    const targetBtns = '.btn-veja, .btn-institute, .nav-pill a, .nav-pill button, .btn-veja-aniv, .btn-games';
    document.querySelectorAll(targetBtns).forEach(function (btn) {
        btn.addEventListener('mousedown', function (e) {
            const rect = this.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'btn-ripple-effect';
            const size = Math.max(rect.width, rect.height);
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
            this.appendChild(ripple);
            setTimeout(function () { ripple.remove(); }, 500);
        });
    });

    let ticking = false;
    document.addEventListener('mousemove', function (e) {
        if (!ticking) {
            window.requestAnimationFrame(function () {
                const moveX = (e.clientX - window.innerWidth / 2) * 0.008;
                const moveY = (e.clientY - window.innerHeight / 2) * 0.008;
                document.body.style.setProperty('--parallax-x', moveX + 'px');
                document.body.style.setProperty('--parallax-y', moveY + 'px');
                ticking = false;
            });
            ticking = true;
        }
    });

    const splash = document.getElementById('ona-splash');
    const banner = document.getElementById('ona-banner');
    if (splash) {
        setTimeout(function () {
            splash.classList.add('hidden');
            if (banner) banner.style.display = 'flex';
        }, 3900);
    }
});
