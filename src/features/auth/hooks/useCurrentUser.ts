import { useQuery } from '@tanstack/react-query';
import { authApi } from '../api/auth.api';
import { getAccessToken, getJwtPayload, getUserId, setUserId } from '@/api/tokenManager';
import type { PasientRegisterDto, PasientRegisterEntity, PatientGender } from '@/api/types';
import { resolveMediaUrl } from '@/utils/mediaUrl';

export interface CurrentUser extends PasientRegisterDto {
  id?: number;
  profileImageUrl?: string;
  status?: string;
  language?: string;
  gender?: PatientGender;
  twoFactorEnabled?: boolean;
  mood?: string;
}

export const useCurrentUser = () => {
  const token = getAccessToken();
  const storedUserId = getUserId();
  const payload = getJwtPayload(token);
  const rawId = storedUserId ?? payload?.id ?? payload?.userId;
  const userId = typeof rawId === 'number' ? rawId : typeof rawId === 'string' ? parseInt(rawId, 10) : undefined;

  return useQuery<CurrentUser | null>({
    queryKey: ['user', userId ?? 'current'],
    queryFn: async (): Promise<CurrentUser | null> => {
      if (!token) return null;

      try {
        // 1. If user ID is available, call GET /auth/{id}
        if (typeof userId === 'number' && !isNaN(userId)) {
          const userDto = await authApi.getUserById(userId);
          const rawProfileImg = (userDto as CurrentUser).profileImageUrl;
          return {
            ...userDto,
            id: userId,
            ...(rawProfileImg ? { profileImageUrl: resolveMediaUrl(rawProfileImg) } : {}),
          };
        }

        // 2. Fallback: call GET /auth (OpenAPI: getAllUsers -> PasientRegisterDto[], or legacy single entity)
        const me = await authApi.getMe();
        if (Array.isArray(me)) {
          const targetEmail = (payload?.email || payload?.sub || '').trim().toLowerCase();
          const matched = targetEmail
            ? me.find((u) => u.email?.trim().toLowerCase() === targetEmail)
            : undefined;
          if (matched) {
            const matchedEntity = matched as CurrentUser;
            if (matchedEntity.id) {
              setUserId(matchedEntity.id);
            }
            return {
              ...matched,
              id: matchedEntity.id ?? userId,
              ...(matchedEntity.profileImageUrl
                ? { profileImageUrl: resolveMediaUrl(matchedEntity.profileImageUrl) }
                : {}),
            };
          }
        } else if (typeof me === 'object' && me !== null) {
          const entity = me as PasientRegisterEntity;
          if (entity.id) {
            setUserId(entity.id);
            const userDto = await authApi.getUserById(entity.id);
            return {
              ...userDto,
              id: entity.id,
              profileImageUrl: resolveMediaUrl(entity.profileImageUrl),
              status: entity.status,
              language: entity.language,
              gender: entity.gender,
              twoFactorEnabled: entity.twoFactorEnabled,
            };
          }

          return {
            name: entity.name || payload?.name || '',
            surname: entity.surname || payload?.surname || '',
            email: entity.email || payload?.email || payload?.sub || '',
            age: entity.age || 0,
            phone: entity.phone,
            id: entity.id,
            profileImageUrl: resolveMediaUrl(entity.profileImageUrl),
            status: entity.status,
            language: entity.language,
            gender: entity.gender,
            twoFactorEnabled: entity.twoFactorEnabled,
          };
        }

        // 3. Fallback to claims in decoded JWT
        if (payload) {
          return {
            name: payload.name || '',
            surname: payload.surname || '',
            email: payload.email || payload.sub || '',
            age: 0,
            id: userId,
          };
        }

        return null;
      } catch (err) {
        console.warn('Failed to fetch current user data:', err);
        // Fallback to decoded JWT claims on network/temporary errors
        if (payload) {
          return {
            name: payload.name || '',
            surname: payload.surname || '',
            email: payload.email || payload.sub || '',
            age: 0,
            id: userId,
          };
        }
        return null;
      }
    },
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
};
