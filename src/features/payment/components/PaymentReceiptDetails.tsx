import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components';
import {
  formatSessionDate,
  formatSessionTime,
  resolveSessionLang,
} from '@/utils/sessionDate';
import type { PaymentDetails } from '../types/payment';

interface PaymentReceiptDetailsProps {
  details: PaymentDetails;
  isLoading?: boolean;
}

export const PaymentReceiptDetails: React.FC<PaymentReceiptDetailsProps> = ({
  details,
  isLoading = false,
}) => {
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);
  const session = details.session;

  const copyableReference =
    details.orderId ||
    (session?.appointmentId !== undefined ? `#${session.appointmentId}` : undefined);

  const handleCopyReference = () => {
    if (!copyableReference || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(copyableReference)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  const getModeLabel = (mode?: string) => {
    switch (mode) {
      case 'VR':
        return t('webapp.sessions.vrSession', 'VR Seans');
      case 'APP':
        return t('webapp.sessions.appSession', 'Tətbiq Seansı');
      case 'VIDEO_CALL':
      default:
        return t('webapp.sessions.videoSession', 'Onlayn Video Seans');
    }
  };

  const getStatusBadge = () => {
    switch (details.status) {
      case 'success':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {t('payment.statusApproved', 'Təsdiqləndi')}
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-300">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            {t('payment.statusDeclined', 'İmtina edildi')}
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            {t('payment.statusPending', 'Gözləmədə')}
          </span>
        );
    }
  };

  if (isLoading && !details.hasData) {
    return (
      <div className="w-full bg-white/[0.04] border border-white/10 rounded-2xl p-5 sm:p-6 text-left flex flex-col gap-3.5 shadow-inner backdrop-blur-md animate-pulse">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="h-3.5 w-32 rounded bg-white/15" />
          <div className="h-6 w-24 rounded-full bg-white/10" />
        </div>
        <div className="h-14 w-full rounded-xl bg-white/10" />
        <div className="h-4 w-3/4 rounded bg-white/10" />
        <div className="h-4 w-2/3 rounded bg-white/10" />
      </div>
    );
  }

  if (!details.hasData) {
    return (
      <div className="w-full bg-white/[0.04] border border-white/10 rounded-2xl p-5 sm:p-6 text-left flex flex-col gap-3 shadow-inner backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-xs uppercase tracking-wider font-semibold text-white/50">
            {t('payment.receiptDetailsTitle', 'Ödəniş Məlumatları')}
          </span>
          {getStatusBadge()}
        </div>
        <p className="text-xs sm:text-sm text-white/65 font-light leading-relaxed">
          {t(
            'payment.noReceiptDetails',
            'Bu əməliyyat üçün sessiya təfərrüatları tapılmadı. Mövcud rezervasiyalarınızı "Seanslarım" bölməsindən yoxlaya bilərsiniz.'
          )}
        </p>
      </div>
    );
  }

  const formattedSessionDate = session?.appointmentDate
    ? formatSessionDate(session.appointmentDate, sessionLang, { style: 'full' })
    : undefined;
  const formattedSessionTime = session?.appointmentTime
    ? formatSessionTime(session.appointmentTime, session.appointmentDate)
    : undefined;

  return (
    <div className="w-full bg-white/[0.04] border border-white/10 rounded-2xl p-5 sm:p-6 text-left flex flex-col gap-4 shadow-inner backdrop-blur-md">
      {/* Header title of breakdown */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <span className="text-xs uppercase tracking-wider font-semibold text-white/50">
          {session
            ? t('payment.sessionDetailsTitle', 'Seans və Ödəniş Məlumatları')
            : t('payment.receiptDetailsTitle', 'Ödəniş Məlumatları')}
        </span>
        {getStatusBadge()}
      </div>

      {/* Structured Session Summary */}
      {session && (session.doctorName || formattedSessionDate || formattedSessionTime || session.mode) && (
        <div className="flex flex-col gap-3 pb-3.5 border-b border-white/10">
          {session.doctorName && (
            <div className="flex items-center gap-3.5">
              {session.doctorImage ? (
                <img
                  src={session.doctorImage}
                  alt={session.doctorName}
                  className="w-12 h-12 rounded-full object-cover border border-white/20 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-200 font-semibold text-base shrink-0">
                  {session.doctorName.charAt(0)}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] uppercase tracking-wider text-purple-300/90 font-semibold">
                  {t('payment.specialist', 'Mütəxəssis')}
                </span>
                <span className="text-sm sm:text-base font-semibold text-white truncate">
                  {session.doctorName}
                </span>
                {session.doctorTitle && (
                  <span className="text-xs text-white/60 truncate">{session.doctorTitle}</span>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            {formattedSessionDate && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
                <AppIcon icon="lucide:calendar" size={15} className="text-purple-300 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-white/50">
                    {t('payment.sessionDate', 'Seans tarixi')}
                  </span>
                  <span className="text-white/90 font-medium truncate">{formattedSessionDate}</span>
                </div>
              </div>
            )}

            {formattedSessionTime && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
                <AppIcon icon="lucide:clock" size={15} className="text-cyan-300 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-white/50">
                    {t('payment.sessionTime', 'Seans saatı')}
                  </span>
                  <span className="text-white/90 font-medium">
                    {formattedSessionTime}
                    {session.durationMinutes
                      ? ` (${session.durationMinutes} ${t('payment.minutes', 'dəq')})`
                      : ''}
                  </span>
                </div>
              </div>
            )}

            {session.mode && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
                <AppIcon
                  icon={session.mode === 'VR' ? 'lucide:glasses' : 'lucide:video'}
                  size={15}
                  className="text-purple-300 shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-white/50">
                    {t('payment.sessionFormat', 'Format')}
                  </span>
                  <span className="text-white/90 font-medium truncate">
                    {getModeLabel(session.mode)}
                    {session.sessionsType === 'COUPLE'
                      ? ` • ${t('webapp.calendar.coupleSession', 'Cütlük')}`
                      : session.sessionsType === 'INDIVIDUAL'
                        ? ` • ${t('webapp.calendar.singleSession', 'Təkli')}`
                        : ''}
                  </span>
                </div>
              </div>
            )}

            {session.patientName && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
                <AppIcon icon="lucide:user" size={15} className="text-cyan-300 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-white/50">
                    {t('payment.patient', 'Pasient')}
                  </span>
                  <span className="text-white/90 font-medium truncate">{session.patientName}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Transaction Metadata Rows */}
      <div className="flex flex-col gap-2.5">
        {/* Order ID or Reservation # */}
        {copyableReference && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">
              {details.orderId
                ? t('payment.orderId', 'Sifariş ID')
                : t('payment.appointmentNumber', 'Rezervasiya №')}
              :
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-medium text-white tracking-wide truncate">
                {copyableReference}
              </span>
              <button
                type="button"
                onClick={handleCopyReference}
                title={copied ? t('payment.copied', 'Kopyalandı!') : t('payment.copyId', 'Kopyala')}
                className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <AppIcon
                  icon={copied ? 'lucide:check' : 'lucide:copy'}
                  size={14}
                  className={copied ? 'text-emerald-400' : ''}
                />
              </button>
            </div>
          </div>
        )}

        {/* Reservation # separately if both Order ID and Appointment ID exist */}
        {details.orderId && session?.appointmentId !== undefined && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">
              {t('payment.appointmentNumber', 'Rezervasiya №')}:
            </span>
            <span className="font-mono text-white/85 font-medium">#{session.appointmentId}</span>
          </div>
        )}

        {/* Amount */}
        {details.amount && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">{t('payment.amount', 'Məbləğ')}:</span>
            <span className="text-[17px] font-bold text-white tracking-tight">
              {details.amount}{' '}
              {details.currency && (
                <span className="text-cyan-400 font-semibold text-sm">{details.currency}</span>
              )}
            </span>
          </div>
        )}

        {/* Transaction Date */}
        {details.date && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">{t('payment.date', 'Tarix')}:</span>
            <span className="text-white/85 font-medium text-right">{details.date}</span>
          </div>
        )}

        {/* Payment Method */}
        {details.method && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">{t('payment.method', 'Ödəniş növü')}:</span>
            <span className="text-white/85 font-medium flex items-center gap-1.5 text-right">
              <AppIcon icon="lucide:credit-card" size={15} className="text-purple-300 shrink-0" />
              {details.method}
            </span>
          </div>
        )}

        {/* Optional RRN Reference */}
        {details.rrn && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">
              {t('payment.rrn', 'RRN / Əməliyyat №')}:
            </span>
            <span className="font-mono text-xs text-white/70">{details.rrn}</span>
          </div>
        )}

        {/* Optional Service / Item Name (when no structured doctor info is displayed) */}
        {details.item && !session?.doctorName && (
          <div className="flex items-center justify-between text-sm py-0.5 gap-3">
            <span className="text-white/60 font-light">{t('payment.service', 'Xidmət')}:</span>
            <span className="text-white/85 font-medium text-right">{details.item}</span>
          </div>
        )}

        {/* Optional Error Description */}
        {details.errorMessage && (
          <div className="mt-1 pt-3 border-t border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
            <AppIcon icon="lucide:alert-circle" size={15} className="shrink-0 mt-0.5 text-rose-400" />
            <span>{details.errorMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
