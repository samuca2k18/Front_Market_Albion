import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import {
  loginRequest,
  logoutRequest,
  meRequest,
  refreshAccessRequest,
  signupRequest,
} from '../api/auth';
import {
  clearAccessToken,
  getAccessToken,
  parseApiError,
  setAccessToken,
  setSessionHint,
  shouldTryRestoreSession,
  type ApiErrorShape,
} from '../api/client';
import type { AuthCredentials, SignupPayload, User } from '../api/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  login: (credentials: AuthCredentials) => Promise<void>;
  signup: (payload: SignupPayload) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  // Visitante sem sessão anterior não precisa esperar o /refresh.
  const [isBootstrapping, setIsBootstrapping] = useState(() => shouldTryRestoreSession());

  const persistToken = useCallback((value: string | null) => {
    if (!value) {
      clearAccessToken();
      setToken(null);
      return;
    }
    setAccessToken(value);
    setToken(value);
  }, []);

  const refreshUser = useCallback(async () => {
    const accessToken = getAccessToken();
    if (!accessToken) {
      setUser(null);
      return;
    }

    try {
      const profile = await meRequest();
      setUser(profile);
    } catch (error) {
      console.error('Erro ao buscar usuario', error);
      persistToken(null);
      setUser(null);
    }
  }, [persistToken]);

  useEffect(() => {
    // Quem nunca entrou (ou saiu) neste navegador: o /refresh só daria 401.
    if (!shouldTryRestoreSession()) return;

    let cancelled = false;

    async function bootstrapAuth() {
      try {
        const refreshed = await refreshAccessRequest();
        if (cancelled) return;
        persistToken(refreshed.access_token);
        const profile = await meRequest();
        if (!cancelled) {
          setUser(profile);
          setSessionHint(true);
        }
      } catch {
        if (!cancelled) {
          persistToken(null);
          setUser(null);
          setSessionHint(false);
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrapAuth();
    return () => {
      cancelled = true;
    };
  }, [persistToken]);

  const login = useCallback(
    async (credentials: AuthCredentials) => {
      try {
        const data = await loginRequest(credentials);
        persistToken(data.access_token);
        setSessionHint(true);
        const profile = await meRequest();
        setUser(profile);
      } catch (error) {
        throw parseApiError(error) as ApiErrorShape;
      }
    },
    [persistToken],
  );

  const signup = useCallback(async (payload: SignupPayload) => {
    try {
      await signupRequest(payload);
    } catch (error) {
      throw parseApiError(error) as ApiErrorShape;
    }
  }, []);

  const logout = useCallback(() => {
    void logoutRequest().catch(() => undefined);
    persistToken(null);
    setUser(null);
    setSessionHint(false);
  }, [persistToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isBootstrapping,
      isAuthenticated: !!user,
      login,
      signup,
      logout,
      refreshUser,
    }),
    [user, token, isBootstrapping, login, signup, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext deve ser usado dentro de AuthProvider');
  }
  return context;
}
