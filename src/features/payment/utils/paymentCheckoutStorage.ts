import type { PendingPaymentCheckout } from '../types/payment';

const STORAGE_KEY = 'nexusmind:pending-payment-checkout';
const CHECKOUT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface StoredCheckoutRecord extends PendingPaymentCheckout {
  savedAt: number;
}

const isBrowserStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
};

export const savePendingPaymentCheckout = (payload: PendingPaymentCheckout): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    const record: StoredCheckoutRecord = {
      ...payload,
      outcome: payload.outcome ?? 'pending',
      savedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch (err) {
    console.warn('Could not persist pending payment checkout:', err);
  }
};

export const getPendingPaymentCheckout = (options?: {
  appointmentId?: number;
  patientId?: number;
  doctorId?: number;
}): PendingPaymentCheckout | null => {
  if (!isBrowserStorageAvailable()) return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredCheckoutRecord> | null;
    if (!parsed || typeof parsed !== 'object') {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
    if (!savedAt || Date.now() - savedAt > CHECKOUT_TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    if (
      typeof parsed.appointmentId !== 'number' ||
      !Number.isFinite(parsed.appointmentId) ||
      typeof parsed.amount !== 'number' ||
      !Number.isFinite(parsed.amount)
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    // Never expose another user's checkout snapshot
    if (
      options?.patientId !== undefined &&
      parsed.patientId !== undefined &&
      parsed.patientId !== options.patientId
    ) {
      return null;
    }

    // If URL specifies a particular appointmentId, ensure it matches
    if (
      options?.appointmentId !== undefined &&
      parsed.appointmentId !== options.appointmentId
    ) {
      return null;
    }

    // If caller scopes lookup to a particular psychologist, ensure it matches
    if (
      options?.doctorId !== undefined &&
      parsed.doctorId !== options.doctorId
    ) {
      return null;
    }

    const { savedAt: _ignored, ...checkout } = parsed as StoredCheckoutRecord;
    void _ignored;
    return checkout;
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
    return null;
  }
};

export const markPendingPaymentOutcome = (
  appointmentId: number,
  outcome: 'success' | 'error',
  orderId?: string
): void => {
  if (!isBrowserStorageAvailable()) return;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const parsed = JSON.parse(raw) as Partial<StoredCheckoutRecord> | null;
    if (!parsed || parsed.appointmentId !== appointmentId) return;

    const updated: StoredCheckoutRecord = {
      ...(parsed as StoredCheckoutRecord),
      outcome,
      ...(orderId ? { orderId } : {}),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage update errors
  }
};

export const clearPendingPaymentCheckout = (): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const clearPendingPaymentCheckoutIfMatches = (appointmentId: number): void => {
  if (!isBrowserStorageAvailable()) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<StoredCheckoutRecord> | null;
    if (parsed && parsed.appointmentId === appointmentId) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};
