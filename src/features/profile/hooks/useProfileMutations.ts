import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { profileApi } from '@/api/profile.api';
import type {
  ProfileResponse,
  UpdateEmailRequest,
  UpdateLanguageRequest,
  UpdateNameRequest,
  UpdateProfileStatusRequest,
} from '@/api/types';
import type { CurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { resolveMediaUrl } from '@/utils/mediaUrl';

export const extractApiErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data === 'string' && data.trim()) {
      return data.trim();
    }
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      if (typeof record.message === 'string' && record.message.trim()) {
        return record.message.trim();
      }
      if (typeof record.error === 'string' && record.error.trim()) {
        return record.error.trim();
      }
    }
  }
  return fallback;
};

const applyProfileToUserCache = (queryClient: QueryClient, profile?: ProfileResponse | null) => {
  if (!profile) return;

  queryClient.setQueriesData<CurrentUser | null>({ queryKey: ['user'] }, (prev) => {
    const base: CurrentUser = prev ?? {
      name: '',
      surname: '',
      email: '',
      age: 0,
    };
    return {
      ...base,
      ...(profile.id !== undefined ? { id: profile.id } : {}),
      ...(profile.name !== undefined ? { name: profile.name } : {}),
      ...(profile.surname !== undefined ? { surname: profile.surname } : {}),
      ...(profile.email !== undefined ? { email: profile.email } : {}),
      ...(profile.profileImageUrl !== undefined
        ? { profileImageUrl: resolveMediaUrl(profile.profileImageUrl) }
        : {}),
      ...(profile.status !== undefined ? { status: profile.status } : {}),
      ...(profile.language !== undefined ? { language: profile.language } : {}),
    };
  });
};

export const useUploadProfilePhoto = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File): Promise<ProfileResponse> => profileApi.uploadPhoto(file),
    onSuccess: (profile) => {
      applyProfileToUserCache(queryClient, profile);
    },
  });
};

export const useDeleteProfilePhoto = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (): Promise<void> => profileApi.deletePhoto(),
    onSuccess: () => {
      queryClient.setQueriesData<CurrentUser | null>({ queryKey: ['user'] }, (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          profileImageUrl: undefined,
        };
      });
    },
  });
};

export const useUpdateProfileName = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateNameRequest): Promise<ProfileResponse> => profileApi.updateName(data),
    onSuccess: (profile, variables) => {
      applyProfileToUserCache(queryClient, {
        ...profile,
        name: profile?.name ?? variables.name,
        surname: profile?.surname ?? variables.surname,
      });
    },
  });
};

export const useUpdateProfileEmail = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateEmailRequest): Promise<ProfileResponse> => profileApi.updateEmail(data),
    onSuccess: (profile, variables) => {
      applyProfileToUserCache(queryClient, {
        ...profile,
        email: profile?.email ?? variables.newEmail,
      });
    },
  });
};

export const useUpdateProfileStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateProfileStatusRequest): Promise<ProfileResponse> => profileApi.updateStatus(data),
    onSuccess: (profile, variables) => {
      applyProfileToUserCache(queryClient, {
        ...profile,
        status: profile?.status ?? variables.status,
      });
    },
  });
};

export const useUpdateProfileLanguage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateLanguageRequest): Promise<ProfileResponse> => profileApi.updateLanguage(data),
    onSuccess: (profile, variables) => {
      applyProfileToUserCache(queryClient, {
        ...profile,
        language: profile?.language ?? variables.language,
      });
    },
  });
};
