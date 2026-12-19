/**
 * AvnoraJS Core - Application Kernel (mirrors AvnoraPHP Application)
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { Router } from './Router.js';
import { Cache } from './Cache.js';
import { Event } from './Event.js';
import { Cookies } from './WebEngine.js';
import { User } from '../app/models/User.js';
import { Database } from './Database.js';

export class Application {
  static app = null;

  constructor(config = {}) {
    this.config = config;
    this.router = new Router();
    this.cache = Cache;
    this.events = Event;
    this.db = new Database();
    this.models = { User };
    User.db = () => this.db;
    this.container = new Map();
    Application.app = this;
  }

  bind(key, resolver) {
    this.container.set(key, resolver);
  }

  singleton(key, resolver) {
    let instance = null;
    this.container.set(key, (app) => {
      if (instance === null) instance = resolver(app);
      return instance;
    });
  }

  make(key) {
    if (this.container.has(key)) return this.container.get(key)(this);
    if (typeof key === 'function') return new key();
    return null;
  }

  // Express-compatible top-level routing & middleware shortcuts
  use(mw) { this.router.use(mw); return this; }
  get(p, ...cb) { return this.router.get(p, ...cb); }
  post(p, ...cb) { return this.router.post(p, ...cb); }
  put(p, ...cb) { return this.router.put(p, ...cb); }
  patch(p, ...cb) { return this.router.patch(p, ...cb); }
  delete(p, ...cb) { return this.router.delete(p, ...cb); }

  listen(port = 7474, onReady = null, { publicDir = null, watchDir = null } = {}) {
    const sseClients = new Set();
    let watcher = null;
    if (watchDir && fs.existsSync(watchDir)) {
      watcher = fs.watch(watchDir, { recursive: true }, () => {
        for (const c of sseClients) c.write('data: reload\n\n');
      });
    }

    const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

    const server = http.createServer(async (req, res) => {
      const start = performance.now();
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const method = (req.method || 'GET').toLowerCase();

      if (url.pathname === '/__avnora_reload') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(': connected\n\n');
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (method === 'get' && publicDir && fs.existsSync(publicDir)) {
        const staticFile = path.join(publicDir, url.pathname.replace(/^\/+/, ''));
        if (staticFile.startsWith(publicDir) && fs.existsSync(staticFile) && fs.statSync(staticFile).isFile()) {
          res.writeHead(200, { 'Content-Type': mime[path.extname(staticFile)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable' });
          fs.createReadStream(staticFile).pipe(res);
          return;
        }
      }

      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let body = {};
      try { body = rawBody ? JSON.parse(rawBody) : {}; } catch {}

      const avnoraReq = {
        method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        headers: req.headers,
        cookies: Cookies.parse(req.headers.cookie || ''),
        body,
        params: [],
        input: (k, d = null) => (k in body ? body[k] : url.searchParams.get(k) ?? d),
      };

      const avnoraRes = {
        _status: 200,
        locals: {},
        _headers: {
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        },
        status(code) { this._status = code; return this; },
        header(k, v) { this._headers[k] = v; return this; },
        set(k, v) { return this.header(k, v); },
        cookie(name, val, opts = {}) {
          this._headers['Set-Cookie'] = Cookies.serialize(name, val, opts);
          return this;
        },
        clearCookie(name) {
          this._headers['Set-Cookie'] = Cookies.serialize(name, '', { maxAge: 0 });
          return this;
        },
        sendStatus(code) {
          this._status = code;
          res.writeHead(code, this._headers);
          res.end();
        },
        redirect(location, code = 302) {
          this._headers.Location = location;
          res.writeHead(code, this._headers);
          res.end();
        },
        _writeCompressed(payload) {
          const accept = String(req.headers['accept-encoding'] || '');
          const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload));
          if (accept.includes('gzip') && buf.length > 512) {
            this._headers['Content-Encoding'] = 'gzip';
            res.writeHead(this._status, this._headers);
            res.end(zlib.gzipSync(buf));
            return;
          }
          res.writeHead(this._status, this._headers);
          res.end(buf);
        },
        json(data) {
          this._headers['Content-Type'] = 'application/json';
          this._headers['X-Avnora-Time'] = `${(performance.now() - start).toFixed(2)}ms`;
          this._writeCompressed(JSON.stringify(data));
        },
        send(html) {
          this._headers['Content-Type'] = this._headers['Content-Type'] || 'text/html; charset=utf-8';
          this._headers['X-Avnora-Time'] = `${(performance.now() - start).toFixed(2)}ms`;
          this._writeCompressed(String(html));
        },
      };

      try {
        const out = await this.router.resolve(avnoraReq, avnoraRes);
        if (!res.writableEnded && out !== undefined) {
          if (typeof out === 'object') avnoraRes.json(out);
          else avnoraRes.send(out);
        }
      } catch (e) {
        const payload = { message: e.message || 'Server Error' };
        if (e.errors) payload.errors = e.errors;
        avnoraRes.status(e.status || 500).json(payload);
      }
    });

    server.on('close', () => {
      watcher?.close();
      for (const c of sseClients) c.end();
    });

    server.listen(port, '127.0.0.1', () => {
      if (onReady) onReady(port);
    });
    return server;
  }
}
