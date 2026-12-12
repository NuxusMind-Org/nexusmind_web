import { apiClient } from './client';
import { buildPageableParams, SPRING_PARAMS_SERIALIZER } from './utils/pageable';
import type {
  TrainingRequest,
  TrainingResponse,
  PageTrainingResponse,
  TrainingTypeCountResponse,
  TrainingType,
  Pageable,
} from './types';

export const trainingsApi = {
  search: async (params?: {
    type?: TrainingType;
    search?: string;
    page?: number;
    size?: number;
    sort?: string[];
    pageable?: Pageable;
  }): Promise<PageTrainingResponse> => {
    const pageable = params?.pageable || {
      page: params?.page ?? 0,
      size: params?.size ?? 10,
      sort: params?.sort,
    };
    const queryParams: Record<string, unknown> = {
      ...buildPageableParams(pageable),
    };
    if (params?.type) queryParams.type = params.type;
    if (params?.search) queryParams.search = params.search;

    const response = await apiClient.get<PageTrainingResponse>('/trainings', {
      params: queryParams,
      paramsSerializer: SPRING_PARAMS_SERIALIZER,
    });
    return response.data;
  },

  create: async (data: TrainingRequest): Promise<TrainingResponse> => {
    const response = await apiClient.post<TrainingResponse>('/trainings', data);
    return response.data;
  },

  update: async (id: number, data: TrainingRequest): Promise<TrainingResponse> => {
    const response = await apiClient.put<TrainingResponse>(`/trainings/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/trainings/${id}`);
  },

  register: async (trainingId: number): Promise<void> => {
    await apiClient.post(`/trainings/${trainingId}/register`);
  },

  unregister: async (trainingId: number): Promise<void> => {
    await apiClient.delete(`/trainings/${trainingId}/register`);
  },

  getTypeCounts: async (): Promise<TrainingTypeCountResponse[]> => {
    const response = await apiClient.get<TrainingTypeCountResponse[]>('/trainings/type-counts');
    return response.data;
  },

  getPopularTags: async (limit?: number): Promise<string[]> => {
    const response = await apiClient.get<string[]>('/trainings/popular-tags', {
      params: limit !== undefined ? { limit } : undefined,
    });
    return response.data;
  },

  getCalendar: async (year: number, month: number): Promise<TrainingResponse[]> => {
    const response = await apiClient.get<TrainingResponse[]>('/trainings/calendar', {
      params: { year, month },
    });
    return response.data;
  },
};
