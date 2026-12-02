// The API key the person signed in with, kept in this browser. Google sign-in will replace pasting a key.
const STORAGE_KEY = 'ecm.key';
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

export function setKey(key: string | null) {
  current = key;
  try {
    if (key) localStorage.setItem(STORAGE_KEY, key);
    else localStorage.removeItem(STORAGE_KEY);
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
