// The API key the person signed in with, kept in this browser: from signing in with Google, or pasted.
const STORAGE_KEY = 'ecm.key';
// The id of a key from signing in with Google, revoked on sign-out. Pasted keys are not revoked.
const KEY_ID = 'ecm.keyId';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

let current = read();

export function getKey(): string | null {
  return current;
}

/** The id of the current key when it came from signing in with Google. */
export function getSignInKeyId(): string | null {
  try {
    return localStorage.getItem(KEY_ID);
  } catch {
    return null;
  }
}

export function setKey(key: string | null, signInKeyId: string | null = null) {
  current = key;
  try {
    if (key) localStorage.setItem(STORAGE_KEY, key);
    else localStorage.removeItem(STORAGE_KEY);
    if (key && signInKeyId) localStorage.setItem(KEY_ID, signInKeyId);
    else localStorage.removeItem(KEY_ID);
  } catch {
    // Private mode: the key lasts until the tab closes.
  }
  listeners.forEach((l) => l());
}

/** Calls `listener` on sign-in and sign-out, also from other tabs. Returns the unsubscribe function. */
export function onKeyChange(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      current = read();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
