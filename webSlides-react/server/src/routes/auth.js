import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { AUTH_COOKIE_NAME } from '../middleware/authenticate.js';
import { validateCredentials } from '../validators.js';

// Hash falso para que "usuario inexistente" tarde lo mismo que "contraseña errónea"
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10);

function parseDurationMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value * 1000;
  if (typeof value !== 'string') return 2 * 60 * 60 * 1000;
  const match = /^(\d+)\s*([smhd])$/i.exec(value.trim());
  if (!match) return 2 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mult = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit];
  return amount * mult;
}

function getCookieOptions(jwtExpiresIn) {
  const secure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: parseDurationMs(jwtExpiresIn),
  };
}

export function createAuthRouter({ users, jwtSecret, jwtExpiresIn, authenticate }) {
  const router = Router();
  const cookieOptions = getCookieOptions(jwtExpiresIn);

  const publicUser = (u) => ({ id: u.id, email: u.email });
  const sign = (u) =>
    jwt.sign({ email: u.email }, jwtSecret, { subject: u.id, expiresIn: jwtExpiresIn, algorithm: 'HS256' });

  router.post('/register', async (req, res) => {
    const { email, password } = req.body ?? {};
    const problem = validateCredentials(email, password);
    if (problem) throw new HttpError(400, problem);

    const normalized = email.trim().toLowerCase();
    if (await users.findByEmail(normalized)) throw new HttpError(409, 'El correo ya está registrado');

    const passwordHash = await bcrypt.hash(password, 10);
    let user;
    try {
      user = await users.create({ id: randomUUID(), email: normalized, passwordHash });
    } catch (err) {
      if (String(err.code).startsWith('SQLITE_CONSTRAINT') || err.code === '23505') {
        throw new HttpError(409, 'El correo ya está registrado');
      }
      throw err;
    }
    const token = sign(user);
    res.cookie(AUTH_COOKIE_NAME, token, cookieOptions);
    res.status(201).json({ token, user: publicUser(user) });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new HttpError(400, 'Correo y contraseña son obligatorios');
    }
    const user = await users.findByEmail(email.trim().toLowerCase());
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) throw new HttpError(401, 'Credenciales inválidas');

    const token = sign(user);
    res.cookie(AUTH_COOKIE_NAME, token, cookieOptions);
    res.json({ token, user: publicUser(user) });
  });

  router.post('/logout', (_req, res) => {
    const { maxAge: _ignored, ...clearOptions } = cookieOptions;
    res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
    res.status(204).end();
  });

  router.get('/me', authenticate, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}