import { useContext, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import type { LanguageCode } from '@/libs/i18n';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  extractLocaleFromPathname,
  getAlternateOgLocales,
  getOgLocale,
  isPublicLocalizedPath,
  localizePath,
  stripLocalePrefix,
} from '@/utils/localePath';
import { useActiveLocale } from '@/hooks/useLocale';
import {
  SSRHeadContext,
  type HeadAlternateLink,
  type HeadMetadata,
} from './SSRHeadContext';

export interface SEOProps {
  metaTitle?: string | null;
  metaDescription?: string | null;
  canonicalPath?: string | null;
  slug?: string | number | null;
  schemaMarkup?: string | object | null;
  metaKeywords?: string[] | null;
  contentType?: 'news' | 'blog' | 'gallery' | 'profile' | string;
  image?: string | null;
  noIndex?: boolean;
  /** Optional explicit per-locale paths (e.g. for dynamic detail pages with localized slugs). */
  alternates?: Partial<Record<LanguageCode, string>>;
}

const DEFAULT_SITE_URL = 'https://www.nexusmind.az';
export const DEFAULT_OG_IMAGE_PATH = '/og-default.jpg';

const DEFAULT_TITLES: Record<LanguageCode, string> = {
  az: 'Onlayn psixoloq və psixoloji dəstək | NexusMind',
  en: 'Online Psychologist & Psychological Support | NexusMind',
  ru: 'Онлайн-психолог и психологическая поддержка | NexusMind',
};

const DEFAULT_DESCRIPTIONS: Record<LanguageCode, string> = {
  az: 'Təsdiqlənmiş psixoloqlarla məxfi onlayn və VR konsultasiya seansları. NexusMind ilə istənilən yerdən peşəkar psixoloji dəstək alın.',
  en: 'Confidential online and VR therapy sessions with certified psychologists. Get accessible, professional mental health support anywhere with NexusMind.',
  ru: 'Конфиденциальные онлайн- и VR-консультации с проверенными психологами. Получите профессиональную психологическую помощь из любой точки мира с NexusMind.',
};

function normalizePath(path?: string | null): string {
  if (!path) return '/';
  const withoutHashOrQuery = path.split('#')[0].split('?')[0].trim();
  if (!withoutHashOrQuery || withoutHashOrQuery === '/') return '/';
  const withLeadingSlash = withoutHashOrQuery.startsWith('/')
    ? withoutHashOrQuery
    : `/${withoutHashOrQuery}`;
  return withLeadingSlash.replace(/\/+$/, '') || '/';
}

/**
 * Ensures titles end with `| NexusMind` at most once without duplicating the brand suffix.
 */
export function formatSeoTitle(rawTitle?: string | null, fallback?: string): string {
  const cleaned = (rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback || DEFAULT_TITLES.az;
  if (/nexusmind$/i.test(cleaned)) return cleaned;
  return `${cleaned} | NexusMind`;
}

/**
 * Cleans whitespace/newlines and truncates descriptions cleanly at a word boundary (<= maxLen).
 */
export function truncateMetaDescription(raw?: string | null, maxLen = 160): string {
  if (!raw) return '';
  const compact = raw.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  const sliced = compact.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[,.;:!?-]+$/, '')}…`;
}

function resolveOgImageUrl(image: string | null | undefined, baseUrl: string): string {
  const fallback = `${baseUrl}${DEFAULT_OG_IMAGE_PATH}`;
  if (!image || typeof image !== 'string') return fallback;

  const resolved = resolveMediaUrl(image);
  if (!resolved || resolved.startsWith('data:') || resolved.startsWith('blob:')) {
    return fallback;
  }

  // Local bundled .webp/.svg assets can fail in WhatsApp/LinkedIn/iMessage link previews;
  // prefer the universal 1200x630 JPEG default for local non-JPG/PNG assets.
  if (resolved.startsWith('/') && /\.(webp|svg|avif)(\?|$)/i.test(resolved)) {
    return fallback;
  }

  if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
    return resolved;
  }
  if (resolved.startsWith('//')) {
    return `https:${resolved}`;
  }
  return `${baseUrl}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
}

