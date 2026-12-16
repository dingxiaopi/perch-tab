import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type Project, readProjects } from '@/lib/projects';
import { persistStorage, reportHydration } from './storage';
import { syncAcrossTabs } from './sync';

interface Projects {
  items: Project[];
  put: (project: Project) => void;
  remove: (id: string) => void;
}

// Deliberately separate from cloud sync and from the high-frequency widget store.
const key = 'lifetab:projects';
export const useProjects = create<Projects>()(
  persist(
    (set) => ({
      items: [],
      put: (project) =>
        set((s) => ({ items: [project, ...s.items.filter((p) => p.id !== project.id)] })),
      remove: (id) => set((s) => ({ items: s.items.filter((p) => p.id !== id) })),
    }),
    {
      name: key,
      version: 1,
      storage: persistStorage<Pick<Projects, 'items'>>(),
      partialize: ({ items }) => ({ items }),
      merge: (value, current) => ({
        ...current,
        items: readProjects((value as { items?: unknown } | undefined)?.items),
      }),
      onRehydrateStorage: reportHydration(key),
    },
  ),
);
syncAcrossTabs(useProjects, key);
