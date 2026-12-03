import type { LocalizedListValue, LocalizedText, TitleDto } from '@/api/types';

export type SupportedLang = 'az' | 'en' | 'ru';

const LANG_FALLBACK_ORDER: readonly SupportedLang[] = ['az', 'en', 'ru'];

/**
 * Normalizes any i18next / locale string (e.g. 'en-US', 'RU', 'az-AZ')
 * into a supported language code ('az' | 'en' | 'ru').
 */
export function normalizeLang(language?: string | null): SupportedLang {
  const short = (language || 'az').trim().slice(0, 2).toLowerCase();
  if (short === 'en' || short === 'ru') return short;
  return 'az';
}

const getRecordValueForLang = (
  record: Record<string, unknown>,
  lang: SupportedLang
): unknown => {
  if (lang in record && record[lang] !== undefined && record[lang] !== null) {
    return record[lang];
  }
  const upper = lang.toUpperCase();
  if (upper in record && record[upper] !== undefined && record[upper] !== null) {
    return record[upper];
  }

  for (const [key, val] of Object.entries(record)) {
    if (val !== undefined && val !== null && key.trim().slice(0, 2).toLowerCase() === lang) {
      return val;
    }
  }

  return undefined;
};

/**
 * Safely extracts a localized string from a field that may be either
 * a plain string or a localized map / TitleDto ({ az?: string, en?: string, ru?: string, ... }).
 */
export function getLocalizedTitle(
  title?: LocalizedText | TitleDto | null,
  lang: SupportedLang | string = 'az',
  fallback: string = ''
): string {
  if (!title) return fallback;

  if (typeof title === 'string') {
    const trimmed = title.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }

  if (typeof title === 'object') {
    const record = title as Record<string, unknown>;
    const targetLang = normalizeLang(lang);
    const directVal = getRecordValueForLang(record, targetLang);
    if (typeof directVal === 'string' && directVal.trim().length > 0) {
      return directVal.trim();
    }

    for (const fallbackLang of LANG_FALLBACK_ORDER) {
      if (fallbackLang === targetLang) continue;
      const candidate = getRecordValueForLang(record, fallbackLang);
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate.trim();
      }
    }

    for (const val of Object.values(record)) {
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim();
      }
    }
  }

  return fallback;
}

const normalizeRawList = (raw: unknown, lang: SupportedLang): string[] => {
  if (!raw) return [];

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? [trimmed] : [];
  }

  if (Array.isArray(raw)) {
    const result: string[] = [];
    for (const item of raw) {
      const text = getLocalizedTitle(item as LocalizedText | null | undefined, lang, '');
      if (text) {
        result.push(text);
      }
    }
    return result;
  }

  return [];
};

/**
 * Safely extracts a localized string array from a backend field that may be:
 * - a plain string[] or TitleDto[]
 * - a localized map { az?: string[], en?: string[], ru?: string[], ... } (or empty {})
 * - a single string or TitleDto
 * - null / undefined
 */
export function getLocalizedList(
  value?: LocalizedListValue,
  lang: SupportedLang | string = 'az'
): string[] {
  if (!value) return [];

  const targetLang = normalizeLang(lang);

  if (Array.isArray(value) || typeof value === 'string') {
    return normalizeRawList(value, targetLang);
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const directList = normalizeRawList(getRecordValueForLang(record, targetLang), targetLang);
    if (directList.length > 0) {
      return directList;
    }

    for (const fallbackLang of LANG_FALLBACK_ORDER) {
      if (fallbackLang === targetLang) continue;
      const fallbackList = normalizeRawList(
        getRecordValueForLang(record, fallbackLang),
        targetLang
      );
      if (fallbackList.length > 0) {
        return fallbackList;
      }
    }

    for (const val of Object.values(record)) {
      const anyList = normalizeRawList(val, targetLang);
      if (anyList.length > 0) {
        return anyList;
      }
    }
  }

  return [];
}
