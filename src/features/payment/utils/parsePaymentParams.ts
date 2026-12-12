import type { AppointmentDto, AppointmentTimeValue, StartPaymentResponse } from '@/api/types';
import { resolveMediaUrl } from '@/utils/mediaUrl';
import type {
  ParsedPaymentParams,
  PaymentDetails,
  PaymentSessionInfo,
  PaymentStatus,
  PendingPaymentCheckout,
} from '../types/payment';
import {
  formatSessionDate,
  formatSessionTime,
  normalizeAppointmentTimes,
  type SessionLang,
} from '@/utils/sessionDate';

const cleanString = (value: string | null | undefined): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const cleanAppointmentTime = (
  value: AppointmentTimeValue | null | undefined
): AppointmentTimeValue | undefined => {
  if (value === null || value === undefined) return undefined;
  const normalized = normalizeAppointmentTimes(value);
  if (normalized.length > 0) return normalized;
  return typeof value === 'string' ? cleanString(value) : undefined;
};

const parsePositiveInt = (value: string | null | undefined): number | undefined => {
  const cleaned = cleanString(value);
  if (!cleaned) return undefined;
  const parsed = Number(cleaned);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

export const formatPaymentAmount = (value: string | number | undefined): string | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const numeric = typeof value === 'number' ? value : Number(String(value).replace(',', '.').trim());
  if (Number.isFinite(numeric) && numeric >= 0) {
    return numeric.toFixed(2);
  }
  return typeof value === 'string' ? cleanString(value) : undefined;
};

export const extractPaymentRedirectUrl = (
  paymentResponse: StartPaymentResponse | string | null | undefined
): string | null => {
  if (!paymentResponse) return null;
  if (typeof paymentResponse === 'string') {
    return paymentResponse.startsWith('http') ? paymentResponse : null;
  }

  const candidate =
    paymentResponse.url ||
    paymentResponse.redirectUrl ||
    paymentResponse.redirect_url ||
    paymentResponse.paymentUrl ||
    paymentResponse.payment_url ||
    paymentResponse.link;

  return typeof candidate === 'string' && candidate.startsWith('http') ? candidate : null;
};

export const extractPaymentOrderId = (
  paymentResponse: StartPaymentResponse | string | null | undefined
): string | undefined => {
  if (!paymentResponse || typeof paymentResponse === 'string') return undefined;

  const candidate =
    paymentResponse.orderId ??
    paymentResponse.order_id ??
    paymentResponse.transaction ??
    paymentResponse.trans_id ??
    paymentResponse.paymentId;

  if (typeof candidate === 'number' && Number.isFinite(candidate)) {
    return String(candidate);
  }
  return typeof candidate === 'string' ? cleanString(candidate) : undefined;
};

/**
 * Parses actual URL query parameters without fabricating static fallback values.
 */
export const parsePaymentParams = (searchParams: URLSearchParams): ParsedPaymentParams => {
  const appointmentId = parsePositiveInt(
    searchParams.get('appointmentId') || searchParams.get('appointment_id')
  );

  const orderId = cleanString(
    searchParams.get('orderId') ||
      searchParams.get('order_id') ||
      searchParams.get('transaction') ||
      searchParams.get('trans_id') ||
      searchParams.get('id')
  );

  const amount = cleanString(searchParams.get('amount') || searchParams.get('total'));
  const currency = cleanString(searchParams.get('currency'));
  const rrn = cleanString(searchParams.get('rrn') || searchParams.get('ref'));
  const item = cleanString(searchParams.get('item') || searchParams.get('service'));
  const errorMessage = cleanString(
    searchParams.get('message') || searchParams.get('error') || searchParams.get('error_desc')
  );
  const errorCode = cleanString(
    searchParams.get('errorCode') || searchParams.get('error_code') || searchParams.get('code')
  );
  const method = cleanString(
    searchParams.get('method') || searchParams.get('card_mask') || searchParams.get('cardMask')
  );
  const date = cleanString(searchParams.get('date'));

  const rawStatus = (searchParams.get('status') || '').trim().toLowerCase();
  let status: PaymentStatus | undefined;

  if (['success', 'approved', 'ok', 'paid', 'complete', 'completed'].includes(rawStatus)) {
    status = 'success';
  } else if (
    ['error', 'fail', 'failed', 'declined', 'rejected', 'canceled', 'cancelled'].includes(rawStatus)
  ) {
    status = 'error';
  } else if (['pending', 'processing', 'waiting'].includes(rawStatus)) {
    status = 'pending';
  }

  return {
    appointmentId,
    orderId,
    amount,
    currency,
    status,
    date,
    method,
    rrn,
    item,
    errorMessage,
    errorCode,
  };
};

