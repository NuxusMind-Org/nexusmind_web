import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { appointmentsApi } from '@/api/appointments.api';
import { callInvitesApi } from '@/api/call-invites.api';
import { getUserId } from '@/api/tokenManager';
import type { AppointmentDto, AppointmentStatus } from '@/api/types';
import { useAuthStore } from '@/store/authStore';
import { useSessionStore } from '@/store/sessionStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { resolveSessionLang } from '@/utils/sessionDate';
import { isCoupleSession } from '@/utils/sessionFilters';
import {
  extractCallInviteData,
  getCoupleInvite,
  queueCoupleInvitePopup,
  saveCoupleInvite,
} from '@/features/sessions/utils/coupleInviteStorage';
import type {
  PaymentDetails,
  PaymentStatus,
  PendingPaymentCheckout,
} from '../types/payment';
import { buildPaymentDetails, parsePaymentParams } from '../utils/parsePaymentParams';
import {
  getPendingPaymentCheckout,
  markPendingPaymentOutcome,
} from '../utils/paymentCheckoutStorage';

export type PaymentReturnPageKind = 'success' | 'error' | 'result';

const MAX_POLL_ATTEMPTS = 3;
const POLL_INTERVAL_MS = 2000;

const CONFIRMED_APPOINTMENT_STATUSES: ReadonlySet<AppointmentStatus> = new Set([
  'SCHEDULED',
  'WAITING',
  'IN_PROGRESS',
  'COMPLETED',
]);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const mapAppointmentStatusToPaymentStatus = (
  status?: AppointmentStatus
): PaymentStatus | null => {
  if (!status) return null;
  if (CONFIRMED_APPOINTMENT_STATUSES.has(status)) return 'success';
  if (status === 'CANCELLED') return 'error';
  if (status === 'PENDING_PAYMENT') return 'pending';
  return null;
};

interface VerificationSnapshot {
  key: string;
  appointment: AppointmentDto | null;
  status: PaymentStatus | null;
}

export interface UsePaymentReturnDataResult {
  details: PaymentDetails;
  checkout: PendingPaymentCheckout | null;
  appointment: AppointmentDto | null;
  resolvedStatus: PaymentStatus;
  isLoading: boolean;
  isVerifying: boolean;
  isPendingConfirmation: boolean;
  refreshStatus: () => Promise<void>;
  updateOrderId: (orderId: string) => void;
}

