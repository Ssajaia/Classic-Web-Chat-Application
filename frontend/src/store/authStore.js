import { create } from 'zustand';
import { getMe, logout as apiLogout } from '../api/auth';

const useAuthStore = create((set) => ({
  user: null,
  loading: true,

  init: async () => {
    try {
      const user = await getMe();
      set({ user, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },

  setUser: (user) => set({ user }),

  logout: async () => {
    try { await apiLogout(); } catch {}
    set({ user: null });
    window.location.href = '/login';
  },
}));

export default useAuthStore;
