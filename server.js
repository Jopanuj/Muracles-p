import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const IS_PROD = Boolean(process.env.K_SERVICE);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

const ALLOWED_EXTENSIONS = new Set(Object.keys(MIME_TYPES));

// Strict allowlist of Wikipedia categories to prevent arbitrary SSRF/proxy misuse
const ALLOWED_CATEGORIES = {
  'catholic-saints': 'Category:Catholic_saints',
  'martyrs': 'Category:Christian_martyrs',
  'india-saints': 'Category:Indian_Roman_Catholic_saints',
  'doctors': 'Category:Doctors_of_the_Church',
  'beatified': 'Category:Beatified_people',
  'apparitions': 'Category:Marian_apparitions',
  'eucharistic-miracles': 'Category:Eucharistic_miracles',
  'biblical-miracles': 'Category:Miracles_of_Jesus',
  'female-saints': 'Category:Female_Christian_saints',
  'patron-saints': 'Category:Patron_saints'
};

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const WIKI_UA = 'SanctoralisArchive/2.0 (https://miraclesp.xyz; educational Catholic archive)';
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const MAX_CACHE_ENTRIES = 350;
const apiCache = new Map();

// Lightweight per-IP sliding window rate limiter
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map();

function isRateLimited(ip, bucket, limit) {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  let entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(key, entry);
  }
  entry.count += 1;
  // Opportunistic cleanup to keep memory bounded
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  return entry.count > limit;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return req.socket.remoteAddress || 'unknown';
}

function setSecurityHeaders(res, isHtml = false) {
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https://upload.wikimedia.org https://thumb.wikimedia.org",
    "connect-src 'self' https://en.wikipedia.org",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests"
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (isHtml) {
    res.setHeader('Cache-Control', 'no-cache');
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store'
  });
  res.end(body);
}

