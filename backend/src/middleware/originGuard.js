const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

export function originGuard(req, res, next) {
  const origin = req.get('origin');
  if (!origin || !MUTATING_METHODS.has(req.method)) return next();
  try {
    const originUrl = new URL(origin);
    const requestHost = new URL(`http://${req.get('host')}`).hostname.toLowerCase();
    const originHost = originUrl.hostname.toLowerCase();
    const local = new Set(['localhost', '127.0.0.1', '::1']);
    const configuredFrontend = req.app.get('config')?.frontendUrl;
    const frontendOrigin = configuredFrontend ? new URL(configuredFrontend).origin : null;
    if (originUrl.origin === frontendOrigin || originHost === requestHost || (local.has(originHost) && local.has(requestHost))) {
      res.setHeader('Access-Control-Allow-Origin', originUrl.origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
      return next();
    }
  } catch { /* reject malformed origins */ }
  return res.status(403).json({ error: { code: 'INVALID_ORIGIN', message: 'Request origin is not allowed.' } });
}
