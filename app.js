import {
  SAINTS,
  ERAS,
  REGIONS,
  MIRACLE_CATEGORIES,
  MIRACLE_SPOTLIGHTS,
  MONTHS
} from './data/index.js';
import { CATHOLIC_BIBLE_BOOKS, FEATURED_PASSAGES } from './data/bible-index.js';
import { UI_TRANSLATIONS, WORLD_LANGUAGES } from './data/i18n.js?v=20261226p';
import { answerQuestion } from './assistant.js';
import { initWebGLScene } from './scene3d.js?v=20261226p';
import { ECUMENICAL_COUNCILS, VATICAN_II_DOCUMENTS, APPROVED_APPARITIONS } from './data/councils.js?v=20261226p';

const FALLBACK_PORTRAIT = './assets/logo.jpg';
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
  theme: 'dark',
  // World Language state
  lang: 'en',
  wikiLang: 'en',
  // Universal 10,000+ live archive state
  uniCategory: 'catholic-saints',
  uniQuery: '',
  uniMode: 'saints',
  uniItems: [],
  uniContinue: null,
  uniNextOffset: null,
  uniTotalHits: null,
  uniLoading: false,
  // Catholic Bible state
  bibleBookNr: 43, // Start at Gospel of John 1
  bibleChapter: 1,
  bibleTranslation: 'drc',
  bibleFontPx: 18,
  bibleVerses: [],
  bibleTab: 'all',
  bibleBookSearch: '',
  bibleVerseFilter: ''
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

// Escape HTML first, then safely render *italic* editorial phrases (zero XSS risk)
function formatRichText(str) {
  return escapeHtml(str).replace(/\*([^*\n]{1,120})\*/g, '<em>$1</em>');
}

function safeHttpUrl(url, fallback = '') {
  if (!url) return fallback;
  const trimmed = String(url).trim();
  if (trimmed.startsWith('./') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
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
  showToast._timer = window.setTimeout(() => toast.classList.remove('show'), 2500);
}

function getEraLabel(eraId) {
  return ERAS.find((e) => e.id === eraId) || { label: eraId, numeral: '•' };
}

function cleanSortName(saint) {
  return saint.name.replace(/^Sts?\.\s+(Pope\s+|Sir\s+)?/i, '').trim();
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
// SCROLL ANIMATIONS, PROGRESS BAR, PARALLAX & BACK TO TOP
// =====================================================================
function initScrollExperience() {
  const progressBar = el('scroll-progress');
  const header = el('site-header');
  const heroBg = el('hero-bg');
  const topBtn = el('back-to-top');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let ticking = false;
  function updateScroll() {
    const y = window.scrollY || 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progressBar) {
      progressBar.style.width = `${Math.min(100, (y / max) * 100)}%`;
    }
    if (header) {
      header.classList.toggle('scrolled', y > 24);
    }
    if (topBtn) {
      topBtn.classList.toggle('visible', y > 520);
    }
    const hudChapter = el('hud-chapter');
    if (hudChapter) {
      hudChapter.classList.toggle('visible', y > 160);
    }
    if (heroBg && !reducedMotion && y < 900) {
      heroBg.style.transform = `translate3d(0, ${y * 0.16}px, 0) scale(1.04)`;
    }
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateScroll);
      ticking = true;
    }
  }, { passive: true });
  updateScroll();

  if (topBtn) {
    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const revealEls = document.querySelectorAll('.reveal');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((node) => node.classList.add('in-view'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          if (entry.target.classList.contains('manifesto-section')) {
            animateAllStatCounters();
          }
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' });

    revealEls.forEach((node) => observer.observe(node));
  }

  initInteractiveMotion(reducedMotion);
}

let statsAnimated = false;
function animateCounter(node, target, duration = 1250) {
  if (!node || !Number.isFinite(target) || target <= 0) return;
  const start = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = Math.round(target * eased);
    node.textContent = current.toLocaleString();
    if (t < 1) {
      window.requestAnimationFrame(frame);
    } else {
      node.textContent = target.toLocaleString();
    }
  }
  window.requestAnimationFrame(frame);
}

function animateAllStatCounters() {
  if (statsAnimated) return;
  statsAnimated = true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const saintsTarget = SAINTS.length;
  const miraclesTarget = getTotalMiracles();
  const catalogTarget = catalogState.loaded ? catalogState.entries.length : parseInt((el('stat-catalog')?.textContent || '0').replace(/,/g, ''), 10);
  animateCounter(el('stat-saints'), saintsTarget, 1000);
  animateCounter(el('stat-miracles'), miraclesTarget, 1150);
  animateCounter(el('stat-catalog'), catalogTarget, 1500);
}

function initInteractiveMotion(reducedMotion) {
  if (reducedMotion || window.matchMedia('(hover: none)').matches) return;

  // Pointer-reactive subtle parallax on the 3D hero collage
  const hero = document.querySelector('.hero');
  const collage = el('hero-collage');
  if (hero && collage) {
    let raf = 0;
    hero.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        collage.style.transform = `translate3d(${(nx * 14).toFixed(1)}px, ${(ny * 10).toFixed(1)}px, 0) rotateY(${(nx * 4.5).toFixed(2)}deg) rotateX(${(-ny * 3.5).toFixed(2)}deg)`;
        raf = 0;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      collage.style.transform = '';
    });
  }

  // Cursor-tracking radial spotlight glow + real 3D perspective hover tilt on glass cards
  let activeTiltCard = null;
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.tilt-card, .saint-card, .artwork-card, .cat-entry, .mtype-card, .cal-card, .uni-card, .feast-today-card');
    if (activeTiltCard && activeTiltCard !== card) {
      activeTiltCard.style.removeProperty('--tilt-x');
      activeTiltCard.style.removeProperty('--tilt-y');
      activeTiltCard = null;
    }
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    card.style.setProperty('--mx', `${lx}px`);
    card.style.setProperty('--my', `${ly}px`);

    if (rect.width >= 140 && rect.height >= 90) {
      const px = lx / Math.max(1, rect.width) - 0.5;
      const py = ly / Math.max(1, rect.height) - 0.5;
      const maxDeg = card.classList.contains('holo-card') ? 10 : card.classList.contains('bento-tile') ? 4.5 : 6;
      card.style.setProperty('--tilt-x', `${(-py * maxDeg).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(px * maxDeg).toFixed(2)}deg`);
      activeTiltCard = card;
    }
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    if (activeTiltCard) {
      activeTiltCard.style.removeProperty('--tilt-x');
      activeTiltCard.style.removeProperty('--tilt-y');
      activeTiltCard = null;
    }
  });

  // Live Scroll-Driven HUD Chapter Indicator
  const hudNum = el('hud-num');
  const hudLabel = el('hud-label');
  const sections = [
    { id: 'top', num: '01', label: 'ORIGIN' },
    { id: 'manifesto', num: '02', label: 'ARCHIVE' },
    { id: 'miracles-gallery', num: '03', label: 'GALLERY' },
    { id: 'explore', num: '04', label: 'SAINTS' },
    { id: 'bible', num: '05', label: 'SCRIPTURE' },
    { id: 'universal', num: '06', label: 'INDEX 15K' },
    { id: 'calendar', num: '07', label: 'CALENDAR' },
    { id: 'guide', num: '08', label: 'PROTOCOL' },
    { id: 'councils', num: '09', label: 'COUNCILS' }
  ];
  if (hudNum && hudLabel && 'IntersectionObserver' in window) {
    const chObs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const hit = sections.find((s) => s.id === entry.target.id);
          if (hit) {
            hudNum.textContent = hit.num;
            hudLabel.textContent = hit.label;
          }
        }
      }
    }, { rootMargin: '-38% 0px -52% 0px', threshold: 0 });
    for (const s of sections) {
      const node = el(s.id);
      if (node) chObs.observe(node);
    }
  }
}