function cacheGet(key) {
  const hit = apiCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  if (apiCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey) apiCache.delete(oldestKey);
  }
  apiCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function fetchWiki(params) {
  const qs = new URLSearchParams({
    format: 'json',
    formatversion: '2',
    ...params
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const resp = await fetch(`${WIKI_API}?${qs.toString()}`, {
      headers: { 'User-Agent': WIKI_UA },
      signal: controller.signal
    });
    if (!resp.ok) {
      throw new Error(`Upstream HTTP ${resp.status}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function normalizeWikiPage(p) {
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

async function handleApi(req, res, reqUrl) {
  const ip = getClientIp(req);
  if (isRateLimited(ip, 'api', 60)) {
    return sendJson(res, 429, { error: 'Too many requests. Please wait a moment.' });
  }

  try {
    if (reqUrl.pathname === '/api/archive/search') {
      const rawQ = (reqUrl.searchParams.get('q') || '').trim().slice(0, 100);
      const offsetRaw = Number.parseInt(reqUrl.searchParams.get('offset') || '0', 10);
      const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(offsetRaw, 5000)) : 0;
      if (!rawQ || rawQ.length < 2) {
        return sendJson(res, 400, { error: 'Search query must be at least 2 characters.' });
      }
      const mode = reqUrl.searchParams.get('mode') === 'miracles' ? 'miracles' : 'saints';
      const scopedQ = mode === 'miracles'
        ? `${rawQ} Catholic miracle OR apparition OR shrine`
        : `${rawQ} Catholic saint OR martyr OR blessed`;

      const cacheKey = `search:${mode}:${offset}:${rawQ.toLowerCase()}`;
      const cached = cacheGet(cacheKey);
      if (cached) return sendJson(res, 200, cached);

      const data = await fetchWiki({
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
      });

      const pages = (data.query?.pages || [])
        .sort((a, b) => (a.index || 0) - (b.index || 0))
        .map(normalizeWikiPage);

      const result = {
        items: pages,
        nextOffset: data.continue?.gsroffset ?? null,
        totalHits: data.query?.searchinfo?.totalhits ?? null
      };
      cacheSet(cacheKey, result);
      return sendJson(res, 200, result);
    }

    if (reqUrl.pathname === '/api/archive/category') {
      const catKey = reqUrl.searchParams.get('cat') || 'catholic-saints';
      const wikiCat = ALLOWED_CATEGORIES[catKey];
      if (!wikiCat) {
        return sendJson(res, 400, { error: 'Invalid archive category.' });
      }
      const cont = (reqUrl.searchParams.get('continue') || '').trim().slice(0, 200);
      const cacheKey = `cat:${catKey}:${cont}`;
      const cached = cacheGet(cacheKey);
      if (cached) return sendJson(res, 200, cached);

      const params = {
        action: 'query',
        generator: 'categorymembers',
        gcmtitle: wikiCat,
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
      if (cont) params.gcmcontinue = cont;

      const data = await fetchWiki(params);
      const pages = (data.query?.pages || [])
        .filter((p) => p.ns === 0)
        .map(normalizeWikiPage);

      const result = {
        category: catKey,
        items: pages,
        nextContinue: data.continue?.gcmcontinue || null
      };
      cacheSet(cacheKey, result);
      return sendJson(res, 200, result);
    }

    if (reqUrl.pathname === '/api/archive/page') {
      const title = (reqUrl.searchParams.get('title') || '').trim().slice(0, 160);
      if (!title) {
        return sendJson(res, 400, { error: 'Missing title parameter.' });
      }
      const cacheKey = `page:${title.toLowerCase()}`;
      const cached = cacheGet(cacheKey);
      if (cached) return sendJson(res, 200, cached);

      const data = await fetchWiki({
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

      const page = (data.query?.pages || [])[0];
      if (!page || page.missing) {
        return sendJson(res, 404, { error: 'Article not found.' });
      }
      const normalized = normalizeWikiPage(page);
      cacheSet(cacheKey, normalized);
      return sendJson(res, 200, normalized);
    }

    return sendJson(res, 404, { error: 'API route not found.' });
  } catch {
    return sendJson(res, 502, { error: 'Unable to reach the global archive right now.' });
  }
}

function resolveSafePath(urlPathname) {
  if (urlPathname.includes('\0')) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;

  if (decoded === '/' || decoded === '') {
    return path.join(__dirname, 'index.html');
  }

  const normalized = path.posix.normalize(decoded);
  if (normalized.includes('..')) return null;

  // Allow only /.well-known/security.txt among dot-prefixed paths
  const isSecurityTxt = normalized === '/.well-known/security.txt';
  if (!isSecurityTxt && (normalized.startsWith('/.') || normalized.includes('/.'))) {
    return null;
  }

  const baseName = path.posix.basename(normalized);
  const blockedNames = new Set(['server.js', 'package.json', 'package-lock.json', 'README.md', 'SECURITY.md', 'CNAME']);
  if (blockedNames.has(baseName)) return null;

  const candidate = path.join(__dirname, normalized);
  if (!candidate.startsWith(__dirname + path.sep)) return null;

  const ext = path.extname(candidate).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;

  return candidate;
}

const server = http.createServer((req, res) => {
  setSecurityHeaders(res, false);

  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let reqUrl;
  try {
    reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (reqUrl.pathname === '/healthz') {
    return sendJson(res, 200, { status: 'ok' });
  }

  if (reqUrl.pathname.startsWith('/api/archive/')) {
    void handleApi(req, res, reqUrl);
    return;
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip, 'static', 240)) {
    res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Too Many Requests');
    return;
  }

  const filePath = resolveSafePath(reqUrl.pathname);
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (!path.extname(reqUrl.pathname)) {
        const indexPath = path.join(__dirname, 'index.html');
        fs.readFile(indexPath, (readErr, data) => {
          if (readErr) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Internal Server Error');
            return;
          }
          setSecurityHeaders(res, true);
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(method === 'HEAD' ? undefined : data);
        });
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isAsset = reqUrl.pathname.startsWith('/assets/');
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': isAsset ? 'public, max-age=86400, immutable' : 'no-cache'
    });

    if (method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Sanctoralis listening at http://localhost:${PORT}`);
});
