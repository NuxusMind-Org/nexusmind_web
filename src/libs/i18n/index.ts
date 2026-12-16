import i18n, { type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import azTranslations from './locales/az.json';
import enTranslations from './locales/en.json';
import ruTranslations from './locales/ru.json';

export type LanguageCode = 'az' | 'en' | 'ru';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'az', label: 'Azərbaycanca', shortLabel: 'Az' },
  { code: 'en', label: 'English', shortLabel: 'En' },
  { code: 'ru', label: 'Русский', shortLabel: 'Ru' },
];

export const resources = {
  az: { translation: azTranslations },
  en: { translation: enTranslations },
  ru: { translation: ruTranslations },
} as const;

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

function getInitialUrlLocale(): LanguageCode | null {
  if (!isBrowser) return null;
  const match = window.location.pathname.match(/^\/(az|en|ru)(?:\/|$)/i);
  if (!match) return null;
  const code = match[1].toLowerCase();
  if (code === 'az' || code === 'en' || code === 'ru') return code;
  return null;
}

const initialUrlLocale = getInitialUrlLocale();
const isSSRHydratedDocument =
  isBrowser && Boolean(document.getElementById('root')?.hasAttribute('data-ssr'));

// Only run browser LanguageDetector on unprefixed private SPA routes (never override localized URLs)
if (isBrowser && !initialUrlLocale && !isSSRHydratedDocument) {
  i18n.use(LanguageDetector);
}

i18n.use(initReactI18next).init({
  resources,
  // On localized URLs (e.g. /en/about, /ru/faq), the URL prefix is always the single source of truth
  // so SSR HTML and initial client hydration match 100%.
  lng: initialUrlLocale ?? (isSSRHydratedDocument || !isBrowser ? 'az' : undefined),
  fallbackLng: 'az',
  supportedLngs: ['az', 'en', 'ru'],
  detection:
    isBrowser && !initialUrlLocale
      ? {
          order: ['localStorage', 'navigator'],
          lookupLocalStorage: 'i18nextLng',
          caches: ['localStorage'],
        }
      : undefined,
  interpolation: {
    escapeValue: false,
  },
});

/**
 * Creates an isolated per-request i18next instance for Node SSR so concurrent
 * requests in different languages never mutate or leak global state.
 */
export function createServerI18n(lang: LanguageCode = 'az'): I18nInstance {
  const instance = i18n.createInstance();
  void instance.use(initReactI18next).init({
    resources,
    lng: lang,
    fallbackLng: 'az',
    supportedLngs: ['az', 'en', 'ru'],
    interpolation: {
      escapeValue: false,
    },
  });
  return instance;
}

/**
 * Restores the user's saved client language preference ONLY on unprefixed
 * private SPA routes (e.g. /login, /sessions, /profile). Localized public URLs
 * (`/az/...`, `/en/...`, `/ru/...`) are strictly driven by the URL prefix.
 */
export function syncPreferredClientLanguage(): void {
  if (!isBrowser) return;
  if (getInitialUrlLocale() !== null) return;
  try {
    const saved = window.localStorage.getItem('i18nextLng');
    if (saved) {
      const short = saved.slice(0, 2).toLowerCase() as LanguageCode;
      if ((short === 'az' || short === 'en' || short === 'ru') && i18n.language !== short) {
        void i18n.changeLanguage(short);
      }
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
}

if (isBrowser) {
  i18n.on('languageChanged', (lng) => {
    try {
      const short = lng.slice(0, 2).toLowerCase();
      if (short === 'az' || short === 'en' || short === 'ru') {
        window.localStorage.setItem('i18nextLng', short);
        document.documentElement.lang = short;
      }
    } catch {
      // Ignore storage write errors
    }
  });
}

export default i18n;