// =====================================================================
// WORLD LANGUAGE SWITCHER (REAL FULL-PAGE TRANSLATION · 109 LANGUAGES)
// Uses Google Translate's official translate.goog web proxy for 100%
// full-page translation (every saint, miracle, Bible verse, modal, and
// button) across Android, iOS, Windows, macOS, and Linux—zero cookie
// failures! Falls back instantly to built-in UI dictionaries offline.
// =====================================================================
const RTL_LANGS = new Set(['ar', 'ur', 'he', 'fa', 'ps', 'sd', 'yi', 'ku']);
const PROD_ORIGIN = 'https://miraclesp.xyz/';
const TRANSLATE_PROXY_ORIGIN = 'https://miraclesp-xyz.translate.goog/';

function isTranslateProxyHost() {
  return location.hostname.endsWith('.translate.goog');
}

function isProductionHost() {
  return location.hostname === 'miraclesp.xyz' || location.hostname === 'www.miraclesp.xyz' || isTranslateProxyHost();
}

function buildTranslateProxyUrl(code) {
  const tl = encodeURIComponent(code);
  return `${TRANSLATE_PROXY_ORIGIN}?_x_tr_sl=en&_x_tr_tl=${tl}&_x_tr_hl=${tl}&_x_tr_pto=wapp`;
}

function getProxyActiveLang() {
  if (!isTranslateProxyHost()) return null;
  const params = new URLSearchParams(location.search);
  return params.get('_x_tr_tl') || null;
}

function applyBuiltInUiPack(code) {
  const pack = UI_TRANSLATIONS[code] || UI_TRANSLATIONS.en;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n;
    if (pack[key]) node.textContent = pack[key];
  });
  const heroTitleEl = el('hero-title');
  if (heroTitleEl) {
    if (code === 'en') {
      heroTitleEl.innerHTML = 'Miracles<br />that make people<br /><span class="hero-accent">wonder</span>';
    } else if (pack.heroTitle) {
      heroTitleEl.innerHTML = pack.heroTitle;
    }
  }
  const heroInput = el('hero-search-input');
  if (heroInput && pack.searchPlaceholder) heroInput.placeholder = pack.searchPlaceholder;
}

function getCurrentWikiHost() {
  const host = state.wikiLang || 'en';
  return `https://${host}.wikipedia.org/w/api.php`;
}

function applyLanguage(code, toastMsg = true, allowRedirect = false) {
  const langObj = WORLD_LANGUAGES.find((l) => l.code === code) || WORLD_LANGUAGES[0];
  state.lang = langObj.code;
  state.wikiLang = langObj.wiki || 'en';

  document.documentElement.lang = langObj.code;
  document.documentElement.dir = RTL_LANGS.has(langObj.code) ? 'rtl' : 'ltr';
  el('lang-code-label').textContent = langObj.code.toUpperCase().slice(0, 2);

  // Update full-page Google Translate link inside modal
  const fullLink = el('google-translate-full-link');
  if (fullLink) {
    if (langObj.code === 'en') {
      fullLink.href = PROD_ORIGIN;
      fullLink.textContent = 'View Original English ↗';
    } else {
      fullLink.href = buildTranslateProxyUrl(langObj.code);
      fullLink.textContent = `Translate Full Site (${langObj.name}) ↗`;
    }
  }

  // Always apply the selected language's built-in UI pack immediately
  // (never silently revert a user's choice back to English!)
  applyBuiltInUiPack(langObj.code);
  renderLanguageGrid(el('lang-search-input')?.value || '');

  // On the live domain or inside translate.goog, route cleanly through
  // Google Translate's official full-page proxy so EVERY word translates!
  if (allowRedirect && isProductionHost()) {
    if (langObj.code === 'en') {
      if (isTranslateProxyHost()) {
        window.location.href = PROD_ORIGIN;
      } else if (toastMsg) {
        showToast('Language set to English');
      }
      return;
    }
    const currentProxyLang = getProxyActiveLang();
    if (currentProxyLang !== langObj.code) {
      if (toastMsg) {
        showToast(`Opening full ${langObj.name} translation…`);
      }
      window.location.href = buildTranslateProxyUrl(langObj.code);
      return;
    }
  }

  if (state.uniQuery) {
    void loadUniversalSearch(state.uniQuery, state.uniMode, 0, false);
  }

  if (toastMsg) {
    if (langObj.code === 'en') {
      showToast('Language set to English');
    } else if (isTranslateProxyHost()) {
      showToast(`Showing full page in ${langObj.native} (${langObj.name})`);
    } else if (UI_TRANSLATIONS[langObj.code]) {
      showToast(`Switched UI to ${langObj.native} — tap "Translate Full Site ↗" for Google full-page translation`);
    } else {
      showToast(`Wikipedia set to ${langObj.name} — tap "Translate Full Site ↗" for full-page translation`);
    }
  }
}

function renderLanguageGrid(query = '') {
  const q = query.trim().toLowerCase();
  const filtered = WORLD_LANGUAGES.filter((l) =>
    !q || l.name.toLowerCase().includes(q) || l.native.toLowerCase().includes(q) || l.code.toLowerCase().includes(q)
  );

  el('lang-grid').innerHTML = filtered.map((l) => `
    <button class="lang-option ${state.lang === l.code ? 'active' : ''}" type="button" data-pick-lang="${escapeHtml(l.code)}">
      <strong>${escapeHtml(l.native)}</strong>
      <span>${escapeHtml(l.name)}${UI_TRANSLATIONS[l.code] ? ' · Built-in' : ''}</span>
    </button>
  `).join('');
}

function openLangModal() {
  renderLanguageGrid('');
  const m = el('lang-modal');
  m.classList.add('open');
  m.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  window.setTimeout(() => el('lang-search-input')?.focus(), 120);
}

