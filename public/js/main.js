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

function abrirImagemTreinamento(indiceOpcional) {
    const imagens = obterImagensFiltradas();
    if (!imagens.length) return;
    slideIndex = (typeof indiceOpcional === 'number' && indiceOpcional >= 0 && indiceOpcional < imagens.length) ? indiceOpcional : 0;
    renderizarThumbnailsAvisos();
    mostrarSlide(slideIndex);
    showModal('modalImagem');
}

const abrirAvisosModal = abrirImagemTreinamento;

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
    const btnNovaGuia = document.getElementById('btnAvisoNovaGuia');
    const legEl = document.getElementById('avisoModalLegenda');
    const setorEl = document.getElementById('avisoModalSetor');
    const expEl = document.getElementById('avisoModalExpira');
    const imagens = obterImagensFiltradas();

    if (n >= imagens.length) slideIndex = 0;
    if (n < 0) slideIndex = imagens.length - 1;

    const currentFilename = imagens[slideIndex];
    const fullUrl = pastaInformativos + currentFilename;

    if (img) {
        img.style.opacity = '0';
        setTimeout(() => {
            img.src = fullUrl;
            img.onload = () => { img.style.opacity = '1'; };
            img.onerror = () => { img.src = '/images/treinamentos_passados/' + currentFilename; };
        }, 120);
    }

    if (btnNovaGuia) {
        btnNovaGuia.href = fullUrl;
    }

    if (counter) counter.textContent = (slideIndex + 1) + ' / ' + imagens.length;

    // Busca metadados da lista global dadosAvisosAtivos
    const listaDados = (typeof dadosAvisosAtivos !== 'undefined' && Array.isArray(dadosAvisosAtivos)) ? dadosAvisosAtivos : [];
    const avisoMeta = listaDados.find(a => a.filename === currentFilename) || null;

    if (legEl) {
        legEl.textContent = (avisoMeta && (avisoMeta.legenda || avisoMeta.originalName)) || 'Informativo Oficial HRMJ';
    }
    if (setorEl) {
        setorEl.textContent = (avisoMeta && avisoMeta.setor) || 'NEP · Educação Permanente';
    }
    if (expEl) {
        if (avisoMeta && avisoMeta.expires_at) {
            const d = new Date(avisoMeta.expires_at);
            expEl.innerHTML = '<i class="fas fa-clock"></i> Vigência até ' + d.toLocaleDateString('pt-BR');
        } else {
            expEl.innerHTML = '<i class="fas fa-clock"></i> Informativo Vigente';
        }
    }

    // Sincroniza miniaturas ativas
    document.querySelectorAll('.aviso-thumb-strip-item').forEach((thumb, idx) => {
        thumb.classList.toggle('active', idx === slideIndex);
    });

    const visivel = imagens.length > 1 ? 'flex' : 'none';
    if (btnPrev) btnPrev.style.display = visivel;
    if (btnNext) btnNext.style.display = visivel;
}

function renderizarThumbnailsAvisos() {
    const strip = document.getElementById('avisoThumbnailsStrip');
    if (!strip) return;
    const imagens = obterImagensFiltradas();
    if (imagens.length <= 1) {
        strip.style.display = 'none';
        return;
    }
    strip.style.display = 'flex';
    strip.innerHTML = '';
    imagens.forEach((imgName, idx) => {
        const thumb = document.createElement('div');
        thumb.className = 'aviso-thumb-strip-item' + (idx === slideIndex ? ' active' : '');
        thumb.onclick = () => mostrarSlide(idx);
        thumb.title = 'Aviso ' + (idx + 1);
        thumb.innerHTML = `<img src="${pastaInformativos}${imgName}" onerror="this.src='/images/treinamentos_passados/${imgName}'">`;
        strip.appendChild(thumb);
    });
}

(function setupSwipe() {
    let startX = 0;
    document.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
    document.addEventListener('touchend', e => {
        const diff = startX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 48) mudarSlide(diff > 0 ? 1 : -1);
    }, { passive: true });
})();

