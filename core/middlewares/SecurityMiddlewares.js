/**
 * AvnoraJS Core - Security & Routing Middlewares
 */
import { Cache } from '../Cache.js';

export function corsMiddleware(origin = '*') {
  return async (_req, res, next) => {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    return next();
  };
}

export function rateLimitMiddleware(maxAttempts = 60, windowSec = 60) {
  const hits = new Map();
  return async (req, res, next) => {
    const key = req.path || '/';
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || now > rec.resetAt) rec = { count: 0, resetAt: now + windowSec * 1000 };
    rec.count++;
    hits.set(key, rec);
    res.header('X-RateLimit-Limit', String(maxAttempts));
    res.header('X-RateLimit-Remaining', String(Math.max(0, maxAttempts - rec.count)));
    if (rec.count > maxAttempts) return res.status(429).json({ message: 'Too Many Requests' });
    return next();
  };
}

export function roleMiddleware(allowedRoles = []) {
  const list = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  return async (req, res, next) => {
    if (!req.user || !list.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    return next();
  };
}

export function idempotencyMiddleware(ttlSec = 300) {
  return async (req, res, next) => {
    if (!['post', 'put', 'patch'].includes(req.method)) return next();
    const key = req.headers?.['idempotency-key'];
    if (!key) return next();
    const ck = `idemp_${req.method}_${req.path}_${key}`;
    const hit = Cache.get(ck);
    if (hit !== null) {
      res.header('X-Idempotency-Replay', 'true');
      return hit;
    }
    const out = await next();
    Cache.put(ck, out, ttlSec);
    return out;
  };
}
