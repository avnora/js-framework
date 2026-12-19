/**
 * AvnoraJS Core - Router & Middleware Pipeline (mirrors AvnoraPHP Router)
 */
export class Router {
  constructor() {
    this.routes = { get: new Map(), post: new Map(), put: new Map(), patch: new Map(), delete: new Map() };
    this.namedRoutes = new Map();
    this.globalMiddleware = [];
    this.groupPrefix = [];
    this.groupMiddleware = [];
    this._lastPath = null;
  }

  use(mw) { this.globalMiddleware.push(mw); return this; }

  group(opts, cb) {
    const prevP = [...this.groupPrefix];
    const prevM = [...this.groupMiddleware];
    if (opts.prefix) this.groupPrefix.push(opts.prefix.replace(/^\/+|\/+$/g, ''));
    if (opts.middleware) this.groupMiddleware.push(...(Array.isArray(opts.middleware) ? opts.middleware : [opts.middleware]));
    cb(this);
    this.groupPrefix = prevP;
    this.groupMiddleware = prevM;
  }

  _add(method, path, callbacks) {
    const prefix = this.groupPrefix.join('/');
    const full = prefix ? `/${prefix}/${path.replace(/^\/+/g, '')}` : path;
    const norm = full.replace(/\/+$/, '') || '/';
    this.routes[method].set(norm, [...this.groupMiddleware, ...callbacks]);
    this._lastPath = norm;
    return this;
  }

  name(routeName) {
    if (this._lastPath) this.namedRoutes.set(routeName, this._lastPath);
    return this;
  }

  route(routeName, params = {}) {
    if (!this.namedRoutes.has(routeName)) throw new Error(`Route '${routeName}' not defined.`);
    let p = this.namedRoutes.get(routeName);
    for (const [k, v] of Object.entries(params)) p = p.replace(`{${k}}`, String(v));
    return p;
  }

  get(p, ...cb) { return this._add('get', p, cb); }
  post(p, ...cb) { return this._add('post', p, cb); }
  put(p, ...cb) { return this._add('put', p, cb); }
  patch(p, ...cb) { return this._add('patch', p, cb); }
  delete(p, ...cb) { return this._add('delete', p, cb); }

  getRoutes() { return this.routes; }

  async resolve(req, res) {
    const map = this.routes[req.method] || new Map();
    let callbacks = map.get(req.path);

    if (!callbacks) {
      for (const [routePath, cbs] of map.entries()) {
        if (!routePath.includes('{') && !routePath.includes(':')) continue;
        const paramNames = [];
        const expr = routePath
          .replace(/\{([a-zA-Z0-9_]+)\}/g, (_m, name) => { paramNames.push(name); return '([a-zA-Z0-9-_]+)'; })
          .replace(/:([a-zA-Z0-9_]+)/g, (_m, name) => { paramNames.push(name); return '([a-zA-Z0-9-_]+)'; });
        const regex = new RegExp('^' + expr + '$');
        const m = regex.exec(req.path);
        if (m) {
          const values = m.slice(1);
          const paramsObj = values.slice();
          paramNames.forEach((n, idx) => { paramsObj[n] = values[idx]; });
          req.params = paramsObj;
          callbacks = cbs;
          break;
        }
      }
    }

    if (!callbacks) {
      res.status(404).json({ message: 'Not Found', path: req.path });
      return;
    }

    const stack = [...this.globalMiddleware, ...callbacks];
    let idx = 0;
    const next = async () => {
      if (idx >= stack.length) return undefined;
      const fn = stack[idx++];
      return fn(req, res, next);
    };
    return next();
  }
}
