import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, SmartImage } from '@/components';
import { useTranslation } from 'react-i18next';
import { useBlogsList } from '../hooks/useContentQueries';
import {
  mapBlogToSimilarBlogCard,
  parseTimestamp,
  resolveContentLang,
} from '@/utils/contentMappers';
import { SIMILAR_BLOGS, POPULAR_TOPICS } from '../constants/blog';
import { PATHS } from '@/routes/paths';
import { Footer } from '../components/Footer';
import { LandingNavbar } from '../components/LandingNavbar';
import { CardGridSkeleton } from '../components/skeletons';
import vrConsultation from '@/assets/vr_consultation.webp';
import newsBrainArt from '@/assets/news/news_brain_art.webp';

const BLOGS_PER_PAGE = 6;

export const BlogPage = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = resolveContentLang(i18n.resolvedLanguage || i18n.language);

  const [searchQuery, setSearchQuery] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const { data: blogDtos, isLoading } = useBlogsList();

  const realBlogs = useMemo(() => {
    if (!Array.isArray(blogDtos)) return [];
    return [...blogDtos]
      .sort((a, b) => parseTimestamp(b.createdAt) - parseTimestamp(a.createdAt))
      .map((dto) => mapBlogToSimilarBlogCard(dto, lang));
  }, [blogDtos, lang]);

  // Merge real backend blogs first, then deduplicated static mock blogs
  const allBlogs = useMemo(() => {
    const realIds = new Set(realBlogs.map((item) => item.id));
    const uniqueMocks = SIMILAR_BLOGS.filter((mock) => !realIds.has(mock.id));
    return [...realBlogs, ...uniqueMocks];
  }, [realBlogs]);

  // Extract dynamic popular topic tags from backend metaKeywords/categories with fallback
  const popularTopics = useMemo(() => {
    if (!Array.isArray(blogDtos) || blogDtos.length === 0) return POPULAR_TOPICS;
    const tagSet = new Set<string>();
    for (const dto of blogDtos) {
      if (dto.category?.trim()) tagSet.add(dto.category.trim());
      if (Array.isArray(dto.metaKeywords)) {
        for (const kw of dto.metaKeywords) {
          if (kw.trim()) tagSet.add(kw.trim());
        }
      }
      if (tagSet.size >= 8) break;
    }
    return tagSet.size > 0 ? Array.from(tagSet) : POPULAR_TOPICS;
  }, [blogDtos]);

  // Use the latest real blog as Featured Hero if available, otherwise keep the default mock VR Therapy hero
  const featuredBlog = useMemo(() => {
    if (realBlogs.length > 0) return realBlogs[0];
    return {
      id: 1,
      badge: t('blog.title').toUpperCase(),
      image: vrConsultation,
      title: 'VR Terapiyasının Gələcəyi: Virtual Dünyalarda Sağalma',
      description:
        'Rəqəmsal üfüqlərin psixoloji rifahımızı necə dəyişdirdiyini və virtual reallığın travma müalicəsindəki inqilabi rolunu kəşf edin.',
      date: '24 Mart 2026',
      authorName: undefined,
    };
  }, [realBlogs, t]);

  const trimmedSearch = searchQuery.trim().toLowerCase();

  const filteredBlogs = useMemo(() => {
    const base =
      trimmedSearch || realBlogs.length === 0
        ? allBlogs
        : allBlogs.filter((blog) => blog.id !== featuredBlog.id);

    if (!trimmedSearch) return base;

    return base.filter(
      (blog) =>
        blog.title.toLowerCase().includes(trimmedSearch) ||
        blog.description.toLowerCase().includes(trimmedSearch) ||
        blog.badge.toLowerCase().includes(trimmedSearch) ||
        (blog.authorName || '').toLowerCase().includes(trimmedSearch)
    );
  }, [allBlogs, realBlogs.length, featuredBlog.id, trimmedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredBlogs.length / BLOGS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedBlogs = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * BLOGS_PER_PAGE;
    return filteredBlogs.slice(startIndex, startIndex + BLOGS_PER_PAGE);
  }, [filteredBlogs, safeCurrentPage]);

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages]
  );

  return (
    <div className="min-h-screen w-full flex flex-col font-sans text-white bg-landing-gradient">
      <LandingNavbar activePage="blog" />

      {/* Page Content */}
      <div className="flex-1 w-full px-4 sm:px-8 md:px-12 lg:px-[72px] pt-[40px] sm:pt-[60px] pb-[80px] flex flex-col items-center gap-10">

        {/* Left-Aligned Header Section */}
        <div className="w-full max-w-[1295px] text-left">
          <h1 className="text-[42px] sm:text-[56px] font-sans font-light text-white mb-2 leading-tight tracking-tight">
            {t('blog.title')}
          </h1>
          <p className="text-white/60 text-[15px] sm:text-[16px] font-light mt-2">
            {t('blog.subtitle')}
          </p>
        </div>

        {/* Featured Hero Blog Card */}
        <div
          onClick={() => navigate(PATHS.BLOG_DETAIL.replace(':id', String(featuredBlog.id)))}
          className="w-full max-w-[1295px] flex flex-col lg:flex-row border border-[#FFFFFF38] rounded-[12px] overflow-hidden bg-[#FFFFFF0D] backdrop-blur-md hover:border-white/30 transition-all duration-300 lg:h-[500px] lg:min-h-[500px] cursor-pointer group"
        >
          {/* Left Block - Image */}
          <div className="w-full lg:w-[58%] aspect-[16/10] lg:aspect-auto lg:h-full overflow-hidden relative">
            <SmartImage
              src={featuredBlog.image}
              fallbackSrc={vrConsultation}
              alt={featuredBlog.title}
              fetchPriority="high"
              critical
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>

          {/* Right Block - Text Details */}
          <div className="w-full lg:w-[42%] p-8 sm:p-10 flex flex-col justify-between bg-transparent text-left gap-6 lg:gap-0 lg:h-full">
            {/* Header Row */}
            <div className="flex items-center justify-between w-full">
              <span className="text-white text-[11px] font-semibold tracking-wider bg-[#4C5975] px-3.5 py-1 rounded-full uppercase select-none">
                {featuredBlog.badge}
              </span>
              {featuredBlog.date && (
                <span className="text-white/50 text-[13px] font-light">
                  {featuredBlog.date}
                </span>
              )}
            </div>

            {/* Title & Description */}
            <div className="flex flex-col gap-3">
              <h2 className="text-white text-[24px] sm:text-[28px] font-bold leading-tight tracking-tight group-hover:text-[#00f2ff] transition-colors duration-300 line-clamp-3">
                {featuredBlog.title}
              </h2>
              {featuredBlog.description && (
                <p className="text-white/70 text-[14px] sm:text-[15px] leading-relaxed font-light line-clamp-3 lg:line-clamp-4">
                  {featuredBlog.description}
                </p>
              )}
            </div>

            {/* Footer Row */}
            <div className="flex items-center justify-between w-full mt-4">
              <div className="flex items-center gap-2 text-white/50 text-[14px] font-light select-none">
                {featuredBlog.authorName ? (
                  <>
                    <AppIcon icon="lucide:user" className="w-4 h-4" />
                    <span>{featuredBlog.authorName}</span>
                  </>
                ) : (
                  <>
                    <AppIcon icon="lucide:eye" className="w-4 h-4" />
                    <span>130 {t('blog.views')}</span>
                  </>
                )}
              </div>
              <button
                type="button"
                className="bg-[#5c16c5] hover:bg-[#6f25db] text-white text-[14px] font-semibold px-6 py-2.5 rounded-full cursor-pointer transition-all duration-300 select-none"
              >
                {t('blog.readMore')}
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Similar / All Blogs */}
        <div className="w-full max-w-[1295px] flex flex-col gap-6 mt-6">

          {/* Section Header */}
          <div className="w-full text-left">
            <h2 className="text-[28px] sm:text-[36px] font-bold text-white tracking-tight">
              {t('blog.similarBlogs')}
            </h2>
          </div>

          {/* Full-width Search Bar */}
          <div className="w-full relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={t('blog.searchPlaceholder')}
              className="w-full h-[54px] bg-[#1a2847]/70 backdrop-blur-md border border-white/15 rounded-[14px] sm:rounded-full pl-6 pr-14 text-[15px] text-white placeholder-white/40 focus:outline-none focus:border-white/40 transition-all shadow-inner"
            />
            <AppIcon icon="lucide:search" className="absolute right-5 top-1/2 -translate-y-1/2 text-white/50 w-5 h-5 pointer-events-none" />
          </div>

          {/* Main Layout Grid: 2 Columns for Cards, 1 Column for Sidebar */}
          <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-start mt-2">

            {/* Left/Center Column: Blog Cards Grid */}
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
              {isLoading && (
                <CardGridSkeleton
                  count={4}
                  className="contents"
                />
              )}

              {!isLoading && paginatedBlogs.length === 0 && (
                <div className="md:col-span-2 text-center py-16 px-6 rounded-[18px] bg-white/[0.04] border border-white/10 text-white/60 text-[16px]">
                  {t('search.emptyTitle', 'Nəticə tapılmadı')}
                </div>
              )}

              {!isLoading && paginatedBlogs.map((blog) => (
                <div
                  key={blog.id}
                  onClick={() => navigate(PATHS.BLOG_DETAIL.replace(':id', String(blog.id)))}
                  className="bg-[#182a3c]/80 backdrop-blur-md border border-white/10 rounded-[18px] overflow-hidden flex flex-col justify-between hover:border-white/30 hover:shadow-2xl transition-all duration-300 group cursor-pointer"
                >
                  {/* Image & Badge Container */}
                  <div className="w-full aspect-[16/10] relative overflow-hidden bg-[#101c29]">
                    <SmartImage
                      src={blog.image}
                      fallbackSrc={newsBrainArt}
                      alt={blog.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <span className="absolute top-4 left-4 z-10 bg-[#111c2e]/70 backdrop-blur-md border border-white/20 text-white text-[12px] font-medium px-3.5 py-1 rounded-full select-none">
                      {blog.badge}
                    </span>
                  </div>

                  {/* Body Details */}
                  <div className="p-6 flex flex-col justify-between flex-1 gap-4 text-left">
                    <div className="flex flex-col gap-2">
                      <h3 className="text-white text-[18px] sm:text-[19px] font-bold leading-snug tracking-tight group-hover:text-[#00f2ff] transition-colors duration-200 line-clamp-2">
                        {blog.title}
                      </h3>
                      <p className="text-white/70 text-[13.5px] leading-relaxed font-light line-clamp-3">
                        {blog.description}
                      </p>
                    </div>

                    {/* Card Footer */}
                    <div className="flex items-center justify-between w-full pt-4 border-t border-white/10 text-[12.5px] text-white/60">
                      <div className="flex items-center gap-1.5 font-light select-none">
                        <AppIcon icon="lucide:calendar" className="w-3.5 h-3.5" />
                        <span>{blog.date}</span>
                      </div>
                      <span className="text-white/80 font-medium group-hover:text-white flex items-center gap-1 transition-colors select-none">
                        {t('blog.readMore')} <AppIcon icon="lucide:chevron-right" className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Right Column: Sidebar Stack */}
            <div className="lg:col-span-1 flex flex-col gap-6 w-full">

              {/* Widget 1: Newsletter Subscription */}
              <div className="bg-[#121c3b]/90 backdrop-blur-md border border-white/10 rounded-[20px] p-6 flex flex-col gap-4 text-left shadow-xl">
                <h3 className="text-white text-[20px] sm:text-[22px] font-bold tracking-tight">
                  {t('blog.stayUpdated')}
                </h3>
                <p className="text-white/70 text-[13.5px] leading-relaxed font-light">
                  {t('blog.stayUpdatedDesc')}
                </p>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={t('newsletter.placeholder')}
                  className="w-full h-[46px] bg-[#1a284b] border border-white/15 rounded-xl px-4 text-[14px] text-white placeholder-white/40 focus:outline-none focus:border-white/40 transition-all"
                />
                <button
                  type="button"
                  className="w-full h-[46px] bg-gradient-to-r from-[#7048ea] to-[#2c6df2] text-white font-semibold text-[14.5px] rounded-xl cursor-pointer hover:opacity-95 transition-opacity shadow-lg select-none"
                >
                  {t('blog.subscribe')}
                </button>
                <span className="text-white/40 text-[11.5px] text-center font-light select-none">
                  {t('blog.unsubscribeAnytime')}
                </span>
              </div>

              {/* Widget 2: Popular Topics */}
              <div className="bg-[#cdd5de]/95 backdrop-blur-md rounded-[20px] p-6 flex flex-col gap-4 text-left shadow-xl border border-white/20">
                <h3 className="text-[#190938] text-[18px] font-bold pb-3 border-b border-black/15">
                  {t('blog.popularTopics')}
                </h3>
                <div className="flex flex-wrap gap-2 pt-1">
                  {popularTopics.map((topic, index) => (
                    <button
                      key={`${topic}-${index}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery(topic.replace(/^#/, ''));
                        setCurrentPage(1);
                      }}
                      className="bg-[#242d48] text-white/90 text-[12.5px] font-medium px-3.5 py-1.5 rounded-lg border border-white/10 hover:bg-[#343e60] cursor-pointer transition-colors select-none"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              {/* Widget 3: Sanctuary Podcast */}
              <div className="bg-[#121b3d]/90 backdrop-blur-md border border-white/10 rounded-[20px] p-6 flex flex-col gap-4 text-left shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#2a3866] flex items-center justify-center shrink-0">
                    <AppIcon icon="lucide:mic" className="w-5 h-5 text-[#8b9eff]" />
                  </div>
                  <div className="flex flex-col">
                    <h4 className="text-white text-[16.5px] font-bold leading-tight">
                      {t('blog.podcastTitle')}
                    </h4>
                    <span className="text-white/50 text-[12px] font-light">
                      {t('blog.weeklyRelease')}
                    </span>
                  </div>
                </div>
                <p className="text-white/75 text-[13px] leading-relaxed font-light italic">
                  {t('blog.podcastDesc')}
                </p>
                <button
                  type="button"
                  className="w-full h-[46px] border border-white/30 hover:bg-white/10 text-white font-medium text-[14px] rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all select-none"
                >
                  <span>▶</span> {t('blog.listenNow')}
                </button>
              </div>

            </div>

          </div>

          {/* Pagination Controls */}
          {!isLoading && totalPages > 1 && (
            <div className="w-full flex items-center justify-center gap-3 mt-10">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 flex items-center justify-center text-white/80 transition-all cursor-pointer select-none"
              >
                <AppIcon icon="lucide:chevron-left" className="w-5 h-5" />
              </button>

              {pageNumbers.map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-10 h-10 rounded-full text-[14px] font-semibold flex items-center justify-center transition-all cursor-pointer select-none ${safeCurrentPage === page
                    ? 'bg-gradient-to-r from-[#7048ea] to-[#3a7afb] text-white shadow-lg shadow-indigo-500/30'
                    : 'bg-white/10 hover:bg-white/20 border border-white/15 text-white/80'
                    }`}
                >
                  {page}
                </button>
              ))}

              <button
                type="button"
                disabled={safeCurrentPage >= totalPages}
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 flex items-center justify-center text-white/80 transition-all cursor-pointer select-none"
              >
                <AppIcon icon="lucide:chevron-right" className="w-5 h-5" />
              </button>
            </div>
          )}

        </div>

      </div>

      <Footer />
    </div>
  );
};
