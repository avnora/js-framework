export function corsMiddleware(options = {}) {
  const origin = typeof options === 'string' ? options : options.origin || '*';
  const methods = typeof options === 'object' && options.methods ? options.methods : 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
  const headers = typeof options === 'object' && options.headers ? options.headers : 'Content-Type, Authorization, X-Requested-With, X-CSRF-TOKEN';
  return async (req, res, next) => {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Methods', methods);
    res.header('Access-Control-Allow-Headers', headers);
    if (req.method === 'options') return res.status(204).send('');
    return next();
  };
}

export default corsMiddleware;
