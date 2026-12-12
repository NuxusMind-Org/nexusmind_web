import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LiveKitRoom } from '@livekit/components-react';
import { AxiosError } from 'axios';
import { appointmentsApi } from '@/api/appointments.api';
import { doctorsApi } from '@/api/doctors.api';
import { getJwtPayload, getUserId } from '@/api/tokenManager';
import type {
  AppointmentMode,
  DoctorPriceResponse,
  JoinTokenResponse,
  SessionType,
} from '@/api/types';
import { PATHS } from '@/routes/paths';
import { AppIcon } from '@/components';
import { useSessionStore } from '@/store/sessionStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { getPendingPaymentCheckout } from '@/features/payment';
import type { CheckoutPsychologistInfo } from '@/features/experts/hooks/useSessionBookingCheckout';
import { mapDoctorToPsychologist, resolveDoctorPrice } from '@/utils/mappers';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import { normalizeLang } from '@/utils/multilingual';
import { NexusCallLayout } from '../components/NexusCallLayout';
import { SessionCallSkeleton } from '../components/SessionCallSkeleton';
import { PostCallRebookModal } from '../components/PostCallRebookModal';

type CallPhase = 'active' | 'ended';

interface ResolvedCallContext {
  psychologist: CheckoutPsychologistInfo;
  prices: DoctorPriceResponse[];
  defaultMode: AppointmentMode;
}

