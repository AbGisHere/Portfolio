'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import themes, { DEFAULT_THEME } from './gradient/themes';

const ThemeContext = createContext({ theme: DEFAULT_THEME, toggle: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export default function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  // Nothing is written back until the stored choice has been read (ref rather
  // than state, so default-theme loads avoid a second full-tree re-render on
  // mount while staying safe under Strict Mode's double effect run).
  const ready = useRef(false);
  const want = useRef(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('theme');
    let stored = (q && themes[q]) ? q : null;
    if (!stored) {
      try { stored = window.localStorage.getItem('abg-theme'); } catch {}
    }
    if (stored && themes[stored] && stored !== DEFAULT_THEME) {
      want.current = stored;
      setTheme(stored);
    } else {
      ready.current = true;
    }
  }, []);

  useEffect(() => {
    if (!ready.current) {
      if (theme !== want.current) return;
      ready.current = true;
    }
    document.documentElement.dataset.theme = theme;
    try { window.localStorage.setItem('abg-theme', theme); } catch {}

    // Browser chrome (mobile status bar, Safari's tinted toolbar) starts on the
    // opening sky; once the 3D WebGL scene is active, MistCanvas updates it
    // dynamically across scroll beats and day/night switches.
    if (document.documentElement.dataset.opening !== '3d') {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.content = theme === 'night' ? '#161b2a' : '#3f68a6';
    }
  }, [theme]);

  // Each theme names its own successor, so the cycle lives with the themes.
  const toggle = useCallback(() => {
    ready.current = true;
    setTheme(t => themes[t].next);
  }, []);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
