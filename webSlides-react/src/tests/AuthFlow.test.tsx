import '@testing-library/jest-dom/jest-globals';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthUser, IAuthService } from '../models/Auth';
import type { IProjectRepository } from '../models/ports/IProjectRepository';
import type { Project } from '../models/Project';
import App from '../views/App';
import { makeProject } from './helpers/factories';

function createMockBackend() {
  let currentUser: AuthUser | null = null;
  const users = new Map<string, { id: string; email: string; password: string }>();
  const projectsByUser = new Map<string, Project[]>();

  const authService: IAuthService = {
    async register(email, password) {
      const normalized = email.trim().toLowerCase();
      if (users.has(normalized)) throw new Error('El correo ya está registrado');
      const user = { id: `user-${users.size + 1}`, email: normalized, password };
      users.set(normalized, user);
      projectsByUser.set(user.id, []);
      currentUser = { id: user.id, email: user.email };
      return currentUser;
    },
    async login(email, password) {
      const user = users.get(email.trim().toLowerCase());
      if (!user || user.password !== password) throw new Error('Credenciales inválidas');
      currentUser = { id: user.id, email: user.email };
      return currentUser;
    },
    async me() {
      return currentUser;
    },
    async logout() {
      currentUser = null;
    },
  };

  const repository: IProjectRepository = {
    async getAll() {
      if (!currentUser) throw new Error('Sesión expirada');
      return [...(projectsByUser.get(currentUser.id) ?? [])];
    },
    async getById(id) {
      if (!currentUser) throw new Error('Sesión expirada');
      return (projectsByUser.get(currentUser.id) ?? []).find((p) => p.id === id) ?? null;
    },
    async save(project) {
      if (!currentUser) throw new Error('Sesión expirada');
      const list = projectsByUser.get(currentUser.id) ?? [];
      const idx = list.findIndex((p) => p.id === project.id);
      const next = idx >= 0 ? list.map((p, i) => (i === idx ? project : p)) : [project, ...list];
      projectsByUser.set(currentUser.id, next);
      return project;
    },
    async delete(id) {
      if (!currentUser) throw new Error('Sesión expirada');
      const list = projectsByUser.get(currentUser.id) ?? [];
      projectsByUser.set(
        currentUser.id,
        list.filter((p) => p.id !== id),
      );
    },
  };

  return {
    authService,
    repository,
    seedUser(email: string, password: string, initialProjects: Project[] = []) {
      const id = `user-${users.size + 1}`;
      users.set(email, { id, email, password });
      projectsByUser.set(id, [...initialProjects]);
      return { id, email };
    },
    setActiveSession(user: AuthUser | null) {
      currentUser = user;
    },
  };
}

describe('App con autenticación (integración)', () => {
  it('valida el formulario de login antes de enviar', async () => {
    const user = userEvent.setup();
    const { authService, repository } = createMockBackend();
    const loginSpy = jest.spyOn(authService, 'login');

    render(<App repository={repository} authService={authService} />);
    await screen.findByRole('button', { name: 'Entrar' });

    await user.type(screen.getByLabelText('Correo electrónico'), 'correo-invalido');
    await user.type(screen.getByLabelText('Contraseña'), '123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa un correo electrónico válido.');
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('permite registrarse, crear/editar/eliminar proyectos, cerrar sesión e iniciar con otro usuario aislado', async () => {
    const user = userEvent.setup();
    const backend = createMockBackend();
    backend.seedUser('otro@test.com', 'clave-segura-1', [
      makeProject({ id: 'p-otro', name: 'Proyecto Ajeno' }),
    ]);

    render(<App repository={backend.repository} authService={backend.authService} />);

    // 1. Cambia a registro y crea cuenta
    await user.click(await screen.findByRole('tab', { name: 'Registrarse' }));
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@test.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-1');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'clave-segura-1');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    // 2. Entra al workspace de Ana y no ve el proyecto ajeno
    await screen.findByText('ana@test.com');
    expect(screen.queryByText('Proyecto Ajeno')).not.toBeInTheDocument();

    // 3. Crea un proyecto y vuelve a la lista
    await user.click(screen.getByRole('button', { name: 'Nueva presentación' }));
    await screen.findByRole('button', { name: 'Presentar' });
    await user.click(screen.getByRole('button', { name: 'Volver a proyectos' }));
    await screen.findByRole('button', { name: 'Abrir Presentación sin título' });

    // 4. Elimina el proyecto
    await user.click(screen.getByRole('button', { name: 'Eliminar Presentación sin título' }));
    await waitFor(() =>
      expect(screen.queryByText('Presentación sin título')).not.toBeInTheDocument(),
    );

    // 5. Cierra sesión y entra como el otro usuario
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await screen.findByRole('button', { name: 'Entrar' });

    await user.type(screen.getByLabelText('Correo electrónico'), 'otro@test.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-1');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await screen.findByText('otro@test.com');
    await screen.findByText('Proyecto Ajeno');
  });

  it('recupera la sesión automáticamente al recargar la página', async () => {
    const backend = createMockBackend();
    const u = backend.seedUser('persistente@test.com', 'clave-segura-1', [
      makeProject({ id: 'p1', name: 'Mi Presentación Guardada' }),
    ]);
    backend.setActiveSession(u);

    render(<App repository={backend.repository} authService={backend.authService} />);

    await screen.findByText('persistente@test.com');
    await screen.findByText('Mi Presentación Guardada');
  });
});
