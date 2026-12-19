import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { getFullFileUrl } from '../api/api';

export const DEFAULT_THEME = {
  siteName: 'Smart Library',
  logoUrl: '',
  logoShape: 'rounded',
  logoSize: 'md',
  logoBg: 'subtle',
  logoTextVisible: true,
  heroBgMode: 'aurora',
  heroBgColor1: '#1e3a8a',
  heroBgColor2: '#4f46e5',
  heroBgColor3: '#0ea5e9',
  heroBgImageUrl: '',
  heroBgImages: [],
  heroBgSlideInterval: 5,
  heroBgOverlay: '0.42',
  primaryColor: '#2563eb',
  navbarBg: '#1e3a8a',
  navbarBgEnd: '#1e40af',
  backgroundColor: '#f1f5f9',
  textColor: '#1e293b',
  borderRadius: '10px',
  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
};

const ThemeContext = createContext({
  theme: DEFAULT_THEME,
  applyThemeToDom: () => {},
  saveTheme: async () => {},
  resetTheme: async () => {},
});

function buildDefaultFaviconDataUri(theme) {
  const bg = theme?.navbarBg || '#1e3a8a';
  const rx = theme?.logoShape === 'circle' ? '32' : theme?.logoShape === 'square' ? '6' : '16';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="${bg}"/><g transform="translate(14 14)"><path d="M6 12L18 5L30 12" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M8 14.5C11.5 14.5 15 15.6 18 18V28.5C15 26.3 11.5 25.3 8 25.3V14.5Z" fill="#ffffff" fill-opacity="0.28" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M28 14.5C24.5 14.5 21 15.6 18 18V28.5C21 26.3 24.5 25.3 28 25.3V14.5Z" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M5 31H31" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/></g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function syncFaviconToDom(theme) {
  if (typeof document === 'undefined') return;
  const href = theme?.logoUrl
    ? getFullFileUrl(theme.logoUrl)
    : buildDefaultFaviconDataUri(theme);

  let link = document.querySelector("link[rel='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyThemeToDom(theme) {
  const t = { ...DEFAULT_THEME, ...theme };
  const root = document.documentElement;
  root.style.setProperty('--primary-color', t.primaryColor);
  root.style.setProperty('--navbar-bg', t.navbarBg);
  root.style.setProperty('--navbar-bg-end', t.navbarBgEnd);
  root.style.setProperty('--bg-color', t.backgroundColor);
  root.style.setProperty('--text-color', t.textColor);
  root.style.setProperty('--card-radius', t.borderRadius);
  root.style.setProperty('--font-family', t.fontFamily);
  if (t.siteName) {
    document.title = t.siteName;
  }
  syncFaviconToDom(t);
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);

  useEffect(() => {
    applyThemeToDom(DEFAULT_THEME);
    api
      .get('/settings/theme')
      .then((res) => {
        const merged = { ...DEFAULT_THEME, ...(res.data || {}) };
        setTheme(merged);
        applyThemeToDom(merged);
      })
      .catch(() => {
        // Keep default theme if offline
      });
  }, []);

  const saveTheme = useCallback(async (nextTheme) => {
    const res = await api.put('/settings/theme', nextTheme);
    const saved = { ...DEFAULT_THEME, ...(res.data?.theme || nextTheme) };
    setTheme(saved);
    applyThemeToDom(saved);
    return res.data;
  }, []);

  const resetTheme = useCallback(async () => {
    return saveTheme(DEFAULT_THEME);
  }, [saveTheme]);

  return (
    <ThemeContext.Provider value={{ theme, applyThemeToDom, saveTheme, resetTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
