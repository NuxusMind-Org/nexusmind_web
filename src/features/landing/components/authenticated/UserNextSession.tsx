import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components';
import { PATHS } from '@/routes/paths';
import presentingNexie from '@/assets/svg/presenting_nexie.webp';
import { psychologists } from '@/features/landing/data/psychologists';
import { SessionCardSkeleton } from '../skeletons';
import { useSessionStore } from '@/store/sessionStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { CoupleInviteLinkBar } from '@/features/sessions/components/CoupleInviteLinkBar';
import {
  isSessionUpcomingOrActive,
  checkIsJoinable,
  isCoupleSession,
  sortSessionsChronologically,
} from '@/utils/sessionFilters';
import {
  formatSessionDate,
  formatSessionTime,
  resolveSessionLang,
} from '@/utils/sessionDate';

export const UserNextSession = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const { sessions, loading, fetchSessions } = useSessionStore();
  const { data: currentUser } = useCurrentUser();

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Periodically refresh current time every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);

  const getModeLabel = (mode?: string) => {
    switch (mode) {
      case 'VIDEO_CALL': return t('webapp.sessions.videoSession', 'Video Seans');
      case 'VR': return t('webapp.sessions.vrSession', 'VR Seans');
      case 'APP': return t('webapp.sessions.appSession', 'Tətbiq Seansı');
      default: return t('webapp.sessions.videoSession', 'Video Seans');
    }
  };

  // Find next upcoming valid confirmed appointment
  const nextSession = useMemo(() => {
    if (!sessions || sessions.length === 0) return null;
    const upcoming = sessions.filter((s) =>
      isSessionUpcomingOrActive(s, currentTime, { excludePendingPayment: true })
    );
    const sorted = sortSessionsChronologically(upcoming);
    return sorted[0] || null;
  }, [sessions, currentTime]);

  const isJoinable = useMemo(() => {
    if (!nextSession) return false;
    return checkIsJoinable(nextSession, currentTime);
  }, [nextSession, currentTime]);

  const doctorInfo = useMemo(() => {
    if (!nextSession) return null;
    const fallbackPsych = psychologists[0];
    const docName = nextSession.doctorName || fallbackPsych.name;
    const matchedPsych = psychologists.find(p => p.name.toLowerCase() === docName.toLowerCase()) || fallbackPsych;
    return {
      name: docName,
      speciality: matchedPsych.specialty,
      image: matchedPsych.image,
    };
  }, [nextSession]);

  if (loading) {
    return <SessionCardSkeleton tone="dark" />;
  }

  // Active / Upcoming appointment state
  if (nextSession && doctorInfo) {
    const isCouple = isCoupleSession(nextSession);

    return (
      <div className="w-full bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-5 sm:p-7 shadow-[0_16px_40px_rgba(0,0,0,0.25)] flex flex-col gap-4 text-white text-left transition-all duration-300 hover:border-white/25">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 w-full">
          {/* Left: Session tag & Doctor info */}
          <div className="flex items-center gap-4 sm:gap-6 w-full md:w-auto">
            <div className="relative shrink-0">
              <img
                src={doctorInfo.image}
                alt={doctorInfo.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white/20 shadow-md"
              />
              {isJoinable && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#1e1b4b] animate-pulse" />
              )}
            </div>

            <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-[#00f2ff]/20 text-[#00f2ff] border border-[#00f2ff]/30">
                  {getModeLabel(nextSession.mode)}
                </span>
                {isCouple && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-purple-500/20 text-purple-200 border border-purple-400/35 flex items-center gap-1">
                    <AppIcon icon="lucide:users" size={11} />
                    {t('coupleInvite.badge', 'Cütlük Seansı')}
                  </span>
                )}
                <span className="text-xs text-white/60">
                  {t('webapp.dashboard.nextSession', 'Növbəti Seans')}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                {doctorInfo.name}
              </h3>
              <p className="text-xs sm:text-sm text-white/60">
                {doctorInfo.speciality}
              </p>
            </div>
          </div>

          {/* Center / Right: Time details & Action Button */}
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full md:w-auto justify-end">
            <div className="flex items-center gap-4 bg-white/5 border border-white/10 px-4 py-2.5 rounded-2xl">
              <div className="flex items-center gap-2 text-white/80 text-xs sm:text-sm">
                <AppIcon icon="lucide:calendar" size={16} className="text-[#c084fc]" />
                <span>{formatSessionDate(nextSession.appointmentDate, sessionLang)}</span>
              </div>
              <div className="h-4 w-[1px] bg-white/15" />
              <div className="flex items-center gap-2 text-white/80 text-xs sm:text-sm">
                <AppIcon icon="lucide:clock" size={16} className="text-[#00f2ff]" />
                <span>{formatSessionTime(nextSession.appointmentTime, nextSession.appointmentDate)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {isJoinable ? (
                <button
                  onClick={() => navigate(`/sessions/${nextSession.id}/verify-face`)}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-90 text-slate-950 font-semibold text-sm shadow-[0_0_25px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <AppIcon icon="lucide:video" size={16} />
                  <span>{t('webapp.sessions.joinCall', 'Seansa Qoşul')}</span>
                </button>
              ) : (
                <button
                  onClick={() => navigate(PATHS.SESSIONS)}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{t('webapp.sessions.viewSessions', 'Bütün Seanslarım')}</span>
                  <AppIcon icon="lucide:arrow-right" size={15} />
                </button>
              )}
            </div>
          </div>
        </div>

        {isCouple && typeof nextSession.id === 'number' && (
          <CoupleInviteLinkBar
            appointmentId={nextSession.id}
            patientId={currentUser?.id}
          />
        )}
      </div>
    );
  }

  // Empty state: No upcoming appointment
  return (
    <div className="w-full bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 sm:p-8 shadow-[0_16px_40px_rgba(0,0,0,0.2)] flex flex-col sm:flex-row items-center justify-between gap-6 text-white text-left">
      <div className="flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 p-2">
          <img src={presentingNexie} alt="Nexie" className="w-full h-full object-contain" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-white">
            {t('webapp.dashboard.noUpcomingSession', 'Yaxın vaxtda təyin edilmiş seansınız yoxdur')}
          </h3>
          <p className="text-xs sm:text-sm text-white/60 mt-0.5">
            {t('webapp.dashboard.scheduleTip', 'Mütəxəssislərimizdən biri ilə görüş təyin edərək seansınızı planlaşdırın.')}
          </p>
        </div>
      </div>

      <button
        onClick={() => {
          const expertsEl = document.getElementById('experts');
          if (expertsEl) {
            expertsEl.scrollIntoView({ behavior: 'smooth' });
          } else {
            navigate(PATHS.EXPERTS);
          }
        }}
        className="group relative w-full sm:w-auto px-6 py-3 rounded-xl bg-[#4A148F] hover:bg-[#5b1ab0] text-white font-semibold text-sm shadow-[0_4px_20px_rgba(74,20,143,0.45)] transition-all duration-300 ease-out active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-2 overflow-hidden"
      >
        {/* Animated Border */}
        <div
          className="absolute inset-0 rounded-xl pointer-events-none overflow-hidden"
          style={{
            padding: '2px',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        >
          <div
            className="absolute left-1/2 top-1/2 w-[200%] aspect-square -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:rotate-90"
            style={{
              background:
                'conic-gradient(from 315deg, #6700FF 0%, rgba(255, 255, 255, 0.04) 25%, #FFFFFF 50%, rgba(255, 255, 255, 0.07) 75%, #6700FF 100%)',
            }}
          />
        </div>

        <span className="relative z-10 flex items-center gap-2">
          <AppIcon icon="lucide:sparkles" size={16} />
          <span>{t('landing.bookSessionNow', 'Yeni Seans Təyin Et')}</span>
        </span>
      </button>
    </div>
  );
};
