import {
  SAINTS,
  ERAS,
  REGIONS,
  MIRACLE_CATEGORIES,
  MIRACLE_SPOTLIGHTS,
  MONTHS
} from './data/index.js';

const FALLBACK_PORTRAIT = './assets/rose-window.jpg';
const FALLBACK_ART = './assets/manuscript.jpg';
const PAGE_STEP = 16;

const UNIVERSAL_CATEGORIES = [
  { id: 'catholic-saints', label: 'Catholic Saints', wikiCat: 'Category:Catholic_saints' },
  { id: 'martyrs', label: 'Christian Martyrs', wikiCat: 'Category:Christian_martyrs' },
  { id: 'india-saints', label: 'Saints of India', wikiCat: 'Category:Indian_Roman_Catholic_saints' },
  { id: 'doctors', label: 'Doctors of the Church', wikiCat: 'Category:Doctors_of_the_Church' },
  { id: 'beatified', label: 'Beatified (Blesseds)', wikiCat: 'Category:Beatified_people' },
  { id: 'apparitions', label: 'Marian Apparitions', wikiCat: 'Category:Marian_apparitions' },
  { id: 'eucharistic-miracles', label: 'Eucharistic Miracles', wikiCat: 'Category:Eucharistic_miracles' },
  { id: 'biblical-miracles', label: 'Miracles of Jesus', wikiCat: 'Category:Miracles_of_Jesus' },
  { id: 'female-saints', label: 'Women Saints', wikiCat: 'Category:Female_Christian_saints' },
  { id: 'patron-saints', label: 'Patron Saints', wikiCat: 'Category:Patron_saints' }
];

const state = {
  search: '',
  era: 'all',
  region: 'All Regions',
  miracle: 'all',
  letter: 'all',
  sort: 'alpha',
  visibleCount: PAGE_STEP,
  selectedMonth: new Date().getMonth() + 1,
  activeSaintId: null,
  activeUniversalTitle: null,
  readerFontPx: 17,
  theme: 'light',
  // Universal 10,000+ live archive state
  uniCategory: 'catholic-saints',
  uniQuery: '',
  uniMode: 'saints',
  uniItems: [],
  uniContinue: null,
  uniNextOffset: null,
  uniTotalHits: null,
  uniLoading: false
};

const el = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Strict URL sanitizer preventing javascript:, data:, or malformed schemes
function safeHttpUrl(url, fallback = '') {
  if (!url) return fallback;
  const trimmed = String(url).trim();
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) {
    return escapeHtml(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return escapeHtml(parsed.href);
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function showToast(msg) {
  const toast = el('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  window.clearTimeout(showToast._timer);
  showToast._timer = window.setTimeout(() => toast.classList.remove('show'), 2400);
}

function getEraLabel(eraId) {
  return ERAS.find((e) => e.id === eraId) || { label: eraId, numeral: '•' };
}

function cleanSortName(saint) {
  return saint.name.replace(/^St\.\s+(Pope\s+)?/i, '').trim();
}

function getTotalMiracles() {
  return SAINTS.reduce((sum, s) => sum + (s.miracles?.length || 0), 0);
}

// Delegated CSP-safe image fallback (zero inline onerror attributes!)
document.addEventListener('error', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLImageElement)) return;
  const fallback = target.dataset.fallback;
  if (fallback && !target.dataset.fallbackApplied) {
    target.dataset.fallbackApplied = '1';
    target.src = fallback;
  }
}, true);

// =====================================================================
// HERO & FEAST DAY SPOTLIGHT
// =====================================================================
function renderTodaySpotlight() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();

  let featured = SAINTS.find((s) => s.feastMonth === m && s.feastDate === d);
  let label = `Today's Feast &middot; ${MONTHS[m - 1]} ${d}`;

  if (!featured) {
    const sorted = [...SAINTS].sort((a, b) => (a.feastMonth * 100 + a.feastDate) - (b.feastMonth * 100 + b.feastDate));
    featured = sorted.find((s) => (s.feastMonth * 100 + s.feastDate) >= (m * 100 + d)) || sorted[0];
    label = `Upcoming Feast &middot; ${escapeHtml(featured.feastDay)}`;
  }

  const card = el('feast-today-card');
  if (!card || !featured) return;

  card.innerHTML = `
    <div class="feast-today-media">
      <img
        src="${safeHttpUrl(featured.image, FALLBACK_PORTRAIT)}"
        data-fallback="${FALLBACK_PORTRAIT}"
        alt="${escapeHtml(featured.fullName)}"
        referrerpolicy="no-referrer"
      />
      <span class="feast-today-date">${label}</span>
    </div>
    <div class="feast-today-body">
      <p class="feast-today-kicker">Featured in the Archive</p>
      <h2 class="feast-today-name">${escapeHtml(featured.name)}</h2>
      <p class="feast-today-desc">${escapeHtml(featured.shortSummary)}</p>
      <button class="feast-today-action" type="button" data-open-saint="${escapeHtml(featured.id)}">
        Read Story &amp; Miracles &rarr;
      </button>
    </div>
  `;
}

