export interface NamespacedStorage extends Storage {
  clearNamespace: () => void;
}

const memoryFallback = new Map<string, string>();

export function createIsolatedDemoStorage(namespace: string): NamespacedStorage {
  const prefix = `portfolio.demo.${namespace}.`;

  const hasBrowserStorage = () =>
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

  const clearNamespace = () => {
    for (const k of Array.from(memoryFallback.keys())) {
      if (k.startsWith(prefix)) memoryFallback.delete(k);
    }
    if (!hasBrowserStorage()) return;
    try {
      const toDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(prefix)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  };

  return {
    get length() {
      return memoryFallback.size;
    },
    clear() {
      clearNamespace();
    },
    key(index: number) {
      return Array.from(memoryFallback.keys())[index] ?? null;
    },
    getItem(key: string) {
      const fullKey = `${prefix}${key}`;
      if (!hasBrowserStorage()) {
        return memoryFallback.get(fullKey) ?? null;
      }
      try {
        return window.localStorage.getItem(fullKey);
      } catch {
        return memoryFallback.get(fullKey) ?? null;
      }
    },
    setItem(key: string, value: string) {
      const fullKey = `${prefix}${key}`;
      memoryFallback.set(fullKey, value);
      if (!hasBrowserStorage()) return;
      try {
        window.localStorage.setItem(fullKey, value);
      } catch {
        // Ignore storage quota errors in ephemeral private tabs
      }
    },
    removeItem(key: string) {
      const fullKey = `${prefix}${key}`;
      memoryFallback.delete(fullKey);
      if (!hasBrowserStorage()) return;
      try {
        window.localStorage.removeItem(fullKey);
      } catch {
        // Ignore storage errors
      }
    },
    clearNamespace,
  };
}
