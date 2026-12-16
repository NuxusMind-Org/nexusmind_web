import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AppIcon, SEO } from '@/components';
import { psychologists as mockPsychologists } from '@/features/landing/data/psychologists';
import { doctorsApi } from '@/api/doctors.api';
import type { DoctorPriceResponse } from '@/api/types';
import type { Psychologist } from '@/features/landing/types/psychologist.types';
import { mapDoctorToPsychologist, resolveDoctorPrice } from '@/utils/mappers';
import { useActiveLocale } from '@/hooks/useLocale';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { LandingNavbar } from '@/features/landing/components/LandingNavbar';
import { Footer } from '@/features/landing/components/Footer';
import { ExpertCard } from '../components/ExpertCard';
import { ExpertCardGridSkeleton } from '../components/ExpertCardSkeleton';

type CategoryFilter = 'all' | 'anxiety' | 'family' | 'child' | 'trauma';
type SortOption = 'default' | 'name' | 'price-asc' | 'price-desc';

export const ExpertsPage = () => {
  const { t } = useTranslation();
  const { data: currentUser } = useCurrentUser();
  const userAge = currentUser?.age ? Number(currentUser.age) : undefined;
  const currentLang = useActiveLocale();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [activeSort, setActiveSort] = useState<SortOption>('default');
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  const { data: realExperts = [], isLoading } = useQuery<Psychologist[]>({
    queryKey: ['experts', 'list', currentLang, userAge ?? null],
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      const doctors = await doctorsApi.getAll();
      if (!doctors || doctors.length === 0) return [];

      const priceResults = await Promise.allSettled(
        doctors.map(async (doc) => {
          if (!doc.id) return null;
          let prices = await doctorsApi.getPrices(doc.id, userAge);
          if ((!prices || prices.length === 0) && userAge !== undefined) {
            prices = await doctorsApi.getPrices(doc.id);
          }
          return { id: doc.id, price: resolveDoctorPrice(prices, userAge) };
        })
      );

      const priceMap = new Map<number, DoctorPriceResponse | null>();
      for (const result of priceResults) {
        if (result.status === 'fulfilled' && result.value) {
          priceMap.set(result.value.id, result.value.price);
        }
      }

      return doctors.map((doc) =>
        mapDoctorToPsychologist(doc, currentLang, doc.id ? priceMap.get(doc.id) : null)
      );
    },
  });

  const categories = useMemo(() => [
    { id: 'all' as const, label: t('experts.categories.all', 'Bütün mütəxəssislər') },
    { id: 'anxiety' as const, label: t('experts.categories.anxiety', 'Təşviş və Depressiya') },
    { id: 'family' as const, label: t('experts.categories.family', 'Ailə və Münasibətlər') },
    { id: 'child' as const, label: t('experts.categories.child', 'Uşaq və Yeniyetmə') },
    { id: 'trauma' as const, label: t('experts.categories.trauma', 'Travma və Stress') },
  ], [t]);

  const sortOptions = useMemo(() => [
    { id: 'default' as const, label: t('experts.sort.default', 'Standart') },
    { id: 'name' as const, label: t('experts.sort.name', 'Ada görə (A-Z)') },
    { id: 'price-asc' as const, label: t('webapp.experts.sort.priceAsc', 'Qiymət: Ucuzdan bahaya') },
    { id: 'price-desc' as const, label: t('webapp.experts.sort.priceDesc', 'Qiymət: Bahadan ucuza') },
  ], [t]);

  const currentSortLabel = sortOptions.find((opt) => opt.id === activeSort)?.label || sortOptions[0].label;

  const processedExperts = useMemo(() => {
    // If real experts exist in database, prioritize them. If empty, fall back to mock experts.
    let items = realExperts.length > 0 ? [...realExperts] : [...mockPsychologists];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (expert) =>
          expert.name.toLowerCase().includes(q) ||
          (expert.specialty && expert.specialty.toLowerCase().includes(q)) ||
          expert.title.toLowerCase().includes(q) ||
          expert.description.toLowerCase().includes(q) ||
          (expert.tags && expert.tags.some((tag) => tag.toLowerCase().includes(q))) ||
          (expert.therapyMethods &&
            expert.therapyMethods.some((method) => method.toLowerCase().includes(q)))
      );
    }

    if (activeCategory !== 'all') {
      items = items.filter((expert) => {
        const text = `${expert.specialty || ''} ${expert.title || ''} ${expert.description || ''} ${(expert.tags || []).join(' ')}`.toLowerCase();
        if (activeCategory === 'anxiety') {
          return (
            text.includes('təşviş') ||
            text.includes('anxiety') ||
            text.includes('depressiya') ||
            text.includes('depression') ||
            text.includes('panik') ||
            text.includes('panic') ||
            text.includes('fobiya') ||
            text.includes('phobia') ||
            text.includes('stres') ||
            text.includes('stress') ||
            text.includes('депресс') ||
            text.includes('тревож') ||
            text.includes('панич') ||
            text.includes('фоби') ||
            text.includes('страх') ||
            text.includes('стресс') ||
            text.includes('выгоран')
          );
        }
        if (activeCategory === 'family') {
          return (
            text.includes('ailə') ||
            text.includes('cütlük') ||
            text.includes('family') ||
            text.includes('couple') ||
            text.includes('münasibət') ||
            text.includes('relationship') ||
            text.includes('boşanma') ||
            text.includes('divorce') ||
            text.includes('семь') ||
            text.includes('семейн') ||
            text.includes('парн') ||
            text.includes('отношен') ||
            text.includes('развод') ||
            text.includes('супруж')
          );
        }
        if (activeCategory === 'child') {
          return (
            text.includes('uşaq') ||
            text.includes('child') ||
            text.includes('yeniyetmə') ||
            text.includes('teen') ||
            text.includes('adolescen') ||
            text.includes('valideyn') ||
            text.includes('parent') ||
            text.includes('hiperaktiv') ||
            text.includes('дет') ||
            text.includes('подрост') ||
            text.includes('родител') ||
            text.includes('гиперактив')
          );
        }
        if (activeCategory === 'trauma') {
          return (
            text.includes('travma') ||
            text.includes('trauma') ||
            text.includes('posttravmatik') ||
            text.includes('post-traumatic') ||
            text.includes('yas') ||
            text.includes('grief') ||
            text.includes('itki') ||
            text.includes('loss') ||
            text.includes('böhran') ||
            text.includes('crisis') ||
            text.includes('травм') ||
            text.includes('посттравмат') ||
            text.includes('насили') ||
            text.includes('гор') ||
            text.includes('утрат') ||
            text.includes('потер') ||
            text.includes('кризис')
          );
        }
        return true;
      });
    }

    if (activeSort === 'name') {
      items.sort((a, b) => a.name.localeCompare(b.name));
    } else if (activeSort === 'price-asc') {
      items.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    } else if (activeSort === 'price-desc') {
      items.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    }

    return items;
  }, [realExperts, searchQuery, activeCategory, activeSort]);

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={t('seo.experts.title', 'Psixoloqlar və mütəxəssislər | NexusMind')}
        metaDescription={t(
          'seo.experts.description',
          'Təşviş, depressiya, ailə, uşaq və travma üzrə təsdiqlənmiş klinik psixoloq və terapevtlərimizlə tanış olun və onlayn seans təyin edin.'
        )}
        canonicalPath={`/${currentLang}/experts`}
      />
      <LandingNavbar activePage="experts" />

      <main className="flex-1 w-full px-4 sm:px-8 lg:px-[54px] py-8 sm:py-12 flex flex-col gap-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-4 border-b border-white/10">
          <div className="flex flex-col items-start">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-[#00f2ff] bg-[#00f2ff]/10 border border-[#00f2ff]/20 mb-3 shadow-[0_0_12px_rgba(0,242,255,0.15)]">
              <AppIcon icon="lucide:sparkles" size={13} />
              {t('experts.badge', 'Peşəkar komanda')}
            </span>
            <h1 className="text-[32px] sm:text-[44px] md:text-[50px] font-bold text-white tracking-tight leading-tight mb-2">
              {t('experts.pageTitle', 'Mütəxəssislərimiz')}
            </h1>
            <p className="text-white/75 text-[15px] sm:text-[17px] max-w-2xl leading-relaxed">
              {t('experts.pageSubtitle', 'Psixoloji rifahınız üçün təsdiqlənmiş, təcrübəli psixoloq və terapevtlərimizlə tanış olun və rahatlıqla seans təyin edin.')}
            </p>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-88 shrink-0">
            <AppIcon icon="lucide:search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('experts.searchPlaceholder', 'Mütəxəssis adı və ya istiqamət üzrə axtar...')}
              className="w-full bg-white/10 border border-white/15 focus:border-[#00f2ff] text-white placeholder-white/40 pl-11 pr-10 py-3 rounded-2xl text-[14px] outline-none transition-all backdrop-blur-md focus:ring-1 focus:ring-[#00f2ff]/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/50 hover:text-white transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <AppIcon icon="lucide:x" size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills & Sort Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Categories */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 rounded-xl text-[15px] sm:text-nav-action font-medium transition-all whitespace-nowrap cursor-pointer select-none ${
                  activeCategory === cat.id
                    ? 'bg-[#00f2ff] text-slate-950 font-semibold shadow-[0_0_15px_rgba(0,242,255,0.4)]'
                    : 'bg-white/10 text-white/80 hover:text-white hover:bg-white/15 border border-white/10'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Result Count and Sort Dropdown */}
          <div className="flex items-center gap-4 ml-auto">
            <span className="text-xs sm:text-sm text-white/60 hidden sm:inline-block">
              {processedExperts.length} {t('experts.foundCount', 'mütəxəssis tapıldı')}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSortDropdown((prev) => !prev)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-[15px] sm:text-nav-sub text-white/85 hover:text-white hover:bg-white/15 transition-all cursor-pointer select-none"
              >
                <AppIcon icon="lucide:sliders-horizontal" size={15} className="text-[#00f2ff]" />
                <span>{currentSortLabel}</span>
                <AppIcon icon="lucide:chevron-down" size={15} className={`transition-transform duration-200 ${showSortDropdown ? 'rotate-180' : ''}`} />
              </button>

              {showSortDropdown && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#141226]/95 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl z-30 flex flex-col gap-1">
                  {sortOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setActiveSort(opt.id);
                        setShowSortDropdown(false);
                      }}
                      className={`px-3 py-2 rounded-xl text-[14px] sm:text-[15px] text-left transition-colors cursor-pointer ${
                        activeSort === opt.id ? 'bg-[#00f2ff] text-slate-950 font-semibold' : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Loading Skeletons */}
        {isLoading ? (
          <ExpertCardGridSkeleton count={8} />
        ) : processedExperts.length === 0 ? (
          /* Empty Search / Filter State */
          <div className="w-full py-16 px-4 flex flex-col items-center justify-center text-center bg-white/5 border border-white/10 rounded-3xl backdrop-blur-md">
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mb-4 text-[#00f2ff]">
              <AppIcon icon="lucide:search" size={28} />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">
              {t('experts.noResults', 'Axtarışınıza uyğun mütəxəssis tapılmadı')}
            </h3>
            <p className="text-sm text-white/60 max-w-md mb-6">
              Axtarış sözünü dəyişərək və ya seçilmiş filtrləri sıfırlayaraq yenidən cəhd edə bilərsiniz.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="px-6 py-2.5 rounded-full bg-[#00f2ff] text-slate-950 font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer shadow-[0_0_15px_rgba(0,242,255,0.4)]"
            >
              {t('experts.resetFilters', 'Filtrləri sıfırla')}
            </button>
          </div>
        ) : (
          /* Experts Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {processedExperts.map((psych) => (
              <ExpertCard key={psych.id} expert={psych} />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
