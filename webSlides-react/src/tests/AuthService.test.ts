import { describe, expect, it, jest } from '@jest/globals';
import { AuthService } from '../infrastructure/AuthService';

function jsonResponse(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function setup() {
  const fetchFn = jest.fn<typeof fetch>();
  const service = new AuthService('/api', fetchFn);
  return { fetchFn, service };
}

describe('AuthService', () => {
  it('register envía POST /auth/register con credentials: include y devuelve el usuario', async () => {
    const { fetchFn, service } = setup();
    const user = { id: 'u1', email: 'ana@test.com' };
    fetchFn.mockResolvedValue(jsonResponse(201, { user }));

    const result = await service.register('ana@test.com', 'clave-segura-1');

    expect(fetchFn).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ email: 'ana@test.com', password: 'clave-segura-1' }),
      }),
    );
    expect(result).toEqual(user);
  });

  it('register lanza el mensaje del servidor en 409', async () => {
    const { fetchFn, service } = setup();
    fetchFn.mockResolvedValue(jsonResponse(409, { error: 'El correo ya está registrado' }));

    await expect(service.register('ana@test.com', 'clave-segura-1')).rejects.toThrow(
      'El correo ya está registrado',
    );
  });

  it('login envía POST /auth/login con credentials: include', async () => {
    const { fetchFn, service } = setup();
    const user = { id: 'u1', email: 'ana@test.com' };
    fetchFn.mockResolvedValue(jsonResponse(200, { user }));

    const result = await service.login('ana@test.com', 'clave-segura-1');

    expect(fetchFn).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    );
    expect(result).toEqual(user);
  });

  it('login lanza error en 401 con credenciales inválidas', async () => {
    const { fetchFn, service } = setup();
    fetchFn.mockResolvedValue(jsonResponse(401, { error: 'Credenciales inválidas' }));

    await expect(service.login('ana@test.com', 'mala')).rejects.toThrow('Credenciales inválidas');
  });

  it('me devuelve el usuario en 200 y null en 401', async () => {
    const { fetchFn, service } = setup();
    fetchFn.mockResolvedValueOnce(jsonResponse(200, { user: { id: 'u1', email: 'a@test.com' } }));
    expect(await service.me()).toEqual({ id: 'u1', email: 'a@test.com' });

    fetchFn.mockResolvedValueOnce(jsonResponse(401, { error: 'Token requerido' }));
    expect(await service.me()).toBeNull();
  });

  it('logout envía POST /auth/logout con credentials: include y acepta 204', async () => {
    const { fetchFn, service } = setup();
    fetchFn.mockResolvedValue(jsonResponse(204));

    await expect(service.logout()).resolves.toBeUndefined();
    expect(fetchFn).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });
});