function applyHeadToDocument(meta: HeadMetadata): void {
  if (typeof document === 'undefined' || !document.head) return;

  // 1. Sync <html lang="...">
  document.documentElement.lang = meta.lang;

  // 2. Guarantee strictly ONE <title> element in <head> and update it in place
  const existingTitles = document.head.querySelectorAll('title');
  if (existingTitles.length > 1) {
    for (let i = 1; i < existingTitles.length; i++) {
      existingTitles[i].remove();
    }
  }
  document.title = meta.title;

  // 3. Cleanly remove ALL stale managed SEO tags (meta, canonical, hreflang, JSON-LD scripts)
  //    plus any stray unmanaged description/canonical/og/twitter tags from previous routes.
  const staleManaged = document.head.querySelectorAll('[data-nm-seo="true"]');
  staleManaged.forEach((node) => node.remove());

  const createTag = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs: Record<string, string>,
    textContent?: string
  ) => {
    const el = document.createElement(tag);
    el.setAttribute('data-nm-seo', 'true');
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, val);
    }
    if (textContent !== undefined) {
      el.textContent = textContent;
    }
    document.head.appendChild(el);
  };

  createTag('meta', { name: 'description', content: meta.description });

  if (meta.keywords) {
    createTag('meta', { name: 'keywords', content: meta.keywords });
  }

  if (meta.noIndex) {
    createTag('meta', { name: 'robots', content: 'noindex, nofollow' });
  }

  createTag('link', { rel: 'canonical', href: meta.canonicalUrl });

  if (!meta.noIndex && meta.alternates.length > 0) {
    for (const alt of meta.alternates) {
      createTag('link', { rel: 'alternate', hreflang: alt.hrefLang, href: alt.href });
    }
  }

  createTag('meta', { property: 'og:site_name', content: meta.ogSiteName });
  createTag('meta', { property: 'og:title', content: meta.ogTitle });
  createTag('meta', { property: 'og:description', content: meta.ogDescription });
  createTag('meta', { property: 'og:url', content: meta.ogUrl });
  createTag('meta', { property: 'og:type', content: meta.ogType });
  createTag('meta', { property: 'og:locale', content: meta.ogLocale });

  for (const altLocale of meta.ogAlternateLocales) {
    createTag('meta', { property: 'og:locale:alternate', content: altLocale });
  }

  createTag('meta', { property: 'og:image', content: meta.ogImage });

  createTag('meta', { name: 'twitter:card', content: meta.twitterCard });
  createTag('meta', { name: 'twitter:title', content: meta.twitterTitle });
  createTag('meta', { name: 'twitter:description', content: meta.twitterDescription });
  createTag('meta', { name: 'twitter:image', content: meta.twitterImage });

  if (meta.jsonLd) {
    createTag('script', { type: 'application/ld+json' }, meta.jsonLd);
  }
}

/**
 * Deterministic SEO head manager for both Vite Node SSR and React 19 client hydration.
 * Renders `null` to JSX so React 19 never duplicates `<title>` or `<meta>` nodes in `<head>`.
 */
