export function roleMiddleware(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return async (req, res, next) => {
    const role = req.user?.role;
    if (!req.user || !allowed.includes(role)) return res.status(403).json({ message: 'Forbidden.' });
    return next();
  };
}

export default roleMiddleware;
