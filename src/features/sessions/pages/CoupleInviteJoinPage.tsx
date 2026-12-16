import React, { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LiveKitRoom } from '@livekit/components-react';
import { AxiosError } from 'axios';
import { callInvitesApi } from '@/api/call-invites.api';
import type { JoinTokenResponse } from '@/api/types';
import { AppIcon, GradientBackground, SEO } from '@/components';
import { PATHS } from '@/routes/paths';
import { NexusCallLayout } from '../components/NexusCallLayout';

type JoinPhase = 'lobby' | 'in_call' | 'ended';

export const CoupleInviteJoinPage = () => {
  const { t } = useTranslation();
  const { inviteToken } = useParams<{ inviteToken: string }>();

  const [guestName, setGuestName] = useState('');
  const [phase, setPhase] = useState<JoinPhase>('lobby');
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenInfo, setTokenInfo] = useState<JoinTokenResponse | null>(null);

  const handleJoinSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteToken || isJoining) return;

    const trimmedName = guestName.trim();
    if (trimmedName.length < 2) {
      setError(
        t('coupleInvite.joinNameRequired', 'Zəhmət olmasa adınızı daxil edin (minimum 2 simvol).')
      );
      return;
    }

    setIsJoining(true);
    setError(null);

    try {
      const data = await callInvitesApi.joinByInvite(inviteToken, {
        name: trimmedName,
        displayName: trimmedName,
        guestName: trimmedName,
      });

      if (!data.token || !data.serverUrl) {
        throw new Error('Missing LiveKit credentials');
      }

      setTokenInfo(data);
      setPhase('in_call');
    } catch (err: unknown) {
      console.error('Failed to join couple session via invite:', err);
      if (err instanceof AxiosError) {
        const status = err.response?.status;
        if (status === 404 || status === 410) {
          setError(
            t(
              'coupleInvite.joinExpiredError',
              'Bu qoşulma linki etibarsızdır və ya müddəti bitib.'
            )
          );
        } else if (status === 403 || status === 400) {
          const serverMsg =
            typeof err.response?.data === 'string'
              ? err.response.data
              : (err.response?.data as { message?: string } | undefined)?.message;
          setError(
            serverMsg ||
              t(
                'coupleInvite.joinNotReadyError',
                'Seans hələ aktiv deyil və ya qoşulmaq mümkün olmadı.'
              )
          );
        } else {
          setError(
            t(
              'coupleInvite.joinGenericError',
              'Seansa qoşularkən xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.'
            )
          );
        }
      } else {
        setError(
          t(
            'coupleInvite.joinGenericError',
            'Seansa qoşularkən xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.'
          )
        );
      }
    } finally {
      setIsJoining(false);
    }
  };

  const handleDisconnected = useCallback(() => {
    setPhase('ended');
    setTokenInfo(null);
  }, []);

  if (phase === 'in_call' && tokenInfo) {
    return (
      <div className="w-full h-screen bg-[#0D0618]">
        <LiveKitRoom
          video={true}
          audio={true}
          token={tokenInfo.token}
          serverUrl={tokenInfo.serverUrl}
          connect={true}
          onDisconnected={handleDisconnected}
        >
          <NexusCallLayout roomName={tokenInfo.roomName} />
        </LiveKitRoom>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-white relative overflow-hidden">
      <SEO
        metaTitle={`${t('coupleInvite.joinPageTitle', 'Cütlük Seansına Qoşul')} | NexusMind`}
        metaDescription={t(
          'coupleInvite.joinPageSubtitle',
          'Dəvət linki vasitəsilə cütlük psixoloji konsultasiya seansına qoşulun.'
        )}
      />

      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <GradientBackground speed={0.7} resolution={0.5} />
      </div>

      <div className="relative z-10 w-full max-w-[480px] bg-[#161226]/90 backdrop-blur-2xl border border-purple-500/30 rounded-3xl p-6 sm:p-8 shadow-[0_25px_65px_rgba(0,0,0,0.65)] flex flex-col gap-6 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-52 h-52 bg-purple-600/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-52 h-52 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

        {phase === 'ended' ? (
          <div className="relative z-10 flex flex-col items-center text-center gap-4 py-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center">
              <AppIcon icon="lucide:check-circle-2" size={32} className="text-emerald-400" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {t('coupleInvite.callEndedTitle', 'Seans başa çatdı')}
            </h1>
            <p className="text-sm text-white/70 leading-relaxed max-w-sm">
              {t(
                'coupleInvite.callEndedSubtitle',
                'Cütlük seansında iştirak etdiyiniz üçün təşəkkür edirik. Lazım gələrsə yenidən qoşula bilərsiniz.'
              )}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full mt-2">
              <button
                type="button"
                onClick={() => setPhase('lobby')}
                className="w-full sm:w-1/2 h-[46px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t('coupleInvite.rejoinCall', 'Yenidən qoşul')}
              </button>
              <Link
                to={PATHS.HOME}
                className="w-full sm:w-1/2 h-[46px] rounded-xl bg-[#4A148F] hover:bg-[#5b1ab0] border border-purple-400/35 text-white text-sm font-semibold flex items-center justify-center transition-colors"
              >
                {t('payment.returnHome', 'Əsas səhifə')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="relative z-10 flex flex-col items-center text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500/25 to-cyan-500/20 border border-purple-400/35 flex items-center justify-center shadow-[0_0_28px_rgba(168,85,247,0.25)]">
                <AppIcon icon="lucide:users" size={30} className="text-[#00f2ff]" />
              </div>

              <span className="px-3 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-purple-500/20 text-purple-200 border border-purple-400/30">
                {t('coupleInvite.badge', 'Cütlük Seansı')}
              </span>

              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {t('coupleInvite.joinPageTitle', 'Cütlük Seansına Qoşul')}
              </h1>
              <p className="text-xs sm:text-sm text-white/70 leading-relaxed max-w-sm">
                {t(
                  'coupleInvite.joinPageSubtitle',
                  'Seansa qoşulmaq üçün adınızı daxil edin və kamera/mikrofon icazəsini təsdiqləyin.'
                )}
              </p>
            </div>

            {!inviteToken ? (
              <div className="relative z-10 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-sm text-rose-200 text-center">
                {t('coupleInvite.joinExpiredError', 'Bu qoşulma linki etibarsızdır və ya müddəti bitib.')}
              </div>
            ) : (
              <form onSubmit={(e) => void handleJoinSubmit(e)} className="relative z-10 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="couple-guest-name"
                    className="text-xs font-semibold uppercase tracking-wider text-white/70"
                  >
                    {t('coupleInvite.joinNameLabel', 'Adınız')}
                  </label>
                  <input
                    id="couple-guest-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t('coupleInvite.joinNamePlaceholder', 'Məs: Aysel')}
                    autoFocus
                    disabled={isJoining}
                    className="w-full h-[48px] px-4 rounded-xl bg-white/[0.07] border border-white/15 focus:border-[#00f2ff]/70 text-white placeholder-white/40 text-sm outline-none transition-colors"
                  />
                </div>

                {error && (
                  <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs sm:text-sm flex items-start gap-2">
                    <AppIcon icon="lucide:alert-circle" size={16} className="text-rose-400 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isJoining}
                  className="w-full h-[50px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-95 active:scale-[0.98] text-slate-950 font-bold text-sm sm:text-base shadow-[0_0_25px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isJoining ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" />
                      <span>{t('coupleInvite.joiningCall', 'Qoşulur...')}</span>
                    </>
                  ) : (
                    <>
                      <AppIcon icon="lucide:video" size={18} />
                      <span>{t('coupleInvite.joinButton', 'Seansa Qoşul')}</span>
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="relative z-10 flex items-center justify-center gap-1.5 text-[11px] text-white/50">
              <AppIcon icon="lucide:lock" size={12} className="text-[#03C6B2]" />
              <span>{t('coupleInvite.encryptedNote', 'Şifrələnmiş və məxfi video seans')}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
