// =====================================================================
// SANCTORALIS ASSISTANT — Client-Side Smart Catholic Q&A Engine
// Zero API keys, zero data stored remotely, strict XSS escaping.
// Answers from:
//   1. All 105 curated saints, 151 miracles, quotes, prayers & feast days
//   2. The complete 73-book Catholic Bible (live DRC/WEB verse lookup)
//   3. Live Wikipedia / Wikimedia Commons fallback (in selected language)
// =====================================================================

import { SAINTS, MONTHS } from './data/index.js';
import { CATHOLIC_BIBLE_BOOKS } from './data/bible-index.js';

const STOP_WORDS = new Set([
  'the', 'is', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'at', 'by', 'and', 'or',
  'who', 'what', 'when', 'where', 'why', 'how', 'tell', 'me', 'about', 'show',
  'give', 'can', 'you', 'please', 'find', 'read', 'saint', 'saints', 'st',
  'catholic', 'christian', 'did', 'does', 'are', 'was', 'were', 'with', 'from',
  'that', 'this', 'my', 'our', 'any', 'some', 'more', 'info', 'explain', 'story',
  'miracle', 'miracles', 'say', 'says', 'verse', 'chapter', 'book'
]);

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmt(s) {
  return esc(s).replace(/\*([^*\n]{1,120})\*/g, '<em>$1</em>');
}

function safeUrl(u) {
  if (!u) return '';
  try {
    const p = new URL(String(u));
    return p.protocol === 'https:' || p.protocol === 'http:' ? esc(p.href) : '';
  } catch {
    return '';
  }
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s:]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function scoreSaint(saint, rawQuery, tokens) {
  const q = rawQuery.toLowerCase();
  const nameClean = saint.name.toLowerCase().replace(/^sts?\.\s+/, '');
  let score = 0;

  if (q.includes(nameClean) && nameClean.length >= 3) score += 45;
  const fullLow = saint.fullName.toLowerCase();
  const patronLow = saint.patronage.join(' ').toLowerCase();
  const originLow = `${saint.origin} ${saint.region}`.toLowerCase();
  const titleLow = saint.title.toLowerCase();
  const miracleLow = saint.miracles.map((m) => `${m.title} ${m.type} ${m.description} ${m.explanation}`).join(' ').toLowerCase();
  const storyLow = `${saint.shortSummary} ${saint.story.join(' ')} ${saint.explanation.historicalContext} ${saint.explanation.spiritualMeaning}`.toLowerCase();

  for (const t of tokens) {
    if (nameClean.includes(t)) score += 18;
    if (fullLow.includes(t)) score += 10;
    if (patronLow.includes(t)) score += 14;
    if (titleLow.includes(t)) score += 9;
    if (originLow.includes(t)) score += 10;
    if (miracleLow.includes(t)) score += 6;
    if (storyLow.includes(t)) score += 2;
  }

  // Helpful synonyms for common user questions
  if (/indian|india|kerala|tamil|goa/.test(q) && saint.region === 'Asia & India') {
    if (/india|kerala|tamil|goa|vasai|mumbai|kolkata/.test(originLow)) score += 22;
  }
  if (/lost|missing|keys|find/.test(q) && saint.id === 'anthony-of-padua') score += 30;
  if (/impossible|hopeless|desperate/.test(q) && (saint.id === 'jude-thaddeus' || saint.id === 'rita-of-cascia')) score += 28;
  if (/internet|computer|coding|gaming|millennial|2025/.test(q) && saint.id === 'carlo-acutis') score += 32;
  if (/mountaineer|hiking|2025|alps/.test(q) && saint.id === 'pier-giorgio-frassati') score += 30;
  if (/animal|bird|ecology|nature|environment/.test(q) && saint.id === 'francis-of-assisi') score += 26;
  if (/music|sing|choir/.test(q) && (saint.id === 'cecilia' || saint.id === 'hildegard-of-bingen')) score += 24;
  if (/travel|driver|road|flight|safe journey/.test(q) && saint.id === 'christopher') score += 28;
  if (/doctor|nurse|medicine|physician|sick/.test(q) && (saint.id === 'luke' || saint.id === 'gianna-beretta-molla' || saint.id === 'padre-pio')) score += 16;
  if (/student|exam|school|study|teacher/.test(q) && (saint.id === 'thomas-aquinas' || saint.id === 'john-bosco' || saint.id === 'kuriakose-elias-chavara' || saint.id === 'joseph-of-cupertino')) score += 22;
  if (/mother|childbirth|pregnant|baby/.test(q) && (saint.id === 'gerard-majella' || saint.id === 'gianna-beretta-molla' || saint.id === 'monica' || saint.id === 'anne')) score += 24;

  return score;
}

