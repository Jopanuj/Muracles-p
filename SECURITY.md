# Security Policy

Thank you for helping keep **Sanctoralis** (`jionuj.github.io/Muracles-p`) safe and reliable.

## Security Architecture
- **No user logins, passwords, or stored personal data** — zero authentication surface or database exposure.
- **Strict Content Security Policy (CSP)** — scripts restricted to `'self'` with zero inline JavaScript handlers; images strictly restricted to local assets and verified Wikimedia Commons hosts.
- **XSS & URL sanitization** — every dynamic string rendered from local data or external Wikipedia/Wikimedia archives is HTML-escaped, and all dynamic URLs are validated against `https://` / `http://` schemes.
- **Server-side protections (`server.js`)** — allowlisted category proxy (no SSRF), per-IP sliding-window rate limiting, bounded LRU response caching, path-traversal and dotfile blocking, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`/`CORP`, and `HSTS` in HTTPS production.

## Reporting a Vulnerability
Please report any suspected security issue via a private GitHub Security Advisory on the repository:
`https://github.com/jionuj/Muracles-p/security/advisories/new`

Or contact the maintainer on Instagram: `@_NYNOAH_`.
We aim to acknowledge reports within 72 hours.
