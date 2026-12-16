import { renderToString } from 'react-dom/server';
import { StaticRouter, Routes, Route } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { dehydrate, type DehydratedState } from '@tanstack/react-query';

import { createServerI18n, type LanguageCode } from '@/libs/i18n';
import { Providers, createAppQueryClient } from '@/app/providers';
import {
  SSRHeadContext,
  renderHeadMetadataToHtml,
  type SSRHeadCollector,
} from '@/components/SSRHeadContext';
import { LandingPage } from '@/features/landing/pages/LandingPage';
import { AboutPage } from '@/features/landing/pages/AboutPage';
import { FaqPage } from '@/features/landing/pages/FaqPage';
import { TermsPage } from '@/features/landing/pages/TermsPage';
import { PrivacyPolicyPage } from '@/features/landing/pages/PrivacyPolicyPage';
import { ExpertsPage } from '@/features/experts/pages/ExpertsPage';
import { PsychologistPage } from '@/features/landing/pages/PsychologistPage';
import { BlogPage } from '@/features/landing/pages/BlogPage';
import { BlogDetailPage } from '@/features/landing/pages/BlogDetailPage';
import { NewsPage } from '@/features/landing/pages/NewsPage';
import { NewsDetailPage } from '@/features/landing/pages/NewsDetailPage';
import { GalleryPage } from '@/features/landing/pages/GalleryPage';
import { TrainingsPage } from '@/features/landing/pages/TrainingsPage';
import { NotFoundPage } from '@/features/landing/pages/NotFoundPage';
import { contentQueryKeys } from '@/features/landing/hooks/useContentQueries';
import { psychologists as fallbackPsychologists } from '@/features/landing/data/psychologists';
import { mapDoctorToPsychologist, resolveDoctorPrice } from '@/utils/mappers';
import { getLocalizedTitle } from '@/utils/multilingual';
import {
  DEFAULT_LOCALE,
  extractLocaleFromPathname,
  localizePath,
  stripLocalePrefix,
} from '@/utils/localePath';
import {
  buildBlogPath,
  buildExpertPath,
  buildNewsPath,
  parseIdFromSlug,
  slugify,
} from '@/utils/slug';
import type {
  BlogResponse,
  DoctorDto,
  DoctorPriceResponse,
  XeberResponseDto,
} from '@/api/types';

export interface SSRRenderResult {
  html: string;
  head: string;
  dehydratedState: DehydratedState;
  statusCode: number;
  lang: LanguageCode;
  redirectTo?: string;
}

const SSR_FETCH_TIMEOUT_MS = 3500;

