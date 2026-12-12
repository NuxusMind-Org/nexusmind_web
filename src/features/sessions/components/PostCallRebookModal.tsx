import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon, Skeleton, SkeletonGroup } from '@/components';
import type { AppointmentMode, DoctorPriceResponse, SessionType } from '@/api/types';
import {
  CalendarWidget,
  type CalendarWidgetHandle,
} from '@/features/experts/components/CalendarWidget';
import { SessionPaymentModal } from '@/features/experts/components/SessionPaymentModal';
import { useNearestAvailableSlot } from '@/features/experts/hooks/useNearestAvailableSlot';
import {
  useSessionBookingCheckout,
  type CheckoutPsychologistInfo,
} from '@/features/experts/hooks/useSessionBookingCheckout';
import { resolveDoctorPrice } from '@/utils/mappers';
import { resolveSessionLang } from '@/utils/sessionDate';
import { formatNearestSlotSummary } from '@/utils/slotAvailability';

// Allow booking the very next open slot right after a call ends
const POST_CALL_MIN_LEAD_MINUTES = 0;

export interface PostCallRebookModalProps {
  psychologist: CheckoutPsychologistInfo;
  patientName: string;
  patientId?: number;
  patientAge?: number;
  doctorPrices?: DoctorPriceResponse[];
  effectivePrice: number;
  effectiveCurrency: string;
  effectiveDurationMinutes: number;
  effectiveSessionsType: SessionType;
  defaultMode?: AppointmentMode;
  onDismiss: () => void;
}

