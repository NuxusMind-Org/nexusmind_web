import type { TFunction } from 'i18next';
import type {
  LocalizedListValue,
  LocalizedText,
  SearchResultRawItem,
  UniversalSearchResponse,
} from '@/api/types';
import { PATHS } from '@/routes/paths';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import { getLocalizedList, getLocalizedTitle, type SupportedLang } from '@/utils/multilingual';

export type CanonicalSearchKind =
  | 'doctors'
  | 'blogs'
  | 'news'
  | 'trainings'
  | 'gallery'
  | 'faq'
  | 'journal'
  | 'content'
  | 'pages'
  | 'other';

export interface MappedSearchItem {
  id: string;
  typeKey: string;
  kind: CanonicalSearchKind;
  title: string;
  description: string;
  path: string;
  scrollId?: string;
  icon: string;
  imageUrl?: string;
  badge?: string;
}

export interface SearchResultGroup {
  typeKey: string;
  items: MappedSearchItem[];
}

export interface MergedSearchResults {
  groups: SearchResultGroup[];
  flatResults: MappedSearchItem[];
  totalCount: number;
}

// Legacy/removed entity types that no longer have routes in the web app
const EXCLUDED_SEARCH_TYPES = new Set([
  'article',
  'articles',
  'meqale',
  'meqaleler',
  'məqalə',
  'məqalələr',
]);

const KIND_ICONS: Record<CanonicalSearchKind, string> = {
  doctors: 'lucide:user-round',
  blogs: 'lucide:pen-line',
  news: 'lucide:newspaper',
  trainings: 'lucide:graduation-cap',
  gallery: 'lucide:image',
  faq: 'lucide:help-circle',
  journal: 'lucide:notebook-pen',
  content: 'lucide:file-text',
  pages: 'lucide:compass',
  other: 'lucide:file-text',
};

const normalizeKey = (value?: unknown): string => {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
};

export function isExcludedSearchType(typeKey: string): boolean {
  return EXCLUDED_SEARCH_TYPES.has(normalizeKey(typeKey));
}

// Types that the backend only serves to authenticated users (401 otherwise)
const AUTH_ONLY_SEARCH_TYPES = new Set(['journal', 'journals']);

export function isAuthOnlySearchType(typeKey: string): boolean {
  return AUTH_ONLY_SEARCH_TYPES.has(normalizeKey(typeKey));
}

export function filterSupportedSearchTypes(
  types: string[],
  isAuthenticated = true
): string[] {
  return types.filter(
    (typeKey) =>
      !isExcludedSearchType(typeKey) && (isAuthenticated || !isAuthOnlySearchType(typeKey))
  );
}

const mapKeyToCanonicalKind = (rawKey: string): CanonicalSearchKind | null => {
  const key = normalizeKey(rawKey);
  if (!key) return null;

  if (
    key === 'doctors' ||
    key === 'doctor' ||
    key === 'psychologists' ||
    key === 'psychologist' ||
    key === 'experts' ||
    key === 'expert' ||
    key === 'psixoloq' ||
    key === 'psixoloqlar'
  ) {
    return 'doctors';
  }
  if (key === 'blogs' || key === 'blog' || key === 'bloq' || key === 'bloqlar') {
    return 'blogs';
  }
  if (
    key === 'news' ||
    key === 'xeber' ||
    key === 'xeberler' ||
    key === 'xəbər' ||
    key === 'xəbərlər'
  ) {
    return 'news';
  }
  if (
    key === 'trainings' ||
    key === 'training' ||
    key === 'telim' ||
    key === 'telimler' ||
    key === 'təlim' ||
    key === 'təlimlər'
  ) {
    return 'trainings';
  }
  if (key === 'gallery' || key === 'media' || key === 'qalereya') {
    return 'gallery';
  }
  if (key === 'faq' || key === 'faqs') {
    return 'faq';
  }
  if (key === 'journal' || key === 'journals' || key === 'gundelik') {
    return 'journal';
  }
  if (key === 'content' || key === 'contents') {
    return 'content';
  }
  if (key === 'page' || key === 'pages') {
    return 'pages';
  }

  return null;
};

const extractItemSubtype = (item: SearchResultRawItem): string => {
  const candidates = [
    item.contentType,
    item.entityType,
    item.itemType,
    item.resourceType,
    item.sourceType,
    item.type,
    item.kind,
    item.source,
  ];
  for (const candidate of candidates) {
    const normalized = normalizeKey(candidate);
    if (normalized) return normalized;
  }
  return '';
};

