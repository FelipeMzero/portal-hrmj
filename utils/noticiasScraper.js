const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const dbAdapter = require('./dbAdapter');
const prisma = require('./prisma');

const NOTICIAS_FILE = path.join(__dirname, '..', 'data', 'noticias_hrmj.json');
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'noticias');
const SYNC_INTERVAL_MS = 10 * 60 * 1000; // 10 minutos (busca nova a cada 10 min)

let isSyncing = false;
let syncTimer = null;
let memoryCache = null;

// Garante que o diretório de imagens de notícias exista
if (!fs.existsSync(IMAGES_DIR)) {
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8217;/g, '’')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&#8230;/g, '…')
    .replace(/&#038;/g, '&')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec));
}

function stripTags(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function normalizeImageUrl(url) {
  if (!url) return '';
  let clean = String(url).trim();
  if (clean.includes('placeholder.png')) return '';
  if (clean.startsWith('http://www.saude.pa.gov.br')) {
    clean = clean.replace('http://', 'https://');
  }
  return clean;
}

function sanitizeArticleHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/http:\/\/www\.saude\.pa\.gov\.br/g, 'https://www.saude.pa.gov.br')
    .replace(/<img([^>]*?)src="[^"]*placeholder\.png"([^>]*?)data-src="([^"]+)"/gi, '<img$1src="$3"$2')
    .replace(/style="width:\s*\d+px"/gi, 'style="max-width:100%;height:auto;"')
    .replace(/<script[\s\S]*?<\/script>/gi, '');
}

function formatDateBr(isoOrBr) {
  if (!isoOrBr) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(isoOrBr).trim())) return String(isoOrBr).trim();
  const d = new Date(isoOrBr);
  if (isNaN(d.getTime())) return String(isoOrBr);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function parseDateToIso(str) {
  if (!str) return new Date().toISOString();
  const s = String(str).trim();
  // Se for ISO
  if (!isNaN(Date.parse(s)) && (s.includes('-') || s.includes('T'))) {
    return new Date(s).toISOString();
  }
  // Se formato DD/MM/YYYY ou DD/MM/YYYY HH:mm
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2})[h:](\d{2}))?/i);
  if (m) {
    const hh = m[4] ? String(m[4]).padStart(2, '0') : '12';
    const mm = m[5] ? String(m[5]).padStart(2, '0') : '00';
    return `${m[3]}-${m[2]}-${m[1]}T${hh}:${mm}:00.000Z`;
  }
  // Se "Hoje 11h24"
  if (/^Hoje/i.test(s)) {
    const timeMatch = s.match(/(\d{1,2})h(\d{2})/i);
    const now = new Date();
    if (timeMatch) {
      now.setHours(parseInt(timeMatch[1], 10), parseInt(timeMatch[2], 10), 0, 0);
    }
    return now.toISOString();
  }
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────
// CHAVE DE DESDUPLICAÇÃO DE NOTÍCIAS REPETIDAS
// Identifica se a notícia já existe na SESPA ou na Agência Pará
// ─────────────────────────────────────────────────────────────
function normalizeTitleKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSlug(url) {
  try {
    const p = new URL(url).pathname.replace(/\/+$/, '').split('/').pop();
    return p.replace(/^\d+-/, '').replace(/-\d+$/, '').trim().toLowerCase();
  } catch {
    return '';
  }
}

function getDedupeKey(item) {
  if (!item) return '';
  const normTitle = normalizeTitleKey(item.titulo);
  if (normTitle && normTitle.length > 8) {
    return normTitle;
  }
  const slug = extractSlug(item.url);
  if (slug && slug.length > 8) {
    return slug;
  }
  return item.url || '';
}

// Filtra para garantir pertinência ao Hospital Regional Menino Jesus (HRMJ)
function matchesHrmj(text) {
  if (!text) return false;
  return /(hrmj|menino\s+jesus|hospital\s+regional\s+(de\s+)?oriximin[aá]|oriximin[aá])/i.test(text);
}

async function fetchWithTimeout(url, timeoutMs = 12000, options = {}) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8',
        ...(options.headers || {})
      },
      ...options
    });
    return res;
  } finally {
    clearTimeout(t);
  }
}

