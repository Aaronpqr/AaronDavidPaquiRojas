import { describe, expect, it, jest } from '@jest/globals';
import { HttpMicroserviceRepository } from '../infrastructure/HttpMicroserviceRepository';
import { makeProject } from './helpers/factories';

function response(status: number, body?: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as unknown as Response;
}

function setup() {
  const fetchFn = jest.fn<typeof fetch>();
  const repo = new HttpMicroserviceRepository('/api', fetchFn);
  return { fetchFn, repo };
}

describe('HttpMicroserviceRepository', () => {
  it('getAll hace GET /projects', async () => {
    const { fetchFn, repo } = setup();
    fetchFn.mockResolvedValue(response(200, [makeProject({ id: 'a' })]));

    const all = await repo.getAll();

    expect(fetchFn).toHaveBeenCalledWith('/api/projects', expect.anything());
    expect(all).toHaveLength(1);
  });

  it('getById devuelve null si el servidor responde 404', async () => {
    const { fetchFn, repo } = setup();
    fetchFn.mockResolvedValue(response(404));

    expect(await repo.getById('x')).toBeNull();
  });

  it('save hace PUT con el proyecto en JSON', async () => {
    const { fetchFn, repo } = setup();
    const project = makeProject({ id: 'p1' });
    fetchFn.mockResolvedValue(response(200, project));

    const saved = await repo.save(project);

    expect(fetchFn).toHaveBeenCalledWith(
      '/api/projects/p1',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify(project) }),
    );
    expect(saved).toEqual(project);
  });

  it('delete hace DELETE y tolera 404', async () => {
    const { fetchFn, repo } = setup();
    fetchFn.mockResolvedValue(response(404));

    await expect(repo.delete('x')).resolves.toBeUndefined();
    expect(fetchFn).toHaveBeenCalledWith('/api/projects/x', expect.objectContaining({ method: 'DELETE' }));
  });

  it('lanza error si el servidor responde con fallo', async () => {
    const { fetchFn, repo } = setup();
    fetchFn.mockResolvedValue(response(500));

    await expect(repo.getAll()).rejects.toThrow('Error HTTP 500');
  });
});
