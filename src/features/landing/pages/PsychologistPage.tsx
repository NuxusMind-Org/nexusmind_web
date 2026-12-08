import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon, Skeleton, SkeletonGroup, SmartImage } from '@/components';
import defaultAvatar from '@/assets/avatar1.webp';
import vrConsultation from '@/assets/vr_consultation.webp';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { psychologists } from '../data/psychologists';
import { PATHS } from '@/routes/paths';
import { appointmentsApi } from '@/api/appointments.api';
import { doctorsApi } from '@/api/doctors.api';
import { paymentsApi } from '@/api/payments.api';
import { getUserId } from '@/api/tokenManager';
import {
  clearPendingPaymentCheckoutIfMatches,
  extractPaymentOrderId,
  extractPaymentRedirectUrl,
  getPendingPaymentCheckout,
  savePendingPaymentCheckout,
} from '@/features/payment';
import { mapDoctorToPsychologist, resolveDoctorPrice } from '@/utils/mappers';
import { normalizeLang } from '@/utils/multilingual';
import {
  formatSessionDate,
  formatSessionTime,
  resolveSessionLang,
} from '@/utils/sessionDate';
import { formatNearestSlotSummary } from '@/utils/slotAvailability';
import type { Psychologist } from '../types/psychologist.types';
import { CalendarWidget } from '@/features/experts/components/CalendarWidget';
import { PsychologistSkeleton } from '@/features/experts/components/PsychologistSkeleton';
import { SessionPaymentModal } from '@/features/experts/components/SessionPaymentModal';
import { useNearestAvailableSlot } from '@/features/experts/hooks/useNearestAvailableSlot';
import { useAuthStore } from '@/store/authStore';
import { useSessionStore } from '@/store/sessionStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import type { AppointmentMode, DoctorPriceResponse, SessionType } from '@/api/types';

