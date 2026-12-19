export function authMiddleware(options = {}) {
  return async (req, res, next) => {
    if (req.user) return next();
    if (options.redirect) {
      res.status(302).header('Location', options.redirect).send('');
      return undefined;
    }
    return res.status(401).json({ message: 'Unauthenticated.' });
  };
}

export default authMiddleware;
