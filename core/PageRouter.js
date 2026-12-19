/**
 * AvnoraJS Core - File-Based View & Route Loader (resources/views/)
 * Mirrors AvnoraPHP's resources/views/ + resources/views/layouts/main.js structure:
 *   resources/views/home.js         -> /
 *   resources/views/about.js        -> /about
 *   resources/views/users/[id].js   -> /users/{id}
 *   resources/views/layouts/main.js -> layout wrapper
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderDocument } from './Ssr.js';
import { IsrCache } from './Isr.js';

function walkViews(dir, baseDir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'layouts') continue;
      walkViews(full, baseDir, out);
    } else if (/\.(js|mjs|ts)$/.test(entry.name) && !entry.name.startsWith('_')) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      out.push({ full, rel });
    }
  }
  return out;
}

export function fileToRoutePath(rel) {
  let route = '/' + rel.replace(/\.(js|mjs|ts)$/, '');
  if (route === '/home' || route === '/index') return '/';
  route = route.replace(/\/index$/, '') || '/';
  route = route.replace(/\[([a-zA-Z0-9_]+)\]/g, '{$1}');
  return route;
}

export async function registerFileRoutes(router, viewsDir, { liveReload = false } = {}) {
  const layoutPath = path.join(viewsDir, 'layouts', 'main.js');
  const layoutMod = fs.existsSync(layoutPath) ? await import(pathToFileURL(layoutPath).href) : null;
  const layoutFn = layoutMod?.default || null;

  const files = walkViews(viewsDir, viewsDir);
  const registered = [];

  for (const { full, rel } of files) {
    const routePath = fileToRoutePath(rel);
    const mod = await import(pathToFileURL(full).href + `?t=${Date.now()}`);
    const pageFn = mod.default;
    if (typeof pageFn !== 'function') continue;

    router.get(routePath, async (req, res) => {
      const renderFn = async () => {
        const data = typeof mod.loader === 'function' ? await mod.loader(req) : {};
        const bodyHtml = await pageFn({ req, params: req.params, data });
        const meta = typeof mod.meta === 'function' ? mod.meta({ req, params: req.params, data }) : (mod.meta || {});
        return renderDocument({ bodyHtml, meta, layoutFn, req, liveReload });
      };

      const ttl = typeof mod.revalidate === 'number' ? mod.revalidate : 0;
      if (ttl > 0 && !liveReload) {
        const { html, status } = await IsrCache.resolve(req.path, ttl, renderFn);
        res.header('X-Avnora-Cache', status);
        return res.send(html);
      }

      return res.send(await renderFn());
    });
    registered.push({ method: 'GET', path: routePath, type: 'view' });
  }

  return registered;
}