function closeLangModal() {
  const m = el('lang-modal');
  m.classList.remove('open');
  m.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

// =====================================================================
// HERO & FEAST DAY SPOTLIGHT
// =====================================================================
function renderTodaySpotlight(overrideSaint = null) {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();

  let featured = overrideSaint || SAINTS.find((s) => s.feastMonth === m && s.feastDate === d);
  let label = overrideSaint ? `Featured Spotlight &middot; ${escapeHtml(overrideSaint.feastDay || 'Special')}` : `Today's Feast &middot; ${MONTHS[m - 1]} ${d}`;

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
      <p class="feast-today-desc">${formatRichText(featured.shortSummary)}</p>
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
        <p class="artwork-desc">${formatRichText(item.explanation)}</p>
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
// CURATED DIRECTORY (105+ SAINTS)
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
        saint.name, saint.fullName, saint.title, saint.origin, saint.region,
        saint.feastDay, saint.shortSummary, ...saint.patronage, ...saint.symbols,
        ...saint.story,
        ...saint.miracles.map((m) => `${m.title} ${m.type} ${m.description} ${m.explanation}`),
        saint.explanation.historicalContext, saint.explanation.spiritualMeaning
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
        <div class="saint-portrait${!saint.image ? ' is-fallback' : ''}">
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
          <p class="saint-card-dates">${escapeHtml(saint.lived)}${saint.origin && !saint.title.toLowerCase().includes(saint.origin.toLowerCase().slice(0, 16)) && !saint.origin.toLowerCase().includes(saint.title.toLowerCase().slice(0, 16)) ? ` &middot; ${escapeHtml(saint.origin)}` : ''}</p>
          <p class="saint-card-summary">${formatRichText(saint.shortSummary)}</p>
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

  document.querySelectorAll('#era-tabs .era-chip').forEach((btn) => {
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
// COMPLETE 73-BOOK CATHOLIC BIBLE READER (DRC + WEB)
// =====================================================================
function initBibleControls() {
  el('featured-passages').innerHTML = FEATURED_PASSAGES.map((p) => `
    <button class="passage-chip" type="button" data-bible-jump="${p.nr}:${p.chapter}">${escapeHtml(p.label)}</button>
  `).join('');

  el('bible-book-select').innerHTML = CATHOLIC_BIBLE_BOOKS.map((b) =>
    `<option value="${b.nr}">${escapeHtml(b.name)}${b.deuterocanon ? ' ★' : ''} (${b.testament})</option>`
  ).join('');

  renderBibleChapterOptions();
  renderBibleBooksGrid();
}

function renderBibleChapterOptions() {
  const book = CATHOLIC_BIBLE_BOOKS.find((b) => b.nr === state.bibleBookNr) || CATHOLIC_BIBLE_BOOKS[0];
  el('bible-book-select').value = String(book.nr);
  el('bible-chapter-select').innerHTML = Array.from({ length: book.chapters }, (_, i) =>
    `<option value="${i + 1}">Chapter ${i + 1}</option>`
  ).join('');
  el('bible-chapter-select').value = String(Math.min(state.bibleChapter, book.chapters));
}

function renderBibleBooksGrid() {
  const q = state.bibleBookSearch.trim().toLowerCase();
  const list = CATHOLIC_BIBLE_BOOKS.filter((b) => {
    if (state.bibleTab === 'OT' && b.testament !== 'OT') return false;
    if (state.bibleTab === 'NT' && b.testament !== 'NT') return false;
    if (state.bibleTab === 'deut' && !b.deuterocanon) return false;
    if (q) {
      return `${b.name} ${b.group} ${b.summary}`.toLowerCase().includes(q);
    }
    return true;
  });

  el('bible-books-grid').innerHTML = list.map((b) => `
    <button class="book-card ${b.nr === state.bibleBookNr ? 'active' : ''}" type="button" data-bible-book="${b.nr}">
      <div class="book-card-top">
        <span class="book-group">${escapeHtml(b.group)}</span>
        ${b.deuterocanon ? '<span class="deut-pill">Deuterocanon</span>' : ''}
      </div>
      <div class="book-name">${escapeHtml(b.name)}</div>
      <p class="book-ch-count">${b.chapters} chapter${b.chapters === 1 ? '' : 's'}</p>
      <p class="book-summary">${escapeHtml(b.summary)}</p>
    </button>
  `).join('');

  document.querySelectorAll('[data-bible-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bibleTab === state.bibleTab);
  });
}

function renderBibleVerses() {
  const book = CATHOLIC_BIBLE_BOOKS.find((b) => b.nr === state.bibleBookNr) || CATHOLIC_BIBLE_BOOKS[0];
  const container = el('bible-verses');
  container.style.setProperty('--bible-size', `${state.bibleFontPx}px`);

  const q = state.bibleVerseFilter.trim().toLowerCase();
  const filtered = state.bibleVerses.filter((v) =>
    !q || String(v.verse).includes(q) || v.text.toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    container.innerHTML = `<p class="bible-loading">No verses match "${escapeHtml(q)}" in ${escapeHtml(book.name)} ${state.bibleChapter}.</p>`;
    return;
  }

  container.innerHTML = filtered.map((v) => `
    <span class="verse-line" data-copy-verse="${escapeHtml(`${book.name} ${state.bibleChapter}:${v.verse} — "${v.text.trim()}"`)}">
      <sup class="verse-num">${escapeHtml(v.verse)}</sup>${escapeHtml(v.text.trim())}
    </span>
  `).join('');
}

async function loadBibleChapter(nr, chapter, scrollToReader = false) {
  const book = CATHOLIC_BIBLE_BOOKS.find((b) => b.nr === Number(nr)) || CATHOLIC_BIBLE_BOOKS[0];
  const ch = Math.max(1, Math.min(Number(chapter) || 1, book.chapters));
  state.bibleBookNr = book.nr;
  state.bibleChapter = ch;
  state.bibleVerseFilter = '';
  el('bible-verse-filter').value = '';

  renderBibleChapterOptions();
  renderBibleBooksGrid();

  el('bible-meta').textContent = `${book.testament === 'OT' ? 'Old Testament' : 'New Testament'} · ${book.group}${book.deuterocanon ? ' · Deuterocanonical' : ''}`;
  el('bible-chapter-title').textContent = `${book.name} ${ch}`;
  el('bible-summary').textContent = book.summary;
  el('bible-verses').innerHTML = `<p class="bible-loading">Loading ${escapeHtml(book.name)} Chapter ${ch}…</p>`;

  if (scrollToReader) {
    el('bible-reader').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  try {
    let verses = [];
    if (state.bibleTranslation === 'drc') {
      const resp = await fetch(`https://api.getbible.net/v2/douayrheims/${book.nr}/${ch}.json`);
      if (!resp.ok) throw new Error('DRC fetch failed');
      const data = await resp.json();
      verses = (data.verses || []).map((v) => ({ verse: v.verse, text: v.text }));
    } else {
      const resp = await fetch(`https://bible-api.com/${encodeURIComponent(book.webName)}+${ch}?translation=web`);
      if (!resp.ok) throw new Error('WEB fetch failed');
      const data = await resp.json();
      verses = (data.verses || []).map((v) => ({ verse: v.verse, text: v.text }));
    }
    state.bibleVerses = verses;
    renderBibleVerses();
  } catch {
    // Automatic secondary fallback between DRC and WEB
    try {
      const fallbackUrl = state.bibleTranslation === 'drc'
        ? `https://bible-api.com/${encodeURIComponent(book.webName)}+${ch}?translation=web`
        : `https://api.getbible.net/v2/douayrheims/${book.nr}/${ch}.json`;
      const resp = await fetch(fallbackUrl);
      if (!resp.ok) throw new Error('Fallback failed');
      const data = await resp.json();
      state.bibleVerses = (data.verses || []).map((v) => ({ verse: v.verse, text: v.text }));
      renderBibleVerses();
    } catch {
      el('bible-verses').innerHTML = `<p class="bible-loading">Could not load Scripture right now. You can read directly at <a href="https://bible.usccb.org/bible" target="_blank" rel="noopener noreferrer">USCCB Bible &nearr;</a>.</p>`;
    }
  }
}

function stepBibleChapter(delta) {
  const idx = CATHOLIC_BIBLE_BOOKS.findIndex((b) => b.nr === state.bibleBookNr);
  const book = CATHOLIC_BIBLE_BOOKS[idx];
  if (!book) return;
  const nextCh = state.bibleChapter + delta;
  if (nextCh >= 1 && nextCh <= book.chapters) {
    void loadBibleChapter(book.nr, nextCh);
  } else if (delta > 0 && idx + 1 < CATHOLIC_BIBLE_BOOKS.length) {
    void loadBibleChapter(CATHOLIC_BIBLE_BOOKS[idx + 1].nr, 1);
  } else if (delta < 0 && idx - 1 >= 0) {
    const prevBook = CATHOLIC_BIBLE_BOOKS[idx - 1];
    void loadBibleChapter(prevBook.nr, prevBook.chapters);
  }
}

// =====================================================================
// UNIVERSAL 10,000+ LIVE SAINTS & MIRACLES EXPLORER (MULTILINGUAL!)
// =====================================================================
function safeWikiLang(code) {
  const s = String(code || 'en').trim().toLowerCase();
  return /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(s) ? s : 'en';
}

function normalizeDirectWikiPage(p, wikiLang) {
  const imgFile = p.pageimage || null;
  const host = safeWikiLang(wikiLang);
  return {
    title: p.title || '',
    extract: (p.extract || '').trim(),
    description: p.description || '',
    thumb: p.thumbnail?.source ? p.thumbnail.source.split('?')[0] : null,
    imageFile: imgFile,
    commonsUrl: imgFile ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(imgFile)}` : null,
    sourceUrl: p.fullurl || `https://${host}.wikipedia.org/wiki/${encodeURIComponent((p.title || '').replace(/ /g, '_'))}`
  };
}

async function fetchWikiDirect(directParams, wikiLang = 'en') {
  const host = safeWikiLang(wikiLang);
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...directParams });
  const resp = await fetch(`https://${host}.wikipedia.org/w/api.php?${qs.toString()}`);
  if (!resp.ok) throw new Error('Archive unavailable');
  return await resp.json();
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
    status.textContent = 'No live entries found for this filter. Try another search term or switch back to English.';
    grid.innerHTML = '';
    moreWrap.innerHTML = '';
    return;
  }

  if (state.uniQuery) {
    const hitsLabel = state.uniTotalHits ? ` from ~${state.uniTotalHits.toLocaleString()} indexed articles` : '';
    status.innerHTML = `Showing <strong>${state.uniItems.length}</strong> live results (${state.wikiLang.toUpperCase()}) for &ldquo;${escapeHtml(state.uniQuery)}&rdquo;${hitsLabel}`;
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

    const data = await fetchWikiDirect(directParams, 'en');
    const items = (data.query?.pages || []).filter((p) => p.ns === 0).map((p) => normalizeDirectWikiPage(p, 'en'));
    state.uniItems = append ? [...state.uniItems, ...items] : items;
    state.uniContinue = data.continue?.gcmcontinue || null;
    state.uniNextOffset = null;
  } catch {
    el('universal-status').textContent = 'Live archive temporarily unreachable. Browse all 105 curated flagship saints above.';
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

  const wLang = state.wikiLang || 'en';
  try {
    const scopedQ = wLang === 'en'
      ? (mode === 'miracles'
        ? `${clean} Catholic miracle OR apparition OR shrine`
        : `${clean} Catholic saint OR martyr OR blessed`)
      : clean;
    const data = await fetchWikiDirect({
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
    }, wLang);

    const items = (data.query?.pages || [])
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .map((p) => normalizeDirectWikiPage(p, wLang));

    state.uniItems = append ? [...state.uniItems, ...items] : items;
    state.uniNextOffset = data.continue?.gsroffset ?? null;
    state.uniTotalHits = data.query?.searchinfo?.totalhits ?? null;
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

  const wLang = state.uniQuery ? (state.wikiLang || 'en') : 'en';
  try {
    const data = await fetchWikiDirect({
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
    }, wLang);

    const page = normalizeDirectWikiPage((data.query?.pages || [])[0] || { title }, wLang);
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
          <p class="prose-text" style="font-size:0.94rem;">Loaded live from the public Wikipedia &amp; Wikimedia Commons archive.</p>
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
// FEAST DAY CALENDAR & MIRACLE TAXONOMY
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
    .filter((s) => s.feastMonth === state.selectedMonth && s.feastDate >= 1 && s.feastDay !== 'See Source Archive')
    .sort((a, b) => a.feastDate - b.feastDate);

  el('calendar-grid').innerHTML = saintsInMonth.map((s) => {
    const isToday = s.feastMonth === todayMonth && s.feastDate === todayDate;
    return `
      <button class="cal-card ${isToday ? 'today' : ''}" type="button" data-open-saint="${escapeHtml(s.id)}">
        <img
          class="cal-thumb${!s.image ? ' is-fallback' : ''}"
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
                ${(m.sourceUrl || saint.sourceUrl) ? `<div style="margin-top:8px;"><a class="link-subtle" href="${safeHttpUrl(m.sourceUrl || saint.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source for this entry &nearr;</a></div>` : ''}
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
        <h3>Entry Source &amp; Reference Links</h3>
        <div class="sources-box">
          <ul class="sources-list">
            <li>
              <span><strong>Encyclopedia Biography:</strong> ${escapeHtml(saint.sourceTitle)}</span>
              <a href="${safeHttpUrl(saint.sourceUrl)}" target="_blank" rel="noopener noreferrer">Read Source &nearr;</a>
            </li>
            ${saint.commonsUrl ? `
              <li>
                <span><strong>Image File (author &amp; licence on linked page):</strong> Wikimedia Commons (${escapeHtml(saint.imageFile?.replaceAll('_', ' ') || 'File')})</span>
                <a href="${safeHttpUrl(saint.commonsUrl)}" target="_blank" rel="noopener noreferrer">Inspect File &nearr;</a>
              </li>
            ` : ''}
            <li>
              <span><strong>Official Vatican &amp; Canonization Directory:</strong> Dicastery for the Causes of Saints</span>
              <a href="https://www.causesanti.va/en.html" target="_blank" rel="noopener noreferrer">causesanti.va &nearr;</a>
            </li>
            <li>
              <span><strong>Historical Reference (early 1900s edition):</strong> New Advent — check newer facts against Vatican / Dicastery pages</span>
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

  if (pushHash) history.replaceState(null, '', `#saint/${saint.id}`);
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
  document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
  el('theme-icon-moon').style.display = state.theme === 'dark' ? 'none' : 'block';
  el('theme-icon-sun').style.display = state.theme === 'dark' ? 'block' : 'none';
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const openTarget = e.target.closest('[data-open-saint]');
    if (openTarget) { e.preventDefault(); openSaintModal(openTarget.dataset.openSaint); return; }

    const uniTarget = e.target.closest('[data-open-uni]');
    if (uniTarget) { e.preventDefault(); void openUniversalModal(uniTarget.dataset.openUni); return; }

    const uniCatBtn = e.target.closest('[data-uni-cat]');
    if (uniCatBtn) { el('universal-search-input').value = ''; void loadUniversalCategory(uniCatBtn.dataset.uniCat, null, false); return; }

    const eraBtn = e.target.closest('[data-era]');
    if (eraBtn) { state.era = eraBtn.dataset.era; state.visibleCount = PAGE_STEP; renderDirectory(); return; }

    const alphaBtn = e.target.closest('[data-letter]');
    if (alphaBtn && !alphaBtn.disabled) { state.letter = alphaBtn.dataset.letter; state.visibleCount = PAGE_STEP; renderDirectory(); return; }

    const monthBtn = e.target.closest('[data-month]');
    if (monthBtn) { state.selectedMonth = Number(monthBtn.dataset.month); renderCalendar(); return; }

    const mtypeBtn = e.target.closest('[data-filter-miracle]');
    if (mtypeBtn) {
      state.miracle = mtypeBtn.dataset.filterMiracle;
      state.era = 'all'; state.letter = 'all'; state.visibleCount = PAGE_STEP;
      el('filter-miracle').value = state.miracle;
      renderDirectory();
      el('explore').scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const bibleTabBtn = e.target.closest('[data-bible-tab]');
    if (bibleTabBtn) { state.bibleTab = bibleTabBtn.dataset.bibleTab; renderBibleBooksGrid(); return; }

    const bibleBookBtn = e.target.closest('[data-bible-book]');
    if (bibleBookBtn) { void loadBibleChapter(Number(bibleBookBtn.dataset.bibleBook), 1, true); return; }

    const bibleJump = e.target.closest('[data-bible-jump]');
    if (bibleJump) {
      const [nr, ch] = bibleJump.dataset.bibleJump.split(':').map(Number);
      void loadBibleChapter(nr, ch, true);
      return;
    }

    const verseTarget = e.target.closest('[data-copy-verse]');
    if (verseTarget) {
      const text = verseTarget.dataset.copyVerse;
      navigator.clipboard?.writeText(text)
        .then(() => showToast('Verse copied to clipboard'))
        .catch(() => showToast('Tap and hold to copy verse'));
      return;
    }

    const pickLang = e.target.closest('[data-pick-lang]');
    if (pickLang) {
      applyLanguage(pickLang.dataset.pickLang, true, true);
      closeLangModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-open-saint]') && e.target.tagName !== 'BUTTON') {
      openSaintModal(e.target.dataset.openSaint);
    }
    if (e.key === 'Enter' && e.target.matches('[data-open-uni]') && e.target.tagName !== 'BUTTON') {
      void openUniversalModal(e.target.dataset.openUni);
    }
    if (e.key === 'Escape') {
      if (el('lang-modal').classList.contains('open')) closeLangModal();
      else if (state.activeSaintId || state.activeUniversalTitle) closeSaintModal();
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
    state.search = q; state.letter = 'all'; state.visibleCount = PAGE_STEP;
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
    if (q.trim().length < 2) { void loadUniversalCategory(state.uniCategory, null, false); return; }
    void loadUniversalSearch(q, mode, 0, false);
  });

  el('filter-search').addEventListener('input', (e) => {
    state.search = e.target.value; el('hero-search-input').value = state.search;
    state.visibleCount = PAGE_STEP; renderDirectory();
  });
  el('filter-region').addEventListener('change', (e) => { state.region = e.target.value; state.visibleCount = PAGE_STEP; renderDirectory(); });
  el('filter-miracle').addEventListener('change', (e) => { state.miracle = e.target.value; state.visibleCount = PAGE_STEP; renderDirectory(); });
  el('filter-sort').addEventListener('change', (e) => { state.sort = e.target.value; renderDirectory(); });
  el('reset-filters-btn').addEventListener('click', resetFilters);
  el('empty-reset-btn').addEventListener('click', resetFilters);

  // Bible controls
  el('bible-book-select').addEventListener('change', (e) => void loadBibleChapter(Number(e.target.value), 1));
  el('bible-chapter-select').addEventListener('change', (e) => void loadBibleChapter(state.bibleBookNr, Number(e.target.value)));
  el('bible-translation-select').addEventListener('change', (e) => {
    state.bibleTranslation = e.target.value;
    void loadBibleChapter(state.bibleBookNr, state.bibleChapter);
  });
  el('bible-prev-ch').addEventListener('click', () => stepBibleChapter(-1));
  el('bible-next-ch').addEventListener('click', () => stepBibleChapter(1));
  el('bible-font-dec').addEventListener('click', () => { state.bibleFontPx = Math.max(14, state.bibleFontPx - 1); renderBibleVerses(); });
  el('bible-font-inc').addEventListener('click', () => { state.bibleFontPx = Math.min(26, state.bibleFontPx + 1); renderBibleVerses(); });
  el('bible-verse-filter').addEventListener('input', (e) => { state.bibleVerseFilter = e.target.value; renderBibleVerses(); });
  el('bible-book-search').addEventListener('input', (e) => { state.bibleBookSearch = e.target.value; renderBibleBooksGrid(); });

  // Language picker modal
  el('lang-btn').addEventListener('click', openLangModal);
  el('lang-close-btn').addEventListener('click', closeLangModal);
  el('lang-modal').addEventListener('click', (e) => { if (e.target === el('lang-modal')) closeLangModal(); });
  el('lang-search-input').addEventListener('input', (e) => renderLanguageGrid(e.target.value));

  // Header & modal controls
  el('theme-toggle').addEventListener('click', toggleTheme);
  el('quick-search-btn').addEventListener('click', () => {
    el('explore').scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => el('filter-search').focus(), 220);
  });
  const mobileMenuBtn = el('mobile-menu-btn');
  const navLinksEl = el('nav-links');
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
  mobileMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = navLinksEl.classList.toggle('open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });
  navLinksEl.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
      navLinksEl.classList.remove('open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('click', (e) => {
    if (navLinksEl.classList.contains('open') && !e.target.closest('.header-inner')) {
      navLinksEl.classList.remove('open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinksEl.classList.contains('open')) {
      navLinksEl.classList.remove('open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }
  });

  el('saint-modal').addEventListener('click', (e) => { if (e.target === el('saint-modal')) closeSaintModal(); });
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
    try { await navigator.clipboard.writeText(window.location.href); showToast('Direct link copied to clipboard'); }
    catch { showToast('Copy the URL from your address bar to share'); }
  });
  el('print-btn').addEventListener('click', () => window.print());

  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#saint/')) openSaintModal(location.hash.slice('#saint/'.length), false);
  });

  // Ask MIRACLESPROOF AI Studio drawer
  const aiFab = el('ai-fab');
  const aiDrawer = el('ai-drawer');
  const aiClose = el('ai-close-btn');
  const aiClear = el('ai-clear-btn');
  const aiForm = el('ai-form');
  const aiInput = el('ai-input');
  const aiMessages = el('ai-messages');
  const aiSend = el('ai-send-btn');
  const aiStatusPill = el('ai-status-pill');
  const aiStatusText = el('ai-status-text');
  const aiWelcomeHtml = aiMessages ? aiMessages.innerHTML : '';

  function setAiStatus(text, busy) {
    if (aiStatusText) aiStatusText.textContent = text;
    if (aiStatusPill) aiStatusPill.classList.toggle('is-busy', Boolean(busy));
  }

  function formatChatTime() {
    try {
      return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function toggleAiDrawer(forceOpen) {
    if (!aiDrawer) return;
    const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !aiDrawer.classList.contains('open');
    aiDrawer.classList.toggle('open', isOpen);
    aiDrawer.setAttribute('aria-hidden', String(!isOpen));
    document.body.classList.toggle('ai-open', isOpen && window.innerWidth <= 640);
    if (isOpen && window.innerWidth > 640) {
      window.setTimeout(() => aiInput?.focus(), 180);
    }
  }

  function scrollAiToBottom() {
    if (aiMessages) {
      window.requestAnimationFrame(() => {
        aiMessages.scrollTop = aiMessages.scrollHeight;
      });
    }
  }

  async function submitAiQuestion(raw) {
    const q = (raw || '').trim();
    if (!q || !aiMessages) return;

    const userWrap = document.createElement('div');
    userWrap.className = 'ai-msg-row ai-row-user';
    const userBubble = document.createElement('div');
    userBubble.className = 'ai-msg ai-msg-user';
    userBubble.textContent = q;
    const userMeta = document.createElement('span');
    userMeta.className = 'ai-msg-time';
    userMeta.textContent = formatChatTime();
    userWrap.appendChild(userBubble);
    userWrap.appendChild(userMeta);
    aiMessages.appendChild(userWrap);

    const botWrap = document.createElement('div');
    botWrap.className = 'ai-msg-row ai-row-bot';
    const botMeta = document.createElement('div');
    botMeta.className = 'ai-bot-meta';
    botMeta.innerHTML = '<span class="ai-bot-dot" aria-hidden="true">&#10013;</span><span>MIRACLESPROOF</span><span class="ai-msg-time">' + escapeHtml(formatChatTime()) + '</span>';
    const loadingBubble = document.createElement('div');
    loadingBubble.className = 'ai-msg ai-msg-bot';
    loadingBubble.innerHTML = '<div class="ai-typing" aria-label="Searching"><span></span><span></span><span></span><em>Searching archive &amp; AI…</em></div>';
    botWrap.appendChild(botMeta);
    botWrap.appendChild(loadingBubble);
    aiMessages.appendChild(botWrap);
    scrollAiToBottom();

    if (aiInput) aiInput.value = '';
    if (aiSend) aiSend.disabled = true;
    setAiStatus('Thinking…', true);
    try {
      const reply = await answerQuestion(q, state.wikiLang || 'en');
      loadingBubble.innerHTML = reply.html;
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ai-copy-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(loadingBubble.innerText.replace(/\s*Copy\s*$/, '').trim());
          copyBtn.textContent = 'Copied';
          window.setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
        } catch {
          copyBtn.textContent = 'Unavailable';
        }
      });
      botMeta.appendChild(copyBtn);
    } catch {
      loadingBubble.textContent = 'Sorry, I could not search right now. Please try again.';
    } finally {
      if (aiSend) aiSend.disabled = false;
      setAiStatus('Ready', false);
      scrollAiToBottom();
    }
  }

  aiFab?.addEventListener('click', () => toggleAiDrawer());
  aiClose?.addEventListener('click', () => toggleAiDrawer(false));
  aiClear?.addEventListener('click', () => {
    if (aiMessages) {
      aiMessages.innerHTML = aiWelcomeHtml;
      setAiStatus('Ready', false);
      aiInput?.focus();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && aiDrawer?.classList.contains('open')) {
      toggleAiDrawer(false);
    }
  });
  aiForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    void submitAiQuestion(aiInput.value);
  });
  aiMessages?.addEventListener('click', (e) => {
    const promptBtn = e.target.closest('[data-ai-prompt]');
    if (promptBtn) {
      void submitAiQuestion(promptBtn.dataset.aiPrompt);
      return;
    }
    const openSaintBtn = e.target.closest('[data-open-saint], [data-open-uni], [data-bible-jump]');
    if (openSaintBtn && window.innerWidth <= 760) {
      toggleAiDrawer(false);
    }
  });
}

