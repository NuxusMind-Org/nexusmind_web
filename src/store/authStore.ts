import { create } from 'zustand';
import { clearTokens, cancelProactiveRefresh, registerOnLogoutCallback, hasValidSession } from '@/api/tokenManager';
import { authApi } from '@/features/auth/api/auth.api';
import { clearPendingPaymentCheckout } from '@/features/payment/utils/paymentCheckoutStorage';
import { clearAllCoupleInvites } from '@/features/sessions/utils/coupleInviteStorage';
import { useSessionStore } from './sessionStore';

interface AuthState {
  user: Record<string, unknown> | null;
  isAuthenticated: boolean;
  login: (userData?: Record<string, unknown>) => void;
  logout: () => void;
  syncFromStorage: () => void;
}

const isHydratingSSR = (): boolean => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  const root = document.getElementById('root');
  return Boolean(root && root.hasAttribute('data-ssr'));
};

export const useAuthStore = create<AuthState>((set) => {
  // Register callback so tokenManager can reset Zustand state on auth failure
  registerOnLogoutCallback(() => {
    clearPendingPaymentCheckout();
    clearAllCoupleInvites();
    useSessionStore.getState().clearSessions();
    set({ user: null, isAuthenticated: false });
  });

  return {
    user: null,
    // Keep SSR and initial SSR hydration frame deterministic (`false`);
    // syncFromStorage() runs immediately post-hydration on the client.
    isAuthenticated: isHydratingSSR() ? false : hasValidSession(),
    login: (userData = {}) => set({ user: userData, isAuthenticated: true }),
    syncFromStorage: () => {
      const valid = hasValidSession();
      set((state) => (state.isAuthenticated === valid ? state : { isAuthenticated: valid }));
    },
    logout: () => {
      // Fire-and-forget server-side session invalidation
      authApi.logout().catch(() => {});
      cancelProactiveRefresh();
      clearTokens();
      clearPendingPaymentCheckout();
      clearAllCoupleInvites();
      useSessionStore.getState().clearSessions();
      set({ user: null, isAuthenticated: false });
    },
  };
});

