import { useTranslation } from 'react-i18next';
import { SEO } from '@/components';
import { useActiveLocale } from '@/hooks/useLocale';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { ComingSoonCard } from '../components/ComingSoonCard';

export const GalleryPage = () => {
  const { t } = useTranslation();
  const lang = useActiveLocale();

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={t('seo.gallery.title', 'Qalereya | NexusMind')}
        metaDescription={t(
          'seo.gallery.description',
          'Mərkəzimizdə keçirilən terapiya seansları, konsultasiyalar, seminarlar və maarifləndirici tədbirlərdən vizual görüntülər.'
        )}
        canonicalPath={`/${lang}/gallery`}
      />
      <LandingNavbar activePage="gallery" />

      <main className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[120px] sm:pt-[140px] pb-[80px] flex items-center justify-center">
        <ComingSoonCard
          title={t('gallery.comingSoonTitle', 'Tezliklə')}
          description={t(
            'gallery.comingSoonDesc',
            'Mərkəzimizdə keçirilən terapiyalar, konsultasiyalar, təlimlər və digər fəaliyyətlərdən görüntüləri əks etdirən qalereya bölməsi tezliklə istifadəyə veriləcək. Yeniliklərdən xəbərdar olmaq üçün bizi izləyin.'
          )}
        />
      </main>

      <Footer />
    </div>
  );
};
