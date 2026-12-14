'use client';

import { create } from 'zustand';

type Theme = 'light' | 'dark';

type UiState = {
  theme: Theme;
  sidebarOpen: boolean;
  online: boolean;
  pendingSyncCount: number;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setSidebarOpen: (open: boolean) => void;
  setOnline: (online: boolean) => void;
  setPendingSyncCount: (count: number) => void;
  hydrateTheme: () => void;
};

export const useUiStore = create<UiState>((set, get) => ({
  theme: 'light',
  sidebarOpen: false,
  online: true,
  pendingSyncCount: 0,

  setTheme: (theme) => {
    set({ theme });
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      localStorage.setItem('ss_theme', theme);
    }
  },

  toggleTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    get().setTheme(next);
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setOnline: (online) => set({ online }),
  setPendingSyncCount: (count) => set({ pendingSyncCount: count }),

  hydrateTheme: () => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('ss_theme') as Theme | null;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    get().setTheme(stored ?? (prefersDark ? 'dark' : 'light'));
  },
}));
