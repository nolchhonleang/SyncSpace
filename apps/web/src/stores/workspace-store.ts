'use client';

import { create } from 'zustand';
import type { WorkspaceListItem } from '@/lib/api/endpoints';
import { workspacesApi } from '@/lib/api/endpoints';
import { joinWorkspace, leaveWorkspace } from '@/lib/socket';

const WS_KEY = 'ss_workspace';

type WorkspaceState = {
  workspaces: WorkspaceListItem[];
  currentWorkspaceId: string | null;
  loading: boolean;
  loadWorkspaces: () => Promise<WorkspaceListItem[]>;
  setCurrentWorkspace: (id: string | null) => void;
  ensureWorkspace: () => Promise<string | null>;
};

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  currentWorkspaceId:
    typeof window !== 'undefined' ? localStorage.getItem(WS_KEY) : null,
  loading: false,

  loadWorkspaces: async () => {
    set({ loading: true });
    try {
      const list = await workspacesApi.list();
      set({ workspaces: list });
      const current = get().currentWorkspaceId;
      if (current && !list.some((w) => w.id === current)) {
        get().setCurrentWorkspace(list[0]?.id ?? null);
      } else if (!current && list[0]) {
        get().setCurrentWorkspace(list[0].id);
      }
      return list;
    } finally {
      set({ loading: false });
    }
  },

  setCurrentWorkspace: (id) => {
    const prev = get().currentWorkspaceId;
    if (prev && prev !== id) leaveWorkspace(prev);
    set({ currentWorkspaceId: id });
    if (typeof window !== 'undefined') {
      if (id) localStorage.setItem(WS_KEY, id);
      else localStorage.removeItem(WS_KEY);
    }
    if (id) joinWorkspace(id);
  },

  ensureWorkspace: async () => {
    let list = get().workspaces;
    if (!list.length) list = await get().loadWorkspaces();
    const id = get().currentWorkspaceId ?? list[0]?.id ?? null;
    if (id && id !== get().currentWorkspaceId) get().setCurrentWorkspace(id);
    return id;
  },
}));
