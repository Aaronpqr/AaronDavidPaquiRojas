import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

export const SECRET = 'secreto-de-pruebas-1234567890';

export function makeTestApp(options = {}) {
  const db = openDb(':memory:');
  const app = createApp({ db, jwtSecret: SECRET, ...options });
  return { app, db };
}

export async function registerUser(app, email = `u${randomUUID()}@test.com`, password = 'clave-segura-1') {
  const res = await request(app).post('/api/auth/register').send({ email, password });
  return { token: res.body.token, user: res.body.user, email, password, res };
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export function makeProject(over = {}) {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    name: 'Mi presentación',
    author: 'Ana',
    topic: 'React',
    slides: [
      { id: randomUUID(), type: 'title', title: 'Portada', text: 'Sub', order: 0 },
      {
        id: randomUUID(),
        type: 'content',
        layout: 'text-and-image',
        title: 'Uno',
        text: 'Cuerpo',
        imageUrl: 'https://example.com/a.png',
        order: 1,
      },
    ],
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}