export const SessionCallPage = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: currentUser } = useCurrentUser();

  const appointmentId = id ? Number(id) : NaN;
  const rawUserId = currentUser?.id ?? getUserId();
  const currentUserId =
    typeof rawUserId === 'number' && Number.isFinite(rawUserId) ? rawUserId : undefined;
  const userAge = currentUser?.age ? Number(currentUser.age) : undefined;
  const patientName =
    [currentUser?.name, currentUser?.surname].filter(Boolean).join(' ') ||
    currentUser?.email ||
    t('payment.patient', 'Pasient');
  const isDoctorRole = getJwtPayload()?.role === 'DOCTOR';

  // If the patient returns here via browser Back from e-point without paying,
  // stay in the post-call rebook phase instead of re-joining the ended call.
  const [callPhase, setCallPhase] = useState<CallPhase>(() => {
    if (isDoctorRole) return 'active';
    const pendingCheckout = getPendingPaymentCheckout({ patientId: currentUserId });
    if (
      pendingCheckout &&
      pendingCheckout.outcome === 'pending' &&
      pendingCheckout.redirectedToGatewayAt
    ) {
      return 'ended';
    }
    return 'active';
  });

  const [tokenInfo, setTokenInfo] = useState<JoinTokenResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(() => callPhase === 'active');
  const [retryTick, setRetryTick] = useState<number>(0);

  const [callContext, setCallContext] = useState<ResolvedCallContext | null>(null);
  const [isContextResolved, setIsContextResolved] = useState<boolean>(false);
  const userClickedEndRef = useRef<boolean>(false);
  const hasConnectedRef = useRef<boolean>(false);

  const handleBackToSessions = useCallback(() => {
    navigate(PATHS.SESSIONS);
  }, [navigate]);

  // Fetch LiveKit join token only while in active call phase
  useEffect(() => {
    if (callPhase !== 'active' || !id || !Number.isFinite(appointmentId)) return;
    let isCancelled = false;

    const loadToken = async () => {
      try {
        const data = await appointmentsApi.getJoinToken(appointmentId);
        if (!isCancelled) {
          setTokenInfo(data);
          setError(null);
        }
      } catch (err: unknown) {
        if (isCancelled) return;
        if (err instanceof AxiosError && err.response?.status === 403) {
          setError(
            t('webapp.sessionCall.noPermission', 'Bu seansa qoşulmaq üçün icazəniz yoxdur.')
          );
        } else {
          setError(
            t('webapp.sessionCall.connectionError', 'Əlaqə xətası baş verdi. Yenidən cəhd edin.')
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    void loadToken();

    return () => {
      isCancelled = true;
    };
  }, [appointmentId, callPhase, id, retryTick, t]);

  // Silently resolve psychologist profile & dynamic pricing in the background
  useEffect(() => {
    if (isDoctorRole || !Number.isFinite(appointmentId)) {
      return;
    }

    let isCancelled = false;
    const currentLang = normalizeLang(i18n.resolvedLanguage || i18n.language);

    const resolveDoctorContext = async () => {
      try {
        let sessions = useSessionStore.getState().sessions;
        let matched = sessions.find((s) => s.id === appointmentId);

        if (!matched) {
          sessions = await appointmentsApi.getMyAppointments();
          if (isCancelled) return;
          useSessionStore.setState({ sessions, loading: false, error: null });
          matched = sessions.find((s) => s.id === appointmentId);
        }

        const pendingCheckout = getPendingPaymentCheckout({ patientId: currentUserId });
        const doctorId = matched?.doctorId ?? pendingCheckout?.doctorId;
        const fallbackName =
          matched?.doctorName ||
          pendingCheckout?.doctorName ||
          t('psychologist.specialist', 'Mütəxəssis');
        const fallbackImage =
          resolveMediaUrl(matched?.doctorProfileImageUrl) || pendingCheckout?.doctorImage;
        const defaultMode: AppointmentMode =
          matched?.mode === 'VR' ? 'VR' : 'VIDEO_CALL';

        if (typeof doctorId !== 'number' || !Number.isFinite(doctorId)) {
          if (!isCancelled) {
            setCallContext(null);
            setIsContextResolved(true);
          }
          return;
        }

        const [doctorResult, pricesResult] = await Promise.allSettled([
          doctorsApi.getById(doctorId),
          (async () => {
            let prices = await doctorsApi.getPrices(doctorId, userAge);
            if ((!prices || prices.length === 0) && userAge !== undefined) {
              prices = await doctorsApi.getPrices(doctorId);
            }
            return prices || [];
          })(),
        ]);

        if (isCancelled) return;

        let psychologist: CheckoutPsychologistInfo = {
          id: doctorId,
          name: fallbackName,
          title: pendingCheckout?.doctorTitle,
          image: fallbackImage,
        };

        if (doctorResult.status === 'fulfilled' && doctorResult.value) {
          const mapped = mapDoctorToPsychologist(doctorResult.value, currentLang);
          psychologist = {
            id: doctorId,
            name: mapped.name || fallbackName,
            title: mapped.title,
            image: mapped.image || fallbackImage,
          };
        }

        const prices = pricesResult.status === 'fulfilled' ? pricesResult.value : [];

        setCallContext({
          psychologist,
          prices,
          defaultMode,
        });
      } catch (err) {
        console.warn('Could not resolve post-call psychologist context:', err);
        if (!isCancelled) {
          setCallContext(null);
        }
      } finally {
        if (!isCancelled) {
          setIsContextResolved(true);
        }
      }
    };

    void resolveDoctorContext();

    return () => {
      isCancelled = true;
    };
  }, [appointmentId, currentUserId, i18n.language, i18n.resolvedLanguage, isDoctorRole, t, userAge]);

  // If call ended and doctor info could not be resolved, fall back cleanly to Sessions page
  useEffect(() => {
    if (callPhase === 'ended' && isContextResolved && !callContext) {
      navigate(PATHS.SESSIONS);
    }
  }, [callContext, callPhase, isContextResolved, navigate]);

  const activePriceObj = useMemo(() => {
    if (!callContext) return null;
    return resolveDoctorPrice(callContext.prices, userAge);
  }, [callContext, userAge]);

  const effectivePrice = activePriceObj?.amount ?? 50;
  const effectiveCurrency = activePriceObj?.currency ?? 'AZN';
  const effectiveDurationMinutes =
    activePriceObj?.durationMin ?? activePriceObj?.durationMax ?? 45;
  const effectiveSessionsType: SessionType =
    activePriceObj?.sessionType?.toUpperCase() === 'COUPLE' ? 'COUPLE' : 'INDIVIDUAL';

  const handleRetryToken = () => {
    setLoading(true);
    setError(null);
    setRetryTick((prev) => prev + 1);
  };

  const handleEndCallIntent = useCallback(() => {
    userClickedEndRef.current = true;
  }, []);

  const handleDisconnected = useCallback(() => {
    const didParticipateOrEnd = userClickedEndRef.current || hasConnectedRef.current;
    if (isDoctorRole || !didParticipateOrEnd) {
      navigate(PATHS.SESSIONS);
      return;
    }

    if (callContext || !isContextResolved) {
      setCallPhase('ended');
    } else {
      navigate(PATHS.SESSIONS);
    }
  }, [callContext, isContextResolved, isDoctorRole, navigate]);

  // ── Post-Call Rebooking Modal Screen ──
  if (callPhase === 'ended') {
    if (!callContext) {
      return (
        <div className="w-full h-screen flex items-center justify-center bg-[#090a0f] text-white/70 font-sans">
          <div className="w-8 h-8 border-2 border-purple-400/30 border-t-purple-400 rounded-full animate-spin" />
        </div>
      );
    }

    return (
      <div className="w-full h-screen bg-[#090a0f]">
        <PostCallRebookModal
          psychologist={callContext.psychologist}
          patientName={patientName}
          patientId={currentUserId}
          patientAge={userAge}
          doctorPrices={callContext.prices}
          effectivePrice={effectivePrice}
          effectiveCurrency={effectiveCurrency}
          effectiveDurationMinutes={effectiveDurationMinutes}
          effectiveSessionsType={effectiveSessionsType}
          defaultMode={callContext.defaultMode}
          onDismiss={handleBackToSessions}
        />
      </div>
    );
  }

  // ── Loading Screen ──
  if (loading) {
    return <SessionCallSkeleton />;
  }

  // ── Error Screen ──
  if (error || !tokenInfo) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center bg-[#090a0f] px-4 font-sans animate-fade-in">
        <div className="relative w-full max-w-sm">
          <div className="absolute -inset-4 bg-red-500/10 rounded-3xl blur-2xl pointer-events-none" />

          <div className="relative bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 flex flex-col items-center text-center shadow-2xl">
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-red-500/20 rounded-full blur-lg" />
              <div className="relative w-16 h-16 bg-red-500/15 border border-red-500/30 rounded-full flex items-center justify-center">
                <AppIcon icon="lucide:alert-circle" className="w-8 h-8 text-red-400" />
              </div>
            </div>

            <h3 className="text-white text-xl sm:text-2xl font-bold mb-3">
              {t('webapp.sessionCall.errorTitle', 'Bağlantı xətası')}
            </h3>
            <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-8">
              {error}
            </p>

            <div className="flex flex-col w-full gap-3">
              <button
                onClick={handleRetryToken}
                className="w-full flex items-center justify-center gap-2.5 bg-[#4B2E83] hover:bg-[#5C3A9B] active:bg-[#3C2475] text-white py-3.5 rounded-2xl font-semibold transition-all duration-200 cursor-pointer border-0 shadow-lg shadow-[#4B2E83]/30"
              >
                <AppIcon icon="lucide:refresh-cw" className="w-4 h-4" />
                {t('webapp.sessionCall.retry', 'Yenidən cəhd et')}
              </button>
              <button
                onClick={handleBackToSessions}
                className="w-full flex items-center justify-center gap-2.5 bg-white/8 hover:bg-white/12 text-white/80 hover:text-white py-3.5 rounded-2xl font-semibold border border-white/10 transition-all duration-200 cursor-pointer"
              >
                <AppIcon icon="lucide:arrow-left" className="w-4 h-4" />
                {t('webapp.sessionCall.back', 'Geri')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Active Call Screen ──
  return (
    <div className="w-full h-screen bg-[#0D0618]">
      <LiveKitRoom
        video={true}
        audio={true}
        token={tokenInfo.token}
        serverUrl={tokenInfo.serverUrl}
        connect={true}
        onConnected={() => {
          hasConnectedRef.current = true;
        }}
        onDisconnected={handleDisconnected}
      >
        <NexusCallLayout
          roomName={tokenInfo.roomName}
          onEndCall={handleEndCallIntent}
        />
      </LiveKitRoom>
    </div>
  );
};
