import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AppIcon, SEO, Skeleton, SkeletonGroup, SmartImage } from '@/components';
import defaultAvatar from '@/assets/avatar1.webp';
import vrConsultation from '@/assets/vr_consultation.webp';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { psychologists } from '../data/psychologists';
import { PATHS } from '@/routes/paths';
import { doctorsApi } from '@/api/doctors.api';
import { getUserId } from '@/api/tokenManager';
import { mapDoctorToPsychologist, resolveDoctorPrice } from '@/utils/mappers';
import { resolveSessionLang } from '@/utils/sessionDate';
import { formatNearestSlotSummary } from '@/utils/slotAvailability';
import { buildExpertPath, parseIdFromSlug } from '@/utils/slug';
import { useActiveLocale } from '@/hooks/useLocale';
import { stripLocalePrefix } from '@/utils/localePath';
import type { Psychologist } from '../types/psychologist.types';
import { CalendarWidget } from '@/features/experts/components/CalendarWidget';
import { PsychologistSkeleton } from '@/features/experts/components/PsychologistSkeleton';
import { SessionPaymentModal } from '@/features/experts/components/SessionPaymentModal';
import { useNearestAvailableSlot } from '@/features/experts/hooks/useNearestAvailableSlot';
import { useSessionBookingCheckout } from '@/features/experts/hooks/useSessionBookingCheckout';
import { useAuthStore } from '@/store/authStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import type { DoctorPriceResponse, SessionType } from '@/api/types';

