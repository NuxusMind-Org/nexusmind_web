import { apiClient } from './client';
import type { SiteSettingsResponseDto } from './types';

export const siteSettingsApi = {
  getScripts: async (): Promise<SiteSettingsResponseDto> => {
    const response = await apiClient.get<SiteSettingsResponseDto>('/site-settings/scripts');
    return response.data;
  },
};