// =====================================================================
// MIRACLE MASTERPIECES & SACRED SHRINES GALLERY
// =====================================================================
function renderSpotlightGallery() {
  const container = el('spotlight-gallery');
  if (!container) return;

  container.innerHTML = MIRACLE_SPOTLIGHTS.map((item) => `
    <article class="artwork-card">
      <div class="artwork-frame" data-open-saint="${escapeHtml(item.saintId)}" role="button" tabindex="0" aria-label="Open ${escapeHtml(item.saintName)}">
        <img
          src="${safeHttpUrl(item.image, FALLBACK_ART)}"
          data-fallback="${FALLBACK_ART}"
          alt="${escapeHtml(item.title)}"
          loading="lazy"
          referrerpolicy="no-referrer"
        />
        <span class="artwork-tag">${escapeHtml(item.category)}</span>
      </div>
      <div class="artwork-body">
        <div class="artwork-meta">${escapeHtml(item.saintName)} &middot; ${escapeHtml(item.year)}</div>
        <h3 class="artwork-title" data-open-saint="${escapeHtml(item.saintId)}">${escapeHtml(item.title)}</h3>
        <p class="artwork-desc">${escapeHtml(item.explanation)}</p>
        <div class="artwork-footer">
          <button class="reset-btn" style="text-decoration:none;" type="button" data-open-saint="${escapeHtml(item.saintId)}">Read saint &rarr;</button>
          ${item.commonsUrl
            ? `<a class="link-subtle" href="${safeHttpUrl(item.commonsUrl)}" target="_blank" rel="noopener noreferrer">Image source &nearr;</a>`
            : item.sourceUrl
              ? `<a class="link-subtle" href="${safeHttpUrl(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source &nearr;</a>`
              : ''}
        </div>
      </div>
    </article>
  `).join('');
}

// =====================================================================
// CURATED DIRECTORY FILTERS, ERA TABS, ALPHABET BAR
// =====================================================================
function populateFilterControls() {
  el('filter-region').innerHTML = REGIONS
    .map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`)
    .join('');

  el('filter-miracle').innerHTML = MIRACLE_CATEGORIES
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`)
    .join('');

  el('era-tabs').innerHTML = ERAS.map((era) => {
    const count = era.id === 'all' ? SAINTS.length : SAINTS.filter((s) => s.era === era.id).length;
    return `
      <button class="era-chip ${state.era === era.id ? 'active' : ''}" type="button" role="tab" aria-selected="${state.era === era.id}" data-era="${escapeHtml(era.id)}">
        <span class="numeral">${escapeHtml(era.numeral)}</span>
        <span>${escapeHtml(era.label)}</span>
        <span style="opacity:.65;font-size:.72rem;">(${count})</span>
      </button>
    `;
  }).join('');

  renderAlphaBar();
}

function renderAlphaBar() {
  const available = new Set(SAINTS.map((s) => cleanSortName(s)[0].toUpperCase()));
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  el('alpha-bar').innerHTML = `
    <span class="alpha-label">Index:</span>
    <button class="alpha-btn ${state.letter === 'all' ? 'active' : ''}" type="button" data-letter="all">All</button>
    ${letters.map((ch) => `
      <button
        class="alpha-btn ${state.letter === ch ? 'active' : ''}"
        type="button"
        data-letter="${ch}"
        ${available.has(ch) ? '' : 'disabled'}
      >${ch}</button>
    `).join('')}
  `;
}

function getFilteredSaints() {
  const q = state.search.trim().toLowerCase();

  let list = SAINTS.filter((saint) => {
    if (state.era !== 'all' && saint.era !== state.era) return false;
    if (state.region !== 'All Regions' && saint.region !== state.region) return false;
    if (state.miracle !== 'all' && !saint.miracleCategories.includes(state.miracle)) return false;
    if (state.letter !== 'all' && cleanSortName(saint)[0].toUpperCase() !== state.letter) return false;

    if (q) {
      const haystack = [
        saint.name,
        saint.fullName,
        saint.title,
        saint.origin,
        saint.region,
        saint.feastDay,
        saint.shortSummary,
        ...saint.patronage,
        ...saint.symbols,
        ...saint.story,
        ...saint.miracles.map((m) => `${m.title} ${m.type} ${m.description} ${m.explanation}`),
        saint.explanation.historicalContext,
        saint.explanation.spiritualMeaning
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });

  if (state.sort === 'alpha') {
    list.sort((a, b) => cleanSortName(a).localeCompare(cleanSortName(b)));
  } else if (state.sort === 'chronological') {
    list.sort((a, b) => a.birthYear - b.birthYear);
  } else if (state.sort === 'newest') {
    list.sort((a, b) => b.birthYear - a.birthYear);
  } else if (state.sort === 'feast') {
    list.sort((a, b) => (a.feastMonth * 100 + a.feastDate) - (b.feastMonth * 100 + b.feastDate));
  }

  return list;
}

function renderDirectory() {
  const filtered = getFilteredSaints();
  const visible = filtered.slice(0, state.visibleCount);
  const grid = el('saints-grid');
  const empty = el('empty-state');
  const countEl = el('results-count');
  const resetBtn = el('reset-filters-btn');
  const moreWrap = el('load-more-wrap');

  const isFiltered =
    state.search.trim() !== '' ||
    state.era !== 'all' ||
    state.region !== 'All Regions' ||
    state.miracle !== 'all' ||
    state.letter !== 'all';

  resetBtn.hidden = !isFiltered;
  countEl.innerHTML = filtered.length === SAINTS.length
    ? `Showing <strong>${visible.length}</strong> of <strong>${SAINTS.length}</strong> curated flagship saints`
    : `Found <strong>${filtered.length}</strong> matching saint${filtered.length === 1 ? '' : 's'}${filtered.length > visible.length ? ` (showing ${visible.length})` : ''}`;

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.hidden = false;
    moreWrap.innerHTML = '';
    return;
  }

  empty.hidden = true;
  grid.innerHTML = visible.map((saint) => {
    const era = getEraLabel(saint.era);
    const mCount = saint.miracles.length;
    return `
      <article class="saint-card" data-open-saint="${escapeHtml(saint.id)}" role="button" tabindex="0" aria-label="Read about ${escapeHtml(saint.name)}">
        <div class="saint-portrait">
          <img
            src="${safeHttpUrl(saint.image, FALLBACK_PORTRAIT)}"
            data-fallback="${FALLBACK_PORTRAIT}"
            alt="${escapeHtml(saint.fullName)}"
            loading="lazy"
            referrerpolicy="no-referrer"
          />
          <span class="saint-era-badge">${escapeHtml(era.numeral)} &middot; ${escapeHtml(saint.region === 'Middle East & Africa' ? 'East & Africa' : saint.region)}</span>
          <div class="saint-feast-pill">
            <span>Feast: ${escapeHtml(saint.feastDay)}</span>
            <span class="saint-miracle-count">${mCount} miracle${mCount === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div class="saint-card-body">
          <h3 class="saint-card-name">${escapeHtml(saint.name)}</h3>
          <p class="saint-card-title">${escapeHtml(saint.title)}</p>
          <p class="saint-card-dates">${escapeHtml(saint.lived)} &middot; ${escapeHtml(saint.origin)}</p>
          <p class="saint-card-summary">${escapeHtml(saint.shortSummary)}</p>
          <div class="patron-row">
            ${saint.patronage.slice(0, 3).map((p) => `<span class="patron-tag">${escapeHtml(p)}</span>`).join('')}
          </div>
        </div>
      </article>
    `;
  }).join('');

  if (filtered.length > visible.length) {
    const remaining = filtered.length - visible.length;
    moreWrap.innerHTML = `
      <button class="btn-primary" type="button" id="load-more-btn">Load More (${remaining} remaining)</button>
      <button class="btn-secondary" type="button" id="show-all-btn">Show All ${filtered.length}</button>
    `;
    el('load-more-btn').addEventListener('click', () => {
      state.visibleCount += PAGE_STEP;
      renderDirectory();
    });
    el('show-all-btn').addEventListener('click', () => {
      state.visibleCount = filtered.length;
      renderDirectory();
    });
  } else {
    moreWrap.innerHTML = '';
  }

  document.querySelectorAll('.era-chip').forEach((btn) => {
    const active = btn.dataset.era === state.era;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.alpha-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.letter === state.letter);
  });
}

function resetFilters() {
  state.search = '';
  state.era = 'all';
  state.region = 'All Regions';
  state.miracle = 'all';
  state.letter = 'all';
  state.visibleCount = PAGE_STEP;
  el('filter-search').value = '';
  el('hero-search-input').value = '';
  el('filter-region').value = 'All Regions';
  el('filter-miracle').value = 'all';
  renderDirectory();
}

// =====================================================================
// UNIVERSAL 10,000+ LIVE SAINTS & MIRACLES EXPLORER
// Uses hardened Node /api/archive proxy first, seamlessly falls back to
// CORS-enabled Wikipedia API when hosted statically (e.g. GitHub Pages).
// =====================================================================
function normalizeDirectWikiPage(p) {
  const imgFile = p.pageimage || null;
  return {
    title: p.title || '',
    extract: (p.extract || '').trim(),
    description: p.description || '',
    thumb: p.thumbnail?.source ? p.thumbnail.source.split('?')[0] : null,
    imageFile: imgFile,
    commonsUrl: imgFile ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(imgFile)}` : null,
    sourceUrl: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent((p.title || '').replace(/ /g, '_'))}`
  };
}

async function fetchArchiveJson(proxyPath, directParams) {
  // Attempt same-origin hardened proxy API first (active on Cloud Run / Node)
  if (location.protocol.startsWith('http')) {
    try {
      const resp = await fetch(proxyPath, { headers: { Accept: 'application/json' } });
      if (resp.ok) return await resp.json();
    } catch {
      // Static hosting fallback below
    }
  }
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...directParams });
  const resp = await fetch(`https://en.wikipedia.org/w/api.php?${qs.toString()}`);
  if (!resp.ok) throw new Error('Archive unavailable');
  const data = await resp.json();
  return { __direct: true, data };
}

