export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return;
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
  }
  console.error('Request failed:', error?.message || 'Unknown error');
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599
    ? error.status
    : 500;
  const code = typeof error?.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? error.code
    : 'INTERNAL_ERROR';
  const message = status < 500 && typeof error?.message === 'string'
    ? error.message
    : 'The server encountered an error.';
  return res.status(status).json({ error: { code, message } });
}