export const usePaymentReturnData = (
  pageKind: PaymentReturnPageKind
): UsePaymentReturnDataResult => {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const { data: currentUser } = useCurrentUser();

  const parsedParams = useMemo(() => parsePaymentParams(searchParams), [searchParams]);

  const rawUserId = currentUser?.id ?? getUserId();
  const currentUserId =
    typeof rawUserId === 'number' && Number.isFinite(rawUserId) ? rawUserId : undefined;

  const [orderIdOverride, setOrderIdOverride] = useState<string | undefined>(undefined);

  const checkout = useMemo<PendingPaymentCheckout | null>(() => {
    const stored = getPendingPaymentCheckout({
      appointmentId: parsedParams.appointmentId,
      patientId: currentUserId,
    });
    if (!stored) return null;
    return orderIdOverride ? { ...stored, orderId: orderIdOverride } : stored;
  }, [parsedParams.appointmentId, currentUserId, orderIdOverride]);

  const targetAppointmentId = parsedParams.appointmentId ?? checkout?.appointmentId;
  const shouldSyncBackend = Boolean(isAuthenticated && targetAppointmentId !== undefined);
  const verificationKey = `${pageKind}:${isAuthenticated}:${targetAppointmentId ?? 'none'}:${parsedParams.status ?? 'none'}`;

  const [verificationSnapshot, setVerificationSnapshot] = useState<VerificationSnapshot | null>(
    null
  );
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchAndSyncAppointment = useCallback(async (): Promise<AppointmentDto | null> => {
    if (!isAuthenticated) return null;

    try {
      const sessions = await appointmentsApi.getMyAppointments();
      // Keep the global session store fresh so navigating to /sessions reflects the latest status immediately
      useSessionStore.setState({ sessions, loading: false, error: null });

      if (targetAppointmentId !== undefined) {
        return sessions.find((s) => s.id === targetAppointmentId) ?? null;
      }
      return null;
    } catch (err) {
      console.warn('Could not fetch appointments while resolving payment return:', err);
      return null;
    }
  }, [isAuthenticated, targetAppointmentId]);

  const runBackendVerification = useCallback(
    async (allowPolling: boolean): Promise<VerificationSnapshot> => {
      let matched = await fetchAndSyncAppointment();

      // Handle brief race window where Epoint browser redirect lands before /api/payments/callback finishes
      if (
        allowPolling &&
        (pageKind === 'success' || (pageKind === 'result' && !parsedParams.status)) &&
        matched?.status === 'PENDING_PAYMENT'
      ) {
        for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
          await wait(POLL_INTERVAL_MS);
          if (!mountedRef.current) {
            return { key: verificationKey, appointment: matched, status: null };
          }

          const latest = await fetchAndSyncAppointment();
          if (latest) {
            matched = latest;
            if (latest.status !== 'PENDING_PAYMENT') {
              break;
            }
          }
        }
      }

      let status: PaymentStatus;
      if (pageKind === 'success') {
        status = 'success';
        if (targetAppointmentId !== undefined) {
          markPendingPaymentOutcome(targetAppointmentId, 'success', parsedParams.orderId);
        }
      } else if (pageKind === 'error') {
        status = 'error';
        if (targetAppointmentId !== undefined) {
          markPendingPaymentOutcome(targetAppointmentId, 'error', parsedParams.orderId);
        }
      } else {
        status =
          parsedParams.status ??
          mapAppointmentStatusToPaymentStatus(matched?.status) ??
          'pending';

        if (targetAppointmentId !== undefined) {
          if (status === 'success') {
            markPendingPaymentOutcome(targetAppointmentId, 'success', parsedParams.orderId);
          } else if (status === 'error') {
            markPendingPaymentOutcome(targetAppointmentId, 'error', parsedParams.orderId);
          }
        }
      }

      return {
        key: verificationKey,
        appointment: matched,
        status,
      };
    },
    [
      fetchAndSyncAppointment,
      pageKind,
      parsedParams.orderId,
      parsedParams.status,
      targetAppointmentId,
      verificationKey,
    ]
  );

  useEffect(() => {
    if (!shouldSyncBackend) {
      if (targetAppointmentId !== undefined) {
        if (pageKind === 'success') {
          markPendingPaymentOutcome(targetAppointmentId, 'success', parsedParams.orderId);
        } else if (pageKind === 'error') {
          markPendingPaymentOutcome(targetAppointmentId, 'error', parsedParams.orderId);
        }
      }
      return;
    }

    let cancelled = false;

    void runBackendVerification(true).then((snapshot) => {
      if (!cancelled && mountedRef.current) {
        setVerificationSnapshot(snapshot);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pageKind, parsedParams.orderId, runBackendVerification, shouldSyncBackend, targetAppointmentId]);

  const refreshStatus = useCallback(async () => {
    if (!shouldSyncBackend) return;
    setIsManualRefreshing(true);
    try {
      const snapshot = await runBackendVerification(false);
      if (mountedRef.current) {
        setVerificationSnapshot(snapshot);
      }
    } finally {
      if (mountedRef.current) {
        setIsManualRefreshing(false);
      }
    }
  }, [runBackendVerification, shouldSyncBackend]);

  const updateOrderId = useCallback(
    (newOrderId: string) => {
      if (!newOrderId) return;
      setOrderIdOverride(newOrderId);
      if (targetAppointmentId !== undefined) {
        markPendingPaymentOutcome(targetAppointmentId, 'error', newOrderId);
      }
    },
    [targetAppointmentId]
  );

  const activeSnapshot =
    verificationSnapshot?.key === verificationKey ? verificationSnapshot : null;
  const appointment = activeSnapshot?.appointment ?? null;

  const fallbackStatus: PaymentStatus = useMemo(() => {
    if (pageKind === 'success') return 'success';
    if (pageKind === 'error') return 'error';
    if (parsedParams.status) return parsedParams.status;
    if (checkout?.outcome === 'success') return 'success';
    if (checkout?.outcome === 'error') return 'error';
    return 'pending';
  }, [pageKind, parsedParams.status, checkout?.outcome]);

  const resolvedStatus: PaymentStatus = activeSnapshot?.status ?? fallbackStatus;
  const isInitialSyncPending = shouldSyncBackend && activeSnapshot === null;
  const isLoading = isInitialSyncPending || isManualRefreshing;
  const isVerifying =
    pageKind === 'result' && !parsedParams.status && (isInitialSyncPending || isManualRefreshing);

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
  const defaultMethodLabel = t('payment.defaultMethod', 'Bank kartı (3D Secure)');

  const details = useMemo(
    () =>
      buildPaymentDetails({
        parsedParams,
        checkout,
        appointment,
        status: resolvedStatus,
        lang: sessionLang,
        defaultMethodLabel,
      }),
    [parsedParams, checkout, appointment, resolvedStatus, sessionLang, defaultMethodLabel]
  );

  const isPendingConfirmation =
    pageKind === 'success' && appointment?.status === 'PENDING_PAYMENT';

  const isCoupleBooking = Boolean(
    details.session?.sessionsType === 'COUPLE' ||
      checkout?.sessionsType === 'COUPLE' ||
      (appointment ? isCoupleSession(appointment) : false)
  );

  const preGeneratedInviteIdRef = useRef<number | null>(null);

  // Queue Home screen couple invite popup & eagerly pre-generate the partner link on payment success
  useEffect(() => {
    if (
      !isAuthenticated ||
      resolvedStatus !== 'success' ||
      !isCoupleBooking ||
      targetAppointmentId === undefined
    ) {
      return;
    }

    queueCoupleInvitePopup({
      appointmentId: targetAppointmentId,
      patientId: currentUserId,
      doctorName: details.session?.doctorName,
      doctorImage: details.session?.doctorImage,
      appointmentDate: details.session?.appointmentDate,
      appointmentTime: details.session?.appointmentTime,
    });

    // Wait until backend appointment status leaves PENDING_PAYMENT before generating invite
    if (isPendingConfirmation || appointment?.status === 'PENDING_PAYMENT') {
      return;
    }

    // Skip if already cached or already requested for this appointment
    if (
      getCoupleInvite(targetAppointmentId, currentUserId) ||
      preGeneratedInviteIdRef.current === targetAppointmentId
    ) {
      return;
    }

    preGeneratedInviteIdRef.current = targetAppointmentId;
    let cancelled = false;

    void callInvitesApi
      .generateInvite(targetAppointmentId)
      .then((response) => {
        if (cancelled) return;
        const extracted = extractCallInviteData(response);
        if (extracted) {
          saveCoupleInvite({
            appointmentId: targetAppointmentId,
            patientId: currentUserId,
            inviteUrl: extracted.inviteUrl,
            inviteToken: extracted.inviteToken,
            expiresAt: extracted.expiresAt,
          });
        }
      })
      .catch((err) => {
        // Allow retry when the Home screen popup opens
        if (!cancelled && preGeneratedInviteIdRef.current === targetAppointmentId) {
          preGeneratedInviteIdRef.current = null;
        }
        console.warn('Could not pre-generate couple session invite link:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    appointment?.status,
    currentUserId,
    details.session?.appointmentDate,
    details.session?.appointmentTime,
    details.session?.doctorImage,
    details.session?.doctorName,
    isAuthenticated,
    isCoupleBooking,
    isPendingConfirmation,
    resolvedStatus,
    targetAppointmentId,
  ]);

  return {
    details,
    checkout,
    appointment,
    resolvedStatus,
    isLoading,
    isVerifying,
    isPendingConfirmation,
    refreshStatus,
    updateOrderId,
  };
};
