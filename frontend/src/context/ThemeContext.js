import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/api';

export const DEFAULT_THEME = {
  siteName: 'Smart Library',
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