export const PostCallRebookModal = ({
  psychologist,
  patientName,
  patientId,
  patientAge,
  doctorPrices,
  effectivePrice,
  effectiveCurrency,
  effectiveDurationMinutes,
  effectiveSessionsType,
  defaultMode = 'VIDEO_CALL',
  onDismiss,
}: PostCallRebookModalProps) => {
  const { t, i18n } = useTranslation();
  const calendarActionRef = useRef<CalendarWidgetHandle | null>(null);
  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
  const [selectedSessionType, setSelectedSessionType] = useState<SessionType>(effectiveSessionsType);

  const resolvePricingForSessionType = useCallback(
    (sessionType: SessionType) => {
      const matched = resolveDoctorPrice(doctorPrices, patientAge, sessionType);
      const isExplicitCouplePrice = matched?.sessionType?.toUpperCase() === 'COUPLE';
      const durationMinutes =
        sessionType === 'COUPLE'
          ? isExplicitCouplePrice
            ? (matched?.durationMin ?? matched?.durationMax ?? 90)
            : 90
          : (matched?.durationMin ?? matched?.durationMax ?? effectiveDurationMinutes);

      return {
        price: Number(matched?.amount ?? effectivePrice),
        currency: matched?.currency ?? effectiveCurrency,
        durationMinutes,
      };
    },
    [doctorPrices, effectiveCurrency, effectiveDurationMinutes, effectivePrice, patientAge]
  );

  const activePricing = useMemo(
    () => resolvePricingForSessionType(selectedSessionType),
    [resolvePricingForSessionType, selectedSessionType]
  );

  const {
    pendingBooking,
    showPaymentModal,
    isProcessingPayment,
    paymentError,
    calendarRefreshKey,
    abandonedNotice,
    clearAbandonedNotice,
    handleSelectSession,
    handleCancelPaymentModal,
    handleProceedToCheckout,
  } = useSessionBookingCheckout({
    psychologist,
    patientName,
    patientId,
    isAuthenticated: true,
    effectivePrice: activePricing.price,
    effectiveCurrency: activePricing.currency,
    effectiveDurationMinutes: activePricing.durationMinutes,
    effectiveSessionsType: selectedSessionType,
    resolvePricing: resolvePricingForSessionType,
    reconcileEnabled: true,
  });

  const {
    nearestSlot,
    isLoading: isNearestSlotLoading,
    now: slotClockNow,
  } = useNearestAvailableSlot({
    doctorId: psychologist.id,
    enabled: true,
    todayOnly: false,
    minLeadMinutes: POST_CALL_MIN_LEAD_MINUTES,
    refreshKey: calendarRefreshKey,
  });

  const nearestSlotSummary = useMemo(() => {
    if (!nearestSlot) return null;
    return formatNearestSlotSummary(nearestSlot, {
      now: slotClockNow,
      durationMinutes: activePricing.durationMinutes,
      lang: sessionLang,
      todayLabel: t('psychologist.today', 'Bu gün'),
      tomorrowLabel: t('psychologist.tomorrow', 'Sabah'),
    });
  }, [nearestSlot, slotClockNow, activePricing.durationMinutes, sessionLang, t]);

  // Allow dismissing with Escape when payment modal isn't open
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showPaymentModal && !isProcessingPayment) {
        event.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isProcessingPayment, onDismiss, showPaymentModal]);

  const handleQuickSelectNearest = () => {
    if (!nearestSlot) return;
    calendarActionRef.current?.selectSlot(nearestSlot.date, nearestSlot.time);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#090a0f]/90 backdrop-blur-md animate-fade-in font-sans"
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-call-rebook-title"
      >
        <div className="relative w-full max-w-[600px] max-h-[92dvh] bg-[#161226]/95 border border-purple-500/30 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.75)] flex flex-col text-white overflow-hidden">
          {/* Ambient Glows */}
          <div className="absolute -top-24 -right-24 w-60 h-60 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-[#03C6B2]/15 rounded-full blur-3xl pointer-events-none" />

          {/* Scrollable Inner Content */}
          <div className="relative z-10 overflow-y-auto p-5 sm:p-7 flex flex-col gap-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-2">
                <span className="inline-flex items-center gap-1.5 w-fit px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#03C6B2]/15 text-[#03C6B2] border border-[#03C6B2]/30">
                  <AppIcon icon="lucide:check-circle-2" size={13} />
                  {t('webapp.sessionCall.rebook.badge', 'Seans başa çatdı')}
                </span>
                <h2
                  id="post-call-rebook-title"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug"
                >
                  {t('webapp.sessionCall.rebook.title', 'Daha bir seansa ehtiyacınız var?')}
                </h2>
                <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                  {t(
                    'webapp.sessionCall.rebook.subtitle',
                    'Əgər seans vaxtı kifayət etmədisə və ya psixoloqunuz davam etməyi təklif etdisə, ən yaxın boş vaxtı dərhal seçə bilərsiniz.'
                  )}
                </p>
              </div>

              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={onDismiss}
                aria-label={t('common.close', 'Bağla')}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0 border border-white/10 disabled:opacity-40"
              >
                <AppIcon icon="lucide:x" size={16} />
              </button>
            </div>

            {/* Abandoned Checkout Notice (when returning from e-point via browser Back) */}
            {abandonedNotice && (
              <div className="bg-cyan-500/15 border border-cyan-400/35 rounded-xl p-3.5 text-xs sm:text-[13px] text-cyan-100 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AppIcon icon="lucide:info" size={16} className="text-cyan-300 shrink-0 mt-0.5" />
                  <span>{abandonedNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={clearAbandonedNotice}
                  aria-label={t('common.close', 'Bağla')}
                  className="text-cyan-200/70 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <AppIcon icon="lucide:x" size={15} />
                </button>
              </div>
            )}

            {/* Psychologist Info + Nearest Unbooked Slot Highlight */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {psychologist.image ? (
                    <img
                      src={psychologist.image}
                      alt={psychologist.name}
                      className="w-11 h-11 rounded-full object-cover border-2 border-purple-400/40 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-purple-600/30 border-2 border-purple-400/40 flex items-center justify-center text-purple-200 font-bold text-base shrink-0">
                      {psychologist.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                      {psychologist.name}
                    </h3>
                    {psychologist.title && (
                      <p className="text-xs text-white/60 truncate">{psychologist.title}</p>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[#03C6B2] font-bold text-base sm:text-lg">
                    {activePricing.price} {activePricing.currency}
                  </span>
                  <span className="text-[11px] text-white/55 block">
                    {t('psychologist.perSession', '/seans')}
                  </span>
                </div>
              </div>

              {/* Nearest Slot Quick-Pick Row */}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-white/55 font-medium mb-0.5">
                    {t('webapp.sessionCall.rebook.nearestSlotLabel', 'Ən yaxın boş vaxt')}
                  </p>
                  {isNearestSlotLoading ? (
                    <SkeletonGroup label={t('psychologist.loadingSlot', 'Mövcud vaxt yoxlanılır...')}>
                      <Skeleton variant="text" className="h-4 w-36 mt-1" />
                    </SkeletonGroup>
                  ) : nearestSlotSummary ? (
                    <p className="text-sm sm:text-[15px] font-semibold text-white truncate">
                      {nearestSlotSummary.formatted}
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm text-white/60">
                      {t('webapp.sessionCall.rebook.noSlots', 'Yaxın günlərdə boş vaxt tapılmadı')}
                    </p>
                  )}
                </div>

                {nearestSlot && !isNearestSlotLoading && (
                  <button
                    type="button"
                    onClick={handleQuickSelectNearest}
                    className="shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#03C6B2]/20 hover:bg-[#03C6B2]/30 text-[#03C6B2] border border-[#03C6B2]/40 transition-all cursor-pointer active:scale-95"
                  >
                    {t('webapp.sessionCall.rebook.selectNearest', 'Seç')}
                  </button>
                )}
              </div>
            </div>

            {/* Embedded Weekly Calendar */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 sm:p-5">
              <CalendarWidget
                psychologistId={psychologist.id}
                psychologistName={psychologist.name}
                minLeadMinutes={POST_CALL_MIN_LEAD_MINUTES}
                defaultMode={defaultMode}
                defaultSessionType={selectedSessionType}
                onSessionTypeChange={setSelectedSessionType}
                initialDate={nearestSlot?.date ?? null}
                initialTime={nearestSlot?.time ?? null}
                hideHeader
                refreshKey={calendarRefreshKey}
                actionRef={calendarActionRef}
                onConfirm={handleSelectSession}
              />
            </div>

            {/* Dismiss Footer Action */}
            <button
              type="button"
              disabled={isProcessingPayment}
              onClick={onDismiss}
              className="w-full py-3 rounded-xl bg-white/8 hover:bg-white/14 active:scale-[0.99] text-white/75 hover:text-white text-sm font-medium border border-white/10 transition-all cursor-pointer disabled:opacity-40"
            >
              {t('webapp.sessionCall.rebook.dismiss', 'Xeyr, seanslarıma qayıt')}
            </button>
          </div>
        </div>
      </div>

      {/* Exact same checkout confirmation & e-point payment modal */}
      {pendingBooking && (
        <SessionPaymentModal
          isOpen={showPaymentModal}
          onClose={handleCancelPaymentModal}
          onCheckout={handleProceedToCheckout}
          psychologist={psychologist}
          patientName={patientName}
          patientAge={patientAge}
          appointmentDate={pendingBooking.appointmentDate}
          appointmentTime={pendingBooking.appointmentTime}
          mode={pendingBooking.mode}
          sessionType={pendingBooking.sessionType}
          durationMinutes={pendingBooking.durationMinutes}
          amount={Number(pendingBooking.amount)}
          currency={pendingBooking.currency}
          isProcessing={isProcessingPayment}
          error={paymentError}
        />
      )}
    </>
  );
};