function findBibleReference(rawQuery) {
  const q = rawQuery.toLowerCase();
  // Match patterns like "John 3:16", "1 Corinthians 13", "Psalm 23", "Tobit 12"
  const sortedBooks = [...CATHOLIC_BIBLE_BOOKS].sort((a, b) => b.name.length - a.name.length);
  for (const book of sortedBooks) {
    const names = [book.name.toLowerCase(), book.webName.toLowerCase()];
    if (book.name === 'Psalms') names.push('psalm');
    if (book.name === 'Sirach (Ecclesiasticus)') names.push('sirach', 'ecclesiasticus');
    if (book.name === 'Song of Songs') names.push('song of solomon');
    if (book.name === 'Acts of the Apostles') names.push('acts');

    for (const alias of names) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}\\s+(\\d{1,3})(?::(\\d{1,3})(?:-(\\d{1,3}))?)?\\b`, 'i');
      const m = q.match(re);
      if (m) {
        const chapter = Math.min(Math.max(1, Number(m[1])), book.chapters);
        const verseStart = m[2] ? Number(m[2]) : null;
        const verseEnd = m[3] ? Number(m[3]) : verseStart;
        return { book, chapter, verseStart, verseEnd };
      }
    }
  }
  if (/beatitudes/.test(q)) {
    const mt = CATHOLIC_BIBLE_BOOKS.find((b) => b.nr === 40);
    return { book: mt, chapter: 5, verseStart: 1, verseEnd: 12 };
  }
  if (/magnificat/.test(q)) {
    const lk = CATHOLIC_BIBLE_BOOKS.find((b) => b.nr === 42);
    return { book: lk, chapter: 1, verseStart: 46, verseEnd: 55 };
  }
  return null;
}

async function fetchBibleSnippet(ref) {
  try {
    const resp = await fetch(`https://api.getbible.net/v2/douayrheims/${ref.book.nr}/${ref.chapter}.json`);
    if (resp.ok) {
      const data = await resp.json();
      let verses = (data.verses || []).map((v) => ({ verse: Number(v.verse), text: v.text.trim() }));
      if (ref.verseStart) {
        verses = verses.filter((v) => v.verse >= ref.verseStart && v.verse <= (ref.verseEnd || ref.verseStart));
      } else {
        verses = verses.slice(0, 6);
      }
      return { translation: 'Douay-Rheims Catholic Bible (DRC)', verses };
    }
  } catch {
    // Fallback below
  }
  const resp = await fetch(`https://bible-api.com/${encodeURIComponent(ref.book.webName)}+${ref.chapter}?translation=web`);
  const data = await resp.json();
  let verses = (data.verses || []).map((v) => ({ verse: Number(v.verse), text: v.text.trim() }));
  if (ref.verseStart) {
    verses = verses.filter((v) => v.verse >= ref.verseStart && v.verse <= (ref.verseEnd || ref.verseStart));
  } else {
    verses = verses.slice(0, 6);
  }
  return { translation: 'World English Bible (WEB)', verses };
}

function safeWikiLang(code) {
  const s = String(code || 'en').trim().toLowerCase();
  return /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(s) ? s : 'en';
}

async function fetchWikiAnswer(query, wikiLang = 'en') {
  const host = safeWikiLang(wikiLang);
  const qs = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    generator: 'search',
    gsrsearch: host === 'en' ? `${query} Catholic` : query,
    gsrlimit: '2',
    prop: 'pageimages|extracts|description|info',
    inprop: 'url',
    piprop: 'thumbnail|name',
    pithumbsize: '400',
    exintro: '1',
    explaintext: '1',
    exchars: '460',
    exlimit: '2'
  });
  const resp = await fetch(`https://${host}.wikipedia.org/w/api.php?${qs.toString()}`);
  if (!resp.ok) return null;
  const data = await resp.json();
  const pages = (data.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages[0] || null;
}

