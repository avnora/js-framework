export function idempotencyMiddleware(ttl = 3600) {
  return async (req, res, next) => {
    if (!['post', 'put', 'patch'].includes(String(req.method).toLowerCase())) return next();
    const key = req.headers?.['idempotency-key'];
    if (!key) return next();
    req.idempotencyKey = `${req.method}:${req.path}:${key}`;
    req.idempotencyTtl = ttl;
    return next();
  };
}

export default idempotencyMiddleware;
