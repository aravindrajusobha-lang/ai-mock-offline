export function hostGuard(req, res, next) {
  const rawHost = req.headers.host;
  let host = '';
  if (typeof rawHost === 'string') {
    try {
      // URL handles both host:port and bracketed IPv6 authorities.
      host = new URL(`http://${rawHost}`).hostname.toLowerCase().replace(/^\[|\]$/g, '');
    } catch {
      host = '';
    }
  }
  const allowed = ['localhost', '127.0.0.1', '::1'];
  const config = req.app.get('config') || {};
  const allowLan = config.allowLan;
  if (allowed.includes(host) || allowLan) {
    return next();
  }
  res.status(421).json({ error: { code: 'INVALID_HOST', message: 'Host must be localhost or 127.0.0.1' } });
}
