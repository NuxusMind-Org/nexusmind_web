import { useMutation } from '@tanstack/react-query';
import { authApi } from '../api/auth.api';
import type { ChangePasswordRequest } from '../api/auth.types';

export const useChangePassword = () => {
  return useMutation({
    mutationFn: (data: ChangePasswordRequest): Promise<string> => authApi.changePassword(data),
  });
};
