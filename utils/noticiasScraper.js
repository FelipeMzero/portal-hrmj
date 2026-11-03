const path = require('path');
const dbAdapter = require('./dbAdapter');

const NOTICIAS_FILE = path.join(__dirname, '..', 'data', 'noticias_hrmj.json');
const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 horas
const SEARCH_URLS = [
  'https://www.saude.pa.gov.br/?s=hrmj&post_type=post',
  'https://www.saude.pa.gov.br/page/2/?s=hrmj&post_type=post',
  'https://www.saude.pa.gov.br/?s=hrmj',
  'https://www.saude.pa.gov.br/page/2/?s=hrmj'
];
const WP_API_URL = 'https://www.saude.pa.gov.br/wp-json/wp/v2/posts?search=hrmj&per_page=24&_embed';

let isSyncing = false;
let syncTimer = null;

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
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(isoOrBr.trim())) return isoOrBr.trim();
  const d = new Date(isoOrBr);
  if (isNaN(d.getTime())) return isoOrBr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function parseBrDateToIso(brDate) {
  if (!brDate) return '';
  const m = String(brDate).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}T12:00:00`;
  return brDate;
}

async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8'
      }
    });
    return res;
  } finally {
    clearTimeout(t);
  }
}

async function scrapeSingleArticleDetail(url) {
  try {
    const res = await fetchWithTimeout(url, 9000);
    if (!res.ok) return null;
    const html = await res.text();

    // Extract single-entry-summary or entry-content
    let contentHtml = '';
    const singleMatch = html.match(/<div class="single-entry-summary">([\s\S]*?)<\/div>\s*<div class="single-footer/i) ||
                        html.match(/<div class="single-entry-summary">([\s\S]*?)<\/div><!-- \.single-entry-summary -->/i) ||
                        html.match(/<div class="single-content">([\s\S]*?)<footer/i);
    if (singleMatch) {
      contentHtml = sanitizeArticleHtml(singleMatch[1]);
    } else {
      // Fallback: collect paragraphs inside single-content
      const startIdx = html.indexOf('<div class="single-entry-summary">');
      if (startIdx !== -1) {
        const chunk = html.slice(startIdx, startIdx + 18000);
        const endIdx = chunk.indexOf('<div class="single-footer');
        contentHtml = sanitizeArticleHtml(endIdx !== -1 ? chunk.slice(0, endIdx) : chunk);
      }
    }

    // Also check og:image or first image in article
    let ogImg = '';
    const ogMatch = html.match(/<meta property="og:image" content="([^"]+)"/i) ||
                    html.match(/<img[^>]+class="[^"]*wp-image-[^"]*"[^>]+src="([^"]+)"/i);
    if (ogMatch) {
      ogImg = normalizeImageUrl(ogMatch[1]);
    }

    const plainText = stripTags(contentHtml);
    return {
      conteudo_html: contentHtml,
      resumo_completo: plainText.slice(0, 320) + (plainText.length > 320 ? '…' : ''),
      imagem_extra: ogImg
    };
  } catch (e) {
    return null;
  }
}

async function scrapeFromHtmlPages() {
  const map = new Map();

  for (const searchUrl of SEARCH_URLS) {
    try {
      const res = await fetchWithTimeout(searchUrl, 10000);
      if (!res.ok) continue;
      const html = await res.text();
      const articles = [...html.matchAll(/<article>([\s\S]*?)<\/article>/gi)];

      for (const m of articles) {
        const block = m[1];
        // Prefer real news posts over raw media attachment pages
        const isAttachment = block.includes('type-attachment');
        const titleMatch = block.match(/<h2 class="entry-titles">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/i);
        if (!titleMatch) continue;

        let link = titleMatch[1].trim();
        let titulo = stripTags(titleMatch[2]);

        // If it's an attachment URL like https://www.saude.pa.gov.br/noticia-slug/foto-slug/, resolve parent post URL if needed
        if (isAttachment) continue;

        const imgDataSrc = block.match(/data-src="([^"]+)"/i);
        const imgSrc = block.match(/<img[^>]+src="([^"]+)"/i);
        const imagem = normalizeImageUrl((imgDataSrc && imgDataSrc[1]) || (imgSrc && imgSrc[1]) || '');

        const dateMatch = block.match(/<span class="posted-date">\s*([\s\S]*?)\s*<\/span>/i);
        const dataPub = dateMatch ? stripTags(dateMatch[1]) : '';

        const authorMatch = block.match(/<span class="author-meta">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
        const autor = authorMatch ? stripTags(authorMatch[1]) : 'ASCOM / SESPA';

        const excMatch = block.match(/<div class="post-excerpt">\s*([\s\S]*?)\s*<\/div>/i);
        const resumo = excMatch ? stripTags(excMatch[1]) : '';

        const postIdMatch = block.match(/post-(\d+)/i);
        const id = postIdMatch ? `sespa-${postIdMatch[1]}` : link;

        if (!map.has(link)) {
          map.set(link, {
            id,
            titulo,
            resumo,
            imagem,
            data_publicacao: formatDateBr(dataPub),
            iso_date: parseBrDateToIso(dataPub),
            autor: autor || 'ASCOM / SESPA',
            url: link,
            conteudo_html: ''
          });
        }
      }
    } catch (e) {
      console.warn(`[NoticiasScraper] Aviso ao buscar ${searchUrl}:`, e.message);
    }
  }

  return Array.from(map.values());
}

async function scrapeFromWpApi() {
  try {
    const res = await fetchWithTimeout(WP_API_URL, 10000);
    if (!res.ok) return [];
    const posts = await res.json();
    if (!Array.isArray(posts)) return [];

    return posts.map(p => {
      const titulo = stripTags(p.title?.rendered || '');
      const rawExcerpt = stripTags(p.excerpt?.rendered || '');
      const rawContent = sanitizeArticleHtml(p.content?.rendered || '');
      const plainContent = stripTags(rawContent);
      const resumo = rawExcerpt || (plainContent.slice(0, 220) + (plainContent.length > 220 ? '…' : ''));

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
        data_publicacao: formatDateBr(p.date),
        iso_date: p.date || new Date().toISOString(),
        autor: authorName,
        url: p.link,
        conteudo_html: rawContent
      };
    });
  } catch (e) {
    console.warn('[NoticiasScraper] Aviso ao consultar WP API:', e.message);
    return [];
  }
}

async function syncNoticias(force = false) {
  if (isSyncing) return getNoticiasData();
  const current = getNoticiasData();
  const now = Date.now();

  if (!force && current.noticias && current.noticias.length > 0 && current.lastSyncMs && (now - current.lastSyncMs < SYNC_INTERVAL_MS)) {
    return current;
  }

  isSyncing = true;
  try {
    console.log('[NoticiasScraper] Coletando notícias do HRMJ em https://www.saude.pa.gov.br/?s=hrmj ...');
    const [htmlItems, apiItems] = await Promise.all([
      scrapeFromHtmlPages(),
      scrapeFromWpApi()
    ]);

    const mergedMap = new Map();

    // Merge WP API items (rich content & full HTML) and HTML scraper items
    for (const item of [...apiItems, ...htmlItems]) {
      if (!item || !item.url || !item.titulo) continue;
      const existing = mergedMap.get(item.url);
      if (!existing) {
        mergedMap.set(item.url, { ...item });
      } else {
        if (!existing.imagem && item.imagem) existing.imagem = item.imagem;
        if ((!existing.resumo || existing.resumo.length < 40) && item.resumo) existing.resumo = item.resumo;
        if (!existing.conteudo_html && item.conteudo_html) existing.conteudo_html = item.conteudo_html;
      }
    }

    const list = Array.from(mergedMap.values());

    // Enrich any top articles missing full content or image by scraping the article page directly
    const toEnrich = list.filter(n => !n.conteudo_html || !n.imagem).slice(0, 12);
    await Promise.all(toEnrich.map(async (item) => {
      const detail = await scrapeSingleArticleDetail(item.url);
      if (detail) {
        if (!item.conteudo_html && detail.conteudo_html) item.conteudo_html = detail.conteudo_html;
        if ((!item.resumo || item.resumo.length < 40) && detail.resumo_completo) item.resumo = detail.resumo_completo;
        if (!item.imagem && detail.imagem_extra) item.imagem = detail.imagem_extra;
      }
    }));

    // Sort newest first
    list.sort((a, b) => String(b.iso_date || '').localeCompare(String(a.iso_date || '')));

    if (list.length > 0) {
      const payload = {
        sourceUrl: 'https://www.saude.pa.gov.br/?s=hrmj',
        lastSync: new Date().toISOString(),
        lastSyncMs: Date.now(),
        nextSyncMs: Date.now() + SYNC_INTERVAL_MS,
        total: list.length,
        noticias: list
      };
      dbAdapter.writeJSON(NOTICIAS_FILE, payload);
      console.log(`[NoticiasScraper] Sincronização concluída: ${list.length} notícias do HRMJ coletadas.`);
      return payload;
    }

    return current;
  } catch (err) {
    console.error('[NoticiasScraper] Erro na sincronização:', err.message);
    return current;
  } finally {
    isSyncing = false;
  }
}

function getNoticiasData() {
  const data = dbAdapter.readJSON(NOTICIAS_FILE, null);
  if (data && Array.isArray(data.noticias)) {
    return data;
  }
  return {
    sourceUrl: 'https://www.saude.pa.gov.br/?s=hrmj',
    lastSync: null,
    lastSyncMs: 0,
    nextSyncMs: 0,
    total: 0,
    noticias: []
  };
}

function startAutoSyncScheduler() {
  if (syncTimer) return;
  // Trigger initial check shortly after startup
  setTimeout(() => {
    syncNoticias(false).catch(() => {});
  }, 2500);

  // Check every hour whether 24 hours have elapsed since last sync
  syncTimer = setInterval(() => {
    const data = getNoticiasData();
    if (!data.lastSyncMs || (Date.now() - data.lastSyncMs >= SYNC_INTERVAL_MS)) {
      syncNoticias(true).catch(() => {});
    }
  }, 60 * 60 * 1000);
}

module.exports = {
  syncNoticias,
  getNoticiasData,
  startAutoSyncScheduler,
  SYNC_INTERVAL_MS
};
