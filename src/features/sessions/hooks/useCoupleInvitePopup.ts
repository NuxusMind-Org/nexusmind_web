import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callInvitesApi } from '@/api/call-invites.api';
import { getUserId } from '@/api/tokenManager';
import { useAuthStore } from '@/store/authStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import {
  dismissCoupleInvitePopup,
  extractCallInviteData,
  getCoupleInvite,
  getPendingCoupleInvitePopup,
  saveCoupleInvite,
  type PendingCoupleInvitePopup,
} from '../utils/coupleInviteStorage';

export interface UseCoupleInvitePopupResult {
  isOpen: boolean;
  pendingSession: PendingCoupleInvitePopup | null;
  inviteUrl: string | null;
  isLoading: boolean;
  error: string | null;
  retryGenerate: () => void;
  handleDismiss: () => void;
}

export const useCoupleInvitePopup = (): UseCoupleInvitePopupResult => {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();
  const { data: currentUser } = useCurrentUser();

  const rawUserId = currentUser?.id ?? getUserId();
  const currentUserId =
    typeof rawUserId === 'number' && Number.isFinite(rawUserId) ? rawUserId : undefined;

  const [pendingSession, setPendingSession] = useState<PendingCoupleInvitePopup | null>(() =>
    isAuthenticated ? getPendingCoupleInvitePopup(currentUserId) : null
  );

  const [inviteUrl, setInviteUrl] = useState<string | null>(() => {
    if (!isAuthenticated) return null;
    const pending = getPendingCoupleInvitePopup(currentUserId);
    if (!pending) return null;
    return getCoupleInvite(pending.appointmentId, currentUserId)?.inviteUrl ?? null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!isAuthenticated) return false;
    const pending = getPendingCoupleInvitePopup(currentUserId);
    if (!pending) return false;
    return !getCoupleInvite(pending.appointmentId, currentUserId);
  });

  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const fetchedKeyRef = useRef<string | null>(null);

  // Sync queued popup if auth/user resolves after initial render
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = window.setTimeout(() => {
      const queued = getPendingCoupleInvitePopup(currentUserId);
      setPendingSession((prev) => {
        if (prev?.appointmentId === queued?.appointmentId) return prev;
        return queued;
      });
      if (queued) {
        const cached = getCoupleInvite(queued.appointmentId, currentUserId);
        if (cached?.inviteUrl) {
          setInviteUrl(cached.inviteUrl);
          setIsLoading(false);
          setError(null);
        }
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [currentUserId, isAuthenticated]);

  // Fetch invite link on demand if popup is open and link was not pre-generated yet
  useEffect(() => {
    if (!isAuthenticated || !pendingSession) return;

    const appointmentId = pendingSession.appointmentId;
    const cached = getCoupleInvite(appointmentId, currentUserId);
    if (cached?.inviteUrl) {
      return;
    }

    const requestKey = `${appointmentId}:${retryCount}`;
    if (fetchedKeyRef.current === requestKey) return;
    fetchedKeyRef.current = requestKey;

    let cancelled = false;

    const generate = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await callInvitesApi.generateInvite(appointmentId);
        if (cancelled) return;

        const extracted = extractCallInviteData(response);
        if (!extracted) {
          throw new Error('Empty invite response');
        }

        saveCoupleInvite({
          appointmentId,
          patientId: currentUserId,
          inviteUrl: extracted.inviteUrl,
          inviteToken: extracted.inviteToken,
          expiresAt: extracted.expiresAt,
        });

        setInviteUrl(extracted.inviteUrl);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to generate couple session invite link:', err);
        setError(
          t(
            'coupleInvite.generateFailed',
            'Qoşulma linkini yaratmaq mümkün olmadı. Zəhmət olmasa yenidən cəhd edin.'
          )
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void generate();

    return () => {
      cancelled = true;
    };
  }, [currentUserId, isAuthenticated, pendingSession, retryCount, t]);

  const retryGenerate = useCallback(() => {
    setError(null);
    setIsLoading(true);
    setRetryCount((prev) => prev + 1);
  }, []);

  const handleDismiss = useCallback(() => {
    if (pendingSession) {
      dismissCoupleInvitePopup(pendingSession.appointmentId);
    }
    setPendingSession(null);
  }, [pendingSession]);

  return {
    isOpen: Boolean(isAuthenticated && pendingSession),
    pendingSession,
    inviteUrl,
    isLoading,
    error,
    retryGenerate,
    handleDismiss,
  };
};
