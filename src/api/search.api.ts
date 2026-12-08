import { apiClient } from './client';
import type {
  SearchResultRawItem,
  UniversalSearchParams,
  UniversalSearchResponse,
} from './types';

/**
 * The backend returns result buckets at the TOP LEVEL of the payload
 * (e.g. `{ query, content: [...], doctors: [...] }`), even though Swagger
 * documents them under a `results` wrapper. Normalize both shapes into
 * `{ query, results: { [type]: items[] } }` so the UI layer is shape-agnostic.
 */
const normalizeSearchResponse = (raw: unknown): UniversalSearchResponse => {
  if (!raw || typeof raw !== 'object') return { results: {} };
  const data = raw as Record<string, unknown>;
  const query = typeof data.query === 'string' ? data.query : undefined;

  const source =
    data.results && typeof data.results === 'object' && !Array.isArray(data.results)
      ? (data.results as Record<string, unknown>)
      : data;

  const results: Record<string, SearchResultRawItem[]> = {};
  for (const [key, value] of Object.entries(source)) {
    if (key === 'query' || key === 'results') continue;
    if (Array.isArray(value)) {
      results[key] = value as SearchResultRawItem[];
    }
  }

  return { query, results };
};

export const searchApi = {
  search: async (
    params: UniversalSearchParams,
    signal?: AbortSignal
  ): Promise<UniversalSearchResponse> => {
    const queryParams: Record<string, string | number> = {
      q: params.q.trim(),
      lang: params.lang ?? 'az',
      page: params.page ?? 0,
      size: params.size ?? 10,
    };

    const cleanedTypes = (params.types ?? [])
      .map((typeKey) => typeKey.trim())
      .filter(Boolean);
    if (cleanedTypes.length > 0) {
      // Backend expects a comma-separated string (e.g. "content,doctors")
      queryParams.types = cleanedTypes.join(',');
    }

    const response = await apiClient.get<unknown>('/search', {
      params: queryParams,
      signal,
    });
    return normalizeSearchResponse(response.data);
  },

  getTypes: async (signal?: AbortSignal): Promise<string[]> => {
    const response = await apiClient.get<string[]>('/search/types', { signal });
    if (!Array.isArray(response.data)) return [];
    return Array.from(
      new Set(
        response.data
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );
  },
};
