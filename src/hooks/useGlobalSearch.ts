import { useEffect, useMemo, useState } from 'react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { searchApi } from '@/api/search.api';
import { useAuthStore } from '@/store/authStore';
import type { UniversalSearchResponse } from '@/api/types';
import {
  STATIC_SEARCH_ITEMS,
  type SearchLanguage,
} from '@/data/staticSearchData';
import {
  filterSupportedSearchTypes,
  isAuthOnlySearchType,
  mergeSearchResponsePages,
  responsePageHasMore,
  type CanonicalSearchKind,
  type MappedSearchItem,
  type SearchResultGroup,
} from '@/utils/searchMapper';

export const MIN_SEARCH_QUERY_LENGTH = 2;
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_DEBOUNCE_MS = 300;

export interface UseGlobalSearchOptions {
  query: string;
  lang: SearchLanguage;
  selectedTypes?: string[];
  pageSize?: number;
  debounceMs?: number;
  enabled?: boolean;
}

export interface UseGlobalSearchResult {
  groups: SearchResultGroup[];
  flatResults: MappedSearchItem[];
  availableTypes: string[];
  isTypesLoading: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isPlaceholderData: boolean;
  isError: boolean;
  isQueryTooShort: boolean;
  isShowingPopular: boolean;
  hasMore: boolean;
  totalCount: number;
  loadMore: () => void;
  refetch: () => void;
}

const mapStaticCategoryToKind = (category: string): CanonicalSearchKind => {
  switch (category) {
    case 'experts':
      return 'doctors';
    case 'blog':
      return 'blogs';
    case 'news':
      return 'news';
    case 'trainings':
      return 'trainings';
    case 'pages':
      return 'pages';
    default:
      return 'other';
  }
};

/**
 * Universal site-wide search hook backed by:
 * - GET /search/types (cached searchable categories)
 * - GET /search (debounced, abortable, paginated live search)
 *
 * When the query is empty, displays curated popular items instantaneously.
 */
export const useGlobalSearch = ({
  query,
  lang,
  selectedTypes = [],
  pageSize = DEFAULT_PAGE_SIZE,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  enabled = true,
}: UseGlobalSearchOptions): UseGlobalSearchResult => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const trimmedQuery = query.trim();
  const [debouncedQuery, setDebouncedQuery] = useState<string>(trimmedQuery);

  useEffect(() => {
    const delay = trimmedQuery.length === 0 ? 0 : debounceMs;
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmedQuery);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [trimmedQuery, debounceMs]);

  const normalizedSelectedTypes = useMemo(() => {
    return Array.from(
      new Set(
        selectedTypes
          .map((typeKey) => typeKey.trim())
          .filter(Boolean)
          // Guests get 401 for auth-only types (e.g. journal) — never send them
          .filter((typeKey) => isAuthenticated || !isAuthOnlySearchType(typeKey))
      )
    ).sort();
  }, [selectedTypes, isAuthenticated]);

  const selectedTypesKey = normalizedSelectedTypes.join(',');

  // 1. Fetch available searchable types from GET /search/types
  const typesQuery = useQuery<string[]>({
    queryKey: ['search', 'types'],
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
    queryFn: ({ signal }) => searchApi.getTypes(signal),
  });

  const availableTypes = useMemo(
    () => filterSupportedSearchTypes(typesQuery.data ?? [], isAuthenticated),
    [typesQuery.data, isAuthenticated]
  );

  const isShowingPopular = trimmedQuery.length === 0;
  const isQueryTooShort =
    trimmedQuery.length > 0 && trimmedQuery.length < MIN_SEARCH_QUERY_LENGTH;
  const shouldSearchBackend =
    enabled && !isShowingPopular && !isQueryTooShort && debouncedQuery.length >= MIN_SEARCH_QUERY_LENGTH;
  const isDebouncing =
    enabled &&
    trimmedQuery.length >= MIN_SEARCH_QUERY_LENGTH &&
    trimmedQuery !== debouncedQuery;

  // 2. Fetch paginated search results from GET /search
  const searchQuery = useInfiniteQuery<UniversalSearchResponse>({
    queryKey: ['search', 'results', debouncedQuery, lang, selectedTypesKey, pageSize],
    enabled: shouldSearchBackend,
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    queryFn: ({ pageParam, signal }) =>
      searchApi.search(
        {
          q: debouncedQuery,
          lang,
          types: normalizedSelectedTypes.length > 0 ? normalizedSelectedTypes : undefined,
          page: typeof pageParam === 'number' ? pageParam : 0,
          size: pageSize,
        },
        signal
      ),
    getNextPageParam: (lastPage, allPages) => {
      if (responsePageHasMore(lastPage, pageSize)) {
        return allPages.length;
      }
      return undefined;
    },
  });

  // Curated popular items for empty query state
  const popularResults = useMemo<MappedSearchItem[]>(() => {
    return STATIC_SEARCH_ITEMS.filter((item) => item.popular).map((item) => ({
      id: item.id,
      typeKey: item.category,
      kind: mapStaticCategoryToKind(item.category),
      title: item.title[lang],
      description: item.description[lang],
      path: item.path,
      scrollId: item.scrollId,
      icon: item.icon,
    }));
  }, [lang]);

  const mergedBackend = useMemo(() => {
    const pages = searchQuery.data?.pages ?? [];
    return mergeSearchResponsePages(pages, lang);
  }, [searchQuery.data?.pages, lang]);

  if (isShowingPopular) {
    return {
      groups: popularResults.length > 0 ? [{ typeKey: 'popular', items: popularResults }] : [],
      flatResults: popularResults,
      availableTypes,
      isTypesLoading: typesQuery.isLoading,
      isLoading: false,
      isFetching: false,
      isFetchingNextPage: false,
      isPlaceholderData: false,
      isError: false,
      isQueryTooShort: false,
      isShowingPopular: true,
      hasMore: false,
      totalCount: popularResults.length,
      loadMore: () => {},
      refetch: () => {},
    };
  }

  if (isQueryTooShort) {
    return {
      groups: [],
      flatResults: [],
      availableTypes,
      isTypesLoading: typesQuery.isLoading,
      isLoading: false,
      isFetching: false,
      isFetchingNextPage: false,
      isPlaceholderData: false,
      isError: false,
      isQueryTooShort: true,
      isShowingPopular: false,
      hasMore: false,
      totalCount: 0,
      loadMore: () => {},
      refetch: () => {},
    };
  }

  const isInitialLoading =
    (searchQuery.isLoading && !searchQuery.data) ||
    (isDebouncing && mergedBackend.totalCount === 0);

  return {
    groups: mergedBackend.groups,
    flatResults: mergedBackend.flatResults,
    availableTypes,
    isTypesLoading: typesQuery.isLoading,
    isLoading: isInitialLoading,
    isFetching: searchQuery.isFetching || isDebouncing,
    isFetchingNextPage: searchQuery.isFetchingNextPage,
    isPlaceholderData: searchQuery.isPlaceholderData,
    isError: searchQuery.isError && !isDebouncing,
    isQueryTooShort: false,
    isShowingPopular: false,
    hasMore: Boolean(searchQuery.hasNextPage) && !searchQuery.isPlaceholderData,
    totalCount: mergedBackend.totalCount,
    loadMore: () => {
      if (searchQuery.hasNextPage && !searchQuery.isFetchingNextPage) {
        void searchQuery.fetchNextPage();
      }
    },
    refetch: () => {
      void searchQuery.refetch();
    },
  };
};
