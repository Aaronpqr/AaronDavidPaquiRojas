import type { AuthUser, IAuthService } from '../models/Auth';

export class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // Respuesta sin cuerpo JSON válido
  }
  return fallback;
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Datos inválidos. Verifica el correo y la contraseña.';
    case 401:
      return 'Credenciales inválidas o sesión expirada.';
    case 409:
      return 'Este correo ya está registrado.';
    default:
      return status >= 500
        ? 'Error interno del servidor. Intenta nuevamente.'
        : `Error HTTP ${status}`;
  }
}

export class AuthService implements IAuthService {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(baseUrl = '/api', fetchFn: typeof fetch = (...args) => fetch(...args)) {
    this.baseUrl = baseUrl;
    this.fetchFn = fetchFn;
  }

  private call(path: string, init: RequestInit = {}): Promise<Response> {
    return this.fetchFn(`${this.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  }

  private async parseAuthResponse(response: Response): Promise<AuthUser> {
    if (!response.ok) {
      const msg = await readErrorMessage(response, defaultMessageForStatus(response.status));
      throw new AuthError(response.status, msg);
    }
    const data = (await response.json()) as { user: AuthUser };
    return data.user;
  }

  async login(email: string, password: string): Promise<AuthUser> {
    const response = await this.call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return this.parseAuthResponse(response);
  }

  async register(email: string, password: string): Promise<AuthUser> {
    const response = await this.call('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return this.parseAuthResponse(response);
  }

  async me(): Promise<AuthUser | null> {
    const response = await this.call('/auth/me');
    if (response.status === 401) return null;
    return this.parseAuthResponse(response);
  }

  async logout(): Promise<void> {
    const response = await this.call('/auth/logout', { method: 'POST' });
    if (!response.ok && response.status !== 204) {
      const msg = await readErrorMessage(response, defaultMessageForStatus(response.status));
      throw new AuthError(response.status, msg);
    }
  }
}