// =====================================================================
// 12,018 STORED OFFLINE SAINTS & MIRACLES CATALOG
// Instant client-side search, category filter & A–Z browsing in <10ms.
// =====================================================================
const catalogState = {
  loaded: false,
  categories: {},
  entries: [],
  counts: {},
  cat: 'all',
  letter: 'all',
  query: '',
  visible: 48
};

function renderCatalogTabs() {
  const tabs = el('catalog-cat-tabs');
  if (!tabs) return;
  const order = ['cs', 'ct', 'cm', 'mr', 'ma', 'bl', 'dr', 'vn', 'ps', 'mj', 'in'];
  const total = catalogState.entries.length;
  const chips = [
    `<button class="era-chip ${catalogState.cat === 'all' ? 'active' : ''}" type="button" data-cat10k="all">All (${total.toLocaleString()})</button>`
  ];
  for (const code of order) {
    const n = catalogState.counts[code] || 0;
    if (!n) continue;
    chips.push(
      `<button class="era-chip ${catalogState.cat === code ? 'active' : ''}" type="button" data-cat10k="${escapeHtml(code)}">${escapeHtml(catalogState.categories[code] || code)} (${n.toLocaleString()})</button>`
    );
  }
  tabs.innerHTML = chips.join('');
}

function renderCatalogAlpha() {
  const bar = el('catalog-alpha-bar');
  if (!bar) return;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  bar.innerHTML = `
    <span class="alpha-label">A–Z:</span>
    <button class="alpha-btn ${catalogState.letter === 'all' ? 'active' : ''}" type="button" data-cat10k-letter="all">All</button>
    ${letters.map((ch) => `<button class="alpha-btn ${catalogState.letter === ch ? 'active' : ''}" type="button" data-cat10k-letter="${ch}">${ch}</button>`).join('')}
  `;
}

