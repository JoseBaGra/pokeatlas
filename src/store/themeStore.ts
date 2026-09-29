import { create } from 'zustand';

export type Theme = 'light' | 'dark';

interface ThemeState {
  theme: Theme;
  source: 'system' | 'manual';
  toggleTheme: () => void;
  setSystemTheme: (theme: Theme) => void;
}

const getInitialTheme = (): { theme: Theme; source: 'system' | 'manual' } => {
  const stored = localStorage.getItem('theme') as Theme | null;
  if (stored) return { theme: stored, source: 'manual' };

  const isDark = globalThis.matchMedia('(prefers-color-scheme: dark)').matches;
  return { theme: isDark ? 'dark' : 'light', source: 'system' };
};

export const useThemeStore = create<ThemeState>((set) => ({
  ...getInitialTheme(),

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('theme', next);
      return { theme: next, source: 'manual' };
    }),

  // Called by the system listener — only applies if the user hasn't manually overridden
  setSystemTheme: (theme: Theme) =>
    set((state) => {
      if (state.source === 'manual') return state; // respect manual override
      document.documentElement.dataset.theme = theme;
      return { theme };
    }),
}));

const mediaQuery = globalThis.matchMedia('(prefers-color-scheme: dark)');
mediaQuery.addEventListener('change', (e) => {
  useThemeStore.getState().setSystemTheme(e.matches ? 'dark' : 'light');
});
