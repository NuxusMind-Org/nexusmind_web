import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { appointmentsApi } from '@/api/appointments.api';
import type { AppointmentDto, CreateAppointmentRequest } from '@/api/types';

interface SessionState {
  sessions: AppointmentDto[];
  loading: boolean;
  error: string | null;
  fetchSessions: (range?: string) => Promise<void>;
  bookSession: (data: CreateAppointmentRequest) => Promise<AppointmentDto>;
  cancelSession: (id: number) => Promise<void>;
  clearSessions: () => void;
}

let inFlightDefaultFetch: Promise<void> | null = null;
let fetchGeneration = 0;

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      sessions: [],
      loading: false,
      error: null,

      fetchSessions: async (range?: string) => {
        if (!range && inFlightDefaultFetch) {
          return inFlightDefaultFetch;
        }

        const currentGeneration = fetchGeneration;
        const request = (async () => {
          set({ loading: true, error: null });
          try {
            const sessions = await appointmentsApi.getMyAppointments(range);
            if (currentGeneration === fetchGeneration) {
              set({ sessions, loading: false });
            }
          } catch {
            if (currentGeneration === fetchGeneration) {
              set({ error: 'Seansları yükləmək mümkün olmadı.', loading: false });
            }
          }
        })().finally(() => {
          if (!range && currentGeneration === fetchGeneration) {
            inFlightDefaultFetch = null;
          }
        });

        if (!range) {
          inFlightDefaultFetch = request;
        }
        return request;
      },

      bookSession: async (data: CreateAppointmentRequest) => {
        const created = await appointmentsApi.create(data);
        set((state) => ({
          sessions: [...state.sessions, created],
        }));
        return created;
      },

      cancelSession: async (id: number) => {
        await appointmentsApi.cancel(id);
        set((state) => ({
          sessions: state.sessions.filter((s) => s.id !== id),
        }));
      },

      clearSessions: () => {
        fetchGeneration += 1;
        inFlightDefaultFetch = null;
        set({ sessions: [], loading: false, error: null });
      },
    }),
    {
      name: 'session-storage',
    }
  )
);