const STATIC_PUBLIC_PATHS = new Set([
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

function getBackendBaseUrl(): string {
  const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return (
    nodeEnv?.BACKEND_API_URL ||
    nodeEnv?.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    'https://api.nexusmind.az'
  ).replace(/\/+$/, '');
}

async function fetchJson<T>(endpoint: string): Promise<T | null> {
  const baseUrl = getBackendBaseUrl();
  try {
    const response = await fetch(`${baseUrl}${endpoint}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'NexusMind-SSR/1.0',
      },
      signal: AbortSignal.timeout(SSR_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function parseUrlParts(rawUrl: string): { pathname: string; search: string } {
  try {
    const parsed = new URL(rawUrl, 'https://www.nexusmind.az');
    const cleanPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return { pathname: cleanPath, search: parsed.search };
  } catch {
    const [pathPart, queryPart] = rawUrl.split('#')[0].split('?');
    const cleanPath = (pathPart || '/').replace(/\/+$/, '') || '/';
    return { pathname: cleanPath, search: queryPart ? `?${queryPart}` : '' };
  }
}

async function fetchAllDoctorsWithTest(): Promise<DoctorDto[]> {
  const list = await fetchJson<DoctorDto[]>('/doctors');
  const doctors = Array.isArray(list) ? [...list] : [];
  if (!doctors.some((d) => d.id === 2)) {
    const testDoctor = await fetchJson<DoctorDto>('/doctors/2');
    if (testDoctor && !doctors.some((d) => d.id === testDoctor.id)) {
      doctors.push(testDoctor);
    }
  }
  return doctors;
}

function createRedirectResult(
  redirectTo: string,
  lang: LanguageCode,
  queryClient: ReturnType<typeof createAppQueryClient>
): SSRRenderResult {
  return {
    html: '',
    head: '',
    dehydratedState: dehydrate(queryClient),
    statusCode: 301,
    lang,
    redirectTo,
  };
}

export async function render(url: string): Promise<SSRRenderResult> {
  const { pathname, search } = parseUrlParts(url);
  const urlLocale = extractLocaleFromPathname(pathname);
  const lang: LanguageCode = urlLocale ?? DEFAULT_LOCALE;
  const unprefixed = stripLocalePrefix(pathname);
  const queryClient = createAppQueryClient();

  // 1. Immediate single-hop 301 redirect for legacy unprefixed static public paths
  if (urlLocale === null && STATIC_PUBLIC_PATHS.has(unprefixed)) {
    return createRedirectResult(`${localizePath(unprefixed, DEFAULT_LOCALE)}${search}`, DEFAULT_LOCALE, queryClient);
  }

  let statusCode = 200;

  // 2. Route-specific server data prefetching, single-hop canonical redirects, and 404 detection
  if (unprefixed === '/') {
    const doctors = await fetchAllDoctorsWithTest();
    const mapped =
      doctors.length > 0
        ? doctors.map((d) => mapDoctorToPsychologist(d, lang))
        : fallbackPsychologists;
    queryClient.setQueryData(['landing', 'experts', lang], mapped);
  } else if (unprefixed === '/experts') {
    const doctors = await fetchAllDoctorsWithTest();
    if (doctors.length > 0) {
      const priceEntries = await Promise.allSettled(
        doctors.map(async (doc) => {
          if (!doc.id) return null;
          const prices = await fetchJson<DoctorPriceResponse[]>(`/doctors/${doc.id}/prices`);
          return { id: doc.id, price: resolveDoctorPrice(prices ?? undefined) };
        })
      );
      const priceMap = new Map<number, DoctorPriceResponse | null>();
      for (const entry of priceEntries) {
        if (entry.status === 'fulfilled' && entry.value) {
          priceMap.set(entry.value.id, entry.value.price);
        }
      }
      const mapped = doctors.map((doc) =>
        mapDoctorToPsychologist(doc, lang, doc.id ? priceMap.get(doc.id) : null)
      );
      queryClient.setQueryData(['experts', 'list', lang, null], mapped);
    } else {
      queryClient.setQueryData(['experts', 'list', lang, null], []);
    }
  } else if (/^\/(experts|psychologist)\/[^/]+$/.test(unprefixed)) {
    const param = decodeURIComponent(unprefixed.split('/')[2] || '');
    const parsedId = parseIdFromSlug(param);
    if (parsedId !== null) {
      const [doctorDto, prices] = await Promise.all([
        fetchJson<DoctorDto>(`/doctors/${parsedId}`),
        fetchJson<DoctorPriceResponse[]>(`/doctors/${parsedId}/prices`),
      ]);
      if (doctorDto && doctorDto.id) {
        const mapped = mapDoctorToPsychologist(doctorDto, lang);
        const canonicalPath = buildExpertPath(mapped, lang);
        if (pathname !== canonicalPath) {
          return createRedirectResult(`${canonicalPath}${search}`, lang, queryClient);
        }
        queryClient.setQueryData(['doctor', 'detail', parsedId], doctorDto);
        queryClient.setQueryData(['doctor', 'prices', parsedId, null], prices ?? []);
      } else {
        const fallback = fallbackPsychologists.find((p) => p.id === parsedId);
        if (fallback) {
          const canonicalPath = buildExpertPath(fallback, lang);
          if (pathname !== canonicalPath) {
            return createRedirectResult(`${canonicalPath}${search}`, lang, queryClient);
          }
          queryClient.setQueryData(['doctor', 'detail', parsedId], null);
          queryClient.setQueryData(['doctor', 'prices', parsedId, null], []);
        } else {
          statusCode = 404;
          queryClient.setQueryData(['doctor', 'detail', parsedId], null);
          queryClient.setQueryData(['doctor', 'prices', parsedId, null], []);
        }
      }
    } else {
      statusCode = 404;
    }
  } else if (unprefixed === '/blog') {
    const blogs = await fetchJson<BlogResponse[]>('/blog');
    queryClient.setQueryData(contentQueryKeys.blogsList, Array.isArray(blogs) ? blogs : []);
  } else if (/^\/blog\/[^/]+$/.test(unprefixed)) {
    const param = decodeURIComponent(unprefixed.slice('/blog/'.length));
    const allBlogs = await fetchJson<BlogResponse[]>('/blog');
    const blogList = Array.isArray(allBlogs) ? allBlogs : [];
    queryClient.setQueryData(contentQueryKeys.blogsList, blogList);

    let resolvedId = parseIdFromSlug(param);
    if (resolvedId === null && param) {
      const normalized = slugify(param);
      const matched = blogList.find(
        (dto) =>
          (dto.slug && slugify(dto.slug) === normalized) ||
          slugify(getLocalizedTitle(dto.title || dto.titleDto, lang, '')) === normalized
      );
      resolvedId = matched?.id ?? null;
    }

    if (resolvedId !== null) {
      const detail =
        (await fetchJson<BlogResponse>(`/blog/${resolvedId}`)) ??
        blogList.find((b) => b.id === resolvedId) ??
        null;
      if (detail && (detail.id || detail.title)) {
        const title = getLocalizedTitle(detail.title || detail.titleDto, lang, 'NexusMind');
        const canonicalPath = buildBlogPath(
          { id: detail.id ?? resolvedId, slug: detail.slug, title },
          lang
        );
        if (pathname !== canonicalPath) {
          return createRedirectResult(`${canonicalPath}${search}`, lang, queryClient);
        }
        queryClient.setQueryData(contentQueryKeys.blogDetail(resolvedId), detail);
      } else {
        statusCode = 404;
        queryClient.setQueryData(contentQueryKeys.blogDetail(resolvedId), null);
      }
    } else {
      statusCode = 404;
    }
  } else if (unprefixed === '/news') {
    const newsList = await fetchJson<XeberResponseDto[]>('/xeber');
    queryClient.setQueryData(contentQueryKeys.newsList, Array.isArray(newsList) ? newsList : []);
  } else if (/^\/news\/[^/]+$/.test(unprefixed)) {
    const param = decodeURIComponent(unprefixed.slice('/news/'.length));
    const allNews = await fetchJson<XeberResponseDto[]>('/xeber');
    const newsList = Array.isArray(allNews) ? allNews : [];
    queryClient.setQueryData(contentQueryKeys.newsList, newsList);

    let resolvedId = parseIdFromSlug(param);
    if (resolvedId === null && param) {
      const normalized = slugify(param);
      const matched = newsList.find(
        (dto) =>
          (dto.slug && slugify(dto.slug) === normalized) ||
          slugify(getLocalizedTitle(dto.title || dto.titleDto, lang, '')) === normalized
      );
      resolvedId = matched?.id ?? null;
    }

    if (resolvedId !== null) {
      const detail =
        (await fetchJson<XeberResponseDto>(`/xeber/${resolvedId}`)) ??
        newsList.find((n) => n.id === resolvedId) ??
        null;
      if (detail && (detail.id || detail.title)) {
        const title = getLocalizedTitle(detail.title || detail.titleDto, lang, 'NexusMind');
        const canonicalPath = buildNewsPath(
          { id: detail.id ?? resolvedId, slug: detail.slug, title },
          lang
        );
        if (pathname !== canonicalPath) {
          return createRedirectResult(`${canonicalPath}${search}`, lang, queryClient);
        }
        queryClient.setQueryData(contentQueryKeys.newsDetail(resolvedId), detail);
      } else {
        statusCode = 404;
        queryClient.setQueryData(contentQueryKeys.newsDetail(resolvedId), null);
      }
    } else {
      statusCode = 404;
    }
  } else if (!STATIC_PUBLIC_PATHS.has(unprefixed)) {
    // Unknown path under /az/:path*, /en/:path*, /ru/:path* -> real HTTP 404 with noindex
    statusCode = 404;
  }

  const dehydratedState = dehydrate(queryClient);
  const serverI18n = createServerI18n(lang);
  const headCollector: SSRHeadCollector = { head: null };
  const effectiveLocation = `${pathname}${search}`;

  const renderLocalizedRoutes = (prefix: LanguageCode) => (
    <>
      <Route path={`/${prefix}`} element={<LandingPage />} />
      <Route path={`/${prefix}/about`} element={<AboutPage />} />
      <Route path={`/${prefix}/faq`} element={<FaqPage />} />
      <Route path={`/${prefix}/terms`} element={<TermsPage />} />
      <Route path={`/${prefix}/privacy-policy`} element={<PrivacyPolicyPage />} />
      <Route path={`/${prefix}/experts`} element={<ExpertsPage />} />
      <Route
        path={`/${prefix}/experts/:slug`}
        element={statusCode === 404 ? <NotFoundPage /> : <PsychologistPage />}
      />
      <Route
        path={`/${prefix}/psychologist/:id`}
        element={statusCode === 404 ? <NotFoundPage /> : <PsychologistPage />}
      />
      <Route path={`/${prefix}/blog`} element={<BlogPage />} />
      <Route path={`/${prefix}/blog/:slug`} element={<BlogDetailPage />} />
      <Route path={`/${prefix}/news`} element={<NewsPage />} />
      <Route path={`/${prefix}/news/:slug`} element={<NewsDetailPage />} />
      <Route path={`/${prefix}/gallery`} element={<GalleryPage />} />
      <Route path={`/${prefix}/trainings`} element={<TrainingsPage />} />
    </>
  );

  const rawHtml = renderToString(
    <SSRHeadContext.Provider value={headCollector}>
      <I18nextProvider i18n={serverI18n}>
        <Providers queryClient={queryClient} dehydratedState={dehydratedState}>
          <StaticRouter location={effectiveLocation}>
            <Routes>
              {renderLocalizedRoutes('az')}
              {renderLocalizedRoutes('en')}
              {renderLocalizedRoutes('ru')}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </StaticRouter>
        </Providers>
      </I18nextProvider>
    </SSRHeadContext.Provider>
  );

  // Strip any React 19 hoisted <link rel="preload"> prefix so it goes cleanly into <head>
  const leadingPreloadMatch = rawHtml.match(/^((?:<link\b[^>]*\/?>)+)/i);
  const preloadTags = leadingPreloadMatch ? leadingPreloadMatch[1] : '';
  const html = leadingPreloadMatch ? rawHtml.slice(leadingPreloadMatch[1].length) : rawHtml;

  const seoHeadHtml = headCollector.head ? renderHeadMetadataToHtml(headCollector.head) : '';
  const head = [preloadTags, seoHeadHtml].filter(Boolean).join('\n  ');

  return {
    html,
    head,
    dehydratedState,
    statusCode,
    lang,
  };
}
