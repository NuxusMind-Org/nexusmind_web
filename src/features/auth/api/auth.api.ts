import { apiClient } from '@/api/client';
import type {
  LoginRequest,
  DoctorLoginRequest,
  AuthResponse,
  PasientRegisterDto,
  ChangePasswordRequest,
  VerifyOtpRequest,
  ForgotPasswordRequest,
  ResetPasswordWithOtpRequest,
  RefreshTokenRequest,
  AdminLoginRequest,
  PatientMood,
  PasientRegisterEntity,
} from '@/api/types';

export const authApi = {
  login: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/login', data);
    return response.data;
  },

  uploadRegistrationImage: async (file: Blob | File): Promise<string> => {
    const formData = new FormData();
    if (file instanceof File) {
      formData.append('file', file);
    } else {
      formData.append('file', file, 'face_capture.jpg');
    }
    const response = await apiClient.post('/auth/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    if (typeof response.data === 'string') {
      return response.data;
    }
    if (response.data && typeof response.data === 'object') {
      return (
        (response.data as any).url ||
        (response.data as any).imageUrl ||
        (response.data as any).registrationImageUrl ||
        String(response.data)
      );
    }
    return String(response.data);
  },

  register: async (data: PasientRegisterDto): Promise<string> => {
    const response = await apiClient.post<string>('/auth/add', data);
    return response.data;
  },

  getUserById: async (id: number): Promise<PasientRegisterDto> => {
    const response = await apiClient.get<PasientRegisterDto>(`/auth/${id}`);
    return response.data;
  },

  updateUser: async (id: number, data: PasientRegisterDto): Promise<string> => {
    const response = await apiClient.put<string>(`/auth/${id}`, data);
    return response.data;
  },

  deleteUser: async (id: number): Promise<string> => {
    const response = await apiClient.delete<string>(`/auth/${id}`);
    return response.data;
  },

  updateMood: async (patientId: number, mood: PatientMood): Promise<void> => {
    await apiClient.put(`/auth/${patientId}/mood`, null, {
      params: { mood },
    });
  },

  /**
   * Calls GET /auth (OpenAPI operationId: getAllUsers -> PasientRegisterDto[]).
   * Typed defensively to handle either an array or a legacy single-entity response.
   */
  getMe: async (): Promise<PasientRegisterDto[] | PasientRegisterEntity | string> => {
    const response = await apiClient.get<PasientRegisterDto[] | PasientRegisterEntity | string>('/auth');
    return response.data;
  },

  validateToken: async (): Promise<boolean> => {
    const response = await apiClient.get<boolean>('/auth/validate');
    return response.data;
  },

  changePassword: async (data: ChangePasswordRequest): Promise<string> => {
    const response = await apiClient.put<string>('/auth/change-password', data);
    return response.data;
  },

  forgotPassword: async (data: ForgotPasswordRequest): Promise<string> => {
    const response = await apiClient.post<string>('/auth/forgot-password', data);
    return response.data;
  },

  resetPassword: async (data: ResetPasswordWithOtpRequest): Promise<string> => {
    const response = await apiClient.post<string>('/auth/reset-password', data);
    return response.data;
  },

  refresh: async (data: RefreshTokenRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/refresh', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on server logout
    }
  },

  superAdminLogin: async (data: AdminLoginRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/super-admin-login', data);
    return response.data;
  },

  doctorPanelLogin: async (data: DoctorLoginRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/doctor-panel-login', data);
    return response.data;
  },

  doctorLogin: async (data: LoginRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/doctor-login', data);
    return response.data;
  },

  bpmLogin: async (data: AdminLoginRequest): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/bpm-login', data);
    return response.data;
  },

  verifyOtp: async (data: VerifyOtpRequest): Promise<string> => {
    const response = await apiClient.post<string>('/otp/verify', data);
    return response.data;
  },
};
