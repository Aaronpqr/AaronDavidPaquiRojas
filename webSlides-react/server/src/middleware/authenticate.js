import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

export const AUTH_COOKIE_NAME = 'webslides_token';

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Exige un JWT válido en la cookie HttpOnly (`webslides_token`) o en la cabecera
 * `Authorization: Bearer <token>`, y deja el usuario autenticado en `req.user`.
 */
export function createAuthenticate({ jwtSecret, users }) {
  return async (req, _res, next) => {
    const [scheme, headerToken] = (req.headers.authorization ?? '').split(' ');
    const bearerToken = scheme?.toLowerCase() === 'bearer' && headerToken ? headerToken : null;
    const token = bearerToken ?? readCookie(req.headers.cookie, AUTH_COOKIE_NAME);

    if (!token) {
      return next(new HttpError(401, 'Token requerido'));
    }
    try {
      const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      const user = await users.findById(payload.sub);
      if (!user) return next(new HttpError(401, 'El usuario del token ya no existe'));
      req.user = { id: user.id, email: user.email };
      return next();
    } catch (err) {
      const message = err.name === 'TokenExpiredError' ? 'Token expirado' : 'Token inválido';
      return next(new HttpError(401, message));
    }
  };
}