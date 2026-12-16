import type { AppointmentTimeValue, CallInviteResponse } from '@/api/types';

const INVITES_CACHE_KEY = 'nexusmind:couple-session-invites';
const PENDING_POPUP_KEY = 'nexusmind:pending-couple-invite-popup';
const INVITE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PENDING_POPUP_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface StoredCoupleInvite {
  appointmentId: number;
  patientId?: number;
  inviteUrl: string;
  inviteToken?: string;
  expiresAt?: string;
  generatedAt: number;
}

export interface PendingCoupleInvitePopup {
  appointmentId: number;
  patientId?: number;
  doctorName?: string;
  doctorImage?: string;
  appointmentDate?: string;
  appointmentTime?: AppointmentTimeValue;
  dismissed: boolean;
  createdAt: number;
}

export interface ExtractedCallInvite {
  inviteUrl: string;
  inviteToken?: string;
  expiresAt?: string;
}

const isBrowserStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
};

const cleanString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const buildFrontendJoinUrl = (token: string): string => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://nexusmind.az';
  return `${origin}/call/join/${encodeURIComponent(token)}`;
};

const normalizeInviteUrl = (rawUrl: string): string => {
  if (/^https?:\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://nexusmind.az';
  if (rawUrl.startsWith('/')) {
    return `${origin}${rawUrl}`;
  }
  return `${origin}/${rawUrl}`;
};

const extractTokenFromUrl = (url: string): string | undefined => {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    return cleanString(last ? decodeURIComponent(last) : undefined);
  } catch {
    return undefined;
  }
};

/**
 * Defensively parses `POST /api/calls/{appointmentId}/invite` response payloads
 * (which OpenAPI types as generic `Map<string, string>`).
 */
export const extractCallInviteData = (
  response: CallInviteResponse | string | null | undefined
): ExtractedCallInvite | null => {
  if (!response) return null;

  if (typeof response === 'string') {
    const trimmed = cleanString(response);
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
      const inviteUrl = normalizeInviteUrl(trimmed);
      return { inviteUrl, inviteToken: extractTokenFromUrl(inviteUrl) };
    }
    return {
      inviteUrl: buildFrontendJoinUrl(trimmed),
      inviteToken: trimmed,
    };
  }

  const rawUrl =
    cleanString(response.inviteUrl) ??
    cleanString(response.invite_url) ??
    cleanString(response.joinUrl) ??
    cleanString(response.join_url) ??
    cleanString(response.url) ??
    cleanString(response.link);

  const rawToken =
    cleanString(response.inviteToken) ??
    cleanString(response.invite_token) ??
    cleanString(response.token);

  const expiresAt = cleanString(response.expiresAt) ?? cleanString(response.expires_at);

  if (rawUrl) {
    const inviteUrl = normalizeInviteUrl(rawUrl);
    return {
      inviteUrl,
      inviteToken: rawToken ?? extractTokenFromUrl(inviteUrl),
      expiresAt,
    };
  }

  if (rawToken) {
    return {
      inviteUrl: buildFrontendJoinUrl(rawToken),
      inviteToken: rawToken,
      expiresAt,
    };
  }

  // Fallback: inspect any string value in the map if backend uses a non-standard key name
  for (const val of Object.values(response)) {
    const str = cleanString(val);
    if (!str) continue;
    if (/^https?:\/\//i.test(str) || str.startsWith('/')) {
      const inviteUrl = normalizeInviteUrl(str);
      return { inviteUrl, inviteToken: extractTokenFromUrl(inviteUrl), expiresAt };
    }
  }

  return null;
};

// ── Invite Cache Helpers ─────────────────────────────────────

