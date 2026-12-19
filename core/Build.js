/**
 * AvnoraJS Core - Static Site Generator (SSG) for `node avnora build`
 */
import fs from 'node:fs';
import path from 'node:path';

export async function buildStaticSite(router, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const getRoutes = router.getRoutes().get || new Map();
  const built = [];

  for (const [routePath] of getRoutes.entries()) {
    if (routePath.includes('{') || routePath.startsWith('/api/') || routePath.startsWith('/_avnora/')) {
      continue;
    }

    let status = 200;
    let body = '';
    const fakeReq = { method: 'get', path: routePath, query: {}, headers: {}, body: {}, params: [], input: () => null };
    const fakeRes = {
      status(c) { status = c; return this; },
      header() { return this; },
      json(d) { body = JSON.stringify(d); },
      send(h) { body = String(h); },
    };

    const out = await router.resolve(fakeReq, fakeRes);
    if (out !== undefined && body === '') {
      body = typeof out === 'object' ? JSON.stringify(out) : String(out);
    }
    if (status >= 400) continue;

    const relFile = routePath === '/' ? 'index.html' : `${routePath.replace(/^\/+/, '')}/index.html`;
    const dest = path.join(outDir, relFile);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, body, 'utf8');
    built.push(relFile);
  }

  return built;
}