function renderCatalog10k() {
  const grid = el('catalog-grid');
  const status = el('catalog-status');
  const moreWrap = el('catalog-more-wrap');
  if (!grid || !status || !moreWrap) return;

  if (!catalogState.loaded) {
    status.textContent = 'Loading stored 15,103 saints & miracles catalog…';
    return;
  }

  const q = catalogState.query.trim().toLowerCase();
  const filtered = catalogState.entries.filter(([title, code]) => {
    if (catalogState.cat !== 'all' && code !== catalogState.cat) return false;
    if (catalogState.letter !== 'all') {
      const clean = title.replace(/^(Saint|St\.|Blessed|Venerable|Pope)\s+/i, '');
      const ch = (clean[0] || title[0] || '').toUpperCase();
      if (ch !== catalogState.letter) return false;
    }
    if (q && !title.toLowerCase().includes(q)) return false;
    return true;
  });

  const shown = filtered.slice(0, catalogState.visible);
  status.innerHTML = filtered.length === catalogState.entries.length
    ? `Showing <strong>${shown.length.toLocaleString()}</strong> of <strong>${catalogState.entries.length.toLocaleString()}</strong> stored saints, blesseds, martyrs &amp; miracles (tap any entry for full story &amp; real image)`
    : `Found <strong>${filtered.length.toLocaleString()}</strong> matching entries${filtered.length > shown.length ? ` (showing ${shown.length.toLocaleString()})` : ''}`;

  if (filtered.length === 0) {
    grid.innerHTML = '<p class="bible-loading">No matching entries. Try clearing the letter or category filter.</p>';
    moreWrap.innerHTML = '';
    return;
  }

  grid.innerHTML = shown.map(([title, code]) => `
    <button class="cat-entry" type="button" data-open-uni="${escapeHtml(title)}">
      <span class="cat-entry-badge">${escapeHtml(catalogState.categories[code] || 'Archive')}</span>
      <span class="cat-entry-title">${escapeHtml(title)}</span>
    </button>
  `).join('');

  if (filtered.length > shown.length) {
    const rem = filtered.length - shown.length;
    moreWrap.innerHTML = `<button class="btn-primary btn-ember" type="button" id="cat10k-more-btn">Load 48 More (${rem.toLocaleString()} remaining)</button>`;
    el('cat10k-more-btn').addEventListener('click', () => {
      catalogState.visible += 48;
      renderCatalog10k();
    });
  } else {
    moreWrap.innerHTML = '';
  }

  renderCatalogTabs();
  renderCatalogAlpha();
}