const resolveCanonicalKind = (
  typeKey: string,
  item: SearchResultRawItem
): CanonicalSearchKind | 'excluded' => {
  if (isExcludedSearchType(typeKey)) return 'excluded';

  const subtype = extractItemSubtype(item);
  if (subtype && isExcludedSearchType(subtype)) return 'excluded';

  const groupKind = mapKeyToCanonicalKind(typeKey);
  if (groupKind && groupKind !== 'content') {
    return groupKind;
  }

  if (subtype) {
    const subKind = mapKeyToCanonicalKind(subtype);
    if (subKind) return subKind;
  }

  // Heuristic fallback for untagged items inside a polymorphic "content" bucket
  if (item.trainingDate !== undefined || item.priceAzn !== undefined) return 'trainings';
  if (item.mediaType !== undefined || item.thumbnailUrl !== undefined) return 'gallery';
  if (item.surname !== undefined || item.experienceYear !== undefined || item.specializations !== undefined) {
    return 'doctors';
  }
  if (item.authorName !== undefined) return 'blogs';
  if (item.viewCount !== undefined || item.readTimeMinutes !== undefined) return 'news';

  return groupKind ?? 'other';
};

const sanitizeText = (text: string): string => {
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
};

const extractLocalizedField = (value: unknown, lang: SupportedLang): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return sanitizeText(value);
  if (typeof value === 'object') {
    return sanitizeText(getLocalizedTitle(value as LocalizedText, lang, ''));
  }
  return '';
};

const extractEntityId = (item: SearchResultRawItem): string => {
  const candidates = [
    item.id,
    item.entityId,
    item.doctorId,
    item.blogId,
    item.newsId,
    item.xeberId,
    item.trainingId,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return String(candidate);
    }
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return '';
};

const resolveItemPath = (
  kind: CanonicalSearchKind,
  entityId: string,
  item: SearchResultRawItem
): string => {
  const explicitRoute =
    typeof item.path === 'string'
      ? item.path.trim()
      : typeof item.url === 'string'
        ? item.url.trim()
        : '';

  if (
    explicitRoute.startsWith('/') &&
    !explicitRoute.startsWith('/articles') &&
    !explicitRoute.startsWith('/meqale')
  ) {
    return explicitRoute;
  }

  switch (kind) {
    case 'doctors':
      return entityId ? `${PATHS.EXPERTS}/${entityId}` : PATHS.EXPERTS;
    case 'blogs':
      return entityId ? `${PATHS.BLOG}/${entityId}` : PATHS.BLOG;
    case 'news':
      return entityId ? `${PATHS.NEWS}/${entityId}` : PATHS.NEWS;
    case 'trainings':
      return PATHS.TRAININGS;
    case 'gallery':
      return PATHS.GALLERY;
    case 'faq':
      return PATHS.FAQ;
    case 'journal':
      return PATHS.JOURNAL;
    default:
      return PATHS.HOME;
  }
};

const extractItemTitle = (
  kind: CanonicalSearchKind,
  item: SearchResultRawItem,
  lang: SupportedLang
): string => {
  if (kind === 'doctors') {
    const fullName = extractLocalizedField(item.fullName, lang);
    if (fullName) return fullName;

    const combined = [
      extractLocalizedField(item.name, lang),
      extractLocalizedField(item.surname, lang),
    ]
      .filter(Boolean)
      .join(' ');
    if (combined) return combined;
  }

  const candidates = [
    item.title,
    item.titleDto,
    item.name,
    item.headline,
    item.label,
    item.question,
    item.username,
    item.slug,
  ];

  for (const candidate of candidates) {
    const resolved = extractLocalizedField(candidate, lang);
    if (resolved) return resolved;
  }

  if (kind === 'journal') {
    const journalTitle =
      extractLocalizedField(item.moodLabel, lang) ||
      extractLocalizedField(item.entryDate, lang) ||
      extractLocalizedField(item.thoughts, lang);
    if (journalTitle) return journalTitle;
  }

  return '';
};

const extractItemDescription = (
  kind: CanonicalSearchKind,
  item: SearchResultRawItem,
  lang: SupportedLang,
  title: string
): string => {
  if (kind === 'doctors') {
    const role =
      extractLocalizedField(item.title, lang) ||
      extractLocalizedField(item.major, lang) ||
      extractLocalizedField(item.specialty, lang);
    const bio =
      extractLocalizedField(item.bio, lang) ||
      extractLocalizedField(item.description, lang) ||
      extractLocalizedField(item.shortDescription, lang);

    if (role && bio && role.toLowerCase() !== bio.toLowerCase()) {
      return `${role} — ${bio}`;
    }
    if (role) return role;
    if (bio) return bio;

    const specs = getLocalizedList(item.specializations as LocalizedListValue, lang);
    if (specs.length > 0) return specs.slice(0, 3).join(', ');
  }

  const candidates = [
    item.shortDescription,
    item.description,
    item.snippet,
    item.summary,
    item.introText,
    item.excerpt,
    item.answer,
    item.thoughts,
    item.subtitle,
    item.location,
    item.categoryLabel,
    item.category,
    item.authorName,
  ];

  for (const candidate of candidates) {
    const resolved = extractLocalizedField(candidate, lang);
    if (resolved && resolved.toLowerCase() !== title.toLowerCase()) {
      return resolved;
    }
  }

  return '';
};

