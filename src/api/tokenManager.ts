import axios from 'axios';
import { PATHS } from '@/routes/paths';
import type { AuthResponse } from '@/api/types';

export const AUTH_TOKEN_KEY = 'auth_token';
export const REFRESH_TOKEN_KEY = 'refresh_token';
export const USER_ID_KEY = 'user_id';

// In-flight singleton refresh promise lock (Layer 2)
let refreshPromise: Promise<string> | null = null;

// Proactive refresh timer reference (Layer 3)
let proactiveRefreshTimeout: ReturnType<typeof setTimeout> | null = null;

// Callback hooks for external stores (e.g. Zustand)
let onLogoutCallback: (() => void) | null = null;

export const registerOnLogoutCallback = (cb: () => void) => {
  onLogoutCallback = cb;
};

// ── Token & User Storage Helpers ──────────────────────────────

const getBrowserStorage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const getAccessToken = (): string | null => {
  return getBrowserStorage()?.getItem(AUTH_TOKEN_KEY) ?? null;
};

export const getRefreshToken = (): string | null => {
  return getBrowserStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null;
};

export const getUserId = (): number | null => {
  const stored = getBrowserStorage()?.getItem(USER_ID_KEY);
  if (stored) {
    const parsed = parseInt(stored, 10);
    if (!isNaN(parsed)) return parsed;
  }
  return null;
};

export const setUserId = (id: number | string): void => {
  getBrowserStorage()?.setItem(USER_ID_KEY, String(id));
};

export const setTokens = ({
  token,
  refreshToken,
  userId,
}: {
  token: string;
  refreshToken?: string;
  userId?: number | string;
}): void => {
  const storage = getBrowserStorage();
  storage?.setItem(AUTH_TOKEN_KEY, token);
  if (refreshToken) {
    storage?.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }

  // If userId is explicitly passed, save it
  if (userId !== undefined && userId !== null) {
    setUserId(userId);
  } else {
    // Attempt extracting userId from JWT payload
    const payload = getJwtPayload(token);
    const extractedId = payload?.id ?? payload?.userId;
    if (extractedId !== undefined && extractedId !== null) {
      setUserId(extractedId);
    }
  }
};

export const clearTokens = (): void => {
  const storage = getBrowserStorage();
  storage?.removeItem(AUTH_TOKEN_KEY);
  storage?.removeItem(REFRESH_TOKEN_KEY);
  storage?.removeItem(USER_ID_KEY);
};

export const hasValidSession = (): boolean => {
  return Boolean(getAccessToken());
};

export interface JwtPayload {
  id?: number;
  userId?: number;
  sub?: string;
  email?: string;
  name?: string;
  surname?: string;
  role?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

/**
 * Decodes the complete JSON payload from a JWT token.
 */
export const getJwtPayload = (token?: string | null): JwtPayload | null => {
  const jwt = token || getAccessToken();
  if (!jwt) return null;
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload) as JwtPayload;
  } catch {
    return null;
  }
};

/**
 * Decodes the `exp` timestamp (in seconds) from a standard JWT token.
 */
export const getJwtExp = (token: string): number | null => {
  const payload = getJwtPayload(token);
  return typeof payload?.exp === 'number' ? payload.exp : null;
};

// ── Proactive Refresh Timer (Layer 3) ─────────────────────────

export const cancelProactiveRefresh = (): void => {
  if (proactiveRefreshTimeout) {
    clearTimeout(proactiveRefreshTimeout);
    proactiveRefreshTimeout = null;
  }
};

/**
 * Schedules a silent background refresh 5 minutes before the access token expires.
 */
export const scheduleProactiveRefresh = (token: string): void => {
  cancelProactiveRefresh();

  const exp = getJwtExp(token);
  if (!exp) return;

  const nowMs = Date.now();
  const expMs = exp * 1000;
  const bufferMs = 5 * 60 * 1000; // 5 minutes before actual expiry
  const delay = expMs - nowMs - bufferMs;

  // Only schedule if expiry is in the future
  if (delay > 0) {
    proactiveRefreshTimeout = setTimeout(async () => {
      try {
        await refreshAccessToken();
      } catch (err) {
        console.warn('Proactive token refresh failed; will rely on reactive 401 interceptor.', err);
      }
    }, delay);
  } else if (expMs > nowMs) {
    // If token is already within the 5-minute buffer, refresh immediately
    refreshAccessToken().catch(() => {
      // Ignored; fallback to reactive 401 interceptor
    });
  }
};

