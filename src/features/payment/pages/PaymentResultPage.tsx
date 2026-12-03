import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { paymentsApi } from '@/api/payments.api';
import { PATHS } from '@/routes/paths';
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
import { savePendingPaymentCheckout } from '../utils/paymentCheckoutStorage';

export const PaymentResultPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    details,
    checkout,
    appointment,
    resolvedStatus,
    isLoading,
    isVerifying,
    refreshStatus,
    updateOrderId,
  } = usePaymentReturnData('result');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshStatus();
    } finally {
      setIsRefreshing(false);
    }
  };

  const canDirectRetry = Boolean(
    checkout &&
      checkout.appointmentId &&
      Number.isFinite(checkout.amount) &&
      appointment?.status !== 'CANCELLED' &&
      appointment?.status !== 'SCHEDULED' &&
      appointment?.status !== 'COMPLETED'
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
        navigate(PATHS.PAYMENT_RESULT);
      }
    } catch {
      setRetryError(
        t(
          'payment.retryFailed',
          'Ödənişi yenidən başlatmaq mümkün olmadı. Zəhmət olmasa bir az sonra cəhd edin.'
        )
      );
      setIsRetrying(false);
    }
  };

  const getPageTitle = () => {
    if (isVerifying) return t('payment.resultChecking', 'Ödəniş nəticəsi yoxlanılır...');
    if (resolvedStatus === 'success') {
      return t('payment.resultSuccessTitle', 'Əməliyyat Uğurla Qeydə Alındı');
    }
    if (resolvedStatus === 'pending') {
      return t('payment.stillPendingTitle', 'Ödəniş Təsdiqi Gözlənilir');
    }
    return t('payment.resultFailedTitle', 'Əməliyyat Qeydə Alınmadı');
  };

  const getPageSubtitle = () => {
    if (isVerifying) {
      return t(
        'payment.resultCheckingDesc',
        'Zəhmət olmasa bir neçə saniyə gözləyin, bank sistemi ilə əlaqə qurulur və əməliyyat statusu yoxlanılır.'
      );
    }
    if (resolvedStatus === 'success') {
      return t(
        'payment.resultSuccessDesc',
        'Ödəniş sorğusu emal edildi və sistemimizdə uğurla qeydə alındı.'
      );
    }
    if (resolvedStatus === 'pending') {
      return t(
        'payment.stillPendingSubtitle',
        'Ödənişiniz hələ də bank tərəfindən emal olunur. Bir neçə saniyə sonra statusu yeniləyin.'
      );
    }
    return t(
      'payment.resultFailedDesc',
      'Ödəniş sorğusu emal edilərkən xəta baş verdi və ya əməliyyat tamamlanmadı.'
    );
  };

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white relative overflow-x-hidden">
      <SEO
        metaTitle={`${t('payment.resultTitle', 'Ödəniş Nəticəsi')} | NexusMind`}
        metaDescription={t(
          'payment.resultMetaDesc',
          'NexusMind platformasında ödəniş əməliyyatının nəticəsi və cari statusu.'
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
            status={isVerifying ? 'pending' : resolvedStatus}
            title={getPageTitle()}
            subtitle={getPageSubtitle()}
          >
            {isVerifying ? (
              <div className="w-full py-8 flex flex-col items-center justify-center gap-4">
                <div className="w-16 h-16 rounded-full border-2 border-cyan-400/20 border-t-cyan-400 animate-spin flex items-center justify-center">
                  <AppIcon icon="lucide:shield-check" size={24} className="text-cyan-400 animate-pulse" />
                </div>
                <p className="text-sm text-cyan-300 font-light">
                  {t('payment.verifyingSecure', '3D Secure və bank qeydiyyatı təsdiqlənir...')}
                </p>
              </div>
            ) : (
              <>
                <PaymentReceiptDetails details={details} isLoading={isLoading} />

                {retryError && (
                  <div className="w-full mt-4 bg-rose-500/15 border border-rose-500/35 rounded-2xl p-3.5 text-left text-xs sm:text-[13px] text-rose-200 flex items-start gap-2.5">
                    <AppIcon icon="lucide:alert-circle" size={16} className="text-rose-400 shrink-0 mt-0.5" />
                    <span>{retryError}</span>
                  </div>
                )}

                <PaymentActions
                  status={resolvedStatus}
                  onRefresh={handleRefresh}
                  isRefreshing={isRefreshing}
                  onRetry={resolvedStatus === 'error' && canDirectRetry ? handleRetryPayment : undefined}
                  isRetrying={isRetrying}
                  fallbackRetryTo={fallbackRetryTo}
                  showPrint={details.hasData}
                />
              </>
            )}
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
