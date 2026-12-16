import { apiClient } from './client';
import type {
  CallInviteResponse,
  JoinCallByInviteRequest,
  JoinTokenResponse,
} from './types';

export const callInvitesApi = {
  /** POST /api/calls/{appointmentId}/invite */
  generateInvite: async (appointmentId: number): Promise<CallInviteResponse> => {
    const response = await apiClient.post<CallInviteResponse>(
      `/api/calls/${appointmentId}/invite`
    );
    return response.data;
  },

  /** POST /api/calls/join/{inviteToken} */
  joinByInvite: async (
    inviteToken: string,
    payload: JoinCallByInviteRequest
  ): Promise<JoinTokenResponse> => {
    const response = await apiClient.post<Record<string, unknown>>(
      `/api/calls/join/${encodeURIComponent(inviteToken)}`,
      payload
    );
    const raw = response.data ?? {};
    const token =
      (typeof raw.token === 'string' && raw.token) ||
      (typeof raw.accessToken === 'string' && raw.accessToken) ||
      (typeof raw.livekitToken === 'string' && raw.livekitToken) ||
      '';
    const serverUrl =
      (typeof raw.serverUrl === 'string' && raw.serverUrl) ||
      (typeof raw.url === 'string' && raw.url) ||
      (typeof raw.wsUrl === 'string' && raw.wsUrl) ||
      (typeof raw.livekitUrl === 'string' && raw.livekitUrl) ||
      '';
    const roomName =
      (typeof raw.roomName === 'string' && raw.roomName) ||
      (typeof raw.room === 'string' && raw.room) ||
      '';

    return { token, serverUrl, roomName };
  },

  /** POST /api/calls/{appointmentId}/extend */
  extendCall: async (appointmentId: number): Promise<void> => {
    await apiClient.post(`/api/calls/${appointmentId}/extend`);
  },
};