export const PsychologistPage = () => {
  const { t, i18n } = useTranslation();
  const { slug: slugParam, id: idParam } = useParams<{ slug?: string; id?: string }>();
  const rawParam = slugParam || idParam;
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { data: currentUser } = useCurrentUser();
  const currentLang = useActiveLocale();

  const rawUserId = currentUser?.id ?? getUserId();
  const currentUserId =
    typeof rawUserId === 'number' && Number.isFinite(rawUserId) ? rawUserId : undefined;

  const userAge = currentUser?.age ? Number(currentUser.age) : undefined;
  const patientName =
    [currentUser?.name, currentUser?.surname].filter(Boolean).join(' ') ||
    currentUser?.email ||
    t('payment.patient', 'Pasient');

  const psychologistId = parseIdFromSlug(rawParam) ?? 1;

  const [showCalendar, setShowCalendar] = useState<boolean>(() => {
    return Boolean((location.state as { autoOpenBooking?: boolean } | null)?.autoOpenBooking);
  });

  useEffect(() => {
    setShowCalendar(Boolean((location.state as { autoOpenBooking?: boolean } | null)?.autoOpenBooking));
  }, [location.state, psychologistId]);

  // Fetch Doctor profile via React Query (hydrates seamlessly from SSR prefetch)
  const { data: doctorDto, isLoading } = useQuery({
    queryKey: ['doctor', 'detail', psychologistId],
    queryFn: async () => {
      try {
        return await doctorsApi.getById(psychologistId);
      } catch {
        return null;
      }
    },
    enabled: Number.isFinite(psychologistId) && psychologistId > 0,
  });

  const psych: Psychologist | null = useMemo(() => {
    if (doctorDto) {
      return mapDoctorToPsychologist(doctorDto, currentLang);
    }
    if (!isLoading) {
      return psychologists.find((p) => p.id === psychologistId) || psychologists[0];
    }
    return null;
  }, [doctorDto, currentLang, isLoading, psychologistId]);

  const canonicalExpertPath = psych ? buildExpertPath(psych, currentLang) : undefined;

  const expertAlternates = useMemo(() => {
    if (!psych) return undefined;
    if (doctorDto) {
      return {
        az: buildExpertPath(mapDoctorToPsychologist(doctorDto, 'az'), 'az'),
        en: buildExpertPath(mapDoctorToPsychologist(doctorDto, 'en'), 'en'),
        ru: buildExpertPath(mapDoctorToPsychologist(doctorDto, 'ru'), 'ru'),
      };
    }
    return {
      az: buildExpertPath(psych, 'az'),
      en: buildExpertPath(psych, 'en'),
      ru: buildExpertPath(psych, 'ru'),
    };
  }, [psych, doctorDto]);

  useEffect(() => {
    const unprefixed = stripLocalePrefix(location.pathname);
    if (
      canonicalExpertPath &&
      location.pathname !== canonicalExpertPath &&
      (unprefixed.startsWith('/experts/') || unprefixed.startsWith('/psychologist/'))
    ) {
      navigate(canonicalExpertPath, { replace: true, state: location.state });
    }
  }, [canonicalExpertPath, location.pathname, location.state, navigate]);

  // Fetch Doctor dynamic prices based on user's registration age and doctor ID
  const { data: fetchedPrices } = useQuery<DoctorPriceResponse[]>({
    queryKey: ['doctor', 'prices', psychologistId, userAge ?? null],
    queryFn: async () => {
      try {
        let prices = await doctorsApi.getPrices(psychologistId, userAge);
        if ((!prices || prices.length === 0) && userAge !== undefined) {
          prices = await doctorsApi.getPrices(psychologistId);
        }
        return prices && prices.length > 0 ? prices : [];
      } catch (err) {
        console.warn('Could not fetch doctor prices:', err);
        return [];
      }
    },
    enabled: Number.isFinite(psychologistId) && psychologistId > 0,
  });

  const [selectedSessionType, setSelectedSessionType] = useState<SessionType>('INDIVIDUAL');

  const doctorPrices = useMemo(() => fetchedPrices ?? [], [fetchedPrices]);

  // Resolve price & duration for a given session type (Option B fallback: use default/single price if no COUPLE row exists)
  const resolvePricingForSessionType = useCallback(
    (sessionType: SessionType) => {
      const matched = resolveDoctorPrice(doctorPrices, userAge, sessionType);
      const isExplicitCouplePrice = matched?.sessionType?.toUpperCase() === 'COUPLE';
      const durationMinutes =
        sessionType === 'COUPLE'
          ? isExplicitCouplePrice
            ? (matched?.durationMin ?? matched?.durationMax ?? 90)
            : 90
          : (matched?.durationMin ?? matched?.durationMax ?? 45);

      return {
        price: Number(matched?.amount ?? psych?.price ?? 50),
        currency: matched?.currency ?? 'AZN',
        durationMinutes,
      };
    },
    [doctorPrices, psych?.price, userAge]
  );

  const activePricing = useMemo(
    () => resolvePricingForSessionType(selectedSessionType),
    [resolvePricingForSessionType, selectedSessionType]
  );

  const effectivePrice = activePricing.price;
  const effectiveCurrency = activePricing.currency;
  const effectiveDurationMinutes = activePricing.durationMinutes;
  const effectiveSessionsType: SessionType = selectedSessionType;

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);

  const checkoutPsychologist = useMemo(
    () =>
      psych
        ? {
            id: psych.id,
            name: psych.name,
            title: psych.title,
            image: psych.image,
          }
        : {
            id: psychologistId,
            name: '',
          },
    [psych, psychologistId]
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
    psychologist: checkoutPsychologist,
    patientName,
    patientId: currentUserId,
    isAuthenticated,
    effectivePrice: Number(effectivePrice),
    effectiveCurrency,
    effectiveDurationMinutes,
    effectiveSessionsType,
    resolvePricing: resolvePricingForSessionType,
    reconcileEnabled: true,
  });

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

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={
          psych
            ? `${psych.name} — ${psych.specialty || psych.title} | NexusMind`
            : `${t('psychologist.about', 'Psixoloq haqqında')} | NexusMind`
        }
        metaDescription={
          psych?.description ||
          t('seo.experts.description', 'Psixoloji rifahınız üçün təsdiqlənmiş, təcrübəli psixoloq və terapevtlərimizlə tanış olun.')
        }
        canonicalPath={canonicalExpertPath}
        alternates={expertAlternates}
        contentType="profile"
        image={psych?.image}
        schemaMarkup={
          psych
            ? {
                '@context': 'https://schema.org',
                '@type': 'Person',
                name: psych.name,
                jobTitle: psych.specialty || psych.title,
                description: psych.description,
                image: psych.image,
                url: canonicalExpertPath ? `https://www.nexusmind.az${canonicalExpertPath}` : undefined,
                worksFor: {
                  '@type': 'Organization',
                  name: 'NexusMind',
                  url: `https://www.nexusmind.az/${currentLang}`,
                },
              }
            : undefined
        }
      />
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
              {psych.therapyMethods && psych.therapyMethods.length > 0 && (
                <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 sm:p-8 border border-white/10 shadow-xl">
                  <h3 className="text-white text-[18px] font-light mb-6">
                    {t('psychologist.methods', 'Terapiya metodları')}
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    {psych.therapyMethods.map((method, idx) => (
                      <span
                        key={`${method}-${idx}`}
                        className="px-4 py-2 rounded-lg bg-white/10 border border-white/10 text-white/90 text-[14px] leading-snug break-words"
                      >
                        {method}
                      </span>
                    ))}
                  </div>
                </div>
              )}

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
                    onClick={clearAbandonedNotice}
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
                      defaultSessionType={selectedSessionType}
                      onSessionTypeChange={setSelectedSessionType}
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
          sessionType={pendingBooking.sessionType}
          durationMinutes={pendingBooking.durationMinutes}
          amount={Number(pendingBooking.amount)}
          currency={pendingBooking.currency}
          isProcessing={isProcessingPayment}
          error={paymentError}
        />
      )}

      {/* Footer — full width */}
      <Footer />
    </div>
  );
};
