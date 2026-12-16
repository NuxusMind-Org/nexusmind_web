import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LanguageCode } from '@/libs/i18n';
import {
  extractLocaleFromPathname,
  localizePath,
  normalizeLocale,
} from '@/utils/localePath';

/**
 * Resolves the active locale, always prioritizing the explicit URL prefix (`/:lang`)
 * over i18next state so localized URLs are the single source of truth.
 */
export function useActiveLocale(): LanguageCode {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();

  const urlLocale = extractLocaleFromPathname(pathname);
  if (urlLocale) return urlLocale;

  return normalizeLocale(i18n.resolvedLanguage || i18n.language);
}

/**
 * Returns a helper that prefixes public routes with the active `/:lang` prefix
 * while leaving private/auth/callback routes untouched.
 */
export function useLocalePath() {
  const lang = useActiveLocale();
  return useCallback((path: string) => localizePath(path, lang), [lang]);
}