// ── Session Termination / Hard Logout ─────────────────────────

export const handleAuthFailure = (redirect = true): void => {
  cancelProactiveRefresh();
  clearTokens();
  refreshPromise = null;

  if (onLogoutCallback) {
    onLogoutCallback();
  }

  if (redirect && typeof window !== 'undefined') {
    const publicPaths = [
      PATHS.LOGIN,
      PATHS.REGISTER,
      PATHS.FACE_CAPTURE,
      PATHS.FORGOT_PASSWORD,
      PATHS.NEW_PASSWORD,
      PATHS.VERIFY_OTP,
      PATHS.HOME,
      PATHS.ABOUT,
      PATHS.FAQ,
      PATHS.TERMS,
      PATHS.PRIVACY_POLICY,
      PATHS.EXPERTS,
      '/experts',
      '/psychologist',
      PATHS.NEWS,
      PATHS.GALLERY,
      PATHS.TRAININGS,
      PATHS.BLOG,
      PATHS.JOURNAL,
    ];
    const rawPath = window.location.pathname;
    const strippedPath = rawPath.replace(/^\/(az|en|ru)(?=\/|$)/i, '') || '/';
    const isPublic =
      /^\/(az|en|ru)(?:\/|$)/i.test(rawPath) ||
      publicPaths.some((p) => strippedPath === p || strippedPath.startsWith(p + '/'));

    if (!isPublic) {
      window.location.href = PATHS.LOGIN;
    }
  }
};

// ── Single-Flight Token Refresh (Layer 2) ─────────────────────

/**
 * Centralized token refresh function.
 * Ensures only ONE refresh call is in-flight at any time (single-flight lock).
 */
export const refreshAccessToken = async (): Promise<string> => {
  // If a refresh is already in-flight, await and share the existing promise
  if (refreshPromise) {
    return refreshPromise;
  }

  const currentRefreshToken = getRefreshToken();
  if (!currentRefreshToken) {
    handleAuthFailure(true);
    return Promise.reject(new Error('No refresh token available'));
  }

  const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

  refreshPromise = (async () => {
    try {
      // Use raw axios to prevent running through apiClient's 401 interceptor
      const response = await axios.post<AuthResponse>(
        `${baseURL}/auth/refresh`,
        { refreshToken: currentRefreshToken },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const { token, refreshToken: newRefreshToken } = response.data;
      if (!token) {
        throw new Error('Refresh endpoint did not return an access token');
      }

      // Overwrite tokens with the new rotating pair
      setTokens({
        token,
        refreshToken: newRefreshToken || currentRefreshToken,
      });

      // Reschedule proactive timer for the newly issued token
      scheduleProactiveRefresh(token);

      return token;
    } catch (error) {
      // Refresh token is expired, revoked, or invalid -> hard logout
      handleAuthFailure(true);
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

// ── Multi-Tab Synchronization & App Boot ──────────────────────

let isInitialized = false;

export const initTokenManager = (): void => {
  if (isInitialized || typeof window === 'undefined') return;
  isInitialized = true;

  // 1. If an existing token is already in storage, schedule proactive refresh
  const existingToken = getAccessToken();
  if (existingToken) {
    scheduleProactiveRefresh(existingToken);
  }

  // 2. Multi-tab synchronization via window 'storage' event
  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_TOKEN_KEY) {
      if (event.newValue) {
        // Another tab refreshed the token -> update local proactive timer
        scheduleProactiveRefresh(event.newValue);
      } else {
        // Another tab logged out -> clean up current tab
        cancelProactiveRefresh();
        if (onLogoutCallback) {
          onLogoutCallback();
        }
      }
    }
  });
};