function renderUniversalTabs() {
  el('universal-cat-tabs').innerHTML = UNIVERSAL_CATEGORIES.map((c) => `
    <button
      class="era-chip ${!state.uniQuery && state.uniCategory === c.id ? 'active' : ''}"
      type="button"
      role="tab"
      aria-selected="${!state.uniQuery && state.uniCategory === c.id}"
      data-uni-cat="${escapeHtml(c.id)}"
    >${escapeHtml(c.label)}</button>
  `).join('');
}

function renderUniversalGrid() {
  const grid = el('universal-grid');
  const status = el('universal-status');
  const moreWrap = el('universal-more-wrap');

  if (state.uniLoading && state.uniItems.length === 0) {
    status.textContent = 'Loading live global entries…';
    grid.innerHTML = Array.from({ length: 8 }, () => '<div class="uni-skeleton" aria-hidden="true"></div>').join('');
    moreWrap.innerHTML = '';
    return;
  }

  if (state.uniItems.length === 0) {
    status.textContent = 'No live entries found for this filter. Try another search term or category.';
    grid.innerHTML = '';
    moreWrap.innerHTML = '';
    return;
  }

  if (state.uniQuery) {
    const hitsLabel = state.uniTotalHits ? ` from ~${state.uniTotalHits.toLocaleString()} indexed articles` : '';
    status.innerHTML = `Showing <strong>${state.uniItems.length}</strong> live results for &ldquo;${escapeHtml(state.uniQuery)}&rdquo;${hitsLabel}`;
  } else {
    const catObj = UNIVERSAL_CATEGORIES.find((c) => c.id === state.uniCategory);
    status.innerHTML = `Browsing <strong>${escapeHtml(catObj?.label || 'Catholic Saints')}</strong> &mdash; <strong>${state.uniItems.length}</strong> loaded live (tap any card for full biography &amp; source)`;
  }

  grid.innerHTML = state.uniItems.map((item) => `
    <article class="uni-card" data-open-uni="${escapeHtml(item.title)}" role="button" tabindex="0" aria-label="Open ${escapeHtml(item.title)}">
      <div class="uni-thumb-wrap">
        <img
          src="${safeHttpUrl(item.thumb, FALLBACK_ART)}"
          data-fallback="${FALLBACK_ART}"
          alt="${escapeHtml(item.title)}"
          loading="lazy"
          referrerpolicy="no-referrer"
        />
        <span class="uni-badge">${state.uniQuery ? 'Live Search' : 'Archive'}</span>
      </div>
      <div class="uni-body">
        <h3 class="uni-title">${escapeHtml(item.title)}</h3>
        ${item.description ? `<p class="uni-desc">${escapeHtml(item.description)}</p>` : ''}
        <p class="uni-extract">${escapeHtml(item.extract || 'Tap to load full biography, verified artwork, and source attribution.')}</p>
      </div>
    </article>
  `).join('');

  const hasMore = state.uniQuery ? state.uniNextOffset !== null : Boolean(state.uniContinue);
  if (hasMore) {
    moreWrap.innerHTML = `
      <button class="btn-primary" type="button" id="uni-load-more-btn" ${state.uniLoading ? 'disabled' : ''}>
        ${state.uniLoading ? 'Loading…' : 'Load More Entries'}
      </button>
    `;
    el('uni-load-more-btn').addEventListener('click', () => {
      if (state.uniQuery) {
        void loadUniversalSearch(state.uniQuery, state.uniMode, state.uniNextOffset, true);
      } else {
        void loadUniversalCategory(state.uniCategory, state.uniContinue, true);
      }
    });
  } else {
    moreWrap.innerHTML = '';
  }
}

