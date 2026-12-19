/**
 * AvnoraJS Core - Full-Stack Extras (Totp, SignedUrl, Feature, Lang, Lock, Storage, Scheduler, Sse, Health, Resource, Dto, Encryptor)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const Encryptor = {
  encrypt(text, secret) {
    const key = crypto.createHash('sha256').update(secret).digest();
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
  },
  decrypt(payload, secret) {
    const key = crypto.createHash('sha256').update(secret).digest();
    const buf = Buffer.from(payload, 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  },
};

export const SignedUrl = {
  create(urlPath, secret, ttlSec = 600) {
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    const base = `${urlPath}?expires=${exp}`;
    const sig = crypto.createHmac('sha256', secret).update(base).digest('hex');
    return `${base}&signature=${sig}`;
  },
  verify(signedUrl, secret) {
    const u = new URL(signedUrl, 'http://localhost');
    const exp = Number(u.searchParams.get('expires') || 0);
    const sig = u.searchParams.get('signature') || '';
    if (exp < Math.floor(Date.now() / 1000) || !sig) return false;
    const base = `${u.pathname}?expires=${exp}`;
    const expected = crypto.createHmac('sha256', secret).update(base).digest('hex');
    return expected.length === sig.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  },
};

export const Totp = {
  _alpha: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',
  generateSecret(len = 16) {
    let s = '';
    for (let i = 0; i < len; i++) s += this._alpha[crypto.randomInt(0, this._alpha.length)];
    return s;
  },
  code(secret, slice = Math.floor(Date.now() / 30000)) {
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(slice));
    const h = crypto.createHmac('sha1', secret).update(buf).digest();
    const off = h[19] & 0x0f;
    const bin = ((h[off] & 0x7f) << 24) | ((h[off + 1] & 0xff) << 16) | ((h[off + 2] & 0xff) << 8) | (h[off + 3] & 0xff);
    return String(bin % 1000000).padStart(6, '0');
  },
  verify(secret, code) {
    const slice = Math.floor(Date.now() / 30000);
    return [-1, 0, 1].some((d) => this.code(secret, slice + d) === String(code));
  },
};

export const Feature = {
  _flags: new Map(),
  define: (k, r) => Feature._flags.set(k, r),
  active: (k, ctx = null) => {
    const r = Feature._flags.get(k);
    return typeof r === 'function' ? Boolean(r(ctx)) : Boolean(r);
  },
  clear: () => Feature._flags.clear(),
};

export const Lang = {
  _locale: 'en',
  _dicts: new Map(),
  setLocale: (l) => { Lang._locale = l; },
  load: (l, d) => Lang._dicts.set(l, d),
  get: (k, rep = {}) => {
    let s = (Lang._dicts.get(Lang._locale) || {})[k] ?? k;
    for (const [rk, rv] of Object.entries(rep)) s = s.replaceAll(`:${rk}`, String(rv));
    return s;
  },
};

export const Lock = {
  _locks: new Set(),
  run(key, fn) {
    if (this._locks.has(key)) throw new Error(`Lock busy: ${key}`);
    this._locks.add(key);
    try { return fn(); } finally { this._locks.delete(key); }
  },
};

export const Storage = {
  _mem: new Map(),
  put: (p, v) => { Storage._mem.set(p, v); return true; },
  get: (p) => Storage._mem.get(p) ?? null,
  exists: (p) => Storage._mem.has(p),
  delete: (p) => Storage._mem.delete(p),
};

export const Scheduler = {
  _tasks: [],
  call: (name, fn) => { Scheduler._tasks.push({ name, fn }); },
  runAll: async () => {
    const ran = [];
    for (const t of Scheduler._tasks) { await t.fn(); ran.push(t.name); }
    return ran;
  },
  clear: () => { Scheduler._tasks = []; },
};

export const Sse = {
  formatEvent: (ev, data, id = null) => `${id ? `id: ${id}\n` : ''}event: ${ev}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`,
};

export const Health = {
  check: () => ({ status: 'ok', node: process.version, memoryMb: Number((process.memoryUsage().rss / 1048576).toFixed(2)) }),
};

export function toDto(schema, data) {
  const out = {};
  for (const [k, type] of Object.entries(schema)) {
    if (!(k in data)) continue;
    out[k] = type === 'int' ? parseInt(data[k], 10) : type === 'bool' ? Boolean(data[k]) : String(data[k]);
  }
  return out;
}

export function transformResource(item, fields) {
  const out = {};
  for (const f of fields) if (f in item) out[f] = item[f];
  return out;
}
