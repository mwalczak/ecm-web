import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { api, unwrap, type Me } from './api/client';
import { getKey, onKeyChange, setKey } from './auth';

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

export function signOut() {
  setKey(null);
}
