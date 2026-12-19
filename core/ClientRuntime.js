/**
 * AvnoraJS Core - ~1KB Reactive Signals & Client Islands Runtime
 */
export const CLIENT_ISLANDS_SCRIPT = `<script>(function(){
  window.Avnora = {
    signal(initial) {
      let val = initial;
      const subs = new Set();
      return {
        get: () => val,
        set(next) { val = typeof next === 'function' ? next(val) : next; subs.forEach(fn => fn(val)); },
        subscribe(fn) { subs.add(fn); fn(val); return () => subs.delete(fn); }
      };
    },
    bindText(el, sig) { return sig.subscribe(v => { el.textContent = v; }); }
  };
})();</script>`;

export function img(src, { alt = '', width = '', height = '', loading = 'lazy' } = {}) {
  const w = width ? ` width="${width}"` : '';
  const h = height ? ` height="${height}"` : '';
  return `<img src="${src}" alt="${alt}"${w}${h} loading="${loading}" decoding="async" />`;
}
