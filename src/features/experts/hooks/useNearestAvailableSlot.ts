import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { doctorsApi } from '@/api/doctors.api';
import type { AvailableSlotDto } from '@/api/types';
import {
  addDaysToDate,
  findNearestAvailableSlot,
  formatISODate,
  MIN_BOOKING_LEAD_MINUTES,
  normalizeAvailableSlots,
} from '@/utils/slotAvailability';

const DEFAULT_LOOKAHEAD_DAYS = 30;
const DEFAULT_REFRESH_INTERVAL_MS = 30_000;

export interface UseNearestAvailableSlotOptions {
  doctorId: number;
  enabled?: boolean;
  todayOnly?: boolean;
  lookaheadDays?: number;
  minLeadMinutes?: number;
  refreshKey?: number;
  refreshIntervalMs?: number;
}

export interface UseNearestAvailableSlotResult {
  nearestSlot: AvailableSlotDto | null;
  isLoading: boolean;
  isError: boolean;
  isAuthError: boolean;
  now: Date;
  refetch: () => void;
}

const isAuthStatusError = (error: unknown): boolean => {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    return status === 401 || status === 403;
  }
  return false;
};

export const useNearestAvailableSlot = ({
  doctorId,
  enabled = true,
  todayOnly = false,
  lookaheadDays = DEFAULT_LOOKAHEAD_DAYS,
  minLeadMinutes = MIN_BOOKING_LEAD_MINUTES,
  refreshKey = 0,
  refreshIntervalMs = DEFAULT_REFRESH_INTERVAL_MS,
}: UseNearestAvailableSlotOptions): UseNearestAvailableSlotResult => {
  const [now, setNow] = useState<Date>(() => new Date());

  const fromIso = formatISODate(now);
  const toIso = todayOnly ? fromIso : formatISODate(addDaysToDate(now, lookaheadDays));

  const queryEnabled = enabled && Number.isFinite(doctorId) && doctorId > 0;

  const {
    data: slots = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<AvailableSlotDto[]>({
    queryKey: ['doctor-nearest-slot', doctorId, fromIso, toIso, refreshKey],
    enabled: queryEnabled,
    staleTime: 60_000,
    retry: (failureCount, err) => !isAuthStatusError(err) && failureCount < 1,
    queryFn: async () => {
      const data = await doctorsApi.getAvailableWorkingHours(doctorId, fromIso, toIso);
      return normalizeAvailableSlots(data);
    },
  });

  // Periodically advance the clock so slots passing the 15-minute cutoff roll over automatically
  useEffect(() => {
    if (!queryEnabled || refreshIntervalMs <= 0) return;

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, refreshIntervalMs);

    return () => window.clearInterval(timer);
  }, [queryEnabled, refreshIntervalMs]);

  // Refetch if restored from browser bfcache (e.g. Back button from payment gateway)
  useEffect(() => {
    if (!queryEnabled) return;

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setNow(new Date());
        void refetch();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [queryEnabled, refetch]);

  const nearestSlot = useMemo(
    () => findNearestAvailableSlot(slots, { now, todayOnly, leadMinutes: minLeadMinutes }),
    [slots, now, todayOnly, minLeadMinutes]
  );

  const isAuthError = isError && isAuthStatusError(error);

  return {
    nearestSlot,
    isLoading: queryEnabled ? isLoading : false,
    isError,
    isAuthError,
    now,
    refetch: () => {
      void refetch();
    },
  };
};