const extractItemImage = (item: SearchResultRawItem): string | undefined => {
  const candidates = [
    item.profileImageUrl,
    item.imageUrl,
    item.thumbnailUrl,
    item.coverImageUrl,
    item.avatarUrl,
    item.image,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' || Array.isArray(candidate)) {
      const resolved = resolveMediaUrl(candidate as string | string[]);
      if (resolved) return resolved;
    }
  }

  return undefined;
};

/**
 * Maps a single raw backend search item into a normalized UI item,
 * or returns null if the item is malformed or belongs to a removed type.
 */
export function mapRawSearchItem(
  typeKey: string,
  item: SearchResultRawItem,
  index: number,
  lang: SupportedLang
): MappedSearchItem | null {
  if (!item || typeof item !== 'object') return null;

  const kind = resolveCanonicalKind(typeKey, item);
  if (kind === 'excluded') return null;

  const title = extractItemTitle(kind, item, lang);
  if (!title) return null;

  const entityId = extractEntityId(item);
  const stableId = entityId || (typeof item.slug === 'string' ? item.slug : String(index));
  const description = extractItemDescription(kind, item, lang, title);
  const path = resolveItemPath(kind, entityId, item);
  const imageUrl = extractItemImage(item);
  const badge =
    extractLocalizedField(item.categoryLabel, lang) ||
    extractLocalizedField(item.category, lang) ||
    undefined;

  return {
    id: `${typeKey}::${stableId}`,
    typeKey,
    kind,
    title,
    description,
    path,
    icon: KIND_ICONS[kind] ?? 'lucide:file-text',
    imageUrl,
    badge,
  };
}

/**
 * Merges one or more paginated UniversalSearchResponse pages into
 * deduplicated type groups and a flat list for keyboard navigation.
 */
export function mergeSearchResponsePages(
  pages: UniversalSearchResponse[],
  lang: SupportedLang
): MergedSearchResults {
  const groupOrder: string[] = [];
  const groupItemsMap = new Map<string, MappedSearchItem[]>();
  const seenIdsPerGroup = new Map<string, Set<string>>();

  for (const page of pages) {
    const results = page?.results;
    if (!results || typeof results !== 'object') continue;

    for (const [typeKey, rawList] of Object.entries(results)) {
      if (isExcludedSearchType(typeKey) || !Array.isArray(rawList)) continue;

      if (!groupItemsMap.has(typeKey)) {
        groupOrder.push(typeKey);
        groupItemsMap.set(typeKey, []);
        seenIdsPerGroup.set(typeKey, new Set());
      }

      const bucket = groupItemsMap.get(typeKey)!;
      const seen = seenIdsPerGroup.get(typeKey)!;

      rawList.forEach((rawItem, idx) => {
        const mapped = mapRawSearchItem(typeKey, rawItem, bucket.length + idx, lang);
        if (!mapped || seen.has(mapped.id)) return;
        seen.add(mapped.id);
        bucket.push(mapped);
      });
    }
  }

  const groups: SearchResultGroup[] = [];
  const flatResults: MappedSearchItem[] = [];

  for (const typeKey of groupOrder) {
    const items = groupItemsMap.get(typeKey) ?? [];
    if (items.length === 0) continue;
    groups.push({ typeKey, items });
    flatResults.push(...items);
  }

  return {
    groups,
    flatResults,
    totalCount: flatResults.length,
  };
}

/**
 * Determines whether a search response page likely has a next page
 * (true if any non-excluded bucket returned at least `pageSize` items).
 */
export function responsePageHasMore(
  page: UniversalSearchResponse | undefined,
  pageSize: number
): boolean {
  const results = page?.results;
  if (!results || typeof results !== 'object') return false;

  return Object.entries(results).some(([typeKey, rawList]) => {
    if (isExcludedSearchType(typeKey) || !Array.isArray(rawList)) return false;
    return rawList.length >= pageSize;
  });
}

/**
 * Returns a human-readable localized label for a backend search type key.
 */
export function getSearchTypeLabel(typeKey: string, t: TFunction): string {
  const canonical = mapKeyToCanonicalKind(typeKey);
  const key = canonical && canonical !== 'other' ? canonical : normalizeKey(typeKey);

  const fallbacks: Record<string, string> = {
    doctors: 'Mütəxəssislər',
    blogs: 'Bloq',
    news: 'Xəbərlər',
    trainings: 'Təlimlər',
    gallery: 'Qalereya',
    content: 'Məzmun',
    faq: 'FAQ',
    journal: 'Gündəlik',
    pages: 'Səhifələr',
  };

  const fallback =
    fallbacks[key] ??
    (typeKey.length > 0 ? typeKey.charAt(0).toUpperCase() + typeKey.slice(1) : typeKey);

  return t(`search.types.${key}`, fallback);
}
