/**
 * AvnoraJS Core - Incremental Static Regeneration (ISR) Cache
 * Pages exporting `export const revalidate = 60` get instant cached HTML + background refresh.
 */
export const IsrCache = {
  _entries: new Map(),

  async resolve(key, ttlSeconds, renderFn) {
    const now = Date.now();
    const hit = this._entries.get(key);

    if (hit && now < hit.expiresAt) {
      return { html: hit.html, status: 'HIT' };
    }

    if (hit && now >= hit.expiresAt) {
      // Stale-while-revalidate: return stale immediately and refresh async
      queueMicrotask(async () => {
        const fresh = await renderFn();
        this._entries.set(key, { html: fresh, expiresAt: Date.now() + ttlSeconds * 1000 });
      });
      return { html: hit.html, status: 'STALE' };
    }

    const html = await renderFn();
    this._entries.set(key, { html, expiresAt: now + ttlSeconds * 1000 });
    return { html, status: 'MISS' };
  },

  clear() {
    this._entries.clear();
  },
};
