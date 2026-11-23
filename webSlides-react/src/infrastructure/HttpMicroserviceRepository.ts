import type { IProjectRepository } from '../models/ports/IProjectRepository';
import type { Project } from '../models/Project';

/**
 * Stub preparado para la futura arquitectura de microservicios REST.
 * Cumple el mismo contrato que IndexedDbProjectRepository: para migrar basta
 * cambiar una línea en App.tsx. Endpoints asumidos:
 *   GET /projects · GET /projects/:id · PUT /projects/:id · DELETE /projects/:id
 */
export class HttpMicroserviceRepository implements IProjectRepository {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(baseUrl = '/api', fetchFn: typeof fetch = (...args) => fetch(...args)) {
    this.baseUrl = baseUrl;
    this.fetchFn = fetchFn;
  }

  private call(path: string, init: RequestInit = {}): Promise<Response> {
    return this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  }

  private static ensureOk(response: Response): void {
    if (!response.ok) throw new Error(`Error HTTP ${response.status}`);
  }

  async getAll(): Promise<Project[]> {
    const response = await this.call('/projects');
    HttpMicroserviceRepository.ensureOk(response);
    return (await response.json()) as Project[];
  }

  async getById(id: string): Promise<Project | null> {
    const response = await this.call(`/projects/${encodeURIComponent(id)}`);
    if (response.status === 404) return null;
    HttpMicroserviceRepository.ensureOk(response);
    return (await response.json()) as Project;
  }

  async save(project: Project): Promise<Project> {
    const response = await this.call(`/projects/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      body: JSON.stringify(project),
    });
    HttpMicroserviceRepository.ensureOk(response);
    return (await response.json()) as Project;
  }

  async delete(id: string): Promise<void> {
    const response = await this.call(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (response.status === 404) return; // idempotente
    HttpMicroserviceRepository.ensureOk(response);
  }
}
