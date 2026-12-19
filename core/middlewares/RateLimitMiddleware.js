export function rateLimitMiddleware(maxAttempts = 60, decaySeconds = 60) {
  const hits = new Map();
  return async (req, res, next) => {
    const key = `${req.headers?.['x-forwarded-for'] || 'local'}:${req.path || '/'}`;
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || now > rec.resetAt) rec = { count: 0, resetAt: now + decaySeconds * 1000 };
    rec.count += 1;
    hits.set(key, rec);
    res.header('X-RateLimit-Limit', String(maxAttempts));
    res.header('X-RateLimit-Remaining', String(Math.max(0, maxAttempts - rec.count)));
    if (rec.count > maxAttempts) {
      res.header('Retry-After', String(Math.max(1, Math.ceil((rec.resetAt - now) / 1000))));
      return res.status(429).json({ message: 'Too Many Requests.' });
    }
    return next();
  };
}

export default rateLimitMiddleware;