// ═══════════════════════════════════════════════════════════════
// GESTÃO E EXIBIÇÃO DO CARDÁPIO REMODELADO (HRMJ)
// ═══════════════════════════════════════════════════════════════
let diaCardapioAtivo = new Date().getDate();
let refeicaoCardapioAtiva = (new Date().getHours() >= 14) ? 'jantar' : 'almoco';
let calendarioMensalAberto = false;

const DIAS_SEMANA_NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIAS_SEMANA_SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const NOMES_MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];
const MESES = NOMES_MESES;

/**
 * Normaliza qualquer formato de cardápio para o padrão estruturado
 */
function normalizarCardapio(raw) {
    if (!raw) return { almoco: {}, jantar: {}, observacoes: [] };

    if (typeof raw === 'object' && (raw.almoco || raw.jantar)) {
        return {
            almoco: {
                prato_principal: Array.isArray(raw.almoco?.prato_principal) ? raw.almoco.prato_principal : [],
                acompanhamento: Array.isArray(raw.almoco?.acompanhamento) ? raw.almoco.acompanhamento : [],
                salada: Array.isArray(raw.almoco?.salada) ? raw.almoco.salada : [],
                sobremesa: Array.isArray(raw.almoco?.sobremesa) ? raw.almoco.sobremesa : [],
                suco: Array.isArray(raw.almoco?.suco) ? raw.almoco.suco : []
            },
            jantar: {
                prato_principal: Array.isArray(raw.jantar?.prato_principal) ? raw.jantar.prato_principal : [],
                acompanhamento: Array.isArray(raw.jantar?.acompanhamento) ? raw.jantar.acompanhamento : [],
                salada: Array.isArray(raw.jantar?.salada) ? raw.jantar.salada : [],
                sobremesa: Array.isArray(raw.jantar?.sobremesa) ? raw.jantar.sobremesa : [],
                suco: Array.isArray(raw.jantar?.suco) ? raw.jantar.suco : []
            },
            observacoes: Array.isArray(raw.observacoes) ? raw.observacoes : []
        };
    }

    if (typeof raw === 'string') {
        const text = raw.trim();
        if (!text) return { almoco: {}, jantar: {}, observacoes: [] };

        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        let curRef = 'almoco';
        let curSec = 'prato_principal';
        const res = {
            almoco: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
            jantar: { prato_principal: [], acompanhamento: [], salada: [], sobremesa: [], suco: [] },
            observacoes: []
        };

        for (let line of lines) {
            const clean = line.replace(/^[^a-zA-Z0-9áéíóúÁÉÍÓÚâêîôûÂÊÎÔÛãõÃÕçÇ#]+\s*/, '').trim();
            if (!clean) continue;
            const lower = clean.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

            if (/^almoco:?$/i.test(lower)) { curRef = 'almoco'; curSec = 'prato_principal'; continue; }
            if (/^jantar:?$/i.test(lower)) { curRef = 'jantar'; curSec = 'prato_principal'; continue; }
            if (/^(observacoes|observacao|avisos?|regras?|horarios?):?$/i.test(lower)) { curRef = 'observacoes'; continue; }

            if (curRef === 'observacoes') {
                res.observacoes.push(clean);
                continue;
            }

            if (/^(prato principal|proteina|carnes?):?$/i.test(lower)) { curSec = 'prato_principal'; continue; }
            if (/^(acompanhamento|acompanhamentos|guarnicao|guarnicoes):?$/i.test(lower)) { curSec = 'acompanhamento'; continue; }
            if (/^(salada|saladas):?$/i.test(lower)) { curSec = 'salada'; continue; }
            if (/^(sobremesa|sobremesas):?$/i.test(lower)) { curSec = 'sobremesa'; continue; }
            if (/^(suco|sucos|bebida|bebidas):?$/i.test(lower)) { curSec = 'suco'; continue; }

            if (lower.startsWith('salada')) {
                res[curRef].salada.push(clean);
            } else if (lower.startsWith('suco')) {
                res[curRef].suco.push(clean.replace(/^suco:?\s*-?\s*/i, ''));
            } else if (lower.startsWith('sobremesa')) {
                res[curRef].sobremesa.push(clean.replace(/^sobremesa:?\s*-?\s*/i, ''));
            } else {
                res[curRef][curSec].push(clean);
            }
        }
        return res;
    }

    return { almoco: {}, jantar: {}, observacoes: [] };
}

/**
 * Retorna os dados do cardápio de um dia específico
 */
function obterDadosCardapioDia(dia) {
    const dados = (typeof previaSemanal !== 'undefined' && previaSemanal) ? previaSemanal : {};
    const hojeNum = new Date().getDate();

    if (dados[String(dia)]) {
        return normalizarCardapio(dados[String(dia)]);
    }

    if (dia === hojeNum) {
        if (typeof cardapioHojeParsed !== 'undefined' && cardapioHojeParsed) {
            return normalizarCardapio(cardapioHojeParsed);
        }
        if (typeof textoBrutoCardapio !== 'undefined' && textoBrutoCardapio) {
            return normalizarCardapio(textoBrutoCardapio);
        }
    }

    return normalizarCardapio(null);
}

/**
 * Abre o Modal Moderno do Cardápio
 */
function abrirCardapio(diaOpcional) {
    const hoje = new Date().getDate();
    diaCardapioAtivo = diaOpcional !== undefined ? Number(diaOpcional) : hoje;
    refeicaoCardapioAtiva = (new Date().getHours() >= 14) ? 'jantar' : 'almoco';
    calendarioMensalAberto = false;

    const calPanel = document.getElementById('modalCalMensalPanel');
    const btnToggle = document.getElementById('btnToggleMesModal');
    if (calPanel) calPanel.classList.remove('aberto');
    if (btnToggle) btnToggle.classList.remove('active');

    renderizarSemanaNav();
    renderizarCalendarioMensalModal();
    renderizarConteudoModalCardapio();

    showModal('modalCardapio');
}

/**
 * Fecha o Modal do Cardápio
 */
function fecharCardapio() {
    hideModal('modalCardapio');
    calendarioMensalAberto = false;
}

/**
 * Alterna a exibição do calendário mensal completo no topo do modal
 */
function toggleCalendarioMensalModal() {
    calendarioMensalAberto = !calendarioMensalAberto;
    const calPanel = document.getElementById('modalCalMensalPanel');
    const btnToggle = document.getElementById('btnToggleMesModal');
    if (calPanel) calPanel.classList.toggle('aberto', calendarioMensalAberto);
    if (btnToggle) btnToggle.classList.toggle('active', calendarioMensalAberto);
}

/**
 * Seleciona um dia para visualização no modal
 */
function selecionarDiaCardapio(dia) {
    diaCardapioAtivo = Number(dia);
    renderizarSemanaNav();
    renderizarCalendarioMensalModal();
    renderizarConteudoModalCardapio();
}

/**
 * Alterna entre Almoço e Jantar no modal
 */
function trocarRefeicaoModal(refeicao) {
    refeicaoCardapioAtiva = refeicao;
    const btnAlmoco = document.getElementById('btnTabAlmoco');
    const btnJantar = document.getElementById('btnTabJantar');

    if (btnAlmoco) btnAlmoco.classList.toggle('active', refeicao === 'almoco');
    if (btnJantar) btnJantar.classList.toggle('active', refeicao === 'jantar');

    renderizarConteudoModalCardapio();
}

/**
 * Renderiza a barra horizontal de dias da semana
 */
function renderizarSemanaNav() {
    const nav = document.getElementById('modalSemanaNav');
    if (!nav) return;

    const hoje = new Date();
    const hojeDia = hoje.getDate();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const totalDiasNoMes = new Date(ano, mes + 1, 0).getDate();

    // Determina a janela de 7 dias ao redor do dia ativo (ou semana corrente)
    let inicio = Math.max(1, diaCardapioAtivo - 3);
    let fim = Math.min(totalDiasNoMes, inicio + 6);
    if (fim - inicio < 6 && totalDiasNoMes >= 7) {
        inicio = Math.max(1, fim - 6);
    }

    const html = [];
    for (let d = inicio; d <= fim; d++) {
        const dataObj = new Date(ano, mes, d);
        const sigla = DIAS_SEMANA_SIGLAS[dataObj.getDay()];
        const isHoje = d === hojeDia;
        const isActive = d === diaCardapioAtivo;

        const dadosDia = obterDadosCardapioDia(d);
        const temCardapio = (dadosDia.almoco?.prato_principal?.length || dadosDia.jantar?.prato_principal?.length);

        html.push(`
            <button type="button" class="dia-pill-btn ${isActive ? 'active' : ''}" onclick="selecionarDiaCardapio(${d})" title="${d} de ${MESES[mes]}">
                ${isHoje ? '<span class="dia-badge-hoje">HOJE</span>' : ''}
                <span class="dia-sigla">${sigla}</span>
                <span class="dia-num">${String(d).padStart(2, '0')}</span>
                ${temCardapio ? '<span class="dia-ok-dot" title="Cardápio disponível"></span>' : ''}
            </button>
        `);
    }

    nav.innerHTML = html.join('');
}

/**
 * Renderiza a grade mensal de 1 a 31 no painel colapsável
 */
function renderizarCalendarioMensalModal() {
    const grid = document.getElementById('modalCalGrid');
    if (!grid) return;

    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();

    let html = '';
    for (let i = 0; i < primeiroDiaSemana; i++) {
        html += '<div style="visibility:hidden;"></div>';
    }

    for (let dia = 1; dia <= diasNoMes; dia++) {
        const dadosDia = obterDadosCardapioDia(dia);
        const temCardapio = (dadosDia.almoco?.prato_principal?.length || dadosDia.jantar?.prato_principal?.length);
        const isActive = dia === diaCardapioAtivo;

        html += `
            <div class="modal-cal-cell ${isActive ? 'active' : ''}" onclick="selecionarDiaCardapio(${dia}); toggleCalendarioMensalModal();" title="Dia ${dia}">
                <span>${dia}</span>
                ${temCardapio ? '<span class="dot-cadastrado"></span>' : ''}
            </div>
        `;
    }

    grid.innerHTML = html;
}

/**
 * Renderiza os cards de alimentos do dia e refeição selecionados
 */
function renderizarConteudoModalCardapio() {
    const dados = obterDadosCardapioDia(diaCardapioAtivo);
    const refData = dados[refeicaoCardapioAtiva] || {};

    const pratos = refData.prato_principal || [];
    const acomp = refData.acompanhamento || [];
    const saladas = refData.salada || [];
    const sobremesas = [...(refData.sobremesa || []), ...(refData.suco || [])];

    const alertVazio = document.getElementById('modalCardapioVazioAlert');
    const cardsGrid = document.getElementById('modalCardapioCardsGrid');

    const temItens = pratos.length > 0 || acomp.length > 0;

    if (!temItens) {
        if (alertVazio) alertVazio.style.display = 'block';
        if (cardsGrid) cardsGrid.style.display = 'none';
    } else {
        if (alertVazio) alertVazio.style.display = 'none';
        if (cardsGrid) cardsGrid.style.display = 'grid';

        // Preenche cada caixa
        renderizarCaixaItens('modalBoxPratoPrincipal', pratos, 'Nenhum prato principal informado');
        renderizarCaixaItens('modalBoxAcompanhamento', acomp, 'Arroz e Feijão tradicional');
        renderizarCaixaItens('modalBoxSalada', saladas, 'Salada mista da estação');
        renderizarCaixaItens('modalBoxSobremesa', sobremesas, 'Fruta da época e suco');
    }

    // Observações
    const obsEl = document.getElementById('modalBoxObservacoes');
    if (obsEl) {
        const obsList = dados.observacoes || [];
        if (obsList.length) {
            obsEl.textContent = obsList.join(' · ');
        } else {
            obsEl.textContent = 'Assinar a lista de refeição antes de se servir. Almoço das 12h00 às 14h00 | Jantar das 19h00 às 20h30.';
        }
    }
}

function renderizarCaixaItens(containerId, items, placeholder) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!items || !items.length) {
        container.innerHTML = `<span style="color:#94a3b8; font-size:0.8rem; font-style:italic;">${placeholder}</span>`;
        return;
    }

    container.innerHTML = items.map(item => `
        <div class="cat-item-pill">${item}</div>
    `).join('');
}

// NOMES_MESES e MESES definidos no topo para suporte global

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
