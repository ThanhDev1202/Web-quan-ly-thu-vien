import axios from 'axios';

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