const readInviteMap = (): Record<string, StoredCoupleInvite> => {
  if (!isBrowserStorageAvailable()) return {};
  try {
    const raw = window.localStorage.getItem(INVITES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<StoredCoupleInvite>> | null;
    if (!parsed || typeof parsed !== 'object') return {};

    const now = Date.now();
    const cleaned: Record<string, StoredCoupleInvite> = {};
    for (const [key, item] of Object.entries(parsed)) {
      if (
        item &&
        typeof item.appointmentId === 'number' &&
        typeof item.inviteUrl === 'string' &&
        item.inviteUrl.trim().length > 0 &&
        typeof item.generatedAt === 'number' &&
        now - item.generatedAt <= INVITE_CACHE_TTL_MS
      ) {
        cleaned[key] = item as StoredCoupleInvite;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
};

const writeInviteMap = (map: Record<string, StoredCoupleInvite>): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(INVITES_CACHE_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Could not persist couple session invite cache:', err);
  }
};

export const saveCoupleInvite = (
  record: Omit<StoredCoupleInvite, 'generatedAt'> & { generatedAt?: number }
): StoredCoupleInvite => {
  const fullRecord: StoredCoupleInvite = {
    ...record,
    generatedAt: record.generatedAt ?? Date.now(),
  };
  const map = readInviteMap();
  map[String(record.appointmentId)] = fullRecord;
  writeInviteMap(map);
  return fullRecord;
};

export const getCoupleInvite = (
  appointmentId: number,
  patientId?: number
): StoredCoupleInvite | null => {
  const map = readInviteMap();
  const entry = map[String(appointmentId)];
  if (!entry) return null;

  if (
    patientId !== undefined &&
    entry.patientId !== undefined &&
    entry.patientId !== patientId
  ) {
    return null;
  }

  return entry;
};

export const removeCoupleInvite = (appointmentId: number): void => {
  const map = readInviteMap();
  if (String(appointmentId) in map) {
    delete map[String(appointmentId)];
    writeInviteMap(map);
  }
};

// ── Pending Home Popup Queue Helpers ─────────────────────────

export const queueCoupleInvitePopup = (
  payload: Omit<PendingCoupleInvitePopup, 'dismissed' | 'createdAt'>
): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    const existingRaw = window.localStorage.getItem(PENDING_POPUP_KEY);
    if (existingRaw) {
      const existing = JSON.parse(existingRaw) as Partial<PendingCoupleInvitePopup> | null;
      // Preserve dismissed flag if this exact appointment was already shown & dismissed
      if (existing && existing.appointmentId === payload.appointmentId && existing.dismissed) {
        return;
      }
    }

    const record: PendingCoupleInvitePopup = {
      ...payload,
      dismissed: false,
      createdAt: Date.now(),
    };
    window.localStorage.setItem(PENDING_POPUP_KEY, JSON.stringify(record));
  } catch (err) {
    console.warn('Could not queue couple invite home popup:', err);
  }
};

export const getPendingCoupleInvitePopup = (
  patientId?: number
): PendingCoupleInvitePopup | null => {
  if (!isBrowserStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(PENDING_POPUP_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PendingCoupleInvitePopup> | null;
    if (!parsed || typeof parsed !== 'object') {
      window.localStorage.removeItem(PENDING_POPUP_KEY);
      return null;
    }

    if (
      typeof parsed.appointmentId !== 'number' ||
      !Number.isFinite(parsed.appointmentId) ||
      typeof parsed.createdAt !== 'number'
    ) {
      window.localStorage.removeItem(PENDING_POPUP_KEY);
      return null;
    }

    if (Date.now() - parsed.createdAt > PENDING_POPUP_TTL_MS) {
      window.localStorage.removeItem(PENDING_POPUP_KEY);
      return null;
    }

    if (parsed.dismissed) {
      return null;
    }

    if (
      patientId !== undefined &&
      parsed.patientId !== undefined &&
      parsed.patientId !== patientId
    ) {
      return null;
    }

    return parsed as PendingCoupleInvitePopup;
  } catch {
    return null;
  }
};

export const dismissCoupleInvitePopup = (appointmentId: number): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    const raw = window.localStorage.getItem(PENDING_POPUP_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PendingCoupleInvitePopup> | null;
    if (!parsed || parsed.appointmentId !== appointmentId) return;

    const updated: PendingCoupleInvitePopup = {
      ...(parsed as PendingCoupleInvitePopup),
      dismissed: true,
    };
    window.localStorage.setItem(PENDING_POPUP_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
};

export const clearAllCoupleInvites = (): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(INVITES_CACHE_KEY);
    window.localStorage.removeItem(PENDING_POPUP_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
};

// ── Clipboard Helper ─────────────────────────────────────────

export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const succeeded = document.execCommand('copy');
      document.body.removeChild(textarea);
      return succeeded;
    } catch {
      return false;
    }
  }

  return false;
};