async function loadUniversalCategory(catId, cont = null, append = false) {
  const cat = UNIVERSAL_CATEGORIES.find((c) => c.id === catId) || UNIVERSAL_CATEGORIES[0];
  state.uniCategory = cat.id;
  state.uniQuery = '';
  state.uniLoading = true;
  if (!append) {
    state.uniItems = [];
    state.uniContinue = null;
  }
  renderUniversalTabs();
  renderUniversalGrid();

  try {
    const proxyUrl = `/api/archive/category?cat=${encodeURIComponent(cat.id)}${cont ? `&continue=${encodeURIComponent(cont)}` : ''}`;
    const directParams = {
      action: 'query',
      generator: 'categorymembers',
      gcmtitle: cat.wikiCat,
      gcmtype: 'page',
      gcmlimit: '16',
      prop: 'pageimages|extracts|description|info',
      inprop: 'url',
      piprop: 'thumbnail|name',
      pithumbsize: '480',
      exintro: '1',
      explaintext: '1',
      exchars: '260',
      exlimit: 'max'
    };
    if (cont) directParams.gcmcontinue = cont;

    const payload = await fetchArchiveJson(proxyUrl, directParams);
    let items;
    let nextContinue;
    if (payload.__direct) {
      items = (payload.data.query?.pages || []).filter((p) => p.ns === 0).map(normalizeDirectWikiPage);
      nextContinue = payload.data.continue?.gcmcontinue || null;
    } else {
      items = payload.items || [];
      nextContinue = payload.nextContinue || null;
    }

    state.uniItems = append ? [...state.uniItems, ...items] : items;
    state.uniContinue = nextContinue;
    state.uniNextOffset = null;
  } catch {
    el('universal-status').textContent = 'Live archive temporarily unreachable. Browse all 73 curated flagship saints above.';
  } finally {
    state.uniLoading = false;
    renderUniversalGrid();
  }
}

async function loadUniversalSearch(query, mode = 'saints', offset = 0, append = false) {
  const clean = query.trim();
  if (clean.length < 2) return;
  state.uniQuery = clean;
  state.uniMode = mode;
  state.uniLoading = true;
  if (!append) {
    state.uniItems = [];
    state.uniNextOffset = null;
    state.uniTotalHits = null;
  }
  renderUniversalTabs();
  renderUniversalGrid();

  try {
    const proxyUrl = `/api/archive/search?q=${encodeURIComponent(clean)}&mode=${encodeURIComponent(mode)}&offset=${offset}`;
    const scopedQ = mode === 'miracles'
      ? `${clean} Catholic miracle OR apparition OR shrine`
      : `${clean} Catholic saint OR martyr OR blessed`;
    const directParams = {
      action: 'query',
      generator: 'search',
      gsrsearch: scopedQ,
      gsrlimit: '16',
      gsroffset: String(offset),
      prop: 'pageimages|extracts|description|info',
      inprop: 'url',
      piprop: 'thumbnail|name',
      pithumbsize: '480',
      exintro: '1',
      explaintext: '1',
      exchars: '260',
      exlimit: 'max'
    };

    const payload = await fetchArchiveJson(proxyUrl, directParams);
    let items;
    let nextOffset;
    let totalHits;
    if (payload.__direct) {
      items = (payload.data.query?.pages || [])
        .sort((a, b) => (a.index || 0) - (b.index || 0))
        .map(normalizeDirectWikiPage);
      nextOffset = payload.data.continue?.gsroffset ?? null;
      totalHits = payload.data.query?.searchinfo?.totalhits ?? null;
    } else {
      items = payload.items || [];
      nextOffset = payload.nextOffset ?? null;
      totalHits = payload.totalHits ?? null;
    }

    state.uniItems = append ? [...state.uniItems, ...items] : items;
    state.uniNextOffset = nextOffset;
    state.uniTotalHits = totalHits;
    state.uniContinue = null;
  } catch {
    el('universal-status').textContent = 'Live search temporarily unavailable. Please try again shortly.';
  } finally {
    state.uniLoading = false;
    renderUniversalGrid();
  }
}

