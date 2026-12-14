// Client-side HTTP GET cache (in-memory + sessionStorage) with TTL,
// in-flight request deduplication, and automatic mutation invalidation.

const STORAGE_PREFIX = 'smart_lib_cache:';
const MAX_MEMORY_ENTRIES = 150;

// In-memory store: key -> { data, status, statusText, headers, expiresAt, resource }
const memoryCache = new Map();

// In-flight GET promises: key -> Promise<AxiosResponse>
const inflightRequests = new Map();

// Basic telemetry for debugging / inspection
const stats = {
  hits: 0,
  misses: 0,
  deduped: 0,
};

// Cache policy per API resource prefix
// ttl: milliseconds (0 = do not cache), persist: also mirror in sessionStorage
const CACHE_RULES = [
  { prefix: '/settings/theme', ttl: 10 * 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/categories', ttl: 5 * 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/authors', ttl: 5 * 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/books', ttl: 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/copies', ttl: 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/previews', ttl: 60 * 1000, persist: true, scope: 'public' },
  { prefix: '/announcements', ttl: 60 * 1000, persist: true, scope: 'user' },
  { prefix: '/feedbacks', ttl: 30 * 1000, persist: false, scope: 'user' },
  { prefix: '/borrow', ttl: 30 * 1000, persist: false, scope: 'user' },
  { prefix: '/users', ttl: 30 * 1000, persist: false, scope: 'user' },
  { prefix: '/auth', ttl: 30 * 1000, persist: false, scope: 'user' },
  // Real-time / volatile endpoints: never cache
  { prefix: '/audit', ttl: 0, persist: false, scope: 'user' },
  { prefix: '/chatbot', ttl: 0, persist: false, scope: 'user' },
  { prefix: '/rag', ttl: 0, persist: false, scope: 'user' },
];

// Related resource prefixes to invalidate when a mutation succeeds
const INVALIDATION_MAP = {
  '/books': ['/books', '/copies', '/previews', '/categories', '/authors'],
  '/copies': ['/copies', '/books'],
  '/previews': ['/previews', '/books'],
  '/categories': ['/categories', '/books'],
  '/authors': ['/authors', '/books'],
  '/borrow': ['/borrow', '/books', '/copies'],
  '/announcements': ['/announcements'],
  '/feedbacks': ['/feedbacks'],
  '/settings': ['/settings'],
  '/users': ['/users', '/auth'],
  '/auth': ['/auth', '/users'],
};

function normalizePath(url = '') {
  const str = String(url).trim();
  const pathOnly = str.split('?')[0];
  return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
}

function getTopResource(url = '') {
  const p = normalizePath(url);
  const seg = p.split('/').filter(Boolean)[0];
  return seg ? `/${seg}` : '/';
}

function hashToken(token) {
  if (!token) return 'anon';
  // Lightweight non-cryptographic fingerprint to isolate per-user cache keys
  let h = 0;
  for (let i = 0; i < token.length; i += 1) {
    h = (h * 31 + token.charCodeAt(i)) | 0;
  }
  return `u${(h >>> 0).toString(36)}`;
}

function serializeParams(params) {
  if (!params || typeof params !== 'object') return '';
  const keys = Object.keys(params).sort();
  if (!keys.length) return '';
  return keys
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
    .join('&');
}

export function getCachePolicy(url, config = {}) {
  if (config.cache === false) {
    return { ttl: 0, persist: false, scope: 'user' };
  }

  const path = normalizePath(url);
  const matched = CACHE_RULES.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`));
  const base = matched || { ttl: 30 * 1000, persist: false, scope: 'user' };

  return {
    ttl: typeof config.cacheTtl === 'number' ? config.cacheTtl : base.ttl,
    persist: typeof config.cachePersist === 'boolean' ? config.cachePersist : base.persist,
    scope: base.scope,
  };
}

export function buildCacheKey(url, params, scope = 'user') {
  const cleanUrl = String(url || '').trim();
  const normalizedUrl = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
  const query = serializeParams(params);
  const fullPath = query
    ? `${normalizedUrl}${normalizedUrl.includes('?') ? '&' : '?'}${query}`
    : normalizedUrl;

  const token = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('jwt') : null;
  const scopePart = scope === 'public' ? 'pub' : hashToken(token);
  return `${scopePart}:${fullPath}`;
}

function enforceMemoryLimit() {
  while (memoryCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    memoryCache.delete(oldestKey);
  }
}

export function getCachedResponse(key, persist = false) {
  const now = Date.now();

  // 1. Check fast in-memory cache
  const memEntry = memoryCache.get(key);
  if (memEntry) {
    if (memEntry.expiresAt > now) {
      // Refresh insertion order (LRU)
      memoryCache.delete(key);
      memoryCache.set(key, memEntry);
      stats.hits += 1;
      return memEntry;
    }
    memoryCache.delete(key);
  }

  // 2. Fallback to sessionStorage for persisted endpoints (survives page reload)
  if (persist && typeof sessionStorage !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.expiresAt > now) {
          memoryCache.set(key, parsed);
          enforceMemoryLimit();
          stats.hits += 1;
          return parsed;
        }
        sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      }
    } catch {
      // Ignore storage read/parse errors
    }
  }

  stats.misses += 1;
  return null;
}

export function setCachedResponse(key, url, response, ttl, persist = false) {
  if (!ttl || ttl <= 0) return;

  const entry = {
    data: response.data,
    status: response.status,
    statusText: response.statusText || 'OK',
    headers: response.headers || {},
    resource: getTopResource(url),
    path: normalizePath(url),
    expiresAt: Date.now() + ttl,
  };

  memoryCache.set(key, entry);
  enforceMemoryLimit();

  if (persist && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // Ignore storage quota errors (in-memory cache still works)
    }
  }
}

export function getInflightRequest(key) {
  const existing = inflightRequests.get(key);
  if (existing) {
    stats.deduped += 1;
  }
  return existing || null;
}

export function setInflightRequest(key, promise) {
  inflightRequests.set(key, promise);
  promise.finally(() => {
    if (inflightRequests.get(key) === promise) {
      inflightRequests.delete(key);
    }
  });
}

function matchesPrefix(entryPath, prefix) {
  return entryPath === prefix || entryPath.startsWith(`${prefix}/`);
}

export function invalidateCacheForMutation(url) {
  const topResource = getTopResource(url);
  const prefixes = INVALIDATION_MAP[topResource] || [topResource];
  invalidateCacheByPrefixes(prefixes);
}

export function invalidateCacheByPrefixes(prefixes = []) {
  if (!prefixes || !prefixes.length) return;
  const normalizedPrefixes = prefixes.map(normalizePath);

  for (const [key, entry] of memoryCache.entries()) {
    if (normalizedPrefixes.some((p) => matchesPrefix(entry.path || '', p))) {
      memoryCache.delete(key);
    }
  }

  if (typeof sessionStorage !== 'undefined') {
    try {
      const toRemove = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (!k || !k.startsWith(STORAGE_PREFIX)) continue;
        // Key format: smart_lib_cache:<scope>:<path>[?query]
        const rest = k.slice(STORAGE_PREFIX.length);
        const colonIdx = rest.indexOf(':');
        const cachedPath = normalizePath(colonIdx >= 0 ? rest.slice(colonIdx + 1) : rest);
        if (normalizedPrefixes.some((p) => matchesPrefix(cachedPath, p))) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}

export function clearAllCache() {
  memoryCache.clear();
  inflightRequests.clear();

  if (typeof sessionStorage !== 'undefined') {
    try {
      const toRemove = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}

export function getCacheStats() {
  return {
    ...stats,
    memoryEntries: memoryCache.size,
    inflight: inflightRequests.size,
  };
}
