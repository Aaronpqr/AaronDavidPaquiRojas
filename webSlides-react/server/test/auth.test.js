import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { SECRET, bearer, makeTestApp, registerUser } from './helpers.js';

describe('Autenticación', () => {
  it('GET /api/health responde ok sin token', async () => {
    const { app } = makeTestApp();
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  describe('POST /api/auth/register', () => {
    it('crea el usuario y devuelve un JWT', async () => {
      const { app } = makeTestApp();
      const { res } = await registerUser(app, 'Ana@Test.com');

      assert.equal(res.status, 201);
      assert.equal(res.body.user.email, 'ana@test.com'); // normalizado
      assert.equal(res.body.user.passwordHash, undefined); // nunca se expone
      const payload = jwt.verify(res.body.token, SECRET);
      assert.equal(payload.sub, res.body.user.id);
    });

    it('guarda la contraseña hasheada, no en texto plano', async () => {
      const { app, db } = makeTestApp();
      await registerUser(app, 'a@test.com', 'clave-segura-1');
      const row = db.prepare('SELECT password_hash FROM users').get();
      assert.notEqual(row.password_hash, 'clave-segura-1');
      assert.match(row.password_hash, /^\$2[aby]\$/);
    });

    it('rechaza un correo repetido con 409', async () => {
      const { app } = makeTestApp();
      await registerUser(app, 'a@test.com');
      const { res } = await registerUser(app, 'A@test.com');
      assert.equal(res.status, 409);
    });

    it('valida correo y contraseña con 400', async () => {
      const { app } = makeTestApp();
      const badEmail = await request(app).post('/api/auth/register').send({ email: 'no-es-correo', password: 'clave-segura-1' });
      const shortPass = await request(app).post('/api/auth/register').send({ email: 'a@test.com', password: '123' });
      const empty = await request(app).post('/api/auth/register');
      assert.equal(badEmail.status, 400);
      assert.equal(shortPass.status, 400);
      assert.equal(empty.status, 400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('devuelve un token con credenciales correctas', async () => {
      const { app } = makeTestApp();
      const { email, password } = await registerUser(app, 'a@test.com');
      const res = await request(app).post('/api/auth/login').send({ email, password });
      assert.equal(res.status, 200);
      assert.ok(res.body.token);
    });

    it('responde 401 con contraseña incorrecta o usuario inexistente (mismo mensaje)', async () => {
      const { app } = makeTestApp();
      await registerUser(app, 'a@test.com');
      const wrongPass = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'otra-clave-123' });
      const unknown = await request(app).post('/api/auth/login').send({ email: 'x@test.com', password: 'clave-segura-1' });
      assert.equal(wrongPass.status, 401);
      assert.equal(unknown.status, 401);
      assert.equal(wrongPass.body.error, unknown.body.error);
    });
  });

  describe('JWT en rutas protegidas', () => {
    it('GET /api/auth/me devuelve el usuario del token', async () => {
      const { app } = makeTestApp();
      const { token, email } = await registerUser(app);
      const res = await request(app).get('/api/auth/me').set(bearer(token));
      assert.equal(res.status, 200);
      assert.equal(res.body.user.email, email);
    });

    it('sin token responde 401', async () => {
      const { app } = makeTestApp();
      assert.equal((await request(app).get('/api/auth/me')).status, 401);
      assert.equal((await request(app).get('/api/projects')).status, 401);
    });

    it('con token falso responde 401', async () => {
      const { app } = makeTestApp();
      const res = await request(app).get('/api/projects').set(bearer('token.falso.abc'));
      assert.equal(res.status, 401);
    });

    it('con token firmado con otro secreto responde 401', async () => {
      const { app } = makeTestApp();
      const { user } = await registerUser(app);
      const forged = jwt.sign({}, 'otro-secreto-distinto-123456', { subject: user.id });
      const res = await request(app).get('/api/projects').set(bearer(forged));
      assert.equal(res.status, 401);
    });

    it('con token expirado responde 401', async () => {
      const { app } = makeTestApp();
      const { user } = await registerUser(app);
      const expired = jwt.sign({}, SECRET, { subject: user.id, expiresIn: -10 });
      const res = await request(app).get('/api/projects').set(bearer(expired));
      assert.equal(res.status, 401);
      assert.match(res.body.error, /expirado/i);
    });
  });

  describe('Sesión por cookie HttpOnly', () => {
    it('register y login establecen cookie HttpOnly SameSite=Lax y autentican peticiones', async () => {
      const { app } = makeTestApp();
      const reg = await request(app)
        .post('/api/auth/register')
        .send({ email: 'cookie@test.com', password: 'clave-segura-1' });
      const cookies = reg.headers['set-cookie'];
      assert.ok(Array.isArray(cookies) && cookies.length > 0);
      assert.match(cookies[0], /webslides_token=/);
      assert.match(cookies[0], /HttpOnly/i);
      assert.match(cookies[0], /SameSite=Lax/i);

      const me = await request(app).get('/api/auth/me').set('Cookie', cookies[0]);
      assert.equal(me.status, 200);
      assert.equal(me.body.user.email, 'cookie@test.com');

      const projects = await request(app).get('/api/projects').set('Cookie', cookies[0]);
      assert.equal(projects.status, 200);
      assert.deepEqual(projects.body, []);
    });

    it('POST /api/auth/logout limpia la cookie de sesión', async () => {
      const { app } = makeTestApp();
      const res = await request(app).post('/api/auth/logout');
      assert.equal(res.status, 204);
      const cookies = res.headers['set-cookie'];
      assert.ok(Array.isArray(cookies) && cookies.length > 0);
      assert.match(cookies[0], /webslides_token=;/);
    });
  });
});
