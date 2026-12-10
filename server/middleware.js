import { parseCookies } from './lib/cookies.js';
import { hashSessionToken } from './lib/crypto.js';

export function sessionCookieFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  return cookies.lifegen_session || null;
}

/** Returns the authenticated user for a request or throws via next(err). */
export function requireAuth(req, res, next) {
  const token = sessionCookieFromRequest(req);
  if (!token) {
    return res.status(401).json({ error: 'Not authenticated.', code: 'UNAUTHENTICATED' });
  }
  const tokenHash = hashSessionToken(token);
  const row = req.app.locals.db
    .prepare('select sessions.user_id as user_id, sessions.expires_at as expires_at from sessions where token_hash = ? and expires_at > ?')
    .get(tokenHash, new Date().toISOString());
  if (!row) {
    return res.status(401).json({ error: 'Session expired.', code: 'SESSION_EXPIRED' });
  }
  const user = req.app.locals.db.prepare('select id, email, name, role from users where id = ?').get(row.user_id);
  if (!user) {
    return res.status(401).json({ error: 'Session is invalid.', code: 'INVALID_SESSION' });
  }
  req.user = user;
  req.sessionToken = token;
  return next();
}

export function requireOwnerAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated.', code: 'UNAUTHENTICATED' });
  }
  if (req.user.role !== 'OWNER_ADMIN') {
    return res.status(403).json({ error: 'Owner access required.', code: 'FORBIDDEN_OWNER_ONLY' });
  }
  return next();
}

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
