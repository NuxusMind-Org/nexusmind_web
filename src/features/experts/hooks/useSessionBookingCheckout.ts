import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { appointmentsApi } from '@/api/appointments.api';
import { paymentsApi } from '@/api/payments.api';
import type { AppointmentMode, SessionType } from '@/api/types';
import { PATHS } from '@/routes/paths';
import { useSessionStore } from '@/store/sessionStore';
import {
  clearPendingPaymentCheckoutIfMatches,
  extractPaymentOrderId,
  extractPaymentRedirectUrl,
  getPendingPaymentCheckout,
  savePendingPaymentCheckout,
} from '@/features/payment';
import {
  formatSessionDate,
  formatSessionTime,
  resolveSessionLang,
} from '@/utils/sessionDate';

export interface CheckoutPsychologistInfo {
  id: number;
  name: string;
  title?: string;
  image?: string;
}

export interface PendingBookingSelection {
  appointmentDate: string;
  appointmentTime: string[];
  mode: AppointmentMode;
  sessionType: SessionType;
  durationMinutes: number;
  amount: number;
  currency: string;
  appointmentId?: number;
}

export interface ResolvedSessionPricing {
  price: number;
  currency: string;
  durationMinutes: number;
}

export interface UseSessionBookingCheckoutOptions {
  psychologist: CheckoutPsychologistInfo | null;
  patientName: string;
  patientId?: number;
  isAuthenticated: boolean;
  effectivePrice: number;
  effectiveCurrency: string;
  effectiveDurationMinutes: number;
  effectiveSessionsType: SessionType;
  resolvePricing?: (sessionType: SessionType) => ResolvedSessionPricing;
  reconcileEnabled?: boolean;
}

export interface UseSessionBookingCheckoutResult {
  pendingBooking: PendingBookingSelection | null;
  showPaymentModal: boolean;
  isProcessingPayment: boolean;
  paymentError: string | null;
  calendarRefreshKey: number;
  abandonedNotice: string | null;
  clearAbandonedNotice: () => void;
  handleSelectSession: (
    appointmentDate: string,
    appointmentTime: string[],
    mode: AppointmentMode,
    sessionType?: SessionType
  ) => void;
  handleCancelPaymentModal: () => Promise<void>;
  handleProceedToCheckout: () => Promise<void>;
}

const extractApiErrorMessage = (err: unknown): string | null => {
  if (typeof err !== 'object' || err === null) return null;
  if ('response' in err) {
    const data = (err as { response?: { data?: unknown } }).response?.data;
    if (typeof data === 'string' && data.trim()) {
      return data.trim();
    }
    if (data && typeof data === 'object') {
      const record = data as { message?: unknown; detail?: unknown; error?: unknown };
      for (const candidate of [record.message, record.detail, record.error]) {
        if (typeof candidate === 'string' && candidate.trim()) {
          return candidate.trim();
        }
      }
    }
  }
  if ('message' in err && typeof (err as { message?: unknown }).message === 'string') {
    const msg = (err as { message: string }).message.trim();
    if (msg) return msg;
  }
  return null;
};

/**
 * Shared booking + e-point payment checkout orchestration used by both
 * PsychologistPage and PostCallRebookModal so both flows follow identical
 * appointment creation, retry, cancellation, and abandoned-checkout reconciliation logic.
 */
