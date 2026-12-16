import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PATHS } from '@/routes/paths';
import { AppIcon } from '@/components';
import { useLocalePath } from '@/hooks/useLocale';

interface NewsDetailHeaderProps {
  categoryLabel: string;
}

export const NewsDetailHeader = ({ categoryLabel }: NewsDetailHeaderProps) => {
  const { t } = useTranslation();
  const toLocale = useLocalePath();

  return (
    <div className="w-full text-left mb-6 sm:mb-8">
      <h1 className="text-[42px] sm:text-[56px] font-sans font-light text-white mb-3 tracking-tight leading-tight">
        {t('news.title', 'Xəbərlər')}
      </h1>
      <div className="flex items-center flex-wrap gap-2 text-breadcrumb sm:text-[16px] text-white/50 font-medium select-none">
        <Link to={toLocale(PATHS.HOME)} className="hover:text-[#00f2ff] transition-colors">
          {t('nav.home', 'Əsas səhifə')}
        </Link>
        <AppIcon icon="lucide:chevron-right" size={14} className="text-white/30" />
        <Link to={toLocale(PATHS.NEWS)} className="hover:text-[#00f2ff] transition-colors">
          {t('news.title', 'Xəbərlər')}
        </Link>
        <AppIcon icon="lucide:chevron-right" size={14} className="text-white/30" />
        <span className="text-[#c39ffd] font-semibold">{categoryLabel}</span>
      </div>
    </div>
  );
};
