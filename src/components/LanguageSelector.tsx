import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon } from './common/AppIcon';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/libs/i18n';
import { switchLocaleInUrl } from '@/utils/localePath';
import { useActiveLocale } from '@/hooks/useLocale';

interface LanguageSelectorProps {
  direction?: 'down' | 'up';
  className?: string;
}

export const LanguageSelector = ({
  direction = 'down',
  className = '',
}: LanguageSelectorProps) => {
  const { i18n } = useTranslation();
  const location = useLocation();
  const currentLangCode = useActiveLocale();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang =
    SUPPORTED_LANGUAGES.find((lang) => lang.code === currentLangCode) || SUPPORTED_LANGUAGES[0];

  const handleLanguageChange = (code: LanguageCode) => {
    void i18n.changeLanguage(code);
    setIsOpen(false);
  };

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={dropdownRef} className={`relative inline-block text-left z-50 ${className}`}>
      {/* Trigger Button: matches "En ⌵" design */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="flex items-center gap-1.5 py-2 px-2 text-white/80 hover:text-white font-medium text-nav lg:text-nav-lg transition-colors cursor-pointer outline-none select-none"
      >
        <span>{currentLang.shortLabel}</span>
        <AppIcon
          icon="lucide:chevron-down"
          size={15}
          className={`transition-transform duration-300 text-white/80 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      <div
        className={`absolute right-0 w-48 transition-all duration-200 ease-out ${
          direction === 'up'
            ? 'bottom-full mb-2 origin-bottom-right'
            : 'top-full mt-2 origin-top-right'
        } ${
          isOpen
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-95 pointer-events-none'
        }`}
      >
        <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 flex flex-col gap-1 shadow-[0_12px_36px_rgba(0,0,0,0.16)]">
          <div role="listbox" aria-label="Languages" className="flex flex-col gap-0.5">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = currentLang.code === lang.code;
              const targetUrl = switchLocaleInUrl(
                location.pathname,
                lang.code,
                location.search,
                location.hash
              );

              const itemClassName = `group/item flex items-center justify-between rounded-lg py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none ${
                isSelected
                  ? 'text-[#6700FF] bg-purple-50 font-semibold'
                  : 'text-slate-700 hover:text-[#6700FF] hover:bg-purple-50'
              }`;

              const itemInner = (
                <>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[14px] font-semibold transition-opacity ${
                        isSelected ? 'opacity-100 text-[#6700FF]' : 'opacity-60 text-slate-500'
                      }`}
                    >
                      {lang.shortLabel}
                    </span>
                    <span className="ponnala-nudge">{lang.label}</span>
                  </div>
                  {isSelected ? (
                    <AppIcon
                      icon="lucide:check"
                      size={14}
                      className="shrink-0 ml-2 transition-colors text-[#6700FF]"
                    />
                  ) : (
                    <AppIcon
                      icon="lucide:chevron-right"
                      size={14}
                      className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-[#6700FF]"
                    />
                  )}
                </>
              );

              if (targetUrl) {
                return (
                  <Link
                    key={lang.code}
                    to={targetUrl}
                    hrefLang={lang.code}
                    onClick={() => handleLanguageChange(lang.code)}
                    className={itemClassName}
                  >
                    {itemInner}
                  </Link>
                );
              }

              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleLanguageChange(lang.code)}
                  className={itemClassName}
                >
                  {itemInner}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