export const useSessionBookingCheckout = ({
  psychologist,
  patientName,
  patientId,
  isAuthenticated,
  effectivePrice,
  effectiveCurrency,
  effectiveDurationMinutes,
  effectiveSessionsType,
  resolvePricing,
  reconcileEnabled = true,
}: UseSessionBookingCheckoutOptions): UseSessionBookingCheckoutResult => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { bookSession, cancelSession } = useSessionStore();

  const [pendingBooking, setPendingBooking] = useState<PendingBookingSelection | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState<number>(0);
  const [abandonedNotice, setAbandonedNotice] = useState<string | null>(null);

  const reconcilingAppointmentIdRef = useRef<number | null>(null);
  const doctorId = psychologist?.id;

  const runReconciliation = useCallback(async () => {
    if (!isAuthenticated || !reconcileEnabled || typeof doctorId !== 'number') return;

    const pendingCheckout = getPendingPaymentCheckout({
      doctorId,
      patientId,
    });

    if (
      !pendingCheckout ||
      pendingCheckout.outcome !== 'pending' ||
      !pendingCheckout.redirectedToGatewayAt
    ) {
      return;
    }

    const { appointmentId } = pendingCheckout;
    if (reconcilingAppointmentIdRef.current === appointmentId) return;
    reconcilingAppointmentIdRef.current = appointmentId;

    try {
      const sessions = await appointmentsApi.getMyAppointments();
      useSessionStore.setState({ sessions, loading: false, error: null });

      // Clear any stale bfcache modal / spinner state on return
      setIsProcessingPayment(false);
      setShowPaymentModal(false);
      setPendingBooking(null);
      setPaymentError(null);

      const matched = sessions.find((s) => s.id === appointmentId);

      if (matched?.status === 'PENDING_PAYMENT') {
        await cancelSession(appointmentId);
        clearPendingPaymentCheckoutIfMatches(appointmentId);
        setCalendarRefreshKey((prev) => prev + 1);
        setAbandonedNotice(
          t(
            'payment.abandonedSlotReleased',
            'Tamamlanmamış ödəniş ləğv edildi və seçdiyiniz vaxt yenidən təqvimdə azad olundu.'
          )
        );
      } else {
        // Already confirmed, cancelled, or no longer present on backend
        clearPendingPaymentCheckoutIfMatches(appointmentId);
        setCalendarRefreshKey((prev) => prev + 1);
      }
    } catch (err) {
      console.warn('Failed to reconcile abandoned checkout appointment:', err);
    } finally {
      if (reconcilingAppointmentIdRef.current === appointmentId) {
        reconcilingAppointmentIdRef.current = null;
      }
    }
  }, [cancelSession, doctorId, isAuthenticated, patientId, reconcileEnabled, t]);

  // Reconcile on mount / doctor change (e.g. hard navigation back from e-point)
  useEffect(() => {
    if (!isAuthenticated || !reconcileEnabled || typeof doctorId !== 'number') return;
    const timer = window.setTimeout(() => {
      void runReconciliation();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [doctorId, isAuthenticated, reconcileEnabled, runReconciliation]);

  // Reconcile when browser restores page from bfcache (Back button from e-point)
  useEffect(() => {
    if (!isAuthenticated || !reconcileEnabled) return;
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void runReconciliation();
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [isAuthenticated, reconcileEnabled, runReconciliation]);

  const handleSelectSession = useCallback(
    (
      appointmentDate: string,
      appointmentTime: string[],
      mode: AppointmentMode,
      sessionType?: SessionType
    ) => {
      if (!psychologist) return;
      const resolvedSessionType = sessionType ?? effectiveSessionsType;
      const resolved = resolvePricing?.(resolvedSessionType);
      const durationMinutes =
        resolved?.durationMinutes ??
        (resolvedSessionType === 'COUPLE' ? 90 : effectiveDurationMinutes);
      const amount = Number(resolved?.price ?? effectivePrice);
      const currency = resolved?.currency ?? effectiveCurrency;

      setPendingBooking({
        appointmentDate,
        appointmentTime,
        mode,
        sessionType: resolvedSessionType,
        durationMinutes,
        amount,
        currency,
      });
      setPaymentError(null);
      setShowPaymentModal(true);
    },
    [
      effectiveCurrency,
      effectiveDurationMinutes,
      effectivePrice,
      effectiveSessionsType,
      psychologist,
      resolvePricing,
    ]
  );

  const handleCancelPaymentModal = useCallback(async () => {
    if (isProcessingPayment) return;

    const orphanedAppointmentId = pendingBooking?.appointmentId;
    setShowPaymentModal(false);
    setPendingBooking(null);
    setPaymentError(null);

    if (typeof orphanedAppointmentId === 'number') {
      try {
        await cancelSession(orphanedAppointmentId);
        clearPendingPaymentCheckoutIfMatches(orphanedAppointmentId);
        setCalendarRefreshKey((prev) => prev + 1);
      } catch (err) {
        console.warn('Could not cancel unpaid appointment on modal close:', err);
      }
    }
  }, [cancelSession, isProcessingPayment, pendingBooking?.appointmentId]);

  const handleProceedToCheckout = useCallback(async () => {
    if (!psychologist || !pendingBooking) return;
    setIsProcessingPayment(true);
    setPaymentError(null);

    const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
    const formattedDate = formatSessionDate(pendingBooking.appointmentDate, sessionLang);
    const timeOnly = formatSessionTime(
      pendingBooking.appointmentTime,
      pendingBooking.appointmentDate
    );
    const description = `Seans: ${formattedDate}, ${timeOnly}, Həkim: ${psychologist.name}, Pasient: ${patientName}`;
    const amount = Number(pendingBooking.amount);
    const currency = pendingBooking.currency;

    try {
      // 1. Create the appointment first (or reuse the pending appointment ID on retry)
      let appointmentId = pendingBooking.appointmentId;
      if (!appointmentId) {
        const createdAppointment = await bookSession({
          doctorId: psychologist.id,
          appointmentDate: pendingBooking.appointmentDate,
          appointmentTime: pendingBooking.appointmentTime,
          mode: pendingBooking.mode,
          durationMinutes: pendingBooking.durationMinutes,
          sessionsType: pendingBooking.sessionType,
        });
        appointmentId = createdAppointment.id;
        setPendingBooking((prev) => (prev ? { ...prev, appointmentId } : prev));
      }

      // 2. Call payments/start controller with appointmentId
      const paymentResponse = await paymentsApi.start({
        appointmentId,
        amount,
        description,
      });

      const orderId = extractPaymentOrderId(paymentResponse);
      const redirectUrl = extractPaymentRedirectUrl(paymentResponse);

      // 3. Persist real checkout session details before redirecting off-site to e-point
      if (typeof appointmentId === 'number') {
        savePendingPaymentCheckout({
          appointmentId,
          orderId,
          doctorId: psychologist.id,
          doctorName: psychologist.name,
          doctorTitle: psychologist.title,
          doctorImage: psychologist.image,
          patientId,
          patientName,
          appointmentDate: pendingBooking.appointmentDate,
          appointmentTime: pendingBooking.appointmentTime,
          mode: pendingBooking.mode,
          durationMinutes: pendingBooking.durationMinutes,
          sessionsType: pendingBooking.sessionType,
          amount,
          currency,
          description,
          createdAt: new Date().toISOString(),
          ...(redirectUrl ? { redirectedToGatewayAt: new Date().toISOString() } : {}),
          outcome: 'pending',
        });
      }

      if (redirectUrl) {
        // Redirect user to the external e-point payment page
        window.location.href = redirectUrl;
      } else {
        // Fallback: navigate to internal payment result page
        setShowPaymentModal(false);
        const query = new URLSearchParams();
        if (typeof appointmentId === 'number') {
          query.set('appointmentId', String(appointmentId));
        }
        if (orderId) {
          query.set('orderId', orderId);
        }
        query.set('amount', String(amount));
        query.set('currency', currency);
        navigate(`${PATHS.PAYMENT_RESULT}?${query.toString()}`);
      }
    } catch (err: unknown) {
      console.error('Failed to initiate payment with payments/start:', err);
      const errMsg =
        extractApiErrorMessage(err) ||
        t(
          'payment.startFailed',
          'Ödəniş başladılarkən xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.'
        );
      setPaymentError(errMsg);
    } finally {
      setIsProcessingPayment(false);
    }
  }, [
    bookSession,
    i18n.language,
    i18n.resolvedLanguage,
    navigate,
    patientId,
    patientName,
    pendingBooking,
    psychologist,
    t,
  ]);

  return {
    pendingBooking,
    showPaymentModal,
    isProcessingPayment,
    paymentError,
    calendarRefreshKey,
    abandonedNotice,
    clearAbandonedNotice: () => setAbandonedNotice(null),
    handleSelectSession,
    handleCancelPaymentModal,
    handleProceedToCheckout,
  };
};