async function initCatalog10k() {
  try {
    const resp = await fetch('./data/catalog-10k.json?v=20261226p');
    if (!resp.ok) throw new Error('Catalog fetch failed');
    const data = await resp.json();
    catalogState.categories = data.categories || {};
    catalogState.entries = data.entries || [];
    catalogState.counts = {};
    for (const [, code] of catalogState.entries) {
      catalogState.counts[code] = (catalogState.counts[code] || 0) + 1;
    }
    catalogState.loaded = true;

    const totalStr = catalogState.entries.length.toLocaleString();
    if (el('stat-catalog')) el('stat-catalog').textContent = totalStr;
    if (el('catalog-total-eyebrow')) el('catalog-total-eyebrow').textContent = totalStr;
    renderCatalog10k();
  } catch {
    if (el('catalog-status')) {
      el('catalog-status').textContent = 'Could not load offline catalog — switch to Live Photo Gallery to browse.';
    }
  }

  // Bind catalog interactions
  document.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-uni-view]');
    if (viewBtn) {
      const view = viewBtn.dataset.uniView;
      el('uni-mode-catalog').classList.toggle('active', view === 'catalog');
      el('uni-mode-gallery').classList.toggle('active', view === 'gallery');
      el('catalog-panel').hidden = view !== 'catalog';
      el('live-gallery-panel').hidden = view !== 'gallery';
      return;
    }
    const catBtn = e.target.closest('[data-cat10k]');
    if (catBtn) {
      catalogState.cat = catBtn.dataset.cat10k;
      catalogState.visible = 48;
      renderCatalog10k();
      return;
    }
    const letterBtn = e.target.closest('[data-cat10k-letter]');
    if (letterBtn) {
      catalogState.letter = letterBtn.dataset.cat10kLetter;
      catalogState.visible = 48;
      renderCatalog10k();
    }
  });

  el('catalog-search-input')?.addEventListener('input', (e) => {
    catalogState.query = e.target.value;
    catalogState.visible = 48;
    renderCatalog10k();
  });

  el('catalog-reset-btn')?.addEventListener('click', () => {
    catalogState.cat = 'all';
    catalogState.letter = 'all';
    catalogState.query = '';
    catalogState.visible = 48;
    if (el('catalog-search-input')) el('catalog-search-input').value = '';
    renderCatalog10k();
  });
}

