import type {
  AppointmentMode,
  AppointmentStatus,
  AppointmentTimeValue,
  SessionType,
} from '@/api/types';

export type PaymentStatus = 'success' | 'error' | 'pending' | 'unknown';

export interface PaymentSessionInfo {
  appointmentId?: number;
  appointmentStatus?: AppointmentStatus;
  doctorId?: number;
  doctorName?: string;
  doctorTitle?: string;
  doctorImage?: string;
  patientName?: string;
  appointmentDate?: string;
  appointmentTime?: AppointmentTimeValue;
  mode?: AppointmentMode;
  durationMinutes?: number;
  sessionsType?: SessionType;
  description?: string;
}

export interface PaymentDetails {
  orderId?: string;
  amount?: string;
  currency?: string;
  date?: string;
  method?: string;
  status: PaymentStatus;
  rrn?: string;
  item?: string;
  errorMessage?: string;
  errorCode?: string;
  session?: PaymentSessionInfo;
  hasData: boolean;
}

export interface ParsedPaymentParams {
  appointmentId?: number;
  orderId?: string;
  amount?: string;
  currency?: string;
  status?: PaymentStatus;
  date?: string;
  method?: string;
  rrn?: string;
  item?: string;
  errorMessage?: string;
  errorCode?: string;
}

export interface PendingPaymentCheckout {
  appointmentId: number;
  orderId?: string;
  doctorId: number;
  doctorName: string;
  doctorTitle?: string;
  doctorImage?: string;
  patientId?: number;
  patientName: string;
  appointmentDate: string;
  appointmentTime: AppointmentTimeValue;
  mode: AppointmentMode;
  durationMinutes: number;
  sessionsType: SessionType;
  amount: number;
  currency: string;
  description: string;
  createdAt: string;
  redirectedToGatewayAt?: string;
  outcome?: 'pending' | 'success' | 'error';
}
