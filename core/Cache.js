/**
 * AvnoraJS Core - Cache, Event & Security
 */
import crypto from 'node:crypto';

export const Cache = {
  _map: new Map(),
  put(k, v, ttlSec = 300) { this._map.set(k, { v, exp: ttlSec > 0 ? Date.now() + ttlSec * 1000 : 0 }); },
  get(k, d = null) {
    const e = this._map.get(k);
    if (!e) return d;
    if (e.exp > 0 && Date.now() > e.exp) { this._map.delete(k); return d; }
    return e.v;
  },
  async remember(k, ttlSec, fn) {
    const s = Symbol('miss');
    const hit = this.get(k, s);
    if (hit !== s) return hit;
    const val = await fn();
    this.put(k, val, ttlSec);
    return val;
  },
  forget: (k) => Cache._map.delete(k),
  clear: () => Cache._map.clear(),
};

export const Event = {
  _listeners: new Map(),
  listen(e, fn) { (this._listeners.get(e) ?? this._listeners.set(e, []).get(e)).push(fn); },
  dispatch(e, payload = {}) {
    const list = this._listeners.get(e) || [];
    for (const fn of list) fn(payload);
    return list.length;
  },
  clear: (e = null) => (e === null ? Event._listeners.clear() : Event._listeners.delete(e)),
};

export const Security = {
  sha256: (t) => crypto.createHash('sha256').update(t).digest('hex'),
  randomToken: (b = 32) => crypto.randomBytes(b).toString('hex'),
  hmacSign: (s, t) => crypto.createHmac('sha256', s).update(t).digest('hex'),
  hmacVerify: (s, t, sig) => {
    const exp = Security.hmacSign(s, t);
    return exp.length === sig.length && crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(sig));
  },
};