async function loadExtendedSaints() {
  try {
    const resp = await fetch('./data/extended-saints.json?v=20261226p');
    if (!resp.ok) return;
    const extras = await resp.json();
    if (!Array.isArray(extras) || extras.length === 0) return;

    const existingIds = new Set(SAINTS.map((s) => s.id));
    let added = 0;
    for (const s of extras) {
      if (!s || !s.id || existingIds.has(s.id)) continue;
      existingIds.add(s.id);
      SAINTS.push(s);
      added++;
    }
    if (added === 0) return;

    const saintsStr = SAINTS.length.toLocaleString();
    const miraclesStr = getTotalMiracles().toLocaleString();
    if (el('stat-saints')) el('stat-saints').textContent = saintsStr;
    if (el('stat-miracles')) el('stat-miracles').textContent = miraclesStr;
    const catStr = catalogState.loaded ? catalogState.entries.length.toLocaleString() : '14,580';
    const subD = document.querySelector('.ai-sub-desktop');
    const subM = document.querySelector('.ai-sub-mobile');
    if (subD) subD.textContent = `${saintsStr} Saints · 73-Book Bible · ${catStr} Index`;
    if (subM) subM.textContent = `${saintsStr} Saints · 73 Books · 15K+`;

    populateFilterControls();
    renderDirectory();
    renderMiracleTypes();
    renderCalendar();
  } catch {
    // Graceful fallback: keep the 105 core hand-curated saints active
  }
}

function init() {
  el('stat-saints').textContent = SAINTS.length.toLocaleString();
  el('stat-miracles').textContent = getTotalMiracles().toLocaleString();

  renderTodaySpotlight();
  renderSpotlightGallery();
  populateFilterControls();
  renderDirectory();
  initBibleControls();
  renderCalendar();
  renderMiracleTypes();
  renderUniversalTabs();
  const proxyLang = getProxyActiveLang();
  if (proxyLang && proxyLang !== 'en') {
    applyLanguage(proxyLang, false, false);
  } else {
    applyLanguage('en', false, false);
  }
  bindEvents();
  initScrollExperience();
  initWebGLScene();
  initCouncils();
  initAdminStudio();
  void fetchLiveSiteConfig();
  void loadExtendedSaints();
  void initCatalog10k();

  void loadBibleChapter(43, 1, false); // Start calmly at Gospel of John 1
  void loadUniversalCategory('catholic-saints', null, false);

  if (location.hash.startsWith('#saint/')) {
    openSaintModal(location.hash.slice('#saint/'.length), false);
  }
}


// =====================================================================
// SECURE ADMIN STUDIO (Cloudflare Worker Secrets Auth — Zero Repo Passwords)
// =====================================================================
const ADMIN_WORKER_URL = 'https://miraclesproof-admin.jionuj09.workers.dev';
let adminSessionToken = null;

function applySiteConfigOverrides(cfg) {
  if (!cfg || typeof cfg !== 'object') return;
  if (typeof cfg.banner === 'string' && cfg.banner.trim()) {
    let banner = document.getElementById('site-announcement-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'site-announcement-banner';
      banner.className = 'site-announcement-banner';
      banner.setAttribute('role', 'status');
      const mainEl = document.querySelector('main');
      mainEl?.parentNode?.insertBefore(banner, mainEl);
    }
    banner.textContent = cfg.banner.trim().slice(0, 160);
    banner.hidden = false;
  } else {
    const existing = document.getElementById('site-announcement-banner');
    if (existing) existing.hidden = true;
  }
  if (typeof cfg.eyebrow === 'string' && cfg.eyebrow.trim()) {
    const node = document.querySelector('[data-i18n="heroEyebrow"]');
    if (node) node.textContent = cfg.eyebrow.trim().slice(0, 70);
  }
  if (typeof cfg.lead === 'string' && cfg.lead.trim()) {
    const node = document.querySelector('[data-i18n="heroLead"]');
    if (node) node.textContent = cfg.lead.trim().slice(0, 320);
  }
  if (typeof cfg.spotlight === 'string' && cfg.spotlight.trim()) {
    const match = SAINTS.find((s) => s.id === cfg.spotlight.trim());
    if (match) renderTodaySpotlight(match);
  }
}

