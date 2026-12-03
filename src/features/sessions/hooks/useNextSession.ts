import { useState, useEffect, useMemo } from 'react';
import { useSessionStore } from '@/store/sessionStore';
import {
  isSessionUpcomingOrActive,
  checkIsJoinable,
  sortSessionsChronologically,
} from '@/utils/sessionFilters';
import type { AppointmentDto } from '@/api/types';

interface UseNextSessionOptions {
  enabled?: boolean;
  excludePendingPayment?: boolean;
  refreshIntervalMs?: number;
}

interface UseNextSessionResult {
  nextSession: AppointmentDto | null;
  isJoinable: boolean;
  loading: boolean;
  currentTime: Date;
}

export const useNextSession = (
  options: UseNextSessionOptions = {}
): UseNextSessionResult => {
  const {
    enabled = true,
    excludePendingPayment = true,
    refreshIntervalMs = 30_000,
  } = options;

  const [currentTime, setCurrentTime] = useState(() => new Date());
  const { sessions, loading, fetchSessions } = useSessionStore();

  useEffect(() => {
    if (!enabled) return;
    fetchSessions();
  }, [enabled, fetchSessions]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, refreshIntervalMs);

    return () => clearInterval(timer);
  }, [enabled, refreshIntervalMs]);

  const nextSession = useMemo(() => {
    if (!sessions || sessions.length === 0) return null;
    const upcoming = sessions.filter((s) =>
      isSessionUpcomingOrActive(s, currentTime, { excludePendingPayment })
    );
    const sorted = sortSessionsChronologically(upcoming);
    return sorted[0] || null;
  }, [sessions, currentTime, excludePendingPayment]);

  const isJoinable = useMemo(() => {
    if (!nextSession) return false;
    return checkIsJoinable(nextSession, currentTime);
  }, [nextSession, currentTime]);

  return {
    nextSession,
    isJoinable,
    loading,
    currentTime,
  };
};
