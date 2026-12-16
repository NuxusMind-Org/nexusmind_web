import type { LanguageCode } from '@/libs/i18n';

export const SUPPORTED_LOCALES: readonly LanguageCode[] = ['az', 'en', 'ru'] as const;
export const DEFAULT_LOCALE: LanguageCode = 'az';

const OG_LOCALE_MAP: Record<LanguageCode, string> = {
  az: 'az_AZ',
  en: 'en_US',
  ru: 'ru_RU',
};

const PUBLIC_LOCALIZED_EXACT = new Set([
  '/',
  '/about',
  '/faq',
  '/terms',
  '/privacy-policy',
  '/experts',
  '/blog',
  '/news',
  '/gallery',
  '/trainings',
]);

const PUBLIC_LOCALIZED_PREFIXES = ['/experts/', '/psychologist/', '/blog/', '/news/'];

export function isSupportedLocale(value?: string | null): value is LanguageCode {
  return value === 'az' || value === 'en' || value === 'ru';
}

export function normalizeLocale(value?: string | null): LanguageCode {
  if (!value) return DEFAULT_LOCALE;
  const short = value.trim().slice(0, 2).toLowerCase();
  return isSupportedLocale(short) ? short : DEFAULT_LOCALE;
}

/**
 * Extracts a supported locale prefix (`az`, `en`, `ru`) from a pathname, or `null` if unprefixed.
 */
export function extractLocaleFromPathname(pathname?: string | null): LanguageCode | null {
  if (!pathname) return null;
  const clean = pathname.split('?')[0].split('#')[0];
  const match = clean.match(/^\/(az|en|ru)(?:\/|$)/i);
  if (!match) return null;
  const candidate = match[1].toLowerCase();
  return isSupportedLocale(candidate) ? candidate : null;
}

/**
 * Strips a leading `/az`, `/en`, or `/ru` prefix from a pathname, returning `'/'` for locale roots.
 */
export function stripLocalePrefix(pathname?: string | null): string {
  if (!pathname) return '/';
  const clean = pathname.split('?')[0].split('#')[0];
  const stripped = clean.replace(/^\/(az|en|ru)(?=\/|$)/i, '');
  if (!stripped || stripped === '/') return '/';
  const normalized = stripped.startsWith('/') ? stripped : `/${stripped}`;
  return normalized.replace(/\/+$/, '') || '/';
}

/**
 * Returns true if the given unprefixed pathname belongs to the localized public SEO route tree.
 * Auth, sessions, profile, settings, journal, mini-games, and payment/invite callbacks return false.
 */
export function isPublicLocalizedPath(pathname?: string | null): boolean {
  const unprefixed = stripLocalePrefix(pathname);
  if (PUBLIC_LOCALIZED_EXACT.has(unprefixed)) return true;
  return PUBLIC_LOCALIZED_PREFIXES.some((prefix) => unprefixed.startsWith(prefix));
}

/**
 * Prefixes public SEO paths with `/:lang` while keeping private/auth/callback routes unprefixed.
 * Preserves `#hash` and `?search` segments.
 */
export function localizePath(path: string, lang: LanguageCode = DEFAULT_LOCALE): string {
  if (!path) return `/${lang}`;
  if (/^(https?:|mailto:|tel:)/i.test(path)) return path;

  // Bare hash anchor (e.g., "#experts") resolves against localized homepage
  if (path.startsWith('#')) {
    return `/${lang}${path}`;
  }

  const hashIdx = path.indexOf('#');
  const hash = hashIdx >= 0 ? path.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? path.slice(0, hashIdx) : path;

  const queryIdx = withoutHash.indexOf('?');
  const query = queryIdx >= 0 ? withoutHash.slice(queryIdx) : '';
  const rawPathname = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;

  const unprefixed = stripLocalePrefix(rawPathname);
  if (!isPublicLocalizedPath(unprefixed)) {
    return path;
  }

  const targetPathname = unprefixed === '/' ? `/${lang}` : `/${lang}${unprefixed}`;
  return `${targetPathname}${query}${hash}`;
}

/**
 * Switches the language prefix on an existing localized pathname (preserving query & hash).
 * Returns `null` if the current pathname is not a localized public route.
 */
export function switchLocaleInUrl(
  pathname: string,
  targetLang: LanguageCode,
  search = '',
  hash = ''
): string | null {
  const currentLocale = extractLocaleFromPathname(pathname);
  const unprefixed = stripLocalePrefix(pathname);
  if (!currentLocale && !isPublicLocalizedPath(unprefixed)) {
    return null;
  }
  const nextPath = unprefixed === '/' ? `/${targetLang}` : `/${targetLang}${unprefixed}`;
  return `${nextPath}${search}${hash}`;
}

export function getOgLocale(lang: LanguageCode): string {
  return OG_LOCALE_MAP[lang] || OG_LOCALE_MAP[DEFAULT_LOCALE];
}

export function getAlternateOgLocales(lang: LanguageCode): string[] {
  return SUPPORTED_LOCALES.filter((code) => code !== lang).map((code) => OG_LOCALE_MAP[code]);
}
