const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function originGuard(req, res, next) {
  const origin = req.get('origin');
  if (!origin || !MUTATING_METHODS.has(req.method)) return next();
  try {
    const originUrl = new URL(origin);
    const requestHost = new URL(`http://${req.get('host')}`).hostname.toLowerCase();
    const originHost = originUrl.hostname.toLowerCase();
    const local = new Set(['localhost', '127.0.0.1', '::1']);
    if (originHost === requestHost || (local.has(originHost) && local.has(requestHost))) return next();
  } catch { /* reject malformed origins */ }
  return res.status(403).json({ error: { code: 'INVALID_ORIGIN', message: 'Request origin is not allowed.' } });
}
