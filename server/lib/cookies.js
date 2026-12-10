/** Minimal, correct cookie parser/serializer for the single session cookie. */

export function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim();
    if (!key) continue;
    const value = rest.join('=').trim();
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

export function serializeSessionCookie(token, { httpOnly = true, secure = false, maxAge = 7 * 24 * 3600, path = '/', sameSite = 'lax' } = {}) {
  const attrs = [
    `lifegen_session=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${Math.floor(maxAge)}`,
    `SameSite=${sameSite}`,
  ];
  if (httpOnly) attrs.push('HttpOnly');
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearSessionCookie(secure = false, sameSite = 'lax') {
  const attrs = ['lifegen_session=', 'Path=/', 'Max-Age=0', `SameSite=${sameSite}`];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}