// ─────────────────────────────────────────────────────────────
// DOWNLOAD E ARMAZENAMENTO LOCAL DE FOTOS NO SERVIDOR
// Melhora velocidade e tempo de visualização
// ─────────────────────────────────────────────────────────────
async function downloadAndSaveImage(imageUrl, idOrSlug) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const cleanUrl = normalizeImageUrl(imageUrl);
  if (!cleanUrl) return null;

  // Se já for local no portal
  if (cleanUrl.startsWith('/images/')) {
    return cleanUrl;
  }

  try {
    const parsed = new URL(cleanUrl);
    let ext = path.extname(parsed.pathname).toLowerCase();
    if (!ext || !/\.(jpg|jpeg|png|webp|gif|avif)$/i.test(ext)) {
      ext = '.jpg';
    }

    const hash = crypto.createHash('md5').update(cleanUrl).digest('hex').slice(0, 10);
    const safePrefix = String(idOrSlug || 'noticia').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
    const fileName = `${safePrefix}_${hash}${ext}`;
    const localFilePath = path.join(IMAGES_DIR, fileName);
    const publicPath = `/images/noticias/${fileName}`;

    // Se arquivo já existe no disco e possui tamanho válido (> 100 bytes), reaproveita!
    if (fs.existsSync(localFilePath)) {
      const stats = fs.statSync(localFilePath);
      if (stats.size > 100) {
        return publicPath;
      }
    }

    // Baixa do servidor remoto
    const res = await fetchWithTimeout(cleanUrl, 12000, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Portal HRMJ Image Downloader',
        'Referer': parsed.origin
      }
    });

    if (!res.ok) {
      console.warn(`[NoticiasScraper] Falha ao baixar imagem (${res.status}): ${cleanUrl}`);
      return cleanUrl; // Fallback para URL original se falhar
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length < 50) {
      return cleanUrl;
    }

    fs.writeFileSync(localFilePath, buffer);
    console.log(`[NoticiasScraper] Imagem baixada localmente: ${publicPath} (${(buffer.length / 1024).toFixed(1)} KB)`);
    return publicPath;
  } catch (err) {
    console.warn(`[NoticiasScraper] Aviso no download da imagem (${cleanUrl}):`, err.message);
    return cleanUrl; // Fallback
  }
}

// ─────────────────────────────────────────────────────────────
// FONTE 1: SESPA (Secretaria de Saúde Pública do Pará)
// ─────────────────────────────────────────────────────────────
async function scrapeSespaWpApi(searchQuery = 'hrmj') {
  const url = `https://www.saude.pa.gov.br/wp-json/wp/v2/posts?search=${encodeURIComponent(searchQuery)}&per_page=30&_embed`;
  try {
    const res = await fetchWithTimeout(url, 12000);
    if (!res.ok) return [];
    const posts = await res.json();
    if (!Array.isArray(posts)) return [];

    return posts.map(p => {
      const titulo = decodeHtmlEntities(p.title?.rendered || '');
      const rawExcerpt = stripTags(p.excerpt?.rendered || '');
      const rawContent = sanitizeArticleHtml(p.content?.rendered || '');
      const plainContent = stripTags(rawContent);
      const resumo = rawExcerpt || (plainContent.slice(0, 240) + (plainContent.length > 240 ? '…' : ''));

      let imagem = normalizeImageUrl(p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '');
      if (!imagem) {
        const firstImgMatch = rawContent.match(/<img[^>]+src="([^"]+)"/i);
        if (firstImgMatch) imagem = normalizeImageUrl(firstImgMatch[1]);
      }

      const authorName = p._embedded?.author?.[0]?.name || 'ASCOM / SESPA';

      return {
        id: `sespa-${p.id}`,
        titulo,
        resumo,
        imagem,
        imagem_original: imagem,
        data_publicacao: formatDateBr(p.date),
        iso_date: p.date ? new Date(p.date).toISOString() : new Date().toISOString(),
        autor: authorName,
        url: p.link,
        conteudo_html: rawContent,
        fonte: 'SESPA'
      };
    });
  } catch (e) {
    console.warn(`[NoticiasScraper] Aviso ao consultar WP API SESPA (${searchQuery}):`, e.message);
    return [];
  }
}

