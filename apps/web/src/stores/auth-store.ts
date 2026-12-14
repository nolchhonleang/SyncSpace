'use client';

import { create } from 'zustand';
import type { PublicUser } from '@syncspace/types';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  loadTokensFromStorage,
  setTokens,
} from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { connectSocket, disconnectSocket } from '@/lib/socket';

type AuthState = {
  user: PublicUser | null;
  hydrated: boolean;
  loading: boolean;
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: PublicUser | null) => void;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  hydrated: false,
  loading: false,

  setUser: (user) => set({ user }),

  hydrate: async () => {
    if (get().hydrated) return;
    loadTokensFromStorage();
    const token = getAccessToken();
    if (!token) {
      set({ hydrated: true, user: null });
      return;
    }
    try {
      const user = await authApi.me();
      set({ user, hydrated: true });
      connectSocket();
    } catch {
      clearTokens();
      set({ user: null, hydrated: true });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await authApi.login({ email, password });
      setTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        expiresIn: res.expiresIn,
      });
      set({ user: res.user });
      connectSocket();
    } finally {
      set({ loading: false });
    }
  },

  register: async (email, password, displayName) => {
    set({ loading: true });
    try {
      await authApi.register({ email, password, displayName });
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) await authApi.logout(refresh);
    } catch {
      // ignore logout errors
    }
    clearTokens();
    disconnectSocket();
    set({ user: null });
  },
}));
