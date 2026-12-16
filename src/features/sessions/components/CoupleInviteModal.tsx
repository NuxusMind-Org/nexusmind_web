import React, { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components';
import { PATHS } from '@/routes/paths';
import {
  formatSessionDate,
  formatSessionTime,
  resolveSessionLang,
} from '@/utils/sessionDate';
import {
  copyTextToClipboard,
  type PendingCoupleInvitePopup,
} from '../utils/coupleInviteStorage';

export interface CoupleInviteModalProps {
  isOpen: boolean;
  pendingSession: PendingCoupleInvitePopup | null;
  inviteUrl: string | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
}

export const CoupleInviteModal: React.FC<CoupleInviteModalProps> = ({
  isOpen,
  pendingSession,
  inviteUrl,
  isLoading,
  error,
  onRetry,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const titleId = useId();
  const descId = useId();
  const copyTimerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  // Escape-to-dismiss and body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!isOpen || !pendingSession) return null;

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
  const formattedDate = pendingSession.appointmentDate
    ? formatSessionDate(pendingSession.appointmentDate, sessionLang, { style: 'full' })
    : null;
  const formattedTime = pendingSession.appointmentTime
    ? formatSessionTime(pendingSession.appointmentTime, pendingSession.appointmentDate)
    : null;

  const handleCopy = async () => {
    if (!inviteUrl) return;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    }
  };

  const handleGoToSessions = () => {
    onClose();
    navigate(PATHS.SESSIONS);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-[540px] bg-[#161226]/95 border border-purple-500/30 rounded-3xl p-6 sm:p-8 shadow-[0_25px_65px_rgba(0,0,0,0.75)] flex flex-col gap-6 text-white overflow-hidden">
        {/* Ambient Glow Effects */}
        <div className="absolute -top-24 -right-24 w-56 h-56 bg-purple-600/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-56 h-56 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 relative z-10">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500/25 to-cyan-500/20 border border-purple-400/35 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(168,85,247,0.25)]">
              <AppIcon icon="lucide:users" size={24} className="text-[#00f2ff]" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-1.5 w-fit px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <AppIcon icon="lucide:check-circle-2" size={12} />
                {t('coupleInvite.badge', 'Cütlük Seansı')}
              </span>
              <h2
                id={titleId}
                className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug"
              >
                {t('coupleInvite.modalTitle', 'Partnyorunuz üçün qoşulma linki hazırdır')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
            aria-label={t('common.close', 'Bağla')}
          >
            <AppIcon icon="lucide:x" size={16} />
          </button>
        </div>

        <p id={descId} className="relative z-10 text-xs sm:text-sm text-white/75 leading-relaxed -mt-2">
          {t(
            'coupleInvite.modalSubtitle',
            'Cütlük seansınız uğurla təsdiqləndi. Partnyorunuzun seansa qoşulması üçün aşağıdakı linki kopyalayıb ona göndərin.'
          )}
        </p>

        {/* Session Context Pill */}
        {(pendingSession.doctorName || formattedDate || formattedTime) && (
          <div className="relative z-10 flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 text-xs sm:text-sm">
            {pendingSession.doctorName && (
              <div className="flex items-center gap-2 text-white font-medium">
                <AppIcon icon="lucide:user-check" size={15} className="text-purple-300 shrink-0" />
                <span>{pendingSession.doctorName}</span>
              </div>
            )}
            {formattedDate && (
              <div className="flex items-center gap-1.5 text-white/75">
                <AppIcon icon="lucide:calendar" size={14} className="text-[#c084fc] shrink-0" />
                <span>{formattedDate}</span>
              </div>
            )}
            {formattedTime && (
              <div className="flex items-center gap-1.5 text-white/75">
                <AppIcon icon="lucide:clock" size={14} className="text-[#00f2ff] shrink-0" />
                <span>{formattedTime}</span>
              </div>
            )}
          </div>
        )}

        {/* Invite Link Area */}
        <div className="relative z-10 flex flex-col gap-3 p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/15">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
              <AppIcon icon="lucide:link-2" size={14} className="text-[#00f2ff]" />
              {t('coupleInvite.linkLabel', 'Seans qoşulma linki')}
            </span>
            <span className="sr-only" aria-live="polite">
              {copied ? t('coupleInvite.copiedAnnouncement', 'Link kopyalandı') : ''}
            </span>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-3 py-3 px-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="w-4 h-4 border-2 border-cyan-300/30 border-t-cyan-300 rounded-full animate-spin shrink-0" />
              <span className="text-xs sm:text-sm text-white/75">
                {t('coupleInvite.generating', 'Qoşulma linki hazırlanır...')}
              </span>
            </div>
          ) : error ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs sm:text-sm text-rose-200">
              <div className="flex items-start gap-2">
                <AppIcon icon="lucide:alert-circle" size={16} className="text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onRetry}
                className="px-3.5 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-white font-semibold text-xs whitespace-nowrap transition-colors cursor-pointer self-start sm:self-center"
              >
                {t('coupleInvite.retry', 'Yenidən cəhd et')}
              </button>
            </div>
          ) : inviteUrl ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label={t('coupleInvite.linkLabel', 'Seans qoşulma linki')}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs sm:text-sm font-mono text-cyan-200 focus:outline-none focus:border-[#00f2ff]/60 truncate"
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] shrink-0 ${
                  copied
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                    : 'bg-[#6700FF] hover:bg-[#771aff] text-white border border-purple-400/40 shadow-[0_4px_20px_rgba(103,0,255,0.4)]'
                }`}
              >
                <AppIcon icon={copied ? 'lucide:check' : 'lucide:copy'} size={15} />
                <span>
                  {copied
                    ? t('coupleInvite.copied', 'Kopyalandı!')
                    : t('coupleInvite.copyLink', 'Linki kopyala')}
                </span>
              </button>
            </div>
          ) : null}

          <p className="text-[11px] sm:text-xs text-white/55 flex items-start gap-1.5">
            <AppIcon icon="lucide:info" size={14} className="text-purple-300 shrink-0 mt-0.5" />
            <span>
              {t(
                'coupleInvite.cardReminder',
                'Bu linki istənilən vaxt "Seanslarım" səhifəsindəki seans kartınızdan da kopyalaya bilərsiniz.'
              )}
            </span>
          </p>
        </div>

        {/* Footer Actions */}
        <div className="relative z-10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 w-full">
          <button
            type="button"
            onClick={handleGoToSessions}
            className="w-full sm:w-1/2 h-[46px] sm:h-[48px] rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white/90 hover:text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <AppIcon icon="lucide:calendar-check" size={16} />
            <span>{t('payment.viewSessions', 'Seanslarıma bax')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-1/2 h-[46px] sm:h-[48px] rounded-xl bg-[#4A148F] hover:bg-[#5b1ab0] border border-purple-400/35 text-white text-sm font-semibold shadow-[0_4px_20px_rgba(74,20,143,0.45)] transition-all active:scale-[0.98] flex items-center justify-center cursor-pointer"
          >
            {t('coupleInvite.done', 'Bağla')}
          </button>
        </div>
      </div>
    </div>
  );
};
