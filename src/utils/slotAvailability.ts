import type { AvailableSlotDto } from '@/api/types';
import {
  formatSessionDate,
  parsePlainDate,
  parsePlainTime,
  type SessionLang,
} from '@/utils/sessionDate';

export const MIN_BOOKING_LEAD_MINUTES = 15;

export interface NearestSlotSummary {
  datePrefix: string;
  timeRange: string;
  formatted: string;
  isToday: boolean;
  isTomorrow: boolean;
}

/**
 * Formats a Date into a local YYYY-MM-DD string without UTC timezone drift.
 */
export function formatISODate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns a new Date shifted by the given number of local calendar days.
 */
export function addDaysToDate(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Normalizes a backend slot date (ISO string, DD.MM.YYYY, Jackson LocalDate array/object, or Date)
 * into a canonical YYYY-MM-DD string.
 */
export function normalizeSlotDate(dateVal: unknown): string {
  const parsed = parsePlainDate(dateVal);
  if (parsed) {
    const yyyy = String(parsed.year).padStart(4, '0');
    const mm = String(parsed.month).padStart(2, '0');
    const dd = String(parsed.day).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  if (typeof dateVal === 'string') {
    return dateVal.split('T')[0].trim();
  }

  return '';
}

/**
 * Normalizes a backend slot time (HH:mm:ss, HH:mm, Jackson LocalTime array/object, or Date)
 * into a canonical 24-hour HH:mm string.
 */
export function normalizeSlotTime(timeVal: unknown): string {
  const parsed = parsePlainTime(timeVal);
  if (parsed) {
    const hh = String(parsed.hour).padStart(2, '0');
    const mm = String(parsed.minute).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  if (typeof timeVal === 'string') {
    const trimmed = timeVal.trim();
    const parts = trimmed.split(':');
    if (parts.length >= 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return trimmed.slice(0, 5);
  }

  return '';
}

/**
 * Normalizes an API payload of available working-hour slots and removes malformed entries.
 */
export function normalizeAvailableSlots(rawSlots: unknown): AvailableSlotDto[] {
  if (!Array.isArray(rawSlots)) return [];

  const normalized: AvailableSlotDto[] = [];
  for (const item of rawSlots) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as { date?: unknown; time?: unknown; booked?: unknown };
    const date = normalizeSlotDate(raw.date);
    const time = normalizeSlotTime(raw.time);
    if (!date || !time) continue;

    normalized.push({
      date,
      time,
      booked: Boolean(raw.booked),
    });
  }

  return normalized;
}

/**
 * Returns true if the slot has already passed or starts within the minimum booking lead window
 * (default 15 minutes from now).
 */
export function isSlotInPast(
  dateIso: string,
  timeStr: string,
  now: Date = new Date(),
  leadMinutes: number = MIN_BOOKING_LEAD_MINUTES
): boolean {
  const dateParts = parsePlainDate(dateIso);
  const timeParts = parsePlainTime(timeStr);
  if (!dateParts || !timeParts) return false;

  const slotDate = new Date(
    dateParts.year,
    dateParts.month - 1,
    dateParts.day,
    timeParts.hour,
    timeParts.minute,
    0,
    0
  );

  if (Number.isNaN(slotDate.getTime())) return false;

  const minValidTimeMs = now.getTime() + leadMinutes * 60 * 1000;
  return slotDate.getTime() <= minValidTimeMs;
}

export interface FindNearestSlotOptions {
  now?: Date;
  todayOnly?: boolean;
  leadMinutes?: number;
}

/**
 * Finds the earliest unbooked, bookable future slot (respecting the minimum lead-time cutoff).
 */
export function findNearestAvailableSlot(
  slots: AvailableSlotDto[],
  options: FindNearestSlotOptions = {}
): AvailableSlotDto | null {
  if (!slots || slots.length === 0) return null;

  const {
    now = new Date(),
    todayOnly = false,
    leadMinutes = MIN_BOOKING_LEAD_MINUTES,
  } = options;

  const todayIso = formatISODate(now);

  const bookable = slots
    .filter((slot) => {
      if (slot.booked) return false;
      if (todayOnly && slot.date !== todayIso) return false;
      return !isSlotInPast(slot.date, slot.time, now, leadMinutes);
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  return bookable[0] ?? null;
}

/**
 * Formats a session start time and duration into a 24-hour range (e.g. "14:00 - 14:45").
 */
export function formatSlotTimeRange(startTime: string, durationMinutes = 45): string {
  const parsed = parsePlainTime(startTime);
  if (!parsed) return startTime;

  const safeDuration =
    Number.isFinite(durationMinutes) && durationMinutes > 0 ? Math.round(durationMinutes) : 45;
  const startTotal = parsed.hour * 60 + parsed.minute;
  const endTotal = (startTotal + safeDuration) % (24 * 60);

  const pad = (value: number) => String(value).padStart(2, '0');
  const startFormatted = `${pad(parsed.hour)}:${pad(parsed.minute)}`;
  const endFormatted = `${pad(Math.floor(endTotal / 60))}:${pad(endTotal % 60)}`;

  return `${startFormatted} - ${endFormatted}`;
}

export interface FormatNearestSlotSummaryOptions {
  now?: Date;
  durationMinutes?: number;
  lang: SessionLang;
  todayLabel: string;
  tomorrowLabel: string;
}

/**
 * Formats a nearest available slot into a localized summary string, e.g.:
 * - "Bu gün, 14:00 - 14:45"
 * - "Sabah, 10:00 - 10:45"
 * - "Çər, 10 Dek, 10:00 - 10:45"
 */
export function formatNearestSlotSummary(
  slot: AvailableSlotDto,
  options: FormatNearestSlotSummaryOptions
): NearestSlotSummary {
  const { now = new Date(), durationMinutes = 45, lang, todayLabel, tomorrowLabel } = options;

  const todayIso = formatISODate(now);
  const tomorrowIso = formatISODate(addDaysToDate(now, 1));

  const isToday = slot.date === todayIso;
  const isTomorrow = slot.date === tomorrowIso;

  const datePrefix = isToday
    ? todayLabel
    : isTomorrow
      ? tomorrowLabel
      : formatSessionDate(slot.date, lang, { style: 'shortWeekday' });

  const timeRange = formatSlotTimeRange(slot.time, durationMinutes);

  return {
    datePrefix,
    timeRange,
    formatted: `${datePrefix}, ${timeRange}`,
    isToday,
    isTomorrow,
  };
}

/**
 * Computes the next consecutive hourly slot for a given HH:mm time string
 * (e.g. "15:00" -> "16:00"). Returns null if the next slot would cross midnight.
 */
export function getNextHourlySlot(timeStr: string): string | null {
  const parsed = parsePlainTime(timeStr);
  if (!parsed || parsed.hour >= 23) return null;

  const nextHour = String(parsed.hour + 1).padStart(2, '0');
  const minute = String(parsed.minute).padStart(2, '0');
  return `${nextHour}:${minute}`;
}

export type CoupleSlotValidationResult =
  | { ok: true; slots: [string, string] }
  | {
      ok: false;
      reason: 'next_booked' | 'next_unavailable' | 'end_of_day';
      nextTime: string | null;
    };

/**
 * Validates whether selecting `startTime` on `dateIso` can form a valid 2-hour
 * consecutive couple session (`[startTime, startTime + 1h]`).
 */
export function validateCoupleSlotSelection(
  dateIso: string,
  startTime: string,
  allSlots: AvailableSlotDto[],
  availableHours: string[]
): CoupleSlotValidationResult {
  const nextTime = getNextHourlySlot(startTime);
  if (!nextTime) {
    return { ok: false, reason: 'end_of_day', nextTime: null };
  }

  if (availableHours.includes(nextTime)) {
    return { ok: true, slots: [startTime, nextTime] };
  }

  const isNextBooked = allSlots.some(
    (slot) => slot.date === dateIso && slot.time === nextTime && slot.booked
  );

  if (isNextBooked) {
    return { ok: false, reason: 'next_booked', nextTime };
  }

  return { ok: false, reason: 'next_unavailable', nextTime };
}
