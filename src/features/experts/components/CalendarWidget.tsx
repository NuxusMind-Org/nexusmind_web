import { useState, useMemo, useEffect, useImperativeHandle, useCallback, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon, Skeleton, SkeletonGroup } from '@/components';
import { doctorsApi } from '@/api/doctors.api';
import type { AvailableSlotDto, AppointmentMode, SessionType } from '@/api/types';
import {
  formatSessionDate,
  formatSessionWeekRange,
  formatWeekdayShort,
  parsePlainDate,
  resolveSessionLang,
} from '@/utils/sessionDate';
import {
  formatISODate,
  isSlotInPast,
  MIN_BOOKING_LEAD_MINUTES,
  normalizeAvailableSlots,
  validateCoupleSlotSelection,
  type CoupleSlotValidationResult,
} from '@/utils/slotAvailability';

export interface CalendarWidgetHandle {
  selectSlot: (dateIso: string, timeStr: string) => void;
}

interface CalendarWidgetProps {
  psychologistId: number;
  psychologistName: string;
  refreshKey?: number;
  minLeadMinutes?: number;
  defaultMode?: AppointmentMode;
  defaultSessionType?: SessionType;
  initialDate?: string | null;
  initialTime?: string | null;
  hideHeader?: boolean;
  actionRef?: RefObject<CalendarWidgetHandle | null>;
  onBack?: () => void;
  onSessionTypeChange?: (sessionType: SessionType) => void;
  onConfirm: (
    appointmentDate: string,
    appointmentTimes: string[],
    mode: AppointmentMode,
    sessionType: SessionType
  ) => void;
}

const toAppointmentTime = (timeStr: string): string => {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length === 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
  }
  return timeStr;
};

const getMonday = (d: Date): Date => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