export async function answerQuestion(rawQuery, wikiLang = 'en') {
  const q = rawQuery.trim();
  const low = q.toLowerCase();

  // 1. Greeting
  if (/^(hi|hy|hello|hey|good morning|good evening|peace|namaste)\b[!. ]*$/.test(low)) {
    return {
      html: `<p>Peace be with you! Ask me anything about <strong>105+ curated Catholic saints</strong>, their <strong>miracles &amp; explanations</strong>, <strong>patron saints</strong>, <strong>prayers</strong>, the <strong>73-book Catholic Bible</strong> (e.g., <em>Psalm 23</em> or <em>John 3:16</em>), or any saint worldwide.</p>`
    };
  }

  // 2. Today's Saint / Feast Day
  if (/today'?s?\s*(saint|feast)|feast\s*today|who\s*is\s*today/.test(low)) {
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const match = SAINTS.find((s) => s.feastMonth === m && s.feastDate === d);
    if (match) {
      return {
        html: `
          <p>Today (<strong>${esc(MONTHS[m - 1])} ${d}</strong>) the archive highlights <strong>${esc(match.name)}</strong> — <em>${esc(match.title)}</em>.</p>
          <p>${fmt(match.shortSummary)}</p>
          <div class="ai-actions">
            <button class="ai-chip-btn" type="button" data-open-saint="${esc(match.id)}">Read Story &amp; Miracles &rarr;</button>
          </div>`
      };
    }
  }

  // 3. Bible Structure / Deuterocanon question
  if (/how many books|deuterocanon|73 books|catholic bible books/.test(low)) {
    const deut = CATHOLIC_BIBLE_BOOKS.filter((b) => b.deuterocanon).map((b) => b.name).join(', ');
    return {
      html: `
        <p>The Catholic Bible contains <strong>73 books</strong>: <strong>46 in the Old Testament</strong> and <strong>27 in the New Testament</strong>.</p>
        <p>It includes the <strong>7 Deuterocanonical books</strong>: ${esc(deut)}.</p>
        <div class="ai-actions">
          <a class="ai-chip-btn" href="#bible">Open Full Bible Reader &rarr;</a>
        </div>`
    };
  }

  // 4. Specific Bible Reference Lookup (live DRC/WEB verses!)
  const bibleRef = findBibleReference(q);
  if (bibleRef) {
    try {
      const res = await fetchBibleSnippet(bibleRef);
      const cite = `${bibleRef.book.name} ${bibleRef.chapter}${bibleRef.verseStart ? `:${bibleRef.verseStart}${bibleRef.verseEnd && bibleRef.verseEnd !== bibleRef.verseStart ? `–${bibleRef.verseEnd}` : ''}` : ''}`;
      return {
        html: `
          <p><strong>${esc(cite)}</strong> <span class="ai-muted">(${esc(res.translation)})</span></p>
          <div class="ai-verse-box">
            ${res.verses.map((v) => `<p><sup>${esc(v.verse)}</sup> ${esc(v.text)}</p>`).join('')}
          </div>
          <div class="ai-actions">
            <button class="ai-chip-btn" type="button" data-bible-jump="${bibleRef.book.nr}:${bibleRef.chapter}">Read Full Chapter &rarr;</button>
          </div>`
      };
    } catch {
      // fall through
    }
  }

  // 5. Indian saints overview
  if (/saints?\s+(of|from|in)\s+india|indian saints|kerala saints/.test(low)) {
    const india = SAINTS.filter((s) => s.region === 'Asia & India' && /india|kerala|tamil|goa|vasai|kolkata/i.test(s.origin));
    return {
      html: `
        <p>Here are the <strong>${india.length} Saints connected to India</strong> in the curated archive:</p>
        <ul class="ai-list">
          ${india.map((s) => `<li><strong>${esc(s.name)}</strong> (${esc(s.feastDay)}) &mdash; ${esc(s.origin)}</li>`).join('')}
        </ul>
        <div class="ai-actions">
          ${india.slice(0, 4).map((s) => `<button class="ai-chip-btn" type="button" data-open-saint="${esc(s.id)}">${esc(s.name)}</button>`).join('')}
        </div>`
    };
  }

  // 6. Score against all 105 curated saints
  const tokens = tokenize(q);
  const ranked = SAINTS
    .map((s) => ({ s, score: scoreSaint(s, q, tokens) }))
    .filter((x) => x.score >= 12)
    .sort((a, b) => b.score - a.score);

  if (ranked.length > 0 && ranked[0].score >= 22) {
    const top = ranked[0].s;
    const wantsPrayer = /prayer|pray/.test(low);
    const wantsMiracle = /miracle|healing|sign|apparition|stigmata/.test(low);

    if (wantsPrayer) {
      return {
        html: `
          <p><strong>Short Prayer to ${esc(top.name)}</strong> (Feast: ${esc(top.feastDay)}):</p>
          <blockquote class="ai-quote">&ldquo;${fmt(top.prayer)}&rdquo;</blockquote>
          <div class="ai-actions">
            <button class="ai-chip-btn" type="button" data-open-saint="${esc(top.id)}">Open Full Profile &rarr;</button>
          </div>`
      };
    }

    if (wantsMiracle && top.miracles.length > 0) {
      const m = top.miracles[0];
      return {
        html: `
          <p><strong>${esc(top.name)} — ${esc(m.title)}</strong> <span class="ai-muted">(${esc(m.type)})</span></p>
          <p>${fmt(m.description)}</p>
          <p><strong>Explanation:</strong> ${fmt(m.explanation)}</p>
          <div class="ai-actions">
            <button class="ai-chip-btn" type="button" data-open-saint="${esc(top.id)}">See All ${top.miracles.length} Miracle(s) &rarr;</button>
          </div>`
      };
    }

    const others = ranked.slice(1, 3).map((x) => x.s);
    return {
      html: `
        <div class="ai-saint-preview">
          ${top.image ? `<img src="${safeUrl(top.image)}" alt="${esc(top.name)}" referrerpolicy="no-referrer" />` : ''}
          <div>
            <strong>${esc(top.name)}</strong>
            <div class="ai-muted">${esc(top.title)} &middot; Feast: ${esc(top.feastDay)}</div>
          </div>
        </div>
        <p>${fmt(top.shortSummary)}</p>
        <p><strong>Patronage:</strong> ${esc(top.patronage.join(', '))}</p>
        ${top.miracles[0] ? `<p><strong>Notable Miracle:</strong> ${fmt(top.miracles[0].title)} &mdash; <em>${esc(top.miracles[0].type)}</em></p>` : ''}
        <div class="ai-actions">
          <button class="ai-chip-btn" type="button" data-open-saint="${esc(top.id)}">Read Story &amp; Explanations &rarr;</button>
          ${others.map((o) => `<button class="ai-chip-btn secondary" type="button" data-open-saint="${esc(o.id)}">${esc(o.name)}</button>`).join('')}
        </div>`
    };
  }

  // 7. Live Cloudflare AI Worker proxy (NVIDIA LLM — key kept secret on Cloudflare)
  try {
    const aiText = await callCloudflareAI(q);
    if (aiText) {
      return {
        html: `
          ${formatAiText(aiText)}
          <div class="ai-muted" style="margin-top:6px;font-size:0.74rem;">Answered by MIRACLESPROOF AI &middot; Always verify Church teaching with Vatican &amp; Scripture sources.</div>`
      };
    }
  } catch {
    // Graceful fallback to live Wikipedia below
  }

  // 8. Live Wikipedia / Wikimedia Commons global fallback (covers 15,000+ saints & miracles!)
  try {
    const wikiPage = await fetchWikiAnswer(q, wikiLang || 'en');
    if (wikiPage && wikiPage.extract) {
      const thumb = wikiPage.thumbnail?.source ? wikiPage.thumbnail.source.split('?')[0] : null;
      const srcUrl = wikiPage.fullurl || `https://${safeWikiLang(wikiLang)}.wikipedia.org/wiki/${encodeURIComponent(wikiPage.title.replace(/ /g, '_'))}`;
      return {
        html: `
          <div class="ai-saint-preview">
            ${thumb ? `<img src="${safeUrl(thumb)}" alt="${esc(wikiPage.title)}" referrerpolicy="no-referrer" />` : ''}
            <div>
              <strong>${esc(wikiPage.title)}</strong>
              <div class="ai-muted">${esc(wikiPage.description || 'Global Archive Result')}</div>
            </div>
          </div>
          <p>${esc(wikiPage.extract)}</p>
          <div class="ai-actions">
            <button class="ai-chip-btn" type="button" data-open-uni="${esc(wikiPage.title)}">Open in Reader &rarr;</button>
            <a class="ai-chip-btn secondary" href="${safeUrl(srcUrl)}" target="_blank" rel="noopener noreferrer">Source &nearr;</a>
          </div>`
      };
    }
  } catch {
    // Graceful offline reply below
  }

  // 9. Helpful fallback
  return {
    html: `<p>I couldn’t find an exact match for <em>&ldquo;${esc(q)}&rdquo;</em> right now. Try asking about a saint (e.g. <em>&ldquo;St. Francis of Assisi miracles&rdquo;</em>), a topic (<em>&ldquo;patron of lost things&rdquo;</em>, <em>&ldquo;Saints of India&rdquo;</em>), or any Bible verse (<em>&ldquo;Psalm 23&rdquo;</em>, <em>&ldquo;John 1:1-5&rdquo;</em>, <em>&ldquo;Tobit 12&rdquo;</em>).</p>`
  };
}

const AI_WORKER_URL = 'https://miraclesproof-ai.jionuj09.workers.dev/';

function formatAiText(raw) {
  const escaped = esc(String(raw || '').trim());
  const withBold = escaped
    .replace(/\*\*([^*\n]{1,160})\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]{1,120})\*/g, '<em>$1</em>');
  return withBold
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br />')}</p>`)
    .join('');
}

async function callCloudflareAI(question) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const resp = await fetch(AI_WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: String(question).slice(0, 600) }),
      signal: controller.signal
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = typeof data?.answer === 'string' ? data.answer.trim() : '';
    return text || null;
  } finally {
    clearTimeout(timer);
  }
}