async function openUniversalModal(title) {
  state.activeSaintId = null;
  state.activeUniversalTitle = title;

  const content = el('modal-content');
  content.style.setProperty('--reader-size', `${state.readerFontPx}px`);
  content.innerHTML = `<div class="modal-body"><p class="prose-text">Loading verified biography and image source for <strong>${escapeHtml(title)}</strong>…</p></div>`;

  const backdrop = el('saint-modal');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  backdrop.scrollTop = 0;
  document.body.style.overflow = 'hidden';

  try {
    const proxyUrl = `/api/archive/page?title=${encodeURIComponent(title)}`;
    const payload = await fetchArchiveJson(proxyUrl, {
      action: 'query',
      redirects: '1',
      titles: title,
      prop: 'pageimages|extracts|description|info',
      inprop: 'url',
      piprop: 'thumbnail|name',
      pithumbsize: '720',
      exintro: '1',
      explaintext: '1',
      exlimit: '1'
    });

    const page = payload.__direct
      ? normalizeDirectWikiPage((payload.data.query?.pages || [])[0] || { title })
      : payload;

    const paragraphs = (page.extract || 'Full historical details are available at the linked reference source below.')
      .split(/\n+/)
      .filter((p) => p.trim().length > 0);

    content.innerHTML = `
      <div class="modal-hero">
        <figure class="modal-portrait-wrap">
          <div class="modal-portrait-frame">
            <img
              src="${safeHttpUrl(page.thumb, FALLBACK_ART)}"
              data-fallback="${FALLBACK_ART}"
              alt="${escapeHtml(page.title)}"
              referrerpolicy="no-referrer"
            />
          </div>
          <figcaption class="source-caption">
            ${page.description ? `<div>${escapeHtml(page.description)}</div>` : ''}
            ${page.imageFile ? `<div style="opacity:.78;margin-top:2px;">File: ${escapeHtml(page.imageFile.replaceAll('_', ' '))}</div>` : ''}
            <div class="source-caption-links">
              ${page.commonsUrl ? `<a href="${safeHttpUrl(page.commonsUrl)}" target="_blank" rel="noopener noreferrer">Image Source (Commons) &nearr;</a>` : ''}
              <a href="${safeHttpUrl(page.sourceUrl)}" target="_blank" rel="noopener noreferrer">Full Article Source &nearr;</a>
            </div>
          </figcaption>
        </figure>
        <div>
          <p class="modal-era-line">Universal 10,000+ Archive &middot; Live Entry</p>
          <h2 class="modal-saint-name" id="modal-title">${escapeHtml(page.title)}</h2>
          ${page.description ? `<p class="modal-saint-title">${escapeHtml(page.description)}</p>` : ''}
          <p class="prose-text" style="font-size:0.94rem;">Loaded live from the public Wikipedia &amp; Wikimedia Commons archive so Sanctoralis can cover tens of thousands of saints, blesseds, apparitions, and historic miracles worldwide.</p>
          <div style="margin-top:18px;">
            <a class="btn-primary" href="${safeHttpUrl(page.sourceUrl)}" target="_blank" rel="noopener noreferrer">Read Complete Source Article &nearr;</a>
          </div>
        </div>
      </div>
      <div class="modal-body">
        <section class="prose-section">
          <h3>Encyclopedia Summary</h3>
          <div class="prose-text">
            ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
          </div>
        </section>
      </div>
    `;
  } catch {
    content.innerHTML = `<div class="modal-body"><p>Could not load details right now. Please try again shortly.</p></div>`;
  }
}

// =====================================================================
// FEAST DAY CALENDAR
// =====================================================================
function renderCalendar() {
  const now = new Date();
  const todayMonth = now.getMonth() + 1;
  const todayDate = now.getDate();

  el('month-tabs').innerHTML = MONTHS.map((name, idx) => {
    const mNum = idx + 1;
    const count = SAINTS.filter((s) => s.feastMonth === mNum).length;
    return `
      <button class="month-btn ${state.selectedMonth === mNum ? 'active' : ''}" type="button" role="tab" aria-selected="${state.selectedMonth === mNum}" data-month="${mNum}">
        ${name.slice(0, 3)} <span style="opacity:.68;">(${count})</span>
      </button>
    `;
  }).join('');

  const saintsInMonth = SAINTS
    .filter((s) => s.feastMonth === state.selectedMonth)
    .sort((a, b) => a.feastDate - b.feastDate);

  el('calendar-grid').innerHTML = saintsInMonth.map((s) => {
    const isToday = s.feastMonth === todayMonth && s.feastDate === todayDate;
    return `
      <button class="cal-card ${isToday ? 'today' : ''}" type="button" data-open-saint="${escapeHtml(s.id)}">
        <img
          class="cal-thumb"
          src="${safeHttpUrl(s.image, FALLBACK_PORTRAIT)}"
          data-fallback="${FALLBACK_PORTRAIT}"
          alt="${escapeHtml(s.name)}"
          loading="lazy"
          referrerpolicy="no-referrer"
        />
        <div>
          <div class="cal-date">${escapeHtml(s.feastDay)}${isToday ? ' &middot; Today' : ''}</div>
          <div class="cal-name">${escapeHtml(s.name)}</div>
          <p class="cal-sub">${escapeHtml(s.title)}</p>
        </div>
      </button>
    `;
  }).join('');
}

