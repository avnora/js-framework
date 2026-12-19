/**
 * AvnoraJS Core - WebEngine: Streaming SSR, SEO Metadata, Sitemap, Robots, RSS, Markdown, Cookies, Session, CSRF
 */
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

export function renderSeoTags(meta = {}) {
  const tags = [];
  if (meta.description) tags.push(`<meta name="description" content="${meta.description}">`);
  if (meta.canonical) tags.push(`<link rel="canonical" href="${meta.canonical}">`);
  if (meta.robots) tags.push(`<meta name="robots" content="${meta.robots}">`);
  if (meta.ogTitle || meta.title) tags.push(`<meta property="og:title" content="${meta.ogTitle || meta.title}">`);
  if (meta.ogDescription || meta.description) tags.push(`<meta property="og:description" content="${meta.ogDescription || meta.description}">`);
  if (meta.ogImage) tags.push(`<meta property="og:image" content="${meta.ogImage}">`);
  tags.push(`<meta name="twitter:card" content="${meta.twitterCard || 'summary_large_image'}">`);
  return tags.join('\n  ');
}

export function renderStream(chunks = []) {
  return Readable.from(chunks);
}

export const Sitemap = {
  generate(router, baseUrl = 'https://avnora.dev') {
    const urls = [];
    for (const [p] of (router.getRoutes().get || new Map()).entries()) {
      if (!p.includes('{') && !p.startsWith('/api/') && !p.startsWith('/_avnora/')) {
        urls.push(`<url><loc>${baseUrl.replace(/\/+$/, '')}${p}</loc></url>`);
      }
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  },
};

export const Robots = {
  txt: (sitemapUrl = '/sitemap.xml') => `User-agent: *\nAllow: /\nSitemap: ${sitemapUrl}\n`,
};

export const Rss = {
  generate(title, link, items = []) {
    const xmlItems = items.map((i) => `<item><title>${i.title}</title><link>${i.link}</link><description>${i.description || ''}</description></item>`).join('');
    return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${title}</title><link>${link}</link>${xmlItems}</channel></rss>`;
  },
};

export const Markdown = {
  toHtml(md) {
    return String(md)
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  },
};

export const Cookies = {
  parse(header = '') {
    const out = {};
    for (const part of String(header).split(';')) {
      const [k, ...v] = part.trim().split('=');
      if (k) out[k] = decodeURIComponent(v.join('=') || '');
    }
    return out;
  },
  serialize(name, value, { httpOnly = true, sameSite = 'Lax', path = '/', maxAge = 3600 } = {}) {
    let str = `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${maxAge}; SameSite=${sameSite}`;
    if (httpOnly) str += '; HttpOnly';
    return str;
  },
};

export const Session = {
  _sessions: new Map(),
  create(data = {}) {
    const id = crypto.randomBytes(24).toString('hex');
    this._sessions.set(id, { data: { ...data }, flash: {} });
    return id;
  },
  get(id, key, fallback = null) { return this._sessions.get(id)?.data?.[key] ?? fallback; },
  set(id, key, val) {
    if (!this._sessions.has(id)) this._sessions.set(id, { data: {}, flash: {} });
    this._sessions.get(id).data[key] = val;
  },
  flash(id, key, val) {
    if (!this._sessions.has(id)) this._sessions.set(id, { data: {}, flash: {} });
    this._sessions.get(id).flash[key] = val;
  },
  pullFlash(id, key) {
    const s = this._sessions.get(id);
    if (!s || !(key in s.flash)) return null;
    const v = s.flash[key];
    delete s.flash[key];
    return v;
  },
  destroy: (id) => Session._sessions.delete(id),
};

export const Csrf = {
  token: () => crypto.randomBytes(32).toString('hex'),
  verify: (expected, provided) => Boolean(expected && provided && expected.length === provided.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))),
};
