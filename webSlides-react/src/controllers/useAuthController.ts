import { useCallback, useEffect, useState } from 'react';
import type { AuthUser, IAuthService } from '../models/Auth';

function toMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Error inesperado de autenticación';
}

export function useAuthController(authService: IAuthService | null) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(Boolean(authService));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authService) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    authService
      .me()
      .then((currentUser) => {
        if (!cancelled) {
          setUser(currentUser);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setUser(null);
          setError(toMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authService]);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!authService) return false;
      setSubmitting(true);
      setError(null);
      try {
        const loggedUser = await authService.login(email, password);
        setUser(loggedUser);
        return true;
      } catch (err) {
        setError(toMessage(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [authService],
  );

  const register = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!authService) return false;
      setSubmitting(true);
      setError(null);
      try {
        const createdUser = await authService.register(email, password);
        setUser(createdUser);
        return true;
      } catch (err) {
        setError(toMessage(err));
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [authService],
  );

  const logout = useCallback(async (): Promise<void> => {
    if (!authService) return;
    setSubmitting(true);
    setError(null);
    try {
      await authService.logout();
    } catch {
      // Incluso si falla la red, limpiamos la sesión local en memoria
    } finally {
      setUser(null);
      setSubmitting(false);
    }
  }, [authService]);

  const handleUnauthorized = useCallback(() => {
    setUser(null);
    setError('Tu sesión ha expirado. Inicia sesión nuevamente.');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    user,
    loading,
    submitting,
    error,
    login,
    register,
    logout,
    handleUnauthorized,
    clearError,
  };
}
