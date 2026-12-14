export interface AuthUser {
  id: string;
  email: string;
}

export interface IAuthService {
  login(email: string, password: string): Promise<AuthUser>;
  register(email: string, password: string): Promise<AuthUser>;
  me(): Promise<AuthUser | null>;
  logout(): Promise<void>;
}
