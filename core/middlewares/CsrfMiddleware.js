import crypto from 'node:crypto';

export function csrfMiddleware(options = {}) {
  const except = options.except || [];
  return async (req, res, next) => {
    const method = String(req.method || 'get').toLowerCase();
    if (['get', 'head', 'options'].includes(method)) return next();
    if (except.some((p) => req.path === p || (p.endsWith('*') && req.path.startsWith(p.slice(0, -1))))) return next();
    const expected = req.cookies?._csrf || req.headers?.['x-csrf-token'];
    const provided = req.headers?.['x-csrf-token'] || req.body?._token;
    const ok = expected && provided && crypto.timingSafeEqual(Buffer.from(String(expected)), Buffer.from(String(provided)));
    if (!ok) return res.status(419).json({ message: 'CSRF token mismatch.' });
    return next();
  };
}

export default csrfMiddleware;
