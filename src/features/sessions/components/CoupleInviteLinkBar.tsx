import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callInvitesApi } from '@/api/call-invites.api';
import { AppIcon } from '@/components';
import {
  copyTextToClipboard,
  extractCallInviteData,
  getCoupleInvite,
  saveCoupleInvite,
} from '../utils/coupleInviteStorage';

export interface CoupleInviteLinkBarProps {
  appointmentId: number;
  patientId?: number;
}

export const CoupleInviteLinkBar: React.FC<CoupleInviteLinkBarProps> = ({
  appointmentId,
  patientId,
}) => {
  const { t } = useTranslation();
  const [inviteUrl, setInviteUrl] = useState<string | null>(
    () => getCoupleInvite(appointmentId, patientId)?.inviteUrl ?? null
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const triggerCopiedState = () => {
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2200);
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      triggerCopiedState();
    }
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setError(null);

    try {
      const response = await callInvitesApi.generateInvite(appointmentId);
      const extracted = extractCallInviteData(response);
      if (!extracted) {
        throw new Error('Empty invite response');
      }

      saveCoupleInvite({
        appointmentId,
        patientId,
        inviteUrl: extracted.inviteUrl,
        inviteToken: extracted.inviteToken,
        expiresAt: extracted.expiresAt,
      });

      setInviteUrl(extracted.inviteUrl);
    } catch (err) {
      console.error('Failed to fetch couple session invite link:', err);
      setError(
        t(
          'coupleInvite.generateFailed',
          'Qoşulma linkini yaratmaq mümkün olmadı. Zəhmət olmasa yenidən cəhd edin.'
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full pt-4 border-t border-white/10 flex flex-col gap-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-purple-500/[0.08] border border-purple-400/25">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl bg-[#00f2ff]/15 border border-[#00f2ff]/30 flex items-center justify-center shrink-0">
            <AppIcon icon="lucide:link-2" size={15} className="text-[#00f2ff]" />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/80">
              {t('coupleInvite.cardLabel', 'Partnyor qoşulma linki')}
            </span>
            {inviteUrl ? (
              <span
                title={inviteUrl}
                className="text-xs sm:text-[13px] font-mono text-cyan-200 truncate select-all"
              >
                {inviteUrl}
              </span>
            ) : (
              <span className="text-xs text-white/60 truncate">
                {t(
                  'coupleInvite.cardPlaceholder',
                  'Partnyorunuzun seansa qoşulması üçün linki əldə edin'
                )}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {inviteUrl ? (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer active:scale-[0.98] ${
                copied
                  ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-300'
                  : 'bg-white/10 hover:bg-white/18 border border-white/20 text-white'
              }`}
            >
              <AppIcon icon={copied ? 'lucide:check' : 'lucide:copy'} size={14} />
              <span>
                {copied
                  ? t('coupleInvite.copied', 'Kopyalandı!')
                  : t('coupleInvite.copyLink', 'Linki kopyala')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerate()}
              className="w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap bg-[#6700FF]/80 hover:bg-[#6700FF] border border-purple-400/40 text-white transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>{t('coupleInvite.generatingShort', 'Hazırlanır...')}</span>
                </>
              ) : (
                <>
                  <AppIcon icon="lucide:link" size={14} />
                  <span>{t('coupleInvite.getLink', 'Linki əldə et')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          <AppIcon icon="lucide:alert-circle" size={14} className="text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
