import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SEO } from '@/components';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { ComingSoonCard } from '../components/ComingSoonCard';
import { CardGridSkeleton } from '../components/skeletons';
import {
  NewsHeader,
  NewsHero,
  NewsFilters,
  NewsGrid,
  type NewsCategoryFilter,
  type NewsSortOption,
} from '../components/news';
import { useNewsList } from '../hooks/useContentQueries';
import {
  mapXeberToNewsItem,
  parseTimestamp,
} from '@/utils/contentMappers';
import { useActiveLocale } from '@/hooks/useLocale';

export const NewsPage = () => {
  const { t } = useTranslation();
  const lang = useActiveLocale();

  const [activeCategory, setActiveCategory] = useState<NewsCategoryFilter>('all');
  const [activeSort, setActiveSort] = useState<NewsSortOption>('popularity');
  const [visibleLimit, setVisibleLimit] = useState(6);

  const { data: newsDtos, isLoading } = useNewsList();

  const allNewsItems = useMemo(() => {
    if (!Array.isArray(newsDtos)) return [];
    return newsDtos
      .filter((dto) => !dto.status || dto.status === 'PUBLISHED')
      .map((dto) => mapXeberToNewsItem(dto, lang));
  }, [newsDtos, lang]);

  // Filter and sort items dynamically
  const processedItems = useMemo(() => {
    let items = [...allNewsItems];

    if (activeCategory !== 'all') {
      items = items.filter((item) => item.category === activeCategory);
    }

    items.sort((a, b) => {
      if (activeSort === 'popularity') {
        return b.views - a.views;
      }
      if (activeSort === 'date-desc') {
        return parseTimestamp(b.rawDate, b.date) - parseTimestamp(a.rawDate, a.date);
      }
      if (activeSort === 'date-asc') {
        return parseTimestamp(a.rawDate, a.date) - parseTimestamp(b.rawDate, b.date);
      }
      return 0;
    });

    return items;
  }, [allNewsItems, activeCategory, activeSort]);

  // Extract featured item on 'all' view
  const featuredItem = useMemo(() => {
    if (activeCategory !== 'all' || processedItems.length === 0) return null;
    return processedItems.find((item) => item.isFeatured) || processedItems[0];
  }, [activeCategory, processedItems]);

  // Grid items: exclude the hero featured item when displayed above
  const gridItems = useMemo(() => {
    if (!featuredItem) return processedItems;
    return processedItems.filter((item) => item.id !== featuredItem.id);
  }, [processedItems, featuredItem]);

  const paginatedItems = useMemo(() => {
    return gridItems.slice(0, visibleLimit);
  }, [gridItems, visibleLimit]);

  const hasMore = gridItems.length > visibleLimit;

  const handleLoadMore = () => {
    setVisibleLimit((prev) => prev + 6);
  };

  const handleCategoryChange = (category: NewsCategoryFilter) => {
    setActiveCategory(category);
    setVisibleLimit(6);
  };

  const handleSortChange = (sort: NewsSortOption) => {
    setActiveSort(sort);
    setVisibleLimit(6);
  };

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <SEO
        metaTitle={t('seo.news.title', 'Xəbərlər və yeniliklər | NexusMind')}
        metaDescription={t(
          'seo.news.description',
          'NexusMind platformasının ən son xəbərləri, elanları, tədbirləri və psixoloji sağlamlıq sahəsində yenilikləri izləyin.'
        )}
        canonicalPath={`/${lang}/news`}
      />
      <LandingNavbar activePage="news" />

      {/* Page Content */}
      {!isLoading && allNewsItems.length === 0 ? (
        <main className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[120px] sm:pt-[140px] pb-[80px] flex items-center justify-center">
          <ComingSoonCard
            title={t('news.comingSoonTitle', 'Tezliklə')}
            description={t(
              'news.comingSoonDesc',
              'Mərkəzimizdən ən son yeniliklər, tədbirlər və elanları əhatə edən xəbərlər bölməsi tezliklə istifadəyə veriləcək. Yeniliklərdən xəbərdar olmaq üçün bizi izləyin.'
            )}
          />
        </main>
      ) : (
        <main className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[32px] pb-[80px] flex flex-col items-center">
          <div className="w-full max-w-[1200px] flex flex-col">
            <NewsHeader />

            {isLoading ? (
              <CardGridSkeleton
                count={3}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8"
              />
            ) : (
              <>
                {/* Render featured article on top if active category is 'all' */}
                {featuredItem && <NewsHero item={featuredItem} />}

                <NewsFilters
                  activeCategory={activeCategory}
                  onCategoryChange={handleCategoryChange}
                  activeSort={activeSort}
                  onSortChange={handleSortChange}
                />

                <NewsGrid
                  items={paginatedItems}
                  hasMore={hasMore}
                  onLoadMore={handleLoadMore}
                />
              </>
            )}
          </div>
        </main>
      )}

      <Footer />
    </div>
  );
};
