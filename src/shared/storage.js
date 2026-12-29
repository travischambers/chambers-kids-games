/**
 * Safe localStorage helpers that survive private browsing, quota errors, and corrupt JSON.
 */

export function resolveStorage(storage = null) {
  if (storage) return storage;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

export function readString(key, fallback = '', storage = null) {
  const s = resolveStorage(storage);
  if (!s) return fallback;
  try {
    const val = s.getItem(key);
    return val === null || val === undefined ? fallback : val;
  } catch {
    return fallback;
  }
}

export function writeString(key, value, storage = null) {
  const s = resolveStorage(storage);
  if (!s) return false;
  try {
    s.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export function createJsonStore(key, { defaultValue, sanitize, storage = null } = {}) {
  const getDefault = () => (typeof defaultValue === 'function' ? defaultValue() : defaultValue);

  return {
    load(overrideStorage = null) {
      const s = resolveStorage(overrideStorage ?? storage);
      if (!s) return getDefault();
      try {
        const raw = s.getItem(key);
        if (!raw) return getDefault();
        const parsed = JSON.parse(raw);
        return typeof sanitize === 'function' ? sanitize(parsed) : parsed;
      } catch {
        return getDefault();
      }
    },

    save(value, overrideStorage = null) {
      const s = resolveStorage(overrideStorage ?? storage);
      if (!s) return false;
      const toStore = typeof sanitize === 'function' ? sanitize(value) : value;
      try {
        s.setItem(key, JSON.stringify(toStore));
        return true;
      } catch {
        return false;
      }
    },

    reset(overrideStorage = null) {
      const s = resolveStorage(overrideStorage ?? storage);
      if (s) {
        try {
          s.removeItem(key);
        } catch {
          // Ignore storage errors
        }
      }
      return getDefault();
    },
  };
}
