import { apiClient } from './client';
import type { UniversalSearchParams, UniversalSearchResponse } from './types';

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

    const response = await apiClient.get<UniversalSearchResponse>('/search', {
      params: queryParams,
      signal,
    });
    return response.data;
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