async function scrapeSespaHtml(pageUrl) {
  try {
    const res = await fetchWithTimeout(pageUrl, 10000);
    if (!res.ok) return [];
    const html = await res.text();

    const articles = [];
    const articleRegex = /<article[\s\S]*?id="post-(\d+)"[\s\S]*?<\/article>/gi;
    let match;

    while ((match = articleRegex.exec(html)) !== null) {
      const block = match[0];
      const postId = match[1];

      const linkMatch = block.match(/<h2 class="entry-title"><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ||
                        block.match(/<a class="entry-title-link" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ||
                        block.match(/<a href="([^"]+)" rel="bookmark">([\s\S]*?)<\/a>/i);
      if (!linkMatch) continue;

      const url = linkMatch[1];
      const titulo = decodeHtmlEntities(stripTags(linkMatch[2]));

      const imgMatch = block.match(/<img[^>]+src="([^"]+)"/i);
      let imagem = imgMatch ? normalizeImageUrl(imgMatch[1]) : '';
      if (imagem.includes('placeholder.png')) {
        const dataSrcMatch = block.match(/data-src="([^"]+)"/i);
        if (dataSrcMatch) imagem = normalizeImageUrl(dataSrcMatch[1]);
      }

      const excerptMatch = block.match(/<div class="entry-summary">([\s\S]*?)<\/div>/i) ||
                           block.match(/<div class="entry-content">([\s\S]*?)<\/div>/i);
      const resumo = excerptMatch ? stripTags(excerptMatch[1]).slice(0, 240) : '';

      const dateMatch = block.match(/<time class="entry-date[^"]*" datetime="([^"]+)"/i) ||
                        block.match(/<time[^>]+datetime="([^"]+)"/i) ||
                        block.match(/(\d{2}\/\d{2}\/\d{4})/);
      const rawDate = dateMatch ? (dateMatch[1] || dateMatch[0]) : '';
      const data_publicacao = formatDateBr(rawDate);
      const iso_date = parseDateToIso(rawDate);

      articles.push({
        id: `sespa-${postId}`,
        titulo,
        resumo,
        imagem,
        imagem_original: imagem,
        data_publicacao,
        iso_date,
        autor: 'ASCOM / SESPA',
        url,
        conteudo_html: '',
        fonte: 'SESPA'
      });
    }

    return articles;
  } catch (err) {
    console.warn(`[NoticiasScraper] Aviso ao ler página HTML SESPA (${pageUrl}):`, err.message);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────
// FONTE 2: AGÊNCIA PARÁ (https://agenciapara.com.br/)
// ─────────────────────────────────────────────────────────────
async function scrapeAgenciaParaSearch(searchQuery = 'hrmj') {
  const searchUrl = `https://agenciapara.com.br/pesquisa?q=${encodeURIComponent(searchQuery)}`;
  try {
    const res = await fetchWithTimeout(searchUrl, 12000);
    if (!res.ok) return [];
    const html = await res.text();

    const items = [];
    const cardRegex = /<a\s+href="(\/noticia\/(\d+)\/[^"]+)"\s+title="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;

    while ((match = cardRegex.exec(html)) !== null) {
      const pathSuffix = match[1];
      const noticiaId = match[2];
      const titleAttr = decodeHtmlEntities(match[3]);
      const cardBody = match[4];

      const fullUrl = `https://agenciapara.com.br${pathSuffix}`;

      // Extrai imagem do card
      const imgMatch = cardBody.match(/<img[^>]+src="([^"]+)"/i);
      let img = '';
      if (imgMatch) {
        img = imgMatch[1].startsWith('http') ? imgMatch[1] : `https://agenciapara.com.br${imgMatch[1]}`;
      }

      // Extrai data
      const dateMatch = cardBody.match(/<p class="text-secondary x-small mb-0">([^<]+)<\/p>/i);
      const rawDate = dateMatch ? dateMatch[1].trim() : '';
      const data_publicacao = formatDateBr(rawDate);
      const iso_date = parseDateToIso(rawDate);

      items.push({
        id: `agenciapara-${noticiaId}`,
        titulo: titleAttr,
        resumo: '',
        imagem: img,
        imagem_original: img,
        data_publicacao,
        iso_date,
        autor: 'Agência Pará',
        url: fullUrl,
        conteudo_html: '',
        fonte: 'Agência Pará'
      });
    }

    return items;
  } catch (err) {
    console.warn(`[NoticiasScraper] Aviso ao consultar Agência Pará (${searchQuery}):`, err.message);
    return [];
  }
}

