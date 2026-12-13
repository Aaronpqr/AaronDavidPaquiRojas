import type { IProjectRepository } from '../models/ports/IProjectRepository';
import type { Project } from '../models/Project';

export class HttpApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpApiError';
    this.status = status;
  }
}

export interface HttpRepositoryOptions {
  onUnauthorized?: () => void;
}

async function readServerError(response: Response): Promise<string | null> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // Respuesta sin JSON (p. ej. 500 genérico)
  }
  return null;
}

function fallbackErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Sesión expirada o no autorizada. Inicia sesión nuevamente.';
    case 403:
      return 'No tienes permisos para acceder o modificar este proyecto.';
    case 404:
      return 'Proyecto no encontrado.';
    default:
      return `Error HTTP ${status}`;
  }
}

/**
 * Repositorio REST que se comunica con la API Express/SQLite.
 * Envía cookies HttpOnly (`credentials: 'include'`) en cada petición.
 */
export class HttpMicroserviceRepository implements IProjectRepository {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly onUnauthorized?: () => void;

  constructor(
    baseUrl = '/api',
    fetchFn: typeof fetch = (...args) => fetch(...args),
    options: HttpRepositoryOptions = {},
  ) {
    this.baseUrl = baseUrl;
    this.fetchFn = fetchFn;
    this.onUnauthorized = options.onUnauthorized;
  }

  private call(path: string, init: RequestInit = {}): Promise<Response> {
    return this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  }

  private async ensureOk(response: Response): Promise<void> {
    if (response.ok) return;
    if (response.status === 401) {
      this.onUnauthorized?.();
    }
    const serverMessage = await readServerError(response);
    const message = serverMessage ?? fallbackErrorMessage(response.status);
    throw new HttpApiError(response.status, message);
  }

  async getAll(): Promise<Project[]> {
    const response = await this.call('/projects');
    await this.ensureOk(response);
    return (await response.json()) as Project[];
  }

  async getById(id: string): Promise<Project | null> {
    const response = await this.call(`/projects/${encodeURIComponent(id)}`);
    if (response.status === 404) return null;
    await this.ensureOk(response);
    return (await response.json()) as Project;
  }

  async save(project: Project): Promise<Project> {
    const response = await this.call(`/projects/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      body: JSON.stringify(project),
    });
    await this.ensureOk(response);
    return (await response.json()) as Project;
  }

  async delete(id: string): Promise<void> {
    const response = await this.call(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (response.status === 404) return; // idempotente
    await this.ensureOk(response);
  }
}
