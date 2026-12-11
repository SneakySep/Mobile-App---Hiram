/**
 * Session store.
 *
 * Owns the bearer token + current user, and is the only place that talks to
 * /auth/*. It also registers the client's 401 handler so an expired token
 * anywhere in the app lands the user back on the login screen once.
 *
 * The React Query cache is cleared on sign-out (and on account switch) so no
 * data from the previous tenant can flash on screen.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { ApiError, configureApi, resetUnauthorizedState, setUnauthorizedHandler } from '@/api/client';
import { authApi, type SignInInput, type SignUpInput } from '@/api/auth';
import type { User } from '@/api/types';
import { cancelReminders } from '@/lib/reminders';
import { clearToken, loadToken, peekToken, saveToken } from '@/lib/tokenStore';

export type AuthStatus = 'bootstrapping' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  currency: string;
  /** Message to surface on the login screen after a forced sign-out. */
  signedOutReason: string | null;
  consumeSignedOutReason: () => void;
  bootstrap: () => Promise<void>;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
  /** Permanently delete the account, then clear the local session. */
  deleteAccount: (password: string, confirmation: string) => Promise<void>;
  /** Refresh `user` after a profile edit. */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Online-only app: a stale-while-revalidate window keeps list screens
      // snappy when navigating back and forth without extra requests.
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        // Never retry auth/validation failures; give network blips one retry.
        if (error instanceof ApiError) {
          if (error.status === 401 || error.status === 0) return failureCount < 1;
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [status, setStatus] = useState<AuthStatus>('bootstrapping');
  const [user, setUser] = useState<User | null>(null);
  const [signedOutReason, setSignedOutReason] = useState<string | null>(null);
  const bootstrapped = useRef(false);

  useEffect(() => {
    configureApi({ tokenGetter: () => peekToken() });
  }, []);

  const hardSignOut = useCallback(async (reason?: string) => {
    // Scheduled reminders carry debtor names, so clear them with the session.
    await cancelReminders().catch(() => undefined);
    await clearToken();
    queryClient.clear();
    setUser(null);
    setStatus('signedOut');
    setSignedOutReason(reason ?? null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((error) => {
      void hardSignOut(error.message || 'Your session has expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [hardSignOut]);

  const bootstrap = useCallback(async () => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    const token = await loadToken();

    if (token === null) {
      setStatus('signedOut');
      return;
    }

    configureApi({ tokenGetter: () => peekToken() });

    try {
      const me = await authApi.me();
      setUser(me);
      setStatus('signedIn');
    } catch (error) {
      // Only a 401 means the token is dead. A network blip or a server error
      // must not destroy a token that is probably still valid.
      if (error instanceof ApiError && error.status === 401) {
        await hardSignOut(error.message || 'Your session has expired. Please sign in again.');
      } else {
        setStatus('signedOut');
        setSignedOutReason(
          error instanceof ApiError && error.isNetwork
            ? 'Cannot reach the server right now. Check the backend and try again.'
            : 'Cannot verify your session right now. Check the server, then reload the app.',
        );
      }
    }
  }, [hardSignOut]);

  useEffect(() => {
    // Restoring the session reads SecureStore + the network; the setState
    // calls inside happen asynchronously, so no cascading render occurs.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void bootstrap();
  }, [bootstrap]);

  const signIn = useCallback(
    async (input: SignInInput) => {
      const session = await authApi.signIn(input);
      await saveToken(session.token);
      resetUnauthorizedState();
      queryClient.clear();
      setUser(session.user);
      setStatus('signedIn');
      setSignedOutReason(null);
    },
    [],
  );

  const signUp = useCallback(async (input: SignUpInput) => {
    const session = await authApi.signUp(input);
    await saveToken(session.token);
    resetUnauthorizedState();
    queryClient.clear();
    setUser(session.user);
    setStatus('signedIn');
    setSignedOutReason(null);
  }, []);

  const signOut = useCallback(
    async (reason?: string) => {
      try {
        await authApi.signOut();
      } catch {
        // Signing out locally matters more than the server acknowledging it.
      }
      await hardSignOut(reason);
    },
    [hardSignOut],
  );

  const deleteAccount = useCallback(
    async (password: string, confirmation: string) => {
      await authApi.deleteAccount({ password, confirmation });
      await hardSignOut();
    },
    [hardSignOut],
  );

  const refreshUser = useCallback(async () => {
    if (peekToken() === null) return;
    setUser(await authApi.me());
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      currency: user?.currency ?? 'PHP',
      signedOutReason,
      consumeSignedOutReason: () => setSignedOutReason(null),
      bootstrap,
      signIn,
      signUp,
      signOut,
      deleteAccount,
      refreshUser,
    }),
    [status, user, signedOutReason, bootstrap, signIn, signUp, signOut, deleteAccount, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (ctx === null) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
