/**
 * AvnoraJS Core - SSR Document Renderer, SEO Metadata, Soft SPA Navigation & Live Reload
 */
import { CLIENT_ISLANDS_SCRIPT } from './ClientRuntime.js';

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const SOFT_NAV_SCRIPT = `<script>(function(){
  document.addEventListener('click', async function(e){
    const a = e.target.closest('a[data-avnora-link]');
    if (!a || a.origin !== location.origin) return;
    e.preventDefault();
    const res = await fetch(a.href, { headers: { 'X-Avnora-Soft': '1' } });
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    document.title = doc.title;
    const main = document.querySelector('#avnora-root');
    const nextMain = doc.querySelector('#avnora-root');
    if (main && nextMain) main.innerHTML = nextMain.innerHTML;
    else document.body.innerHTML = doc.body.innerHTML;
    history.pushState({}, '', a.href);
  });
})();</script>`;

const LIVE_RELOAD_SCRIPT = `<script>(function(){
  if (typeof EventSource === 'undefined') return;
  const es = new EventSource('/__avnora_reload');
  es.onmessage = () => location.reload();
})();</script>`;

export function renderDocument({ bodyHtml, meta = {}, layoutFn = null, req = null, liveReload = false }) {
  const title = esc(meta.title || 'AvnoraJS App');
  const description = esc(meta.description || 'Built with AvnoraJS — Engineering What\'s Next.');
  const content = layoutFn ? layoutFn({ children: bodyHtml, meta, req }) : `<div id="avnora-root">${bodyHtml}</div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${description}">
  <title>${title}</title>
</head>
<body>
  ${content}
  ${CLIENT_ISLANDS_SCRIPT}
  ${SOFT_NAV_SCRIPT}
  ${liveReload ? LIVE_RELOAD_SCRIPT : ''}
</body>
</html>`;
}