interface BuildPaymentDetailsInput {
  parsedParams: ParsedPaymentParams;
  checkout: PendingPaymentCheckout | null;
  appointment: AppointmentDto | null;
  status: PaymentStatus;
  lang: SessionLang;
  defaultMethodLabel: string;
}

/**
 * Merges URL query params, persisted pre-checkout session context, and live backend appointment data
 * without generating synthetic static placeholders.
 */
export const buildPaymentDetails = ({
  parsedParams,
  checkout,
  appointment,
  status,
  lang,
  defaultMethodLabel,
}: BuildPaymentDetailsInput): PaymentDetails => {
  const appointmentId =
    parsedParams.appointmentId ?? appointment?.id ?? checkout?.appointmentId;
  const doctorId = appointment?.doctorId ?? checkout?.doctorId;
  const doctorName = cleanString(appointment?.doctorName) || cleanString(checkout?.doctorName);
  const doctorTitle = cleanString(checkout?.doctorTitle);
  const doctorImage = resolveMediaUrl(
    cleanString(appointment?.doctorProfileImageUrl) || cleanString(checkout?.doctorImage)
  );
  const patientName = cleanString(appointment?.patientName) || cleanString(checkout?.patientName);
  const appointmentDate =
    cleanString(appointment?.appointmentDate) || cleanString(checkout?.appointmentDate);
  const appointmentTime =
    cleanAppointmentTime(appointment?.appointmentTime) ||
    cleanAppointmentTime(checkout?.appointmentTime);
  const mode = appointment?.mode || checkout?.mode;
  const slotCount = appointmentTime ? normalizeAppointmentTimes(appointmentTime).length : 0;
  const sessionsType =
    appointment?.sessionsType ||
    checkout?.sessionsType ||
    (slotCount > 1 ? 'COUPLE' : undefined);
  const durationMinutes =
    appointment?.durationMinutes ??
    checkout?.durationMinutes ??
    (sessionsType === 'COUPLE' ? 90 : undefined);
  const description = cleanString(checkout?.description);

  const hasSessionInfo = Boolean(
    appointmentId ||
      doctorName ||
      appointmentDate ||
      appointmentTime ||
      mode ||
      patientName
  );

  const session: PaymentSessionInfo | undefined = hasSessionInfo
    ? {
        appointmentId,
        appointmentStatus: appointment?.status,
        doctorId,
        doctorName,
        doctorTitle,
        doctorImage,
        patientName,
        appointmentDate,
        appointmentTime,
        mode,
        durationMinutes,
        sessionsType,
        description,
      }
    : undefined;

  const orderId = parsedParams.orderId || cleanString(checkout?.orderId);
  const amount = formatPaymentAmount(parsedParams.amount ?? checkout?.amount);
  const currency = parsedParams.currency || (amount ? checkout?.currency || 'AZN' : undefined);

  let formattedDate: string | undefined;
  if (parsedParams.date) {
    formattedDate = formatSessionDate(parsedParams.date, lang);
  } else if (checkout?.createdAt) {
    const createdDate = new Date(checkout.createdAt);
    if (!Number.isNaN(createdDate.getTime())) {
      formattedDate = `${formatSessionDate(createdDate, lang)}, ${formatSessionTime(createdDate)}`;
    }
  }

  const hasData = Boolean(
    orderId ||
      amount ||
      parsedParams.rrn ||
      parsedParams.item ||
      parsedParams.errorMessage ||
      session
  );

  const method = parsedParams.method || (hasData ? defaultMethodLabel : undefined);

  return {
    orderId,
    amount,
    currency,
    date: formattedDate,
    method,
    status,
    rrn: parsedParams.rrn,
    item: parsedParams.item,
    errorMessage: parsedParams.errorMessage,
    errorCode: parsedParams.errorCode,
    session,
    hasData,
  };
};
