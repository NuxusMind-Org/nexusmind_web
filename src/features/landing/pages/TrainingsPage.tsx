import { useTranslation } from 'react-i18next';
import { SEO } from '@/components';
import { useActiveLocale } from '@/hooks/useLocale';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { TrainingsComingSoon } from '../components/trainings/TrainingsComingSoon';

export const TrainingsPage = () => {
  const { t } = useTranslation();
  const lang = useActiveLocale();

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={t('seo.trainings.title', 'Psixoloji təlimlər və seminarlar | NexusMind')}
        metaDescription={t(
          'seo.trainings.description',
          'Peşəkar psixoloqlarımızın rəhbərliyi ilə psixoloji savadlılıq, emosional zəka və şəxsi inkişaf üzrə onlayn və əyani təlim proqramları.'
        )}
        canonicalPath={`/${lang}/trainings`}
      />
      <LandingNavbar activePage="trainings" />

      <main className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[120px] sm:pt-[140px] pb-[80px] flex items-center justify-center">
        <TrainingsComingSoon />
      </main>

      <Footer />
    </div>
  );
};
