
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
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

// Convert backend file URL to full URL
export const getFullFileUrl = (url) => {
  if (!url) return '';

  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:')
  ) {
    return url;
  }

  const backendBase = (
    process.env.REACT_APP_API_URL ||
    'http://localhost:5000/api'
  ).replace(/\/api\/?$/, '');

  return `${backendBase}${url.startsWith('/') ? '' : '/'}${url}`;
};

export default api;
