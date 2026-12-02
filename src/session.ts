import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { api, unwrap, type Me } from './api/client';
import { getKey, getSignInKeyId, onKeyChange, setKey } from './auth';

/** The current key, re-rendering on sign-in and sign-out (also from other tabs). */
export function useKey(): string | null {
  return useSyncExternalStore(onKeyChange, getKey, () => null);
}

/** The signed-in user, or undefined while loading or signed out. */
export function useMe() {
  const key = useKey();
  return useQuery({
    queryKey: ['me', key],
    queryFn: () => unwrap(api.GET('/v1/me')),
    enabled: !!key,
    staleTime: 5 * 60_000,
  });
}

export function useIsTeacher(): boolean {
  return useMe().data?.role === 'teacher';
}

/** Clears cached data whenever the key changes. */
export function useSessionReset() {
  const client = useQueryClient();
  useEffect(() => onKeyChange(() => client.clear()), [client]);
}

/** Checks the key with the API before keeping it. */
export async function signIn(key: string): Promise<Me> {
  const me = await unwrap(api.GET('/v1/me', { headers: { authorization: `Bearer ${key.trim()}` } }));
  setKey(key.trim());
  return me;
}

/** How the API lets people sign in: the Google client ID, or null when sign-in with Google is off. */
export function useAuthConfig() {
  return useQuery({
    queryKey: ['auth-config'],
    queryFn: () => unwrap(api.GET('/v1/auth/config')),
    staleTime: Infinity,
  });
}

/** Exchanges a Google ID token for a key (valid 30 days), joining as a new student if the API allows it. */
export async function signInWithGoogle(idToken: string): Promise<Me> {
  const { key, me } = await unwrap(api.POST('/v1/auth/google', { body: { id_token: idToken } }));
  setKey(key.key, key.id);
  return me;
}

/** Signs out, revoking the key if it came from signing in with Google (a pasted key keeps working elsewhere). */
export async function signOut() {
  const keyId = getSignInKeyId();
  if (keyId && getKey()) {
    // Best effort: signing out must work offline too; the key expires anyway.
    await api.DELETE('/v1/keys/{id}', { params: { path: { id: keyId } } }).catch(() => undefined);
  }
  setKey(null);
  try {
    (window as unknown as { google?: GoogleId }).google?.accounts.id.disableAutoSelect();
  } catch {
    // Google Identity Services not loaded.
  }
}

interface GoogleId {
  accounts: {
    id: {
      initialize(options: { client_id: string; callback: (r: { credential: string }) => void }): void;
      renderButton(el: HTMLElement, options: Record<string, string | number>): void;
      disableAutoSelect(): void;
    };
  };
}

let gsi: Promise<GoogleId> | null = null;

/** Loads Google Identity Services once. */
export function loadGoogle(): Promise<GoogleId> {
  gsi ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve((window as unknown as { google: GoogleId }).google);
    script.onerror = () => {
      gsi = null;
      reject(new Error('Google sign-in could not be loaded'));
    };
    document.head.append(script);
  });
  return gsi;
}
