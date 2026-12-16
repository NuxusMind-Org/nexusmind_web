import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon, SEO } from '@/components';
import { PATHS } from '@/routes/paths';
import { useLocalePath } from '@/hooks/useLocale';
import { LandingNavbar } from '../components/LandingNavbar';
import { Footer } from '../components/Footer';

export const NotFoundPage = () => {
  const { t } = useTranslation();
  const toLocale = useLocalePath();

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={t('seo.notFound.title', 'Səhifə tapılmadı | NexusMind')}
        metaDescription={t(
          'seo.notFound.description',
          'Axtardığınız səhifə mövcud deyil və ya ünvanı dəyişdirilib.'
        )}
        noIndex
      />
      <LandingNavbar />

      <main className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[140px] pb-[100px] flex items-center justify-center">
        <div className="w-full max-w-[560px] bg-[#161226]/75 backdrop-blur-xl border border-purple-400/25 rounded-2xl p-8 sm:p-12 shadow-[0_25px_60px_rgba(0,0,0,0.5)] text-center flex flex-col items-center gap-5">
          <span className="text-[14px] font-bold tracking-[0.25em] uppercase text-[#00F2FF]">
            404
          </span>
          <h1 className="font-title font-bold text-[36px] sm:text-[48px] text-white leading-tight">
            {t('seo.notFound.heading', 'Səhifə tapılmadı')}
          </h1>
          <p className="text-[15px] sm:text-[17px] text-white/80 font-light leading-relaxed max-w-[440px]">
            {t(
              'seo.notFound.body',
              'Axtardığınız səhifə mövcud deyil, silinib və ya ünvanı dəyişdirilib.'
            )}
          </p>
          <Link
            to={toLocale(PATHS.HOME)}
            className="mt-2 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#4A148F] hover:bg-[#5b1ab0] text-white text-[15px] font-semibold transition-all duration-300 shadow-[0_4px_20px_rgba(74,20,143,0.45)] border border-white/15"
          >
            <AppIcon icon="lucide:home" size={16} />
            <span>{t('seo.notFound.backHome', 'Əsas səhifəyə qayıt')}</span>
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
};
