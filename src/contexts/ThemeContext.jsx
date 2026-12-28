import { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_ACCENT_COLOR,
  getAccentDefinition,
  normalizeAccentColor,
} from '@/config/themes';

const ThemeContext = createContext(null);

const STORAGE_MODE_KEY = 'mt_theme_mode';
const STORAGE_ACCENT_KEY = 'mt_theme_accent';

function getSystemTheme() {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(mode) {
  if (mode === 'system') return getSystemTheme();
  return mode === 'dark' ? 'dark' : 'light';
}

function applyThemeToDOM(resolved, accent) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const def = getAccentDefinition(accent);
  const palette = resolved === 'dark' ? def.dark : def.light;

  root.classList.toggle('dark', resolved === 'dark');
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-accent', def.id);
  root.style.colorScheme = resolved;

  root.style.setProperty('--app-accent-main', palette.main);
  root.style.setProperty('--app-accent-hover', palette.hover);
  root.style.setProperty('--app-accent-active', palette.active);
  root.style.setProperty('--app-accent-contrast', palette.contrast);
  root.style.setProperty('--app-accent-text', palette.text);
  root.style.setProperty('--app-accent-subtle', palette.subtle);
  root.style.setProperty('--app-accent-subtle-hover', palette.subtleHover);
  root.style.setProperty('--app-accent-border', palette.border);
  root.style.setProperty('--app-accent-ring', palette.ring);

  root.style.setProperty('--primary', palette.main);
  root.style.setProperty('--primary-foreground', palette.contrast);
  root.style.setProperty('--ring', palette.ring);
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_MODE_KEY) : null;
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    return 'light';
  });

  const [accent, setAccentState] = useState(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_ACCENT_KEY) : null;
    return normalizeAccentColor(stored || DEFAULT_ACCENT_COLOR);
  });

  const [systemPref, setSystemPref] = useState(() => getSystemTheme());
  const resolvedMode = mode === 'system' ? systemPref : mode;

  // Escuchar cambios del tema del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => setSystemPref(mediaQuery.matches ? 'dark' : 'light');
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Aplicar tokens y clase .dark al DOM
  useEffect(() => {
    applyThemeToDOM(resolvedMode, accent);
    localStorage.setItem(STORAGE_MODE_KEY, mode);
    localStorage.setItem(STORAGE_ACCENT_KEY, accent);
  }, [mode, resolvedMode, accent]);

  function setMode(nextMode) {
    if (nextMode === 'light' || nextMode === 'dark' || nextMode === 'system') {
      setModeState(nextMode);
    }
  }

  function toggleMode() {
    setModeState(resolvedMode === 'dark' ? 'light' : 'dark');
  }

  function setAccent(nextAccent) {
    setAccentState(normalizeAccentColor(nextAccent));
  }

  return (
    <ThemeContext.Provider
      value={{
        mode,
        resolvedMode,
        setMode,
        toggleMode,
        accent,
        setAccent,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe ser utilizado dentro de un ThemeProvider');
  }
  return context;
}

export { resolveTheme };
