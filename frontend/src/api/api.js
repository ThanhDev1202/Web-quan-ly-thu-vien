import axios from 'axios';
import {
  getCachePolicy,
  buildCacheKey,
  getCachedResponse,
  setCachedResponse,
  getInflightRequest,
  setInflightRequest,
  invalidateCacheForMutation,
  invalidateCacheByPrefixes,
  clearAllCache,
  getCacheStats,
} from './clientCache';

const rawEnvApiUrl = (process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');

const isLoopbackHostname = (hostname) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

const isLoopbackUrl = (url) => {
  try {
    return isLoopbackHostname(new URL(url).hostname);
  } catch {
    return false;
  }
};

const isBrowserOnLoopback = () => {
  if (typeof window === 'undefined') return true;
  return isLoopbackHostname(window.location.hostname);
};

// Use explicit REACT_APP_API_URL when configured for a remote backend.
// Default to relative "/api" (and automatically fall back to "/api" if REACT_APP_API_URL
// points to localhost while the app is opened on another device), so requests travel
// through the current origin (CRA dev proxy, Cloudflare Tunnel, LAN IP, or Express server).
export const API_BASE_URL =
  rawEnvApiUrl && (!isLoopbackUrl(rawEnvApiUrl) || isBrowserOnLoopback())
    ? rawEnvApiUrl
    : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Attach JWT belonging to the current browser tab
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('jwt');

    config.headers = config.headers || {};

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Automatically invalidate related cached GET entries after successful mutations
api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || 'get').toLowerCase();
    if (method !== 'get' && method !== 'head' && method !== 'options') {
      invalidateCacheForMutation(response.config?.url || '');
    }
    return response;
  },
  (error) => Promise.reject(error)
);

// Wrap api.get with client-side caching + in-flight request deduplication.
// Callers can pass { cache: false } or { forceRefresh: true } or { cacheTtl: ms } in config.
const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const policy = getCachePolicy(url, config);
  if (policy.ttl <= 0) {
    return rawGet(url, config);
  }

  const key = buildCacheKey(url, config.params, policy.scope);

  if (!config.forceRefresh) {
    const cached = getCachedResponse(key, policy.persist);
    if (cached) {
      return Promise.resolve({
        data: cached.data,
        status: cached.status,
        statusText: cached.statusText,
        headers: cached.headers,
        config,
        fromCache: true,
      });
    }
  }

  const inflight = getInflightRequest(key);
  if (inflight) {
    return inflight;
  }

  const requestPromise = rawGet(url, config).then((response) => {
    if (response && response.status >= 200 && response.status < 300) {
      setCachedResponse(key, url, response, policy.ttl, policy.persist);
    }
    return response;
  });

  setInflightRequest(key, requestPromise);
  return requestPromise;
};

export const clearApiCache = clearAllCache;
export const invalidateApiCache = (prefixes) =>
  invalidateCacheByPrefixes(Array.isArray(prefixes) ? prefixes : [prefixes]);
export const getApiCacheStats = getCacheStats;

// Convert stored file/image path or legacy localhost URL into a network-accessible URL
// served over HTTP by the backend (/api/uploads/<filename>).
export const getFullFileUrl = (url) => {
  if (!url || typeof url !== 'string') return '';

  const trimmed = url.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  const normalized = trimmed.replace(/\\/g, '/');

  if (/^https?:\/\//i.test(normalized)) {
    try {
      const parsed = new URL(normalized);
      // Rewrite legacy localhost/127.0.0.1 upload URLs so other devices can load them
      if (isLoopbackHostname(parsed.hostname)) {
        const uploadMatch = parsed.pathname.match(/\/(?:api\/)?uploads\/+(.+)$/i);
        if (uploadMatch) {
          return `${API_BASE_URL}/uploads/${uploadMatch[1].replace(/^\/+/, '')}`;
        }
      }
      return normalized;
    } catch {
      return normalized;
    }
  }

  // Normalize any stored path form ("/uploads/...", "uploads/...", "/api/uploads/...",
  // or local filesystem paths like "C:/.../uploads/...") to the backend media endpoint
  const uploadPathMatch = normalized.match(/(?:^|\/)(?:api\/)?uploads\/+(.+)$/i);
  if (uploadPathMatch) {
    return `${API_BASE_URL}/uploads/${uploadPathMatch[1].replace(/^\/+/, '')}`;
  }

  const backendBase = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${backendBase}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
};

export default api;