async function scrapeAgenciaParaDetail(url) {
  try {
    const res = await fetchWithTimeout(url, 10000);
    if (!res.ok) return null;
    const html = await res.text();

    const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i);
    const imgMatch = html.match(/<meta property="og:image" content="([^"]+)"/i);
    const authorMatch = html.match(/<p>Texto:\s*([^<]+)<\/p>/i) || html.match(/Texto:\s*([^\n<]+)/i);
    const contentMatch = html.match(/<div class="txt_noticia">([\s\S]*?)<\/div>\s*<\/div>/i) ||
                         html.match(/<div class="txt_noticia">([\s\S]*?)<\/div>/i);

    let contentHtml = '';
    if (contentMatch) {
      contentHtml = contentMatch[1]
        .replace(/src="\/midias\//gi, 'src="https://agenciapara.com.br/midias/')
        .replace(/href="\/midias\//gi, 'href="https://agenciapara.com.br/midias/')
        .trim();
    }

    let imagem = '';
    if (imgMatch) {
      imagem = imgMatch[1].startsWith('http') ? imgMatch[1] : `https://agenciapara.com.br${imgMatch[1]}`;
    }

    let resumo = '';
    if (descMatch) {
      resumo = stripTags(descMatch[1]).trim();
    } else if (contentHtml) {
      resumo = stripTags(contentHtml).slice(0, 240) + '…';
    }

    const autor = authorMatch ? stripTags(authorMatch[1]).trim() : 'Agência Pará';

    return {
      conteudo_html: contentHtml,
      resumo,
      imagem,
      autor
    };
  } catch (err) {
    console.warn(`[NoticiasScraper] Aviso ao detalhar notícia da Agência Pará (${url}):`, err.message);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// FONTE 3: INSTITUTO SOCIAL MAIS SAÚDE / INSTAGRAM
// (https://www.instagram.com/institutosocialmaissaude/ e portal oficial)
// ─────────────────────────────────────────────────────────────
async function scrapeInstitutoMaisSaudeWpApi(query = 'hrmj') {
  const url = `https://www.institutomaissaude.org.br/wp-json/wp/v2/posts?search=${encodeURIComponent(query)}&per_page=15&_embed`;
  try {
    const res = await fetchWithTimeout(url, 12000);
    if (!res.ok) return [];
    const posts = await res.json();
    if (!Array.isArray(posts)) return [];

    return posts.map(p => {
      const titulo = decodeHtmlEntities(p.title?.rendered || '');
      const rawExcerpt = stripTags(p.excerpt?.rendered || '');
      const rawContent = sanitizeArticleHtml(p.content?.rendered || '');
      const plainContent = stripTags(rawContent);
      const resumo = rawExcerpt || (plainContent.slice(0, 240) + (plainContent.length > 240 ? '…' : ''));

      let imagem = normalizeImageUrl(p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '');
      if (!imagem) {
        const firstImgMatch = rawContent.match(/<img[^>]+src="([^"]+)"/i);
        if (firstImgMatch) imagem = normalizeImageUrl(firstImgMatch[1]);
      }

      return {
        id: `maissaude-${p.id}`,
        titulo,
        resumo,
        imagem,
        imagem_original: imagem,
        data_publicacao: formatDateBr(p.date),
        iso_date: p.date ? new Date(p.date).toISOString() : new Date().toISOString(),
        autor: 'Instituto Social Mais Saúde',
        url: p.link,
        conteudo_html: rawContent,
        fonte: 'Instituto Mais Saúde'
      };
    });
  } catch (e) {
    console.warn(`[NoticiasScraper] Aviso ao consultar Instituto Mais Saúde (${query}):`, e.message);
    return [];
  }
}

// Tenta verificar publicações recentes no perfil público do Instagram
async function scrapeInstagramMaisSaude() {
  const profileUrl = 'https://www.instagram.com/institutosocialmaissaude/';
  try {
    const res = await fetchWithTimeout(profileUrl, 8000, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) return [];
    const html = await res.text();

    const items = [];
    const postMatches = html.match(/\/p\/[A-Za-z0-9_-]+/g);
    if (postMatches && postMatches.length > 0) {
      const uniquePosts = Array.from(new Set(postMatches)).slice(0, 5);
      for (const p of uniquePosts) {
        items.push({
          id: `ig-${p.replace('/p/', '')}`,
          titulo: 'Atualização Oficial @institutosocialmaissaude (Instagram)',
          resumo: 'Acompanhe as ações e atualizações do Instituto Social Mais Saúde no Hospital Regional Menino Jesus.',
          imagem: '/images/logo_maissaude_new.png',
          imagem_original: '',
          data_publicacao: formatDateBr(new Date()),
          iso_date: new Date().toISOString(),
          autor: 'Instituto Social Mais Saúde',
          url: `https://www.instagram.com${p}/`,
          conteudo_html: `<p>Acesse a postagem oficial no Instagram: <a href="https://www.instagram.com${p}/" target="_blank" rel="noopener noreferrer">https://www.instagram.com${p}/</a></p>`,
          fonte: 'Instagram Mais Saúde'
        });
      }
    }
    return items;
  } catch (e) {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────
// SINCRONIZAÇÃO COMPLETA COM PRISMA E CACHE LOCAL
// Ciclo de 10 minutos · Ignora já armazenados e duplicatas entre fontes
// ─────────────────────────────────────────────────────────────
async function syncNoticias(force = false) {
  if (isSyncing) return getNoticiasData();
  const current = getNoticiasData();
  const now = Date.now();

  if (!force && current.noticias && current.noticias.length > 0 && current.lastSyncMs && (now - current.lastSyncMs < SYNC_INTERVAL_MS)) {
    return current;
  }

  isSyncing = true;
  try {
    console.log('[NoticiasScraper] Iniciando busca a cada 10 min (SESPA, Agência Pará e Instituto Mais Saúde / Instagram)...');

    // 1. Carrega notícias já gravadas no Prisma para ignorar reprocessamento redundante
    let dbNoticias = [];
    try {
      dbNoticias = await prisma.noticia.findMany({
        orderBy: { isoDate: 'desc' }
      });
    } catch (e) {
      console.warn('[NoticiasScraper] Alerta ao consultar Prisma:', e.message);
    }

    // Mapeia registros existentes tanto por URL quanto por Chave de Desduplicação (Título normalizado / Slug)
    const existingByUrl = new Map();
    const existingByDedupeKey = new Map();
    const duplicateIdsInDb = [];

    for (const row of dbNoticias) {
      existingByUrl.set(row.url, row);

      const dKey = getDedupeKey(row);
      if (dKey) {
        if (!existingByDedupeKey.has(dKey)) {
          existingByDedupeKey.set(dKey, row);
        } else {
          // Já existe um registro com este mesmo título no banco: marca ID excedente para exclusão
          duplicateIdsInDb.push(row.id);
        }
      }
    }

    // Se houver registros duplicados no banco (ex: matéria repetida da SESPA e Agência Pará), remove os excedentes
    if (duplicateIdsInDb.length > 0) {
      console.log(`[NoticiasScraper] Limpando ${duplicateIdsInDb.length} notícias duplicadas existentes no Prisma...`);
      try {
        await prisma.noticia.deleteMany({
          where: { id: { in: duplicateIdsInDb } }
        });
        dbNoticias = dbNoticias.filter(r => !duplicateIdsInDb.includes(r.id));
      } catch (err) {
        console.warn('[NoticiasScraper] Alerta ao limpar duplicatas do banco:', err.message);
      }
    }

    // 2. Coleta paralela de todas as fontes oficiais solicitadas
    const [
      sespaApiHrmj,
      sespaApiMenino,
      sespaHtmlHrmj,
      sespaHtmlMenino,
      agenciaHrmj,
      agenciaMenino,
      maisSaudeHrmj,
      maisSaudeMenino,
      igPosts
    ] = await Promise.all([
      scrapeSespaWpApi('hrmj'),
      scrapeSespaWpApi('Hospital Regional Menino Jesus'),
      scrapeSespaHtml('https://www.saude.pa.gov.br/?s=hrmj'),
      scrapeSespaHtml('https://www.saude.pa.gov.br/?s=Hospital+Regional+Menino+Jesus'),
      scrapeAgenciaParaSearch('hrmj'),
      scrapeAgenciaParaSearch('Hospital Regional Menino Jesus'),
      scrapeInstitutoMaisSaudeWpApi('hrmj'),
      scrapeInstitutoMaisSaudeWpApi('Hospital Regional Menino Jesus'),
      scrapeInstagramMaisSaude()
    ]);

    const rawCandidates = [
      ...sespaApiHrmj,
      ...sespaApiMenino,
      ...sespaHtmlHrmj,
      ...sespaHtmlMenino,
      ...agenciaHrmj,
      ...agenciaMenino,
      ...maisSaudeHrmj,
      ...maisSaudeMenino,
      ...igPosts
    ];

    // ─────────────────────────────────────────────────────────
    // DESDUPLICAÇÃO ENTRE FONTES (SESPA vs AGÊNCIA PARÁ vs INSTAGRAM)
    // Se a mesma matéria já apareceu em uma fonte, IGNORAR na outra!
    // ─────────────────────────────────────────────────────────
    const mergedMap = new Map();

    for (const item of rawCandidates) {
      if (!item || !item.url || !item.titulo) continue;

      // Validação de palavra-chave para pertinência ao HRMJ
      const searchable = `${item.titulo} ${item.resumo} ${item.conteudo_html || ''}`;
      if (!matchesHrmj(searchable)) {
        if (!/(hrmj|menino|oriximin)/i.test(item.url)) {
          continue;
        }
      }

      const dedupeKey = getDedupeKey(item);
      const existing = mergedMap.get(dedupeKey);

      if (!existing) {
        mergedMap.set(dedupeKey, { ...item, dedupeKey });
      } else {
        // Notícia repetida já encontrada na outra fonte (SESPA ou Agência Pará)!
        // Ignora duplicata e unifica informações complementares:
        if (!existing.imagem && item.imagem) existing.imagem = item.imagem;
        if ((!existing.resumo || existing.resumo.length < 40) && item.resumo) existing.resumo = item.resumo;
        if (!existing.conteudo_html && item.conteudo_html) existing.conteudo_html = item.conteudo_html;

        // Se encontrada em ambas as fontes estaduais (SESPA e Agência Pará), reflete no badge de fonte
        if (existing.fonte && item.fonte && existing.fonte !== item.fonte) {
          if (!existing.fonte.includes(item.fonte)) {
            existing.fonte = `${existing.fonte} · ${item.fonte}`;
          }
        }
      }
    }

    const candidateList = Array.from(mergedMap.values());
    console.log(`[NoticiasScraper] Candidatos únicos após desduplicação entre fontes: ${candidateList.length}. Verificando Prisma...`);

    // 3. Processamento e Persistência no Prisma
    const finalItems = [];

    for (const item of candidateList) {
      // Verifica se a matéria (por URL ou por Título normalizado) já está salva no Prisma
      const stored = existingByUrl.get(item.url) || existingByDedupeKey.get(item.dedupeKey);

      // Se já está no Prisma com imagem local pronta no disco: IGNORAR reprocessamento
      if (stored && stored.imagemLocal && fs.existsSync(path.join(__dirname, '..', 'public', stored.imagemLocal))) {
        finalItems.push({
          id: stored.id,
          titulo: stored.titulo,
          resumo: stored.resumo,
          imagem: stored.imagemLocal,
          imagem_local: stored.imagemLocal,
          imagem_original: stored.imagemOriginal,
          data_publicacao: stored.dataPublicacao,
          iso_date: stored.isoDate,
          autor: stored.autor,
          url: stored.url,
          conteudo_html: stored.conteudoHtml,
          fonte: stored.fonte || item.fonte
        });
        continue;
      }

      // Se é nova ou está sem detalhe da Agência Pará:
      if (!item.conteudo_html && item.fonte && item.fonte.includes('Agência Pará')) {
        const detail = await scrapeAgenciaParaDetail(item.url);
        if (detail) {
          if (detail.conteudo_html) item.conteudo_html = detail.conteudo_html;
          if (detail.resumo) item.resumo = detail.resumo;
          if (detail.imagem) item.imagem = detail.imagem;
          if (detail.autor) item.autor = detail.autor;
        }
      }

      // Baixa foto para deixar no servidor e otimizar tempo de carregamento
      const localImage = await downloadAndSaveImage(item.imagem, item.id);
      item.imagem_original = item.imagem;
      item.imagem_local = localImage;
      item.imagem = localImage || item.imagem;

      // Armazena no Prisma usando chave primária (se já existia registro com essa URL atualiza, senão cria)
      try {
        const targetUrl = stored ? stored.url : item.url;
        const targetId = stored ? stored.id : item.id;

        const saved = await prisma.noticia.upsert({
          where: { url: targetUrl },
          update: {
            titulo: item.titulo,
            resumo: item.resumo,
            conteudoHtml: item.conteudo_html,
            imagemOriginal: item.imagem_original,
            imagemLocal: item.imagem_local,
            imagem: item.imagem,
            autor: item.autor,
            fonte: item.fonte,
            dataPublicacao: item.data_publicacao,
            isoDate: item.iso_date
          },
          create: {
            id: targetId,
            titulo: item.titulo,
            resumo: item.resumo,
            conteudoHtml: item.conteudo_html,
            imagemOriginal: item.imagem_original,
            imagemLocal: item.imagem_local,
            imagem: item.imagem,
            url: targetUrl,
            autor: item.autor,
            fonte: item.fonte,
            dataPublicacao: item.data_publicacao,
            isoDate: item.iso_date
          }
        });

        existingByUrl.set(saved.url, saved);
        existingByDedupeKey.set(item.dedupeKey, saved);
      } catch (err) {
        console.warn(`[NoticiasScraper] Erro ao gravar notícia no Prisma (${item.url}):`, err.message);
      }

      finalItems.push(item);
    }

    // Inclui quaisquer notícias anteriores do Prisma que não apareceram no ciclo recente
    for (const stored of dbNoticias) {
      const dKey = getDedupeKey(stored);
      if (!finalItems.some(f => getDedupeKey(f) === dKey)) {
        finalItems.push({
          id: stored.id,
          titulo: stored.titulo,
          resumo: stored.resumo,
          imagem: stored.imagemLocal || stored.imagem,
          imagem_local: stored.imagemLocal,
          imagem_original: stored.imagemOriginal,
          data_publicacao: stored.dataPublicacao,
          iso_date: stored.isoDate,
          autor: stored.autor,
          url: stored.url,
          conteudo_html: stored.conteudoHtml,
          fonte: stored.fonte
        });
      }
    }

    // Ordena da mais recente para a mais antiga
    finalItems.sort((a, b) => String(b.iso_date || '').localeCompare(String(a.iso_date || '')));

    const payload = {
      sourceUrl: 'https://www.saude.pa.gov.br/ · https://agenciapara.com.br/ · Instagram @institutosocialmaissaude',
      lastSync: new Date().toISOString(),
      lastSyncMs: Date.now(),
      nextSyncMs: Date.now() + SYNC_INTERVAL_MS,
      total: finalItems.length,
      noticias: finalItems
    };

    memoryCache = payload;
    dbAdapter.writeJSON(NOTICIAS_FILE, payload);

    console.log(`[NoticiasScraper] Sincronização 10min finalizada: ${finalItems.length} notícias únicas consolidadas no Prisma.`);
    return payload;
  } catch (err) {
    console.error('[NoticiasScraper] Erro geral na sincronização:', err.message);
    return current;
  } finally {
    isSyncing = false;
  }
}

// ─────────────────────────────────────────────────────────────
// CONSULTA DE NOTÍCIAS
// ─────────────────────────────────────────────────────────────
function getNoticiasData() {
  if (memoryCache && Array.isArray(memoryCache.noticias) && memoryCache.noticias.length > 0) {
    return memoryCache;
  }

  // Tenta ler do dbAdapter (DataStore Prisma)
  const data = dbAdapter.readJSON(NOTICIAS_FILE, null);
  if (data && Array.isArray(data.noticias) && data.noticias.length > 0) {
    memoryCache = data;
    return data;
  }

  return {
    sourceUrl: 'https://www.saude.pa.gov.br/ · https://agenciapara.com.br/ · Instagram @institutosocialmaissaude',
    lastSync: null,
    lastSyncMs: 0,
    nextSyncMs: 0,
    total: 0,
    noticias: []
  };
}

// ─────────────────────────────────────────────────────────────
// AGENDADOR AUTOMÁTICO (A CADA 10 MINUTOS)
// ─────────────────────────────────────────────────────────────
function startAutoSyncScheduler() {
  if (syncTimer) return;

  // Primeiro disparo após a inicialização do portal
  setTimeout(() => {
    syncNoticias(false).catch(err => {
      console.warn('[NoticiasScraper] Erro no primeiro ciclo:', err.message);
    });
  }, 3500);

  // Executa busca nova rigorosamente a cada 10 minutos
  syncTimer = setInterval(() => {
    console.log('[NoticiasScraper] Disparando busca periódica (intervalo de 10 minutos)...');
    syncNoticias(false).catch(err => {
      console.warn('[NoticiasScraper] Erro no ciclo periódico de 10 min:', err.message);
    });
  }, SYNC_INTERVAL_MS);
}

module.exports = {
  syncNoticias,
  getNoticiasData,
  startAutoSyncScheduler,
  downloadAndSaveImage,
  getDedupeKey,
  SYNC_INTERVAL_MS
};
