import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { paymentsApi } from '@/api/payments.api';
import { PATHS } from '@/routes/paths';
import { useSessionStore } from '@/store/sessionStore';
import { LandingNavbar } from '@/features/landing/components/LandingNavbar';
import { Footer } from '@/features/landing/components/Footer';
import { GradientBackground, SEO, AppIcon } from '@/components';
import { ScrollReveal } from '@/features/landing/components/ScrollReveal';
import { PaymentStatusCard } from '../components/PaymentStatusCard';
import { PaymentReceiptDetails } from '../components/PaymentReceiptDetails';
import { PaymentActions } from '../components/PaymentActions';
import { usePaymentReturnData } from '../hooks/usePaymentReturnData';
import {
  extractPaymentOrderId,
  extractPaymentRedirectUrl,
} from '../utils/parsePaymentParams';
import {
  clearPendingPaymentCheckoutIfMatches,
  savePendingPaymentCheckout,
} from '../utils/paymentCheckoutStorage';

export const PaymentErrorPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { cancelSession } = useSessionStore();
  const { details, checkout, appointment, isLoading, updateOrderId } =
    usePaymentReturnData('error');

  const [isRetrying, setIsRetrying] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const canDirectRetry = Boolean(
    checkout &&
      checkout.appointmentId &&
      Number.isFinite(checkout.amount) &&
      appointment?.status !== 'CANCELLED' &&
      appointment?.status !== 'SCHEDULED' &&
      appointment?.status !== 'COMPLETED'
  );

  const pendingAppointmentId = appointment?.id ?? checkout?.appointmentId;
  const canCancelBooking = Boolean(
    typeof pendingAppointmentId === 'number' &&
      appointment?.status === 'PENDING_PAYMENT'
  );

  const doctorId = details.session?.doctorId ?? checkout?.doctorId;
  const fallbackRetryTo = doctorId
    ? PATHS.PSYCHOLOGIST.replace(':id', String(doctorId))
    : PATHS.EXPERTS;

  const handleRetryPayment = async () => {
    if (!checkout) return;
    setIsRetrying(true);
    setRetryError(null);

    try {
      const paymentResponse = await paymentsApi.start({
        appointmentId: checkout.appointmentId,
        amount: checkout.amount,
        description: checkout.description,
      });

      const newOrderId = extractPaymentOrderId(paymentResponse);
      const redirectUrl = extractPaymentRedirectUrl(paymentResponse);

      savePendingPaymentCheckout({
        ...checkout,
        ...(newOrderId ? { orderId: newOrderId } : {}),
        createdAt: new Date().toISOString(),
        ...(redirectUrl ? { redirectedToGatewayAt: new Date().toISOString() } : {}),
        outcome: 'pending',
      });

      if (newOrderId) {
        updateOrderId(newOrderId);
      }

      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        const query = new URLSearchParams({
          appointmentId: String(checkout.appointmentId),
          amount: String(checkout.amount),
          currency: checkout.currency,
        });
        if (newOrderId) {
          query.set('orderId', newOrderId);
        }
        navigate(`${PATHS.PAYMENT_RESULT}?${query.toString()}`);
      }
    } catch (err: unknown) {
      const apiMessage =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: unknown } } }).response?.data?.message ===
          'string'
          ? (err as { response: { data: { message: string } } }).response.data.message
          : null;

      setRetryError(
        apiMessage ||
          t(
            'payment.retryFailed',
            'Ödənişi yenidən başlatmaq mümkün olmadı. Zəhmət olmasa bir az sonra cəhd edin.'
          )
      );
      setIsRetrying(false);
    }
  };

  const handleCancelBooking = async () => {
    if (typeof pendingAppointmentId !== 'number') return;
    setIsCancelling(true);
    setRetryError(null);

    try {
      await cancelSession(pendingAppointmentId);
      clearPendingPaymentCheckoutIfMatches(pendingAppointmentId);
      navigate(fallbackRetryTo, { replace: true });
    } catch (err) {
      console.error('Failed to cancel pending booking on payment error page:', err);
      setRetryError(
        t(
          'webapp.sessions.cancelPendingFailed',
          'Seansı ləğv etmək mümkün olmadı. Zəhmət olmasa yenidən cəhd edin.'
        )
      );
      setIsCancelling(false);
    }
  };

  const troubleshootingTips = [
    t('payment.tip1', 'Kart balansınızın əməliyyat məbləğinə kifayət etdiyindən əmin olun.'),
    t('payment.tip2', '3D Secure OTP kodunu düzgün və vaxtında daxil etdiyinizi yoxlayın.'),
    t('payment.tip3', 'Kartınızın internet və ya onlayn ödənişlərə açıq olduğunu dəqiqləşdirin.'),
    t('payment.tip4', 'Problem davam edərsə, bankınız və ya dəstək komandamızla əlaqə saxlayın.'),
  ];

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white relative overflow-x-hidden">
      <SEO
        metaTitle={`${t('payment.errorTitle', 'Ödəniş Uğursuz Oldu')} | NexusMind`}
        metaDescription={t(
          'payment.errorDesc',
          'Əməliyyatı həyata keçirmək mümkün olmadı. Kart məlumatlarınızı yoxlayıb yenidən cəhd edin.'
        )}
      />

      {/* Unified Fixed WebGL Gradient Background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0">
        <GradientBackground speed={0.8} resolution={0.5} />
      </div>

      {/* Top Navbar */}
      <div className="relative z-20">
        <LandingNavbar activePage="payment" />
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full pt-[110px] sm:pt-[130px] md:pt-[140px] pb-20 md:pb-28 px-4 sm:px-8 flex items-center justify-center">
        <ScrollReveal className="w-full flex justify-center">
          <PaymentStatusCard
            status="error"
            title={t('payment.errorTitle', 'Ödəniş Uğursuz Oldu')}
            subtitle={t(
              'payment.errorSubtitle',
              'Təəssüf ki, əməliyyatı tamamlamaq mümkün olmadı. Kartınızdan heç bir vəsait çıxılmamışdır.'
            )}
          >
            {/* Payment & Session Details breakdown */}
            <PaymentReceiptDetails details={details} isLoading={isLoading} />

            {/* Inline Retry Error Feedback */}
            {retryError && (
              <div className="w-full mt-4 bg-rose-500/15 border border-rose-500/35 rounded-2xl p-3.5 text-left text-xs sm:text-[13px] text-rose-200 flex items-start gap-2.5">
                <AppIcon icon="lucide:alert-circle" size={16} className="text-rose-400 shrink-0 mt-0.5" />
                <span>{retryError}</span>
              </div>
            )}

            {/* Troubleshooting Checklist */}
            <div className="w-full mt-4 bg-rose-500/[0.05] border border-rose-500/20 rounded-2xl p-4 sm:p-5 text-left flex flex-col gap-2.5">
              <span className="text-xs uppercase tracking-wider font-semibold text-rose-300/80 flex items-center gap-1.5">
                <AppIcon icon="lucide:help-circle" size={14} className="text-rose-400" />
                {t('payment.troubleshootingTitle', 'Nə edə bilərsiniz?')}
              </span>
              <ul className="text-xs sm:text-[13px] text-white/75 flex flex-col gap-2 pl-1 font-light">
                {troubleshootingTips.map((tip, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Actions */}
            <PaymentActions
              status="error"
              onRetry={canDirectRetry ? handleRetryPayment : undefined}
              onCancelBooking={canCancelBooking ? handleCancelBooking : undefined}
              isRetrying={isRetrying}
              isCancelling={isCancelling}
              fallbackRetryTo={fallbackRetryTo}
            />
          </PaymentStatusCard>
        </ScrollReveal>
      </main>

      {/* Footer */}
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
};
