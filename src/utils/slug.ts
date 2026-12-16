const CHAR_MAP: Record<string, string> = {
  // Azerbaijani / Turkish
  ə: 'e',
  Ə: 'e',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  I: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
  ç: 'c',
  Ç: 'c',
  // Russian / Cyrillic
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};

/**
 * Converts Azerbaijani, Turkish, Cyrillic, or Latin text into a clean URL-safe ASCII slug.
 */
export function slugify(input?: string | null, maxLength = 80): string {
  if (!input) return '';

  const transliterated = Array.from(input.trim())
    .map((ch) => {
      if (ch in CHAR_MAP) return CHAR_MAP[ch];
      const lower = ch.toLowerCase();
      if (lower in CHAR_MAP) return CHAR_MAP[lower];
      return lower;
    })
    .join('');

  const normalized = transliterated
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength).replace(/-+$/, '');
}

/**
 * Ensures a slug cleanly encodes the numeric ID suffix `<slug>-<id>` without duplicating it.
 */
function appendIdToSlug(baseSlug: string, id: number | string): string {
  const numericId = String(id).trim();
  const cleanBase = slugify(baseSlug);
  if (!cleanBase) return numericId;
  if (cleanBase === numericId || cleanBase.endsWith(`-${numericId}`)) {
    return cleanBase;
  }
  return `${cleanBase}-${numericId}`;
}

import type { LanguageCode } from '@/libs/i18n';

export function buildExpertSlug(expert: { id: number | string; name?: string | null; slug?: string | null }): string {
  return appendIdToSlug(expert.slug || expert.name || 'specialist', expert.id);
}

export function buildExpertPath(
  expert: { id: number | string; name?: string | null; slug?: string | null },
  lang: LanguageCode = 'az'
): string {
  return `/${lang}/experts/${buildExpertSlug(expert)}`;
}

export function buildBlogSlug(blog: { id: number | string; slug?: string | null; title?: string | null }): string {
  const candidate = blog.slug && !/^\d+$/.test(blog.slug.trim()) ? blog.slug : blog.title || 'blog';
  return appendIdToSlug(candidate, blog.id);
}

export function buildBlogPath(
  blog: { id: number | string; slug?: string | null; title?: string | null },
  lang: LanguageCode = 'az'
): string {
  return `/${lang}/blog/${buildBlogSlug(blog)}`;
}

export function buildNewsSlug(news: { id: number | string; slug?: string | null; title?: string | null }): string {
  const candidate = news.slug && !/^\d+$/.test(news.slug.trim()) ? news.slug : news.title || 'news';
  return appendIdToSlug(candidate, news.id);
}

export function buildNewsPath(
  news: { id: number | string; slug?: string | null; title?: string | null },
  lang: LanguageCode = 'az'
): string {
  return `/${lang}/news/${buildNewsSlug(news)}`;
}

/**
 * Extracts a positive numeric entity ID from either a bare ID ("12") or a
 * `<slug>-<id>` route parameter ("leyla-rehimova-12"). Returns `null` for
 * pure text slugs without a trailing numeric ID.
 */
export function parseIdFromSlug(param?: string | null): number | null {
  if (!param) return null;
  const trimmed = param.trim();
  if (/^\d+$/.test(trimmed)) {
    const num = Number.parseInt(trimmed, 10);
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  const match = trimmed.match(/-(\d+)$/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}
