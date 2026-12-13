import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { bearer, makeProject, makeTestApp, registerUser } from './helpers.js';

async function setup() {
  const { app, db } = makeTestApp();
  const { token } = await registerUser(app);
  return { app, db, token };
}

const put = (app, token, project) =>
  request(app).put(`/api/projects/${project.id}`).set(bearer(token)).send(project);

describe('Proyectos', () => {
  it('PUT crea el proyecto y GET lo devuelve idéntico (con sus slides)', async () => {
    const { app, token } = await setup();
    const project = makeProject();

    const created = await put(app, token, project);
    const fetched = await request(app).get(`/api/projects/${project.id}`).set(bearer(token));

    assert.equal(created.status, 200);
    assert.equal(fetched.status, 200);
    assert.deepEqual(fetched.body, project);
  });

  it('PUT hace upsert: actualiza y reemplaza los slides', async () => {
    const { app, token } = await setup();
    const project = makeProject();
    await put(app, token, project);

    const edited = { ...project, name: 'Editado', slides: [project.slides[0]] };
    await put(app, token, edited);

    const list = await request(app).get('/api/projects').set(bearer(token));
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].name, 'Editado');
    assert.equal(list.body[0].slides.length, 1);
  });

  it('GET /projects lista primero el más reciente y ordena los slides', async () => {
    const { app, token } = await setup();
    const old = makeProject({ updatedAt: '2025-01-01T00:00:00.000Z' });
    const recent = makeProject({ updatedAt: '2025-03-01T00:00:00.000Z' });
    recent.slides = [...recent.slides].reverse(); // llegan desordenados
    await put(app, token, old);
    await put(app, token, recent);

    const list = await request(app).get('/api/projects').set(bearer(token));

    assert.deepEqual(list.body.map((p) => p.id), [recent.id, old.id]);
    assert.deepEqual(list.body[0].slides.map((s) => s.order), [0, 1]);
  });

  it('cada usuario solo ve sus propios proyectos', async () => {
    const { app, token } = await setup();
    const other = await registerUser(app);
    const project = makeProject();
    await put(app, token, project);

    const list = await request(app).get('/api/projects').set(bearer(other.token));
    const one = await request(app).get(`/api/projects/${project.id}`).set(bearer(other.token));

    assert.deepEqual(list.body, []);
    assert.equal(one.status, 404);
  });

  it('no permite pisar el proyecto de otro usuario (403)', async () => {
    const { app, token } = await setup();
    const other = await registerUser(app);
    const project = makeProject();
    await put(app, token, project);

    const res = await put(app, other.token, { ...project, name: 'Robado' });
    const original = await request(app).get(`/api/projects/${project.id}`).set(bearer(token));

    assert.equal(res.status, 403);
    assert.equal(original.body.name, project.name);
  });

  it('un usuario no puede eliminar proyectos ajenos', async () => {
    const { app, token } = await setup();
    const other = await registerUser(app);
    const project = makeProject();
    await put(app, token, project);

    await request(app).delete(`/api/projects/${project.id}`).set(bearer(other.token));
    const still = await request(app).get(`/api/projects/${project.id}`).set(bearer(token));

    assert.equal(still.status, 200);
  });

  it('DELETE elimina el proyecto y sus slides en cascada', async () => {
    const { app, db, token } = await setup();
    const project = makeProject();
    await put(app, token, project);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM slides').get().n, 2);

    const res = await request(app).delete(`/api/projects/${project.id}`).set(bearer(token));
    const after = await request(app).get(`/api/projects/${project.id}`).set(bearer(token));

    assert.equal(res.status, 204);
    assert.equal(after.status, 404);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM slides').get().n, 0);
  });

  it('DELETE de un id inexistente es idempotente (204)', async () => {
    const { app, token } = await setup();
    const res = await request(app).delete('/api/projects/no-existe').set(bearer(token));
    assert.equal(res.status, 204);
  });

  describe('validación (400)', () => {
    const cases = {
      'sin nombre': (p) => ({ ...p, name: '  ' }),
      'slides no es arreglo': (p) => ({ ...p, slides: 'x' }),
      'tipo de slide inválido': (p) => ({ ...p, slides: [{ ...p.slides[0], type: 'otro' }] }),
      'layout inválido': (p) => ({ ...p, slides: [{ ...p.slides[1], layout: 'raro' }] }),
      'order no entero': (p) => ({ ...p, slides: [{ ...p.slides[0], order: 'a' }] }),
      'ids de slide repetidos': (p) => ({ ...p, slides: [p.slides[0], { ...p.slides[1], id: p.slides[0].id }] }),
      'fecha inválida': (p) => ({ ...p, createdAt: 'ayer' }),
    };

    for (const [name, mutate] of Object.entries(cases)) {
      it(`rechaza: ${name}`, async () => {
        const { app, token } = await setup();
        const project = makeProject();
        const res = await put(app, token, { ...mutate(project), id: project.id });
        assert.equal(res.status, 400);
      });
    }

    it('rechaza si el id de la URL no coincide con el del cuerpo', async () => {
      const { app, token } = await setup();
      const res = await request(app).put('/api/projects/otro-id').set(bearer(token)).send(makeProject());
      assert.equal(res.status, 400);
    });

    it('rechaza JSON mal formado', async () => {
      const { app, token } = await setup();
      const res = await request(app)
        .put('/api/projects/x')
        .set(bearer(token))
        .set('Content-Type', 'application/json')
        .send('{"roto":');
      assert.equal(res.status, 400);
    });
  });

  it('una ruta inexistente responde 404 en JSON', async () => {
    const { app } = makeTestApp();
    const res = await request(app).get('/api/nada');
    assert.equal(res.status, 404);
    assert.ok(res.body.error);
  });
});