// =====================================================================
// MIRACLE TAXONOMY CARDS
// =====================================================================
function renderMiracleTypes() {
  el('miracle-types-grid').innerHTML = MIRACLE_CATEGORIES
    .filter((c) => c.id !== 'all')
    .map((c) => {
      const count = SAINTS.filter((s) => s.miracleCategories.includes(c.id)).length;
      return `
        <button class="mtype-card" type="button" data-filter-miracle="${escapeHtml(c.id)}">
          <h4>${escapeHtml(c.label)}</h4>
          <p>${escapeHtml(c.desc)}</p>
          <span class="mtype-count">${count} curated saints &rarr;</span>
        </button>
      `;
    }).join('');
}

// =====================================================================
// CURATED SAINT DETAIL READER MODAL
// =====================================================================
function openSaintModal(saintId, pushHash = true) {
  const saint = SAINTS.find((s) => s.id === saintId);
  if (!saint) return;

  state.activeSaintId = saint.id;
  state.activeUniversalTitle = null;
  const era = getEraLabel(saint.era);

  const relatedSaints = (saint.related || [])
    .map((id) => SAINTS.find((x) => x.id === id))
    .filter(Boolean);

  const content = el('modal-content');
  content.style.setProperty('--reader-size', `${state.readerFontPx}px`);

  content.innerHTML = `
    <div class="modal-hero">
      <figure class="modal-portrait-wrap">
        <div class="modal-portrait-frame">
          <img
            src="${safeHttpUrl(saint.image, FALLBACK_PORTRAIT)}"
            data-fallback="${FALLBACK_PORTRAIT}"
            alt="${escapeHtml(saint.fullName)}"
            referrerpolicy="no-referrer"
          />
        </div>
        <figcaption class="source-caption">
          ${saint.imageCaption ? `<div>${escapeHtml(saint.imageCaption)}</div>` : ''}
          ${saint.imageFile ? `<div style="opacity:.78;margin-top:2px;">File: ${escapeHtml(saint.imageFile.replaceAll('_', ' '))}</div>` : ''}
          <div class="source-caption-links">
            ${saint.commonsUrl ? `<a href="${safeHttpUrl(saint.commonsUrl)}" target="_blank" rel="noopener noreferrer">Image Source (Commons) &nearr;</a>` : ''}
            ${saint.sourceUrl ? `<a href="${safeHttpUrl(saint.sourceUrl)}" target="_blank" rel="noopener noreferrer">Biography Source &nearr;</a>` : ''}
          </div>
        </figcaption>
      </figure>

      <div>
        <p class="modal-era-line">Era ${escapeHtml(era.numeral)} &middot; ${escapeHtml(era.label)} &middot; ${escapeHtml(saint.region)}</p>
        <h2 class="modal-saint-name" id="modal-title">${escapeHtml(saint.name)}</h2>
        <p class="modal-saint-full">${escapeHtml(saint.fullName)}</p>
        <p class="modal-saint-title">${escapeHtml(saint.title)}</p>

        <dl class="meta-ledger">
          <div class="meta-item"><dt>Feast Day</dt><dd>${escapeHtml(saint.feastDay)}</dd></div>
          <div class="meta-item"><dt>Lived</dt><dd>${escapeHtml(saint.lived)}</dd></div>
          <div class="meta-item"><dt>Origin / Ministry</dt><dd>${escapeHtml(saint.origin)}</dd></div>
          <div class="meta-item"><dt>Canonized</dt><dd>${escapeHtml(saint.canonized)}</dd></div>
          <div class="meta-item"><dt>Patronage</dt><dd>${escapeHtml(saint.patronage.join(', '))}</dd></div>
          <div class="meta-item"><dt>Iconography &amp; Symbols</dt><dd>${escapeHtml(saint.symbols.join(', '))}</dd></div>
        </dl>

        <div class="detail-quote">
          <blockquote>&ldquo;${escapeHtml(saint.quote.text)}&rdquo;</blockquote>
          <cite>&mdash; ${escapeHtml(saint.quote.source)}</cite>
        </div>
      </div>
    </div>

    <div class="modal-body">
      <section class="prose-section">
        <h3>The Life &amp; Story</h3>
        <div class="prose-text">
          ${saint.story.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
        </div>
      </section>

      <section class="prose-section">
        <h3>Recorded Miracles &amp; Explanations</h3>
        ${saint.miracles.map((m) => {
          const isCanon = /canonization|verified/i.test(m.type);
          return `
            <article class="miracle-item">
              <div class="miracle-head">
                <h4 class="miracle-title">${escapeHtml(m.title)}</h4>
                <span class="miracle-type-badge ${isCanon ? 'canon' : ''}">${escapeHtml(m.type)}</span>
              </div>
              <p class="miracle-date">${escapeHtml(m.date)}</p>
              <p class="miracle-desc">${escapeHtml(m.description)}</p>
              <div class="miracle-explanation">
                <strong>Explanation &amp; Source Context</strong>
                ${escapeHtml(m.explanation)}
              </div>
            </article>
          `;
        }).join('')}
      </section>

      <section class="prose-section">
        <h3>Historical Context &amp; Spiritual Meaning</h3>
        <div class="explanation-grid">
          <div class="expl-card">
            <h4>Historical Context</h4>
            <p>${escapeHtml(saint.explanation.historicalContext)}</p>
          </div>
          <div class="expl-card">
            <h4>Spiritual Meaning</h4>
            <p>${escapeHtml(saint.explanation.spiritualMeaning)}</p>
          </div>
          <div class="expl-card">
            <h4>Why the Church Honors This Saint</h4>
            <p>${escapeHtml(saint.explanation.whyHonored)}</p>
          </div>
        </div>
      </section>

      ${saint.gallery && saint.gallery.length > 0 ? `
        <section class="prose-section">
          <h3>Related Masterpieces &amp; Pilgrimage Sites</h3>
          <div class="extra-gallery-grid">
            ${saint.gallery.map((g) => `
              <figure class="extra-art-card">
                <img
                  src="${safeHttpUrl(g.thumb, FALLBACK_ART)}"
                  data-fallback="${FALLBACK_ART}"
                  alt="${escapeHtml(g.sourceTitle)}"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                />
                <figcaption>
                  <strong>${escapeHtml(g.sourceTitle)}</strong>
                  ${g.caption ? `<div>${escapeHtml(g.caption)}</div>` : ''}
                  ${g.commonsUrl ? `<a href="${safeHttpUrl(g.commonsUrl)}" target="_blank" rel="noopener noreferrer">View Wikimedia Source &nearr;</a>` : ''}
                </figcaption>
              </figure>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <section class="prose-section">
        <div class="prayer-box">
          <h4>Short Reflection &amp; Prayer</h4>
          <p>&ldquo;${escapeHtml(saint.prayer)}&rdquo;</p>
        </div>
      </section>

      <section class="prose-section">
        <h3>Real Sources &amp; Further Reading</h3>
        <div class="sources-box">
          <ul class="sources-list">
            <li>
              <span><strong>Encyclopedia Biography:</strong> ${escapeHtml(saint.sourceTitle)}</span>
              <a href="${safeHttpUrl(saint.sourceUrl)}" target="_blank" rel="noopener noreferrer">Read Source &nearr;</a>
            </li>
            ${saint.commonsUrl ? `
              <li>
                <span><strong>Portrait / Photo Archive:</strong> Wikimedia Commons (${escapeHtml(saint.imageFile?.replaceAll('_', ' ') || 'File')})</span>
                <a href="${safeHttpUrl(saint.commonsUrl)}" target="_blank" rel="noopener noreferrer">Inspect File &nearr;</a>
              </li>
            ` : ''}
            <li>
              <span><strong>Official Vatican &amp; Canonization Directory:</strong> Dicastery for the Causes of Saints</span>
              <a href="https://www.causesanti.va/en.html" target="_blank" rel="noopener noreferrer">causesanti.va &nearr;</a>
            </li>
            <li>
              <span><strong>Search Primary Catholic Encyclopedia:</strong> New Advent</span>
              <a href="https://www.newadvent.org/cathen/" target="_blank" rel="noopener noreferrer">newadvent.org &nearr;</a>
            </li>
          </ul>
        </div>
      </section>

      ${relatedSaints.length > 0 ? `
        <section class="prose-section" style="margin-bottom:0;">
          <h3>Connected Saints</h3>
          <div class="related-row">
            ${relatedSaints.map((r) => `
              <button class="related-chip" type="button" data-open-saint="${escapeHtml(r.id)}">
                <img
                  src="${safeHttpUrl(r.image, FALLBACK_PORTRAIT)}"
                  data-fallback="${FALLBACK_PORTRAIT}"
                  alt="${escapeHtml(r.name)}"
                  referrerpolicy="no-referrer"
                />
                <span>${escapeHtml(r.name)}</span>
              </button>
            `).join('')}
          </div>
        </section>
      ` : ''}
    </div>
  `;

  const backdrop = el('saint-modal');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  backdrop.scrollTop = 0;
  document.body.style.overflow = 'hidden';

  if (pushHash) {
    history.replaceState(null, '', `#saint/${saint.id}`);
  }
}

function closeSaintModal() {
  const backdrop = el('saint-modal');
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  state.activeSaintId = null;
  state.activeUniversalTitle = null;
  if (location.hash.startsWith('#saint/')) {
    history.replaceState(null, '', '#explore');
  }
}

function navigateModal(delta) {
  if (!state.activeSaintId) return;
  const list = getFilteredSaints().length > 0 ? getFilteredSaints() : SAINTS;
  const idx = list.findIndex((s) => s.id === state.activeSaintId);
  const currentIdx = idx === -1 ? SAINTS.findIndex((s) => s.id === state.activeSaintId) : idx;
  const pool = idx === -1 ? SAINTS : list;
  const next = pool[(currentIdx + delta + pool.length) % pool.length];
  if (next) openSaintModal(next.id, true);
}

// =====================================================================
// THEME & EVENTS
// =====================================================================
function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : '');
  el('theme-icon-moon').style.display = state.theme === 'dark' ? 'none' : 'block';
  el('theme-icon-sun').style.display = state.theme === 'dark' ? 'block' : 'none';
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const openTarget = e.target.closest('[data-open-saint]');
    if (openTarget) {
      e.preventDefault();
      openSaintModal(openTarget.dataset.openSaint);
      return;
    }

    const uniTarget = e.target.closest('[data-open-uni]');
    if (uniTarget) {
      e.preventDefault();
      void openUniversalModal(uniTarget.dataset.openUni);
      return;
    }

    const uniCatBtn = e.target.closest('[data-uni-cat]');
    if (uniCatBtn) {
      el('universal-search-input').value = '';
      void loadUniversalCategory(uniCatBtn.dataset.uniCat, null, false);
      return;
    }

    const eraBtn = e.target.closest('[data-era]');
    if (eraBtn) {
      state.era = eraBtn.dataset.era;
      state.visibleCount = PAGE_STEP;
      renderDirectory();
      return;
    }

    const alphaBtn = e.target.closest('[data-letter]');
    if (alphaBtn && !alphaBtn.disabled) {
      state.letter = alphaBtn.dataset.letter;
      state.visibleCount = PAGE_STEP;
      renderDirectory();
      return;
    }

    const monthBtn = e.target.closest('[data-month]');
    if (monthBtn) {
      state.selectedMonth = Number(monthBtn.dataset.month);
      renderCalendar();
      return;
    }

    const mtypeBtn = e.target.closest('[data-filter-miracle]');
    if (mtypeBtn) {
      state.miracle = mtypeBtn.dataset.filterMiracle;
      state.era = 'all';
      state.letter = 'all';
      state.visibleCount = PAGE_STEP;
      el('filter-miracle').value = state.miracle;
      renderDirectory();
      el('explore').scrollIntoView({ behavior: 'smooth' });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-open-saint]') && e.target.tagName !== 'BUTTON') {
      openSaintModal(e.target.dataset.openSaint);
    }
    if (e.key === 'Enter' && e.target.matches('[data-open-uni]') && e.target.tagName !== 'BUTTON') {
      void openUniversalModal(e.target.dataset.openUni);
    }
    if (e.key === 'Escape' && (state.activeSaintId || state.activeUniversalTitle)) {
      closeSaintModal();
    } else if (e.key === 'ArrowRight' && state.activeSaintId) {
      navigateModal(1);
    } else if (e.key === 'ArrowLeft' && state.activeSaintId) {
      navigateModal(-1);
    } else if (e.key === '/' && !state.activeSaintId && !state.activeUniversalTitle && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      el('explore').scrollIntoView({ behavior: 'smooth' });
      window.setTimeout(() => el('filter-search').focus(), 220);
    }
  });

  el('hero-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = el('hero-search-input').value;
    state.search = q;
    state.letter = 'all';
    state.visibleCount = PAGE_STEP;
    el('filter-search').value = q;
    renderDirectory();
    if (q.trim().length >= 2) {
      el('universal-search-input').value = q;
      void loadUniversalSearch(q, 'saints', 0, false);
    }
    el('explore').scrollIntoView({ behavior: 'smooth' });
  });

  el('universal-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = el('universal-search-input').value;
    const mode = el('universal-mode').value;
    if (q.trim().length < 2) {
      void loadUniversalCategory(state.uniCategory, null, false);
      return;
    }
    void loadUniversalSearch(q, mode, 0, false);
  });

  el('filter-search').addEventListener('input', (e) => {
    state.search = e.target.value;
    el('hero-search-input').value = state.search;
    state.visibleCount = PAGE_STEP;
    renderDirectory();
  });

  el('filter-region').addEventListener('change', (e) => {
    state.region = e.target.value;
    state.visibleCount = PAGE_STEP;
    renderDirectory();
  });

  el('filter-miracle').addEventListener('change', (e) => {
    state.miracle = e.target.value;
    state.visibleCount = PAGE_STEP;
    renderDirectory();
  });

  el('filter-sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderDirectory();
  });

  el('reset-filters-btn').addEventListener('click', resetFilters);
  el('empty-reset-btn').addEventListener('click', resetFilters);

  el('theme-toggle').addEventListener('click', toggleTheme);
  el('quick-search-btn').addEventListener('click', () => {
    el('explore').scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => el('filter-search').focus(), 220);
  });
  el('mobile-menu-btn').addEventListener('click', () => {
    el('nav-links').classList.toggle('open');
  });
  el('nav-links').addEventListener('click', () => {
    el('nav-links').classList.remove('open');
  });

  el('saint-modal').addEventListener('click', (e) => {
    if (e.target === el('saint-modal')) closeSaintModal();
  });
  el('modal-close-btn').addEventListener('click', closeSaintModal);
  el('modal-prev-btn').addEventListener('click', () => navigateModal(-1));
  el('modal-next-btn').addEventListener('click', () => navigateModal(1));
  el('font-dec-btn').addEventListener('click', () => {
    state.readerFontPx = Math.max(14, state.readerFontPx - 1);
    el('modal-content').style.setProperty('--reader-size', `${state.readerFontPx}px`);
  });
  el('font-inc-btn').addEventListener('click', () => {
    state.readerFontPx = Math.min(22, state.readerFontPx + 1);
    el('modal-content').style.setProperty('--reader-size', `${state.readerFontPx}px`);
  });
  el('copy-link-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Direct link copied to clipboard');
    } catch {
      showToast('Copy the URL from your address bar to share');
    }
  });
  el('print-btn').addEventListener('click', () => window.print());

  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#saint/')) {
      const id = location.hash.slice('#saint/'.length);
      openSaintModal(id, false);
    }
  });
}

function init() {
  el('stat-saints').textContent = String(SAINTS.length);
  el('stat-miracles').textContent = String(getTotalMiracles());

  renderTodaySpotlight();
  renderSpotlightGallery();
  populateFilterControls();
  renderDirectory();
  renderCalendar();
  renderMiracleTypes();
  renderUniversalTabs();
  bindEvents();

  void loadUniversalCategory('catholic-saints', null, false);

  if (location.hash.startsWith('#saint/')) {
    const id = location.hash.slice('#saint/'.length);
    openSaintModal(id, false);
  }
}

init();
