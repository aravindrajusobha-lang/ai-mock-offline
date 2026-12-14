import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const ISSUER = 'intellimock';
const AUDIENCE = 'intellimock-api';
const SESSION_SECONDS = 30 * 24 * 60 * 60;

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signature(value, secret) {
  return createHmac('sha256', secret).update(value).digest();
}

export function createAccessToken(userId, secret, now = Date.now()) {
  const issuedAt = Math.floor(now / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: String(userId),
    iat: issuedAt,
    exp: issuedAt + SESSION_SECONDS,
    iss: ISSUER,
    aud: AUDIENCE,
    jti: randomUUID(),
  });
  const input = `${header}.${payload}`;
  return `${input}.${signature(input, secret).toString('base64url')}`;
}

export function verifyAccessToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || typeof secret !== 'string' || !secret || token.length > 8192) return null;
  const [headerPart, payloadPart, signaturePart, extra] = token.split('.');
  if (!headerPart || !payloadPart || !signaturePart || extra !== undefined) return null;

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (header?.alg !== 'HS256' || header?.typ !== 'JWT') return null;
  const expected = signature(`${headerPart}.${payloadPart}`, secret);
  let supplied;
  try {
    supplied = Buffer.from(signaturePart, 'base64url');
  } catch {
    return null;
  }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  const nowSeconds = Math.floor(now / 1000);
  if (typeof payload?.sub !== 'string'
    || !payload.sub
    || payload.iss !== ISSUER
    || payload.aud !== AUDIENCE
    || !Number.isInteger(payload.exp)
    || payload.exp <= nowSeconds
    || !Number.isInteger(payload.iat)
    || payload.iat > nowSeconds + 60) return null;
  return payload;
}