async function fetchLiveSiteConfig() {
  // Only fetch live config once the owner deploys & connects the private Admin Worker
  try {
    if (localStorage.getItem('mp_admin_worker_ready') !== '1') return;
  } catch { return; }
  try {
    const resp = await fetch(`${ADMIN_WORKER_URL}/config`, { method: 'GET' });
    if (!resp.ok) return;
    const data = await resp.json();
    applySiteConfigOverrides(data);
  } catch {
    // Admin Worker optional — silent no-op when not yet deployed
  }
}

function initAdminStudio() {
  const openBtn = el('open-admin-btn');
  const modal = el('admin-modal');
  const closeBtn = el('admin-close-btn');
  const loginForm = el('admin-login-form');
  const loginStatus = el('admin-login-status');
  const dash = el('admin-dashboard');
  const logoutBtn = el('admin-logout-btn');
  const editorForm = el('admin-editor-form');
  const saveStatus = el('admin-save-status');

  if (!modal) return;

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  openBtn?.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
  if (location.hash === '#admin') openModal();

  // Instant active underline feedback on primary nav clicks
  document.querySelectorAll('.nav-links a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.nav-links a').forEach((a) => a.classList.remove('active'));
      link.classList.add('active');
    });
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = el('admin-user')?.value.trim() || '';
    const password = el('admin-pass')?.value || '';
    if (!username || !password) return;
    if (loginStatus) {
      loginStatus.className = 'admin-status';
      loginStatus.textContent = 'Verifying via private Cloudflare Worker…';
    }
    try {
      const resp = await fetch(`${ADMIN_WORKER_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.token) {
        if (loginStatus) {
          loginStatus.className = 'admin-status is-error';
          loginStatus.textContent = data.error || 'Invalid credentials or Worker not yet configured.';
        }
        return;
      }
      adminSessionToken = data.token;
      try { localStorage.setItem('mp_admin_worker_ready', '1'); } catch {}
      el('admin-pass').value = '';
      loginForm.hidden = true;
      dash.hidden = false;
      if (data.config) {
        if (el('cfg-banner')) el('cfg-banner').value = data.config.banner || '';
        if (el('cfg-eyebrow')) el('cfg-eyebrow').value = data.config.eyebrow || '';
        if (el('cfg-lead')) el('cfg-lead').value = data.config.lead || '';
        if (el('cfg-spotlight')) el('cfg-spotlight').value = data.config.spotlight || '';
      }
    } catch {
      if (loginStatus) {
        loginStatus.className = 'admin-status is-error';
        loginStatus.textContent = 'Admin Worker is not deployed yet. Deploy the Cloudflare Worker script with your private secret password to enable live login & editing.';
      }
    }
  });

  logoutBtn?.addEventListener('click', () => {
    adminSessionToken = null;
    dash.hidden = true;
    loginForm.hidden = false;
    if (loginStatus) loginStatus.textContent = 'Signed out safely.';
  });

  editorForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!adminSessionToken) return;
    const payload = {
      banner: el('cfg-banner')?.value.trim() || '',
      eyebrow: el('cfg-eyebrow')?.value.trim() || '',
      lead: el('cfg-lead')?.value.trim() || '',
      spotlight: el('cfg-spotlight')?.value.trim() || ''
    };
    if (saveStatus) {
      saveStatus.className = 'admin-status';
      saveStatus.textContent = 'Publishing live changes…';
    }
    try {
      const resp = await fetch(`${ADMIN_WORKER_URL}/config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminSessionToken}`
        },
        body: JSON.stringify(payload)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        if (saveStatus) {
          saveStatus.className = 'admin-status is-error';
          saveStatus.textContent = data.error || 'Could not save changes. Please sign in again.';
        }
        return;
      }
      applySiteConfigOverrides(payload);
      if (saveStatus) {
        saveStatus.className = 'admin-status is-ok';
        saveStatus.textContent = 'Published live for all visitors!';
      }
    } catch {
      if (saveStatus) {
        saveStatus.className = 'admin-status is-error';
        saveStatus.textContent = 'Network error saving changes.';
      }
    }
  });
}


// =====================================================================
// OFFICIAL ECUMENICAL COUNCILS, VATICAN II & APPROVED APPARITIONS
// =====================================================================
let activeCouncilTab = 'vatican2';

function renderCouncils() {
  const grid = el('councils-grid');
  if (!grid) return;
  if (activeCouncilTab === 'vatican2') {
    grid.innerHTML = VATICAN_II_DOCUMENTS.map((d) => `
      <article class="council-card">
        <div class="council-meta">
          <span class="council-badge">${escapeHtml(d.type)}</span>
          <span class="council-date">${escapeHtml(d.date)}</span>
        </div>
        <h3 class="council-title">${escapeHtml(d.latin)}</h3>
        <p class="council-sub">${escapeHtml(d.english)}</p>
        <p class="council-desc">${escapeHtml(d.summary)}</p>
        <a class="link-subtle council-link" href="${safeHttpUrl(d.url)}" target="_blank" rel="noopener noreferrer">Read on vatican.va &nearr;</a>
      </article>
    `).join('');
  } else if (activeCouncilTab === 'councils') {
    grid.innerHTML = ECUMENICAL_COUNCILS.map((c) => `
      <article class="council-card">
        <div class="council-meta">
          <span class="council-badge">Council #${c.num}</span>
          <span class="council-date">${escapeHtml(c.year)}</span>
        </div>
        <h3 class="council-title">${escapeHtml(c.name)}</h3>
        <p class="council-sub">Pope: ${escapeHtml(c.pope)}</p>
        <p class="council-desc">${escapeHtml(c.focus)}</p>
        <a class="link-subtle council-link" href="${safeHttpUrl(c.url)}" target="_blank" rel="noopener noreferrer">Reference Source &nearr;</a>
      </article>
    `).join('');
  } else {
    grid.innerHTML = APPROVED_APPARITIONS.map((a) => `
      <article class="council-card">
        <div class="council-meta">
          <span class="council-badge approved">${escapeHtml(a.year)}</span>
          <span class="council-date">${escapeHtml(a.location)}</span>
        </div>
        <h3 class="council-title">${escapeHtml(a.name)}</h3>
        <p class="council-sub">${escapeHtml(a.status)}</p>
        <a class="link-subtle council-link" href="${safeHttpUrl(a.url)}" target="_blank" rel="noopener noreferrer">Reference Page &nearr;</a>
      </article>
    `).join('');
  }
}

function initCouncils() {
  const wrap = el('councils-tabs');
  if (!wrap) return;
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-council-tab]');
    if (!btn) return;
    activeCouncilTab = btn.dataset.councilTab;
    wrap.querySelectorAll('.uni-mode-btn').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    renderCouncils();
  });
  renderCouncils();
}

init();
