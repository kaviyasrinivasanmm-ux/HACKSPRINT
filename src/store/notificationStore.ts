import { create } from 'zustand';
import { notificationService } from '@/services';
import type { Notification } from '@/shared/types/models';

interface NotificationState {
  items: Notification[];
  loading: boolean;
  loaded: boolean;
  fetchNotifications: () => Promise<void>;
  addNotification: (n: Notification) => void;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  loading: false,
  loaded: false,

  fetchNotifications: async () => {
    set({ loading: true });
    try {
      const items = await notificationService.list();
      set({ items, loading: false, loaded: true });
    } catch {
      set({ loading: false });
    }
  },

  addNotification: (n) =>
    set((state) => ({
      items: [n, ...state.items],
    })),

  markRead: async (id) => {
    await notificationService.markRead(id);
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, read: true } : item
      ),
    }));
  },

  markAllRead: async () => {
    await notificationService.markAllRead();
    set((state) => ({
      items: state.items.map((item) => ({ ...item, read: true })),
    }));
  },

  removeNotification: async (id) => {
    await notificationService.remove(id);
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    }));
  },

  reset: () => set({ items: [], loading: false, loaded: false }),
}));

