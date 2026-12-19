/**
 * AvnoraJS Core - Bearer Token Auth, RBAC Gate, Queue, Scheduler & OpenAPI 3.0
 */
import crypto from 'node:crypto';

export const Auth = {
  _tokens: new Map(),
  createToken(user, name = 'api') {
    const plain = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(plain).digest('hex');
    this._tokens.set(hash, { user, name, createdAt: Date.now() });
    return `${user.id}|${plain}`;
  },
  userFromToken(bearer) {
    if (!bearer) return null;
    const raw = bearer.startsWith('Bearer ') ? bearer.slice(7) : bearer;
    const plain = raw.includes('|') ? raw.split('|')[1] : raw;
    const hash = crypto.createHash('sha256').update(plain).digest('hex');
    return this._tokens.get(hash)?.user || null;
  },
  revokeToken(bearer) {
    const raw = bearer.startsWith('Bearer ') ? bearer.slice(7) : bearer;
    const plain = raw.includes('|') ? raw.split('|')[1] : raw;
    const hash = crypto.createHash('sha256').update(plain).digest('hex');
    return this._tokens.delete(hash);
  },
};

export const Gate = {
  _abilities: new Map(),
  define: (ability, fn) => Gate._abilities.set(ability, fn),
  allows: (ability, user, ...args) => Boolean(user && Gate._abilities.get(ability)?.(user, ...args)),
  denies: (ability, user, ...args) => !Gate.allows(ability, user, ...args),
};

export const Queue = {
  _jobs: [],
  push: (fn, payload = {}) => { Queue._jobs.push({ id: Queue._jobs.length + 1, fn, payload }); return Queue._jobs.length; },
  pendingCount: () => Queue._jobs.length,
  async workOnce() {
    const job = Queue._jobs.shift();
    if (!job) return null;
    await job.fn(job.payload);
    return { id: job.id, status: 'processed' };
  },
};

export const OpenApi = {
  generate(router, title = 'AvnoraJS API', version = '1.0.0') {
    const paths = {};
    for (const [method, map] of Object.entries(router.getRoutes())) {
      for (const p of map.keys()) {
        paths[p] ??= {};
        paths[p][method] = { summary: `${method.toUpperCase()} ${p}`, responses: { 200: { description: 'OK' } } };
      }
    }
    return { openapi: '3.0.3', info: { title, version }, paths };
  },
};
