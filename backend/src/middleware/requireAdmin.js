export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin' && req.user?.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Administrator access is required.',
      errors: [],
    });
  }
  return next();
}