export const CalendarWidget = ({
  psychologistId,
  psychologistName,
  refreshKey = 0,
  minLeadMinutes = MIN_BOOKING_LEAD_MINUTES,
  defaultMode = 'VIDEO_CALL',
  defaultSessionType = 'INDIVIDUAL',
  initialDate = null,
  initialTime = null,
  hideHeader = false,
  actionRef,
  onBack,
  onSessionTypeChange,
  onConfirm,
}: CalendarWidgetProps) => {
  const { t, i18n } = useTranslation();
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatISODate(today), [today]);
  const thisWeekMonday = useMemo(() => getMonday(today), [today]);

  const [currentWeekMonday, setCurrentWeekMonday] = useState<Date>(() => {
    if (initialDate) {
      const parts = parsePlainDate(initialDate);
      if (parts) {
        const parsed = new Date(parts.year, parts.month - 1, parts.day);
        const monday = getMonday(parsed);
        if (monday.getTime() >= thisWeekMonday.getTime()) {
          return monday;
        }
      }
    }
    return getMonday(today);
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(initialDate || todayIso);
  const [selectedTimes, setSelectedTimes] = useState<string[]>(() =>
    initialTime ? [initialTime] : []
  );
  const [selectedMode, setSelectedMode] = useState<AppointmentMode>(defaultMode);
  const [selectedSessionType, setSelectedSessionType] = useState<SessionType>(defaultSessionType);
  const [slotAlert, setSlotAlert] = useState<string | null>(null);
  const [slots, setSlots] = useState<AvailableSlotDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [bfcacheRefreshTick, setBfcacheRefreshTick] = useState<number>(0);

  const buildCoupleAlertMessage = useCallback(
    (
      result: Extract<CoupleSlotValidationResult, { ok: false }>,
      startTime: string
    ): string => {
      if (result.reason === 'next_booked' && result.nextTime) {
        return t(
          'webapp.calendar.coupleNextSlotBooked',
          'Cütlük seansı 90 dəqiqə (2 ardıcıl saat) davam edir. {{nextTime}} saatı artıq bron edilib, zəhmət olmasa növbəti saatı boş olan başqa vaxt seçin.',
          { time: startTime, nextTime: result.nextTime }
        );
      }
      if (result.reason === 'next_unavailable' && result.nextTime) {
        return t(
          'webapp.calendar.coupleNextSlotUnavailable',
          'Cütlük seansı üçün 2 ardıcıl boş saat tələb olunur. {{nextTime}} saatı mövcud deyil, zəhmət olmasa başqa vaxt seçin.',
          { time: startTime, nextTime: result.nextTime }
        );
      }
      return t(
        'webapp.calendar.coupleEndOfDayUnavailable',
        'Cütlük seansı 90 dəqiqə (2 ardıcıl saat) davam etdiyi üçün bu saatı seçmək mümkün deyil. Zəhmət olmasa daha erkən vaxt seçin.',
        { time: startTime }
      );
    },
    [t]
  );

  const getAvailableHoursForDate = useCallback(
    (dateIso: string, sourceSlots: AvailableSlotDto[]): string[] => {
      const times = sourceSlots
        .filter(
          (s) =>
            s.date === dateIso &&
            !s.booked &&
            !isSlotInPast(dateIso, s.time, undefined, minLeadMinutes)
        )
        .map((s) => s.time);

      return Array.from(new Set(times)).sort((a, b) => a.localeCompare(b));
    },
    [minLeadMinutes]
  );

  const applySlotSelection = useCallback(
    (dateIso: string, timeStr: string, sessionType: SessionType) => {
      if (sessionType === 'INDIVIDUAL') {
        setSelectedTimes([timeStr]);
        setSlotAlert(null);
        return;
      }

      const hoursForDate = getAvailableHoursForDate(dateIso, slots);
      const validation = validateCoupleSlotSelection(dateIso, timeStr, slots, hoursForDate);

      if (validation.ok) {
        setSelectedTimes(validation.slots);
        setSlotAlert(null);
      } else {
        setSelectedTimes([]);
        setSlotAlert(buildCoupleAlertMessage(validation, timeStr));
      }
    },
    [buildCoupleAlertMessage, getAvailableHoursForDate, slots]
  );

  useImperativeHandle(
    actionRef,
    () => ({
      selectSlot: (dateIso: string, timeStr: string) => {
        const parts = parsePlainDate(dateIso);
        if (parts) {
          const targetDate = new Date(parts.year, parts.month - 1, parts.day);
          const targetMonday = getMonday(targetDate);
          if (targetMonday.getTime() >= thisWeekMonday.getTime()) {
            setCurrentWeekMonday(targetMonday);
          }
        }
        setSelectedDate(dateIso);
        if (selectedSessionType === 'COUPLE') {
          const hasDateLoaded = slots.some((s) => s.date === dateIso);
          if (hasDateLoaded) {
            applySlotSelection(dateIso, timeStr, 'COUPLE');
          } else {
            setSelectedTimes([timeStr]);
            setSlotAlert(null);
          }
        } else {
          setSelectedTimes([timeStr]);
          setSlotAlert(null);
        }
      },
    }),
    [applySlotSelection, selectedSessionType, slots, thisWeekMonday]
  );

  // Force a fresh slot fetch if the browser restores this page from bfcache (e.g., Back from e-point)
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setBfcacheRefreshTick((prev) => prev + 1);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const sessionLang = resolveSessionLang(i18n.resolvedLanguage || i18n.language);

  const isCurrentWeek = currentWeekMonday.getTime() <= thisWeekMonday.getTime();

  // 7 days of the active week: Monday to Sunday
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(currentWeekMonday);
      d.setDate(currentWeekMonday.getDate() + i);
      d.setHours(0, 0, 0, 0);
      return d;
    });
  }, [currentWeekMonday]);

  // Fetch REAL slots for the active week from backend
  useEffect(() => {
    let isCancelled = false;

    const fetchSlots = async () => {
      setIsLoading(true);
      try {
        const weekStart = new Date(currentWeekMonday);
        const weekEnd = new Date(currentWeekMonday);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const from = formatISODate(weekStart < today ? today : weekStart);
        const to = formatISODate(weekEnd);

        const data = await doctorsApi.getAvailableWorkingHours(psychologistId, from, to);
        if (isCancelled) return;

        const normalized = normalizeAvailableSlots(data);
        if (normalized.length > 0) {
          setSlots(normalized);

          // Update selectedDate if not in active week or to pick first available slot
          setSelectedDate((prevSelected) => {
            const daysInWeek = Array.from({ length: 7 }).map((_, i) => {
              const d = new Date(currentWeekMonday);
              d.setDate(currentWeekMonday.getDate() + i);
              return formatISODate(d);
            });

            if (prevSelected && daysInWeek.includes(prevSelected)) {
              return prevSelected;
            }

            const firstAvailable = daysInWeek.find((isoDate) =>
              normalized.some(
                (s) => s.date === isoDate && !s.booked && !isSlotInPast(isoDate, s.time, undefined, minLeadMinutes)
              )
            );

            if (firstAvailable) {
              return firstAvailable;
            }

            if (currentWeekMonday.getTime() === thisWeekMonday.getTime()) {
              return todayIso;
            }
            return daysInWeek[0];
          });
        } else {
          setSlots([]);
          setSelectedDate((prevSelected) => {
            const daysInWeek = Array.from({ length: 7 }).map((_, i) => {
              const d = new Date(currentWeekMonday);
              d.setDate(currentWeekMonday.getDate() + i);
              return formatISODate(d);
            });

            if (prevSelected && daysInWeek.includes(prevSelected)) {
              return prevSelected;
            }
            if (currentWeekMonday.getTime() === thisWeekMonday.getTime()) {
              return todayIso;
            }
            return daysInWeek[0];
          });
        }
      } catch (error) {
        if (isCancelled) return;
        console.warn('Failed to fetch available hours from API:', error);
        setSlots([]);
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchSlots();

    return () => {
      isCancelled = true;
    };
  }, [psychologistId, currentWeekMonday, today, todayIso, thisWeekMonday, minLeadMinutes, refreshKey, bfcacheRefreshTick]);

  // Week navigation
  const handlePrevWeek = () => {
    if (isCurrentWeek) return;
    const prev = new Date(currentWeekMonday);
    prev.setDate(prev.getDate() - 7);
    setCurrentWeekMonday(prev);
    setSelectedTimes([]);
    setSlotAlert(null);
  };

  const handleNextWeek = () => {
    const next = new Date(currentWeekMonday);
    next.setDate(next.getDate() + 7);
    setCurrentWeekMonday(next);
    setSelectedTimes([]);
    setSlotAlert(null);
  };

  const handleJumpToToday = () => {
    setCurrentWeekMonday(thisWeekMonday);
    setSelectedDate(todayIso);
    setSelectedTimes([]);
    setSlotAlert(null);
  };

  const handleSessionTypeChange = (nextType: SessionType) => {
    if (nextType === selectedSessionType) return;
    setSelectedSessionType(nextType);
    onSessionTypeChange?.(nextType);

    if (nextType === 'INDIVIDUAL') {
      setSlotAlert(null);
      setSelectedTimes((prev) => (prev.length > 0 ? [prev[0]] : []));
      return;
    }

    // Switching to COUPLE: auto-validate and pair the currently selected start time if any
    if (selectedDate && selectedTimes.length > 0) {
      applySlotSelection(selectedDate, selectedTimes[0], 'COUPLE');
    } else {
      setSlotAlert(null);
    }
  };

  // Check if a date has any available unbooked future slots
  const hasSlotsForDate = (dateObj: Date): boolean => {
    const iso = formatISODate(dateObj);
    return slots.some(
      (s) => s.date === iso && !s.booked && !isSlotInPast(iso, s.time, undefined, minLeadMinutes)
    );
  };

  const getSlotsCountForDate = (dateObj: Date): number => {
    const iso = formatISODate(dateObj);
    return slots.filter(
      (s) => s.date === iso && !s.booked && !isSlotInPast(iso, s.time, undefined, minLeadMinutes)
    ).length;
  };

  // Available hours for currently selected date
  const availableHours = useMemo(() => {
    if (!selectedDate) return [];
    return getAvailableHoursForDate(selectedDate, slots);
  }, [getAvailableHoursForDate, slots, selectedDate]);

  const todayStartOfDay = useMemo(() => {
    const d = new Date(today);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [today]);

  const requiredSlotCount = selectedSessionType === 'COUPLE' ? 2 : 1;
  const isFormValid = Boolean(
    selectedDate && selectedTimes.length === requiredSlotCount && !isLoading
  );

  return (
    <div
      className={
        hideHeader
          ? 'w-full text-white flex flex-col gap-4'
          : 'w-full glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-7 text-white shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex flex-col gap-5'
      }
    >
      {/* Header */}
      {!hideHeader && (
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h3 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
              {t('webapp.calendar.title', 'Görüş vaxtını seçin')}
            </h3>
            <p className="text-xs text-white/60 mt-1 font-medium">
              {psychologistName}
            </p>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-white/80 hover:text-white px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <AppIcon icon="lucide:arrow-left" size={14} />
              <span>{t('common.back', 'Geri')}</span>
            </button>
          )}
        </div>
      )}

      {/* Week Navigator */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <h4 className="text-sm sm:text-base font-semibold text-white">
            {formatSessionWeekRange(weekDays[0], weekDays[6], sessionLang)}
          </h4>
        </div>
        <div className="flex items-center gap-1.5">
          {!isCurrentWeek && (
            <button
              type="button"
              onClick={handleJumpToToday}
              className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-purple-200 transition-colors cursor-pointer"
            >
              {t('webapp.calendar.thisWeek', 'Bugün')}
            </button>
          )}
          <button
            type="button"
            disabled={isCurrentWeek}
            onClick={handlePrevWeek}
            className={`p-2 rounded-xl transition-all ${
              isCurrentWeek
                ? 'opacity-30 cursor-not-allowed text-white/40 bg-white/5 border border-transparent'
                : 'bg-white/10 hover:bg-white/15 border border-white/10 text-white/80 hover:text-white cursor-pointer active:scale-95'
            }`}
            aria-label="Previous week"
          >
            <AppIcon icon="lucide:chevron-left" size={16} />
          </button>
          <button
            type="button"
            onClick={handleNextWeek}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white/80 hover:text-white transition-all cursor-pointer active:scale-95"
            aria-label="Next week"
          >
            <AppIcon icon="lucide:chevron-right" size={16} />
          </button>
        </div>
      </div>

      {/* 7-Day Weekly Grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDays.map((dateObj) => {
          const iso = formatISODate(dateObj);
          const isSelected = selectedDate === iso;
          const isToday = iso === todayIso;
          const isPast = dateObj < todayStartOfDay;
          const hasSlots = hasSlotsForDate(dateObj);
          const slotCount = getSlotsCountForDate(dateObj);

          const weekdayName = formatWeekdayShort(dateObj, sessionLang);
          const dayNumber = dateObj.getDate();

          return (
            <button
              key={iso}
              type="button"
              disabled={isPast}
              title={hasSlots ? `${slotCount} ${t('webapp.calendar.slotsCount', 'saat mövcuddur')}` : undefined}
              onClick={() => {
                setSelectedDate(iso);
                setSelectedTimes([]);
                setSlotAlert(null);
              }}
              className={`py-2.5 sm:py-3 px-1 rounded-xl text-center transition-all flex flex-col items-center justify-between min-h-[66px] sm:min-h-[72px] relative cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white font-bold shadow-[0_4px_16px_rgba(124,58,237,0.45)] border border-purple-300/50 scale-[1.03]'
                  : isPast
                  ? 'text-white/25 cursor-not-allowed border border-transparent pointer-events-none'
                  : hasSlots
                  ? 'bg-purple-500/15 text-white font-semibold hover:bg-purple-500/25 border border-purple-400/40 hover:border-purple-400/70 shadow-[0_0_10px_rgba(168,85,247,0.12)]'
                  : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10'
              }`}
            >
              {/* Short Weekday Name (e.g. Mon, B.e, Пн) */}
              <span
                className={`text-[10px] sm:text-[11px] uppercase tracking-wider font-medium truncate max-w-full ${
                  isSelected ? 'text-white/90 font-semibold' : isPast ? 'text-white/20' : 'text-white/55'
                }`}
              >
                {weekdayName}
              </span>

              {/* Day Number */}
              <span
                className={`text-sm sm:text-base my-0.5 leading-tight ${
                  isSelected ? 'text-white font-bold' : isPast ? 'text-white/25' : 'text-white font-semibold'
                }`}
              >
                {dayNumber}
              </span>

              {/* Availability Indicator */}
              <div className="h-2 flex items-center justify-center">
                {isSelected ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                ) : hasSlots ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A682FF] shadow-[0_0_6px_rgba(166,130,255,0.8)]" />
                ) : isToday ? (
                  <span className="w-1 h-1 rounded-full bg-purple-400/60" />
                ) : null}
              </div>

              {/* Today Pill / Top-Right Indicator */}
              {isToday && !isSelected && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#A682FF]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Available Hours */}
      <div className="border-t border-white/10 pt-4 flex flex-col gap-3">
        <span className="text-xs font-semibold text-white/70 uppercase tracking-wider flex items-center justify-between">
          <span>
            {t('webapp.calendar.availableHours', 'Mövcud saatlar')}
            {selectedDate ? ` (${formatSessionDate(selectedDate, sessionLang, { style: 'shortWeekday' })})` : ''}:
          </span>
          {availableHours.length > 0 && (
            <span className="text-[11px] font-medium text-purple-300/90 normal-case bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-400/20">
              {availableHours.length} {t('webapp.calendar.slotsCount', 'saat mövcuddur')}
            </span>
          )}
        </span>

        {isLoading ? (
          <SkeletonGroup
            label={t('webapp.calendar.loadingHours', 'Mövcud saatlar yüklənir...')}
            className="grid grid-cols-3 sm:grid-cols-4 gap-2"
          >
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-[34px] !rounded-xl" />
            ))}
          </SkeletonGroup>
        ) : selectedDate && availableHours.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {availableHours.map((timeStr: string) => {
                const isSelected = selectedTimes.includes(timeStr);
                return (
                  <button
                    key={timeStr}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applySlotSelection(selectedDate, timeStr, selectedSessionType)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white shadow-[0_4px_14px_rgba(124,58,237,0.4)] border border-purple-300/40'
                        : 'bg-white/5 hover:bg-white/12 text-white/90 hover:text-white border border-white/15 hover:border-purple-400/30'
                    }`}
                  >
                    {timeStr}
                  </button>
                );
              })}
            </div>

            {selectedSessionType === 'COUPLE' && selectedTimes.length === 2 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-500/15 border border-purple-400/30 text-purple-100 text-xs">
                <AppIcon icon="lucide:clock" size={14} className="text-purple-300 shrink-0" />
                <span>
                  {t(
                    'webapp.calendar.coupleSelectedSummary',
                    'Seçilmiş cütlük seansı: {{start}} + {{end}} (90 dəq)',
                    { start: selectedTimes[0], end: selectedTimes[1] }
                  )}
                </span>
              </div>
            )}

            {slotAlert && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <AppIcon
                    icon="lucide:alert-triangle"
                    size={15}
                    className="text-amber-300 shrink-0 mt-0.5"
                  />
                  <span>{slotAlert}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSlotAlert(null)}
                  aria-label={t('common.close', 'Bağla')}
                  className="text-amber-200/70 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <AppIcon icon="lucide:x" size={14} />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 px-4 rounded-xl bg-white/5 border border-white/10 text-center">
            <p className="text-xs text-white/60">
              {selectedDate
                ? t('webapp.calendar.noHours', 'Bu tarixdə mövcud saat yoxdur.')
                : t('webapp.calendar.selectDatePrompt', 'Zəhmət olmasa təqvimdən uyğun tarixi seçin.')}
            </p>
          </div>
        )}
      </div>

      {/* Mode Selection */}
      <div className="border-t border-white/10 pt-4 flex flex-col gap-3">
        <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">
          {t('webapp.calendar.sessionFormat', 'Seans formatı')}:
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            aria-pressed={selectedMode === 'VIDEO_CALL'}
            onClick={() => setSelectedMode('VIDEO_CALL')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              selectedMode === 'VIDEO_CALL'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white border border-purple-300/40 shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/15'
            }`}
          >
            <AppIcon icon="lucide:video" size={15} />
            <span>{t('webapp.sessions.videoSession', 'Onlayn Video Seans')}</span>
          </button>
          <button
            type="button"
            aria-pressed={selectedMode === 'VR'}
            onClick={() => setSelectedMode('VR')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              selectedMode === 'VR'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white border border-purple-300/40 shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/15'
            }`}
          >
            <AppIcon icon="lucide:glasses" size={15} />
            <span>{t('webapp.sessions.vrSession', 'VR Seans')}</span>
          </button>
        </div>

        {/* Session Type Selection (Single vs Couple) */}
        <span className="text-xs font-semibold text-white/70 uppercase tracking-wider mt-1">
          {t('webapp.calendar.sessionType', 'Seans növü')}:
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            aria-pressed={selectedSessionType === 'INDIVIDUAL'}
            onClick={() => handleSessionTypeChange('INDIVIDUAL')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              selectedSessionType === 'INDIVIDUAL'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white border border-purple-300/40 shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/15'
            }`}
          >
            <AppIcon icon="lucide:user" size={15} />
            <span>{t('webapp.calendar.singleSession', 'Təkli')}</span>
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${
                selectedSessionType === 'INDIVIDUAL'
                  ? 'bg-white/20 text-white'
                  : 'bg-white/10 text-white/65'
              }`}
            >
              {t('webapp.calendar.duration45Short', '45 dəq')}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={selectedSessionType === 'COUPLE'}
            onClick={() => handleSessionTypeChange('COUPLE')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              selectedSessionType === 'COUPLE'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white border border-purple-300/40 shadow-[0_4px_14px_rgba(124,58,237,0.35)]'
                : 'bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/15'
            }`}
          >
            <AppIcon icon="lucide:users" size={15} />
            <span>{t('webapp.calendar.coupleSession', 'Cütlük')}</span>
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${
                selectedSessionType === 'COUPLE'
                  ? 'bg-white/20 text-white'
                  : 'bg-white/10 text-white/65'
              }`}
            >
              {t('webapp.calendar.duration90Short', '90 dəq')}
            </span>
          </button>
        </div>
      </div>

      {/* Confirmation Button */}
      <div className="w-full mt-2">
        <button
          type="button"
          disabled={!isFormValid}
          onClick={() => {
            if (selectedDate && selectedTimes.length === requiredSlotCount) {
              onConfirm(
                selectedDate,
                selectedTimes.map(toAppointmentTime),
                selectedMode,
                selectedSessionType
              );
            }
          }}
          className="group relative w-full h-[50px] sm:h-[52px] bg-[#4A148F] hover:bg-[#5b1ab0] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#4A148F] disabled:shadow-none disabled:active:scale-100 text-white font-semibold text-sm sm:text-base rounded-xl flex items-center justify-center transition-all duration-300 ease-out active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(74,20,143,0.45)] overflow-hidden"
        >
          {/* Animated Conic Border (active when button is enabled) */}
          {isFormValid && (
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
          )}
          <span className="relative z-10 ponnala-nudge">
            {t('webapp.calendar.acceptAndContinue', 'Qəbul et və davam et')}
          </span>
        </button>
      </div>
    </div>
  );
};
