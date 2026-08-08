import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  fetchMe,
  type AuthResponse,
  type AuthUser,
} from '@/services/api/authService';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/lib/auth/tokenStorage';
import { clearTenantBrowserState } from '@/lib/auth/tenantScope';
import { clearApiAuthCache, syncApiAuthToken } from '@/services/api/apiClient';
import { ApiHttpError } from '@/services/api/apiClient';

export type { AuthUser };

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  completeAuth: (response: AuthResponse) => void;
  updateUser: (partial: Partial<AuthUser>) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSessionState = useCallback(() => {
    clearAccessToken();
    clearApiAuthCache();
    clearTenantBrowserState();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const completeAuth = useCallback(
    (response: AuthResponse) => {
      queryClient.clear();
      clearTenantBrowserState();
      setAccessToken(response.accessToken);
      syncApiAuthToken(response.accessToken);
      setUser(response.user);
    },
    [queryClient],
  );

  const updateUser = useCallback((partial: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : null));
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const token = getAccessToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }

      syncApiAuthToken(token);

      try {
        const me = await fetchMe();
        if (mounted) setUser(me);
      } catch (error) {
        if (error instanceof ApiHttpError && (error.status === 401 || error.status === 403)) {
          clearSessionState();
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void init();

    return () => {
      mounted = false;
    };
  }, [clearSessionState]);

  const signOut = useCallback(async () => {
    clearSessionState();
  }, [clearSessionState]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      loading,
      completeAuth,
      updateUser,
      signOut,
    }),
    [user, loading, completeAuth, updateUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