export const SEO = ({
  metaTitle,
  metaDescription,
  canonicalPath: explicitCanonicalPath,
  slug,
  schemaMarkup,
  metaKeywords,
  contentType,
  image,
  noIndex = false,
  alternates: explicitAlternates,
}: SEOProps) => {
  const location = useLocation();
  const activeLang = useActiveLocale();
  const ssrCollector = useContext(SSRHeadContext);

  const rawBaseUrl = import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL;
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');

  const displayTitle = formatSeoTitle(metaTitle, DEFAULT_TITLES[activeLang]);
  const displayDescription =
    truncateMetaDescription(metaDescription, 160) || DEFAULT_DESCRIPTIONS[activeLang];

  const validKeywords = Array.isArray(metaKeywords)
    ? metaKeywords.map((k) => k.trim()).filter(Boolean)
    : [];
  const keywordsContent = validKeywords.length > 0 ? validKeywords.join(', ') : undefined;

  const getRoutePrefix = (type?: string) => {
    switch (type) {
      case 'news':
        return 'news';
      case 'blog':
        return 'blog';
      case 'gallery':
        return 'gallery';
      case 'profile':
        return 'experts';
      default:
        return type || '';
    }
  };

  let resolvedPath: string;
  if (explicitCanonicalPath && explicitCanonicalPath.trim() !== '') {
    const normalizedExplicit = normalizePath(explicitCanonicalPath);
    resolvedPath =
      extractLocaleFromPathname(normalizedExplicit) !== null
        ? normalizedExplicit
        : localizePath(normalizedExplicit, activeLang);
  } else if (slug !== undefined && slug !== null && String(slug).trim() !== '') {
    const routePrefix = getRoutePrefix(contentType);
    const trimmedSlug = String(slug).trim().replace(/^\/+/, '');
    const rawDetailPath = routePrefix ? `/${routePrefix}/${trimmedSlug}` : `/${trimmedSlug}`;
    resolvedPath = localizePath(normalizePath(rawDetailPath), activeLang);
  } else {
    resolvedPath = normalizePath(location.pathname);
  }

  const canonicalUrl = `${baseUrl}${resolvedPath}`;

  // Build bidirectional hreflang alternates ONLY for indexable localized public routes
  const alternateLinks: HeadAlternateLink[] = [];
  const isLocalizedRoute =
    extractLocaleFromPathname(resolvedPath) !== null || isPublicLocalizedPath(resolvedPath);

  if (!noIndex && isLocalizedRoute) {
    const baseUnprefixed = stripLocalePrefix(resolvedPath);
    const resolvedByLang: Record<LanguageCode, string> = {
      az: `${baseUrl}${
        explicitAlternates?.az
          ? normalizePath(explicitAlternates.az)
          : localizePath(baseUnprefixed, 'az')
      }`,
      en: `${baseUrl}${
        explicitAlternates?.en
          ? normalizePath(explicitAlternates.en)
          : localizePath(baseUnprefixed, 'en')
      }`,
      ru: `${baseUrl}${
        explicitAlternates?.ru
          ? normalizePath(explicitAlternates.ru)
          : localizePath(baseUnprefixed, 'ru')
      }`,
    };

    for (const code of SUPPORTED_LOCALES) {
      alternateLinks.push({ hrefLang: code, href: resolvedByLang[code] });
    }
    alternateLinks.push({ hrefLang: 'x-default', href: resolvedByLang[DEFAULT_LOCALE] });
  }

  const ogType =
    contentType === 'news' || contentType === 'blog'
      ? 'article'
      : contentType === 'profile'
        ? 'profile'
        : 'website';

  const ogImage = resolveOgImageUrl(image, baseUrl);

  let jsonLd: string | undefined;
  if (schemaMarkup) {
    if (typeof schemaMarkup === 'object') {
      jsonLd = JSON.stringify(schemaMarkup);
    } else if (typeof schemaMarkup === 'string') {
      const trimmed = schemaMarkup.trim();
      if (trimmed) {
        try {
          jsonLd = JSON.stringify(JSON.parse(trimmed));
        } catch (error) {
          console.warn(`[SEO] Failed to parse schemaMarkup for "${resolvedPath}":`, error);
        }
      }
    }
  }

  const snapshot: HeadMetadata = {
    lang: activeLang,
    title: displayTitle,
    description: displayDescription,
    keywords: keywordsContent,
    noIndex,
    canonicalUrl,
    alternates: alternateLinks,
    ogSiteName: 'NexusMind',
    ogTitle: displayTitle,
    ogDescription: displayDescription,
    ogUrl: canonicalUrl,
    ogType,
    ogLocale: getOgLocale(activeLang),
    ogAlternateLocales: getAlternateOgLocales(activeLang),
    ogImage,
    twitterCard: 'summary_large_image',
    twitterTitle: displayTitle,
    twitterDescription: displayDescription,
    twitterImage: ogImage,
    jsonLd,
  };

  // Synchronous capture during SSR
  if (ssrCollector) {
    ssrCollector.head = snapshot;
  }

  // Deterministic client DOM reconciliation on mount & every route/language change
  const alternatesSignature = alternateLinks.map((a) => `${a.hrefLang}=${a.href}`).join('|');

  useEffect(() => {
    applyHeadToDocument(snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    snapshot.lang,
    snapshot.title,
    snapshot.description,
    snapshot.keywords,
    snapshot.noIndex,
    snapshot.canonicalUrl,
    alternatesSignature,
    snapshot.ogType,
    snapshot.ogLocale,
    snapshot.ogImage,
    snapshot.jsonLd,
  ]);

  return null;
};

export default SEO;
