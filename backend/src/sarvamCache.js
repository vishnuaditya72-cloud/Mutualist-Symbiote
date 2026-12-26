import crypto from "node:crypto";

/**
 * Lightweight, zero-dependency TTL + LRU in-memory cache
 * to avoid duplicate Sarvam AI calls and save API tokens/credits.
 */
export function createTtlCache({ maxEntries = 100, ttlMs = 30 * 60 * 1000 } = {}) {
  const store = new Map();

  function makeKey(parts) {
    return crypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  }

  function get(parts) {
    const key = makeKey(parts);
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    // Refresh LRU order
    store.delete(key);
    store.set(key, entry);
    return entry.value;
  }

  function set(parts, value) {
    const key = makeKey(parts);
    if (store.has(key)) store.delete(key);
    store.set(key, { value, expiresAt: Date.now() + ttlMs });

    if (store.size > maxEntries) {
      const oldestKey = store.keys().next().value;
      store.delete(oldestKey);
    }
  }

  function stats() {
    return { size: store.size, maxEntries, ttlMs };
  }

  return { get, set, stats };
}