export const PsychologistPage = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { bookSession, cancelSession } = useSessionStore();
  const { data: currentUser } = useCurrentUser();

  const rawUserId = currentUser?.id ?? getUserId();
  const currentUserId =
    typeof rawUserId === 'number' && Number.isFinite(rawUserId) ? rawUserId : undefined;

  const userAge = currentUser?.age ? Number(currentUser.age) : undefined;
  const patientName =
    [currentUser?.name, currentUser?.surname].filter(Boolean).join(' ') ||
    currentUser?.email ||
    t('payment.patient', 'Pasient');

  const psychologistId = id ? parseInt(id, 10) : 1;
  const [psych, setPsych] = useState<Psychologist | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Doctor dynamic prices based on age & ID
  const [doctorPricesState, setDoctorPricesState] = useState<{
    doctorId: number;
    prices: DoctorPriceResponse[];
  }>({ doctorId: psychologistId, prices: [] });

  const [showCalendar, setShowCalendar] = useState<boolean>(() => {
    return Boolean((location.state as { autoOpenBooking?: boolean } | null)?.autoOpenBooking);
  });

  // Pending booking & payment modal state
  const [pendingBooking, setPendingBooking] = useState<{
    appointmentDate: string;
    appointmentTime: string;
    mode: AppointmentMode;
    appointmentId?: number;
  } | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState<number>(0);
  const [abandonedNotice, setAbandonedNotice] = useState<string | null>(null);
  const reconcilingAppointmentIdRef = useRef<number | null>(null);

  // If the user redirected to e-point and returned here (via browser Back or refresh) without paying,
  // verify the appointment is still PENDING_PAYMENT and release the slot immediately.
  const reconcileAbandonedCheckout = useCallback(async () => {
    if (!isAuthenticated) return;

    const pendingCheckout = getPendingPaymentCheckout({
      doctorId: psychologistId,
      patientId: currentUserId,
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
  }, [cancelSession, currentUserId, isAuthenticated, psychologistId, t]);

  useEffect(() => {
    void reconcileAbandonedCheckout();
  }, [reconcileAbandonedCheckout]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void reconcileAbandonedCheckout();
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [reconcileAbandonedCheckout]);

  useEffect(() => {
    setShowCalendar(Boolean((location.state as { autoOpenBooking?: boolean } | null)?.autoOpenBooking));
  }, [location.state, psychologistId]);

  // Fetch Doctor profile
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    const fetchDoctor = async () => {
      try {
        const doc = await doctorsApi.getById(psychologistId);
        if (isMounted) {
          if (doc) {
            const currentLang = normalizeLang(i18n.resolvedLanguage || i18n.language);
            setPsych(mapDoctorToPsychologist(doc, currentLang));
          } else {
            const fallback = psychologists.find(p => p.id === psychologistId) || psychologists[0];
            setPsych(fallback);
          }
        }
      } catch {
        if (isMounted) {
          const fallback = psychologists.find(p => p.id === psychologistId) || psychologists[0];
          setPsych(fallback);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchDoctor();

    return () => {
      isMounted = false;
    };
  }, [psychologistId, i18n.resolvedLanguage, i18n.language]);

  // Fetch Doctor dynamic prices based on user's registration age and doctor ID
  useEffect(() => {
    let isMounted = true;

    const fetchPrices = async () => {
      try {
        let prices = await doctorsApi.getPrices(psychologistId, userAge);
        if ((!prices || prices.length === 0) && userAge !== undefined) {
          prices = await doctorsApi.getPrices(psychologistId);
        }
        if (isMounted) {
          setDoctorPricesState({
            doctorId: psychologistId,
            prices: prices && prices.length > 0 ? prices : [],
          });
        }
      } catch (err) {
        console.warn('Could not fetch doctor prices:', err);
        if (isMounted) {
          setDoctorPricesState({ doctorId: psychologistId, prices: [] });
        }
      }
    };

    fetchPrices();

    return () => {
      isMounted = false;
    };
  }, [psychologistId, userAge]);

  // Compute active price tailored to the user's age
  const activePriceObj = useMemo(() => {
    const doctorPrices =
      doctorPricesState.doctorId === psychologistId ? doctorPricesState.prices : [];
    return resolveDoctorPrice(doctorPrices, userAge);
  }, [doctorPricesState, psychologistId, userAge]);

  const effectivePrice = activePriceObj?.amount ?? psych?.price ?? 50;
  const effectiveCurrency = activePriceObj?.currency ?? 'AZN';
  const effectiveDurationMinutes =
    activePriceObj?.durationMin ?? activePriceObj?.durationMax ?? 45;
  const effectiveSessionsType: SessionType =
    activePriceObj?.sessionType?.toUpperCase() === 'COUPLE' ? 'COUPLE' : 'INDIVIDUAL';

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);

  const {
    nearestSlot,
    isLoading: isNearestSlotLoading,
    isError: isNearestSlotError,
    isAuthError: isNearestSlotAuthError,
    now: slotClockNow,
  } = useNearestAvailableSlot({
    doctorId: psych?.id ?? psychologistId,
    enabled: Boolean(psych && !showCalendar),
    todayOnly: false,
    refreshKey: calendarRefreshKey,
  });

  const nearestSlotSummary = useMemo(() => {
    if (!nearestSlot) return null;
    return formatNearestSlotSummary(nearestSlot, {
      now: slotClockNow,
      durationMinutes: effectiveDurationMinutes,
      lang: sessionLang,
      todayLabel: t('psychologist.today', 'Bu gün'),
      tomorrowLabel: t('psychologist.tomorrow', 'Sabah'),
    });
  }, [nearestSlot, slotClockNow, effectiveDurationMinutes, sessionLang, t]);

  const handleScheduleClick = () => {
    if (!isAuthenticated) {
      navigate(PATHS.LOGIN, { state: { from: location.pathname } });
      return;
    }
    setShowCalendar(true);
  };

  // Called when user clicks "Qəbul et və davam et" in the CalendarWidget
  const handleSelectSession = (
    appointmentDate: string,
    appointmentTime: string,
    mode: AppointmentMode
  ) => {
    if (!psych) return;
    setPendingBooking({
      appointmentDate,
      appointmentTime,
      mode,
    });
    setPaymentError(null);
    setShowPaymentModal(true);
  };

  // Called when user clicks "Ləğv et" (Cancel) on the pop up card
  // Releases any PENDING_PAYMENT appointment already created (e.g. if payments/start failed)
  const handleCancelPaymentModal = async () => {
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
  };

  // Called when user clicks "Ödənişə keç" (Checkout) on the pop up card
  const handleProceedToCheckout = async () => {
    if (!psych || !pendingBooking) return;
    setIsProcessingPayment(true);
    setPaymentError(null);

    const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
    const formattedDate = formatSessionDate(pendingBooking.appointmentDate, sessionLang);
    const timeOnly = formatSessionTime(
      pendingBooking.appointmentTime,
      pendingBooking.appointmentDate
    );
    const description = `Seans: ${formattedDate}, ${timeOnly}, Həkim: ${psych.name}, Pasient: ${patientName}`;
    const amount = Number(effectivePrice);

    try {
      // 1. Create the appointment first (or reuse the pending appointment ID on retry)
      let appointmentId = pendingBooking.appointmentId;
      if (!appointmentId) {
        const createdAppointment = await bookSession({
          doctorId: psych.id,
          appointmentDate: pendingBooking.appointmentDate,
          appointmentTime: pendingBooking.appointmentTime,
          mode: pendingBooking.mode,
          durationMinutes: effectiveDurationMinutes,
          sessionsType: effectiveSessionsType,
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
          doctorId: psych.id,
          doctorName: psych.name,
          doctorTitle: psych.title,
          doctorImage: psych.image,
          patientId: currentUser?.id,
          patientName,
          appointmentDate: pendingBooking.appointmentDate,
          appointmentTime: pendingBooking.appointmentTime,
          mode: pendingBooking.mode,
          durationMinutes: effectiveDurationMinutes,
          sessionsType: effectiveSessionsType,
          amount,
          currency: effectiveCurrency,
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
        query.set('currency', effectiveCurrency);
        navigate(`${PATHS.PAYMENT_RESULT}?${query.toString()}`);
      }
    } catch (err: any) {
      console.error('Failed to initiate payment with payments/start:', err);
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        t('payment.startFailed', 'Ödəniş başladılarkən xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.');
      setPaymentError(errMsg);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <LandingNavbar activePage="psychologist" />

      {/* Main Content Container */}
      <div className="w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[40px] pb-[80px] flex flex-col gap-8">

        <h1 className="text-[32px] sm:text-[42px] md:text-[56px] font-sans font-light text-white mb-2 leading-tight tracking-tight">
          {t('psychologist.about', 'Psixoloq haqqında')}
        </h1>

        {isLoading || !psych ? (
          <PsychologistSkeleton />
        ) : (
          <div className="flex flex-col lg:flex-row gap-8 items-start animate-fade-in">

            {/* Left Column */}
            <div className="flex-1 flex flex-col gap-6">

              {/* Profile Card */}
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl flex flex-col sm:flex-row gap-6 sm:gap-8 relative items-center sm:items-start text-center sm:text-left">
                <div className="relative shrink-0 w-[120px] h-[120px] sm:w-[150px] sm:h-[150px] rounded-full overflow-hidden border-4 border-white/20 shadow-lg mx-auto">
                  <SmartImage
                    src={psych.image || defaultAvatar}
                    fallbackSrc={defaultAvatar}
                    alt={psych.name}
                    fetchPriority="high"
                    critical
                    skeletonClassName="!rounded-full"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex flex-col flex-1 w-full">
                  <div className="flex flex-col sm:flex-row justify-between items-center sm:items-start mb-2 gap-3 sm:gap-0">
                    <div>
                      <h2 className="text-[24px] sm:text-[32px] font-light text-white leading-tight">{psych.name}</h2>
                      <p className="text-white/70 text-[14px]">{psych.title}</p>
                    </div>
                    <div className="text-[#03C6B2] font-light text-[24px] sm:text-[28px] text-center sm:text-right">
                      {effectivePrice} {effectiveCurrency}
                      <span className="text-[14px] text-white/70 font-normal"> {t('psychologist.perSession', '/seans')}</span>
                    </div>
                  </div>

                  <p className="text-white/80 text-[15px] leading-relaxed mt-4 mb-6">
                    {psych.description}
                  </p>

                  {psych.languages.length > 0 && (
                    <div className="flex flex-wrap gap-2 sm:gap-3 justify-center sm:justify-start mt-auto">
                      {psych.languages.map((lang, idx) => (
                        <span key={`${lang}-${idx}`} className="px-3 sm:px-4 py-1.5 rounded-full border border-[#03C6B2]/20 bg-[#03C6B2]/5 text-[#03C6B2] text-[12px] sm:text-[13px]">{lang}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Education and Fəaliyyət istiqamətləri */}
              <div className="flex flex-col md:flex-row gap-6">

                {/* Education */}
                <div className="flex-1 bg-white/10 backdrop-blur-md rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl">
                  <h3 className="text-white text-[18px] font-light flex items-center gap-2 mb-6">
                    <AppIcon icon="lucide:graduation-cap" className="text-white/80" size={20} /> {t('psychologist.education', 'Təhsil')}
                  </h3>
                  <div className="flex flex-col gap-5">
                    {psych.education.map((edu, i) => (
                      <div key={i} className="border-l-2 border-white/20 pl-4">
                        <h4 className="text-white font-light mb-1">{edu.uni}</h4>
                        <p className="text-white/60 text-[13px]">{edu.degree}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fəaliyyət istiqamətləri */}
                <div className="flex-1 bg-white/10 backdrop-blur-md rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl">
                  <h3 className="text-white text-[18px] font-light mb-6">{t('psychologist.directions', 'Fəaliyyət istiqamətləri')}</h3>
                  <div className="flex flex-wrap gap-3">
                    {psych.tags.map((tag, idx) => (
                      <span key={`${tag}-${idx}`} className="px-4 py-2 rounded-lg bg-white/10 border border-white/10 text-white/90 text-[14px]">{tag}</span>
                    ))}
                  </div>
                </div>

              </div>

              {/* Terapiya metodları */}
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl">
                <h3 className="text-white text-[18px] font-light mb-6">{t('psychologist.methods', 'Terapiya metodları')}</h3>
                <div className="flex flex-wrap gap-3">
                  {psych.tags.map((tag, idx) => (
                    <span key={`${tag}-${idx}`} className="px-4 py-2 rounded-lg bg-white/10 border border-white/10 text-white/90 text-[14px]">{tag}</span>
                  ))}
                </div>
              </div>

            </div>

            {/* Right Column */}
            <div className="w-full lg:w-[350px] xl:w-[400px] flex flex-col gap-6 sticky top-28">

              {abandonedNotice && (
                <div className="bg-cyan-500/15 border border-cyan-400/35 rounded-xl p-4 text-xs sm:text-[13px] text-cyan-100 flex items-start justify-between gap-3 backdrop-blur-md">
                  <div className="flex items-start gap-2.5">
                    <AppIcon icon="lucide:info" size={16} className="text-cyan-300 shrink-0 mt-0.5" />
                    <span>{abandonedNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAbandonedNotice(null)}
                    aria-label={t('common.close', 'Bağla')}
                    className="text-cyan-200/70 hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <AppIcon icon="lucide:x" size={15} />
                  </button>
                </div>
              )}

              {/* Interactive Calendar or Summary Booking Box */}
              {showCalendar ? (
                <div className="flex flex-col gap-4">
                  <div className="relative">
                    <CalendarWidget
                      psychologistId={psych.id}
                      psychologistName={psych.name}
                      refreshKey={calendarRefreshKey}
                      onBack={() => setShowCalendar(false)}
                      onConfirm={handleSelectSession}
                    />
                  </div>
                </div>
              ) : (
                /* Booking Box */
                <div className="bg-[#2D3E50]/60 backdrop-blur-xl rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl flex flex-col">
                  <h3 className="text-white text-[20px] font-medium mb-6">{t('psychologist.bookingTitle', 'Məsləhət Təyin Edin')}</h3>

                  <div className="bg-white/5 border border-white/10 rounded-lg p-4 mb-6 relative overflow-hidden">
                    {!isNearestSlotLoading && nearestSlotSummary && (
                      <div className="absolute top-0 right-0 bg-[#03C6B2]/20 text-[#03C6B2] text-[10px] font-light px-2 py-1 rounded-bl-lg tracking-wider uppercase">
                        {t('psychologist.soon', 'TEZLİKLƏ')}
                      </div>
                    )}
                    {!isNearestSlotLoading && !isNearestSlotError && !nearestSlotSummary && (
                      <div className="absolute top-0 right-0 bg-white/10 text-white/50 text-[10px] font-light px-2 py-1 rounded-bl-lg tracking-wider uppercase">
                        {t('psychologist.unavailable', 'MÖVCUD DEYİL')}
                      </div>
                    )}
                    <p className="text-white/60 text-[13px] mb-1 pr-20">{t('psychologist.nextAvailable', 'Növbəti mövcud vaxt:')}</p>
                    {isNearestSlotLoading ? (
                      <SkeletonGroup label={t('psychologist.loadingSlot', 'Mövcud vaxt yoxlanılır...')}>
                        <Skeleton variant="text" className="h-[22px] w-44 mt-0.5" />
                      </SkeletonGroup>
                    ) : nearestSlotSummary ? (
                      <p className="text-white font-medium text-[16px]">{nearestSlotSummary.formatted}</p>
                    ) : isNearestSlotAuthError ? (
                      <p className="text-white/75 font-medium text-[15px]">
                        {t('psychologist.signInToViewSlots', 'Mövcud saatları görmək üçün daxil olun')}
                      </p>
                    ) : isNearestSlotError ? (
                      <p className="text-white/75 font-medium text-[15px]">
                        {t('psychologist.checkCalendar', 'Uyğun vaxtları təqvimdən yoxlayın')}
                      </p>
                    ) : (
                      <p className="text-white/70 font-medium text-[15px]">
                        {t('psychologist.noSlots', 'Mövcud seans vaxtı yoxdur')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-4 mb-8">
                    <div className="flex items-center gap-3">
                      <AppIcon icon="lucide:video" size={18} className="text-white/70" />
                      <span className="text-white/80 text-[14px]">{t('psychologist.onlineVideo', 'Onlayn Video Seans')}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <AppIcon icon="lucide:clock" size={18} className="text-white/70" />
                      <span className="text-white/80 text-[14px]">
                        {t('psychologist.durationMinutes', '{{minutes}} dəqiqəlik görüş', {
                          minutes: effectiveDurationMinutes,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <AppIcon icon="lucide:lock" size={18} className="text-white/70" />
                      <span className="text-white/80 text-[14px]">{t('psychologist.confidential', 'Məxfi və Təhlükəsiz')}</span>
                    </div>
                  </div>

                  <button
                    className="w-full py-4 bg-[#c084fc] hover:bg-[#a855f7] active:scale-[0.98] text-[#1e1b4b] font-medium text-[16px] rounded-lg transition-all shadow-lg cursor-pointer"
                    onClick={handleScheduleClick}
                  >
                    {t('psychologist.bookSession', 'Seans Təyin Et')}
                  </button>
                </div>
              )}

              {/* VR Consultation Mini Box */}
              <div className="w-full h-[180px] rounded-lg overflow-hidden relative group cursor-pointer shadow-xl border border-white/10">
                <SmartImage
                  src={vrConsultation}
                  alt="VR Consultation"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-[3s] group-hover:scale-110"
                />
                <div className="absolute bottom-4 left-4 right-4 z-10 bg-[#eeb3b3]/30 backdrop-blur-xl border border-white/20 rounded-lg p-4">
                  <h4 className="text-[14px] font-light text-[#111] mb-1">{t('vr.title', 'VR seansları')}</h4>
                  <p className="text-[9px] text-[#222] font-light line-clamp-2">{t('vr.description', 'Özünü rahat hiss etdiyin virtual mühiti seç və psixoloqla seansını həmin məkanda keçir.')}</p>
                </div>
              </div>

            </div>

          </div>
        )}
      </div>

      {/* Session Details & Checkout Modal */}
      {psych && pendingBooking && (
        <SessionPaymentModal
          isOpen={showPaymentModal}
          onClose={handleCancelPaymentModal}
          onCheckout={handleProceedToCheckout}
          psychologist={{
            id: psych.id,
            name: psych.name,
            title: psych.title,
            image: psych.image,
          }}
          patientName={patientName}
          patientAge={userAge}
          appointmentDate={pendingBooking.appointmentDate}
          appointmentTime={pendingBooking.appointmentTime}
          mode={pendingBooking.mode}
          amount={Number(effectivePrice)}
          currency={effectiveCurrency}
          isProcessing={isProcessingPayment}
          error={paymentError}
        />
      )}

      {/* Footer — full width */}
      <Footer />
    </div>
  );
};
