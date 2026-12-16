import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { PATHS } from '@/routes/paths';
import { useLocalePath } from '@/hooks/useLocale';
import nexusLogo from '@/assets/svg/new_nexusmind_logo_full.svg';
import { useTranslation } from 'react-i18next';
import { LanguageSelector, AppIcon, GlobalSearchModal } from '@/components';
import { useAuthStore } from '@/store/authStore';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';

type ActivePage =
  | 'landing'
  | 'journal'
  | 'psychologist'
  | 'blog'
  | 'news'
  | 'gallery'
  | 'trainings'
  | 'experts'
  | 'sessions'
  | 'profile'
  | 'settings'
  | 'mini-games'
  | 'about'
  | 'faq'
  | 'payment';

type DropdownSubItem =
  | {
    id: string;
    label: string;
    type: 'route';
    path: string;
    page: ActivePage;
    activePages?: ActivePage[];
  }
  | {
    id: string;
    label: string;
    type: 'scroll';
    scrollId: string;
    sectionIndex: number;
  };

type NavItem =
  | { id: string; label: string; type: 'scroll'; index: number }
  | { id: string; label: string; type: 'route'; path: string; page: ActivePage }
  | { id: string; label: string; type: 'navigate' }
  | { id: string; label: string; type: 'dropdown'; items: DropdownSubItem[] };

interface LandingNavbarProps {
  activePage?: ActivePage;
  activeSection?: number | string;
  scrollToSection?: (id: string) => void;
}

export const LandingNavbar = ({ activePage, activeSection, scrollToSection }: LandingNavbarProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toLocale = useLocalePath();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const headerElementRef = useRef<HTMLElement | null>(null);
  const [headerTop, setHeaderTop] = useState(0);
  const [headerBottom, setHeaderBottom] = useState(73);
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAuthenticated, logout } = useAuthStore();
  const { data: user } = useCurrentUser();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isClientMounted, setIsClientMounted] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsClientMounted(true);
  }, []);

  const userName = user?.name?.trim() || t('webapp.dashboard.defaultName', 'Dostum');
  const userInitial = userName.charAt(0).toUpperCase();

  // Close user dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isUserMenuOpen]);

  const loginBtnRef = useRef<HTMLAnchorElement>(null);
  const targetPos = useRef({ x: 81, y: 19 });
  const currentPos = useRef({ x: 81, y: 19 });
  const isHoveringBtn = useRef(false);
  const animFrameId = useRef<number | null>(null);

  const updateSpotlight = () => {
    if (!loginBtnRef.current) return;

    // Smooth trailing interpolation (0.12 factor provides a silky, slightly slowed-down response)
    const dx = targetPos.current.x - currentPos.current.x;
    const dy = targetPos.current.y - currentPos.current.y;

    currentPos.current.x += dx * 0.12;
    currentPos.current.y += dy * 0.12;

    const x = currentPos.current.x;
    const y = currentPos.current.y;
    const rectWidth = 162.18;

    const t = Math.max(0, Math.min(1, x / rectWidth));

    // Color progression based on landing page gradient: #914899 (purple) -> #245D68 (teal) -> #263151 (blue)
    let r: number, g: number, b: number;
    let r2: number, g2: number, b2: number;

    if (t < 0.5) {
      const p = t * 2;
      // Purple (168, 85, 247) to Cyan/Teal (0, 235, 255)
      r = Math.round(168 + (0 - 168) * p);
      g = Math.round(85 + (235 - 85) * p);
      b = Math.round(247 + (255 - 247) * p);

      // Secondary: #914899 (145, 72, 153) to #245D68 (36, 93, 104)
      r2 = Math.round(145 + (36 - 145) * p);
      g2 = Math.round(72 + (93 - 72) * p);
      b2 = Math.round(153 + (104 - 153) * p);
    } else {
      const p = (t - 0.5) * 2;
      // Cyan/Teal (0, 235, 255) to Blue (59, 130, 246)
      r = Math.round(0 + (59 - 0) * p);
      g = Math.round(235 + (130 - 235) * p);
      b = Math.round(255 + (246 - 255) * p);

      // Secondary: #245D68 (36, 93, 104) to #263151 (38, 49, 81)
      r2 = Math.round(36 + (38 - 36) * p);
      g2 = Math.round(93 + (49 - 93) * p);
      b2 = Math.round(104 + (81 - 104) * p);
    }

    const el = loginBtnRef.current;
    el.style.setProperty('--mouse-x', `${x.toFixed(2)}px`);
    el.style.setProperty('--mouse-y', `${y.toFixed(2)}px`);
    el.style.setProperty('--spotlight-color', `rgb(${r}, ${g}, ${b})`);
    el.style.setProperty('--spotlight-color-end', `rgb(${r2}, ${g2}, ${b2})`);
    el.style.setProperty('--spotlight-fill', `rgba(${r}, ${g}, ${b}, 0.16)`);

    if (isHoveringBtn.current || Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
      animFrameId.current = requestAnimationFrame(updateSpotlight);
    } else {
      animFrameId.current = null;
    }
  };

  const handleLoginMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    targetPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (!animFrameId.current) {
      animFrameId.current = requestAnimationFrame(updateSpotlight);
    }
  };

  const handleLoginMouseEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
    isHoveringBtn.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    targetPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (!animFrameId.current) {
      animFrameId.current = requestAnimationFrame(updateSpotlight);
    }
  };

  const handleLoginMouseLeave = () => {
    isHoveringBtn.current = false;
  };

  useEffect(() => {
    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, []);

  // Track window scroll position to toggle navbar transparency
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Measure the viewport-relative bottom of the sticky header and keep it
  // updated whenever the header's size changes (e.g. on resize or font-load).
  const headerRef = useCallback((node: HTMLElement | null) => {
    headerElementRef.current = node;
  }, []);

  useEffect(() => {
    const node = headerElementRef.current;
    if (!node) return;

    const measure = () => {
      const rootEl = document.getElementById('root');
      const nextTop = rootEl ? Math.max(0, Math.round(rootEl.getBoundingClientRect().top)) : 0;
      setHeaderTop(nextTop);
      setHeaderBottom(node.getBoundingClientRect().bottom);
    };

    // Initial measurement
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(node);
    ro.observe(document.body);

    // Also update on scroll and window load (e.g. external banner image load)
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('load', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      window.removeEventListener('load', measure);
    };
  }, []);

  // Prevent body scroll when mobile menu or search modal is open
  useEffect(() => {
    if (isMobileMenuOpen || isSearchOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen, isSearchOpen]);

  // Global keyboard shortcut (Cmd+K / Ctrl+K) to open search popup
  useEffect(() => {
    const handleGlobalSearchShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        const target = event.target as HTMLElement | null;
        const isEditable =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable);
        if (isEditable && !isSearchOpen) return;

        event.preventDefault();
        setIsMobileMenuOpen(false);
        setOpenDropdownId(null);
        setIsUserMenuOpen(false);
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleGlobalSearchShortcut);
    return () => {
      window.removeEventListener('keydown', handleGlobalSearchShortcut);
    };
  }, [isSearchOpen]);

  const navItems: NavItem[] = [
    { id: 'hero', label: t('nav.home', 'Əsas səhifə'), type: 'scroll', index: 0 },
    ...(isAuthenticated
      ? [{ id: 'sessions', label: t('webapp.sidebar.sessions', 'Seanslarım'), type: 'route' as const, path: PATHS.SESSIONS, page: 'sessions' as const }]
      : []),
    {
      id: 'about',
      label: t('nav.about', 'Haqqımızda'),
      type: 'dropdown',
      items: [
        {
          id: 'nexusmind',
          label: t('nav.nexusmind', 'NexusMind'),
          type: 'route',
          path: PATHS.ABOUT,
          page: 'about',
        },
        {
          id: 'experts',
          label: t('nav.experts', 'Mütəxəssislər'),
          type: 'route',
          path: PATHS.EXPERTS,
          page: 'experts',
          activePages: ['experts', 'psychologist'],
        },
        {
          id: 'partners',
          label: t('nav.partners', 'Tərəfdaşlar'),
          type: 'scroll',
          scrollId: 'partners',
          sectionIndex: 10,
        },
      ],
    },
    {
      id: 'media',
      label: t('nav.media', 'Media'),
      type: 'dropdown',
      items: [
        { id: 'news', label: t('nav.news', 'Xəbərlər'), type: 'route', path: PATHS.NEWS, page: 'news' },
        { id: 'gallery', label: t('nav.gallery', 'Qalereya'), type: 'route', path: PATHS.GALLERY, page: 'gallery' },
      ]
    },
    {
      id: 'pillars',
      label: t('nav.education', 'Maariflənmə'),
      type: 'dropdown',
      items: [
        { id: 'blog', label: t('nav.blog', 'Blog'), type: 'route', path: PATHS.BLOG, page: 'blog' },
        { id: 'trainings', label: t('nav.trainings', 'Təlimlər'), type: 'route', path: PATHS.TRAININGS, page: 'trainings' },
      ]
    },
    { id: 'journal', label: t('nav.journal', 'Qeydlərim'), type: 'navigate' },
    { id: 'vr', label: t('nav.vrConsultation', 'Vr konsultasiya'), type: 'scroll', index: 7 },
  ];

  const isSubItemActive = (subItem: DropdownSubItem) => {
    if (subItem.type === 'scroll') {
      return (
        activePage === 'landing' &&
        (activeSection === subItem.sectionIndex || activeSection === subItem.scrollId)
      );
    }
    if (subItem.activePages) {
      return activePage ? subItem.activePages.includes(activePage) : false;
    }
    return activePage === subItem.page;
  };

  const getSubItemHref = (subItem: DropdownSubItem): string => {
    return subItem.type === 'scroll'
      ? toLocale(`${PATHS.HOME}#${subItem.scrollId}`)
      : toLocale(subItem.path);
  };

  const getItemHref = (item: Exclude<NavItem, { type: 'dropdown' }>): string => {
    if (item.type === 'route') return toLocale(item.path);
    if (item.type === 'scroll') {
      return item.id === 'hero' ? toLocale(PATHS.HOME) : toLocale(`${PATHS.HOME}#${item.id}`);
    }
    return toLocale(PATHS.JOURNAL);
  };

  const handleSubItemLinkClick = (
    subItem: DropdownSubItem,
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    event.currentTarget.blur();
    setIsMobileMenuOpen(false);
    setOpenDropdownId(null);

    if (subItem.type === 'scroll' && activePage === 'landing' && scrollToSection) {
      event.preventDefault();
      scrollToSection(subItem.scrollId);
    }
  };

  const handleItemLinkClick = (
    item: Exclude<NavItem, { type: 'dropdown' }>,
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    setIsMobileMenuOpen(false);
    setOpenDropdownId(null);

    if (item.type === 'scroll' && activePage === 'landing' && scrollToSection) {
      event.preventDefault();
      scrollToSection(item.id);
    }
  };

  // Mobile drawer rendered via Portal on the client only (SSR-safe)
  const mobileDrawer =
    isClientMounted && typeof document !== 'undefined'
      ? createPortal(
    <div
      className="transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)]"
      style={{
        position: 'fixed',
        top: `${headerBottom}px`,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(18, 14, 38, 0.96)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        WebkitOverflowScrolling: 'touch',
        padding: '20px 16px calc(24px + env(safe-area-inset-bottom, 0px)) 16px',
        opacity: isMobileMenuOpen ? 1 : 0,
        pointerEvents: isMobileMenuOpen ? 'auto' : 'none',
      }}
    >
      <div className="bg-white/30 backdrop-blur-[72px] border border-white/20 rounded-2xl p-2.5 sm:p-3 shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex flex-col gap-1 w-full max-w-lg mx-auto">
        <nav className="flex flex-col gap-1">
          {navItems.map((item, index) => {
            if (item.type === 'dropdown') {
              const isDropdownActive = item.items.some(isSubItemActive);
              const isDropdownOpen = openDropdownId === item.id;
              return (
                <div key={item.id} className="w-full flex flex-col">
                  <button
                    type="button"
                    onClick={() => setOpenDropdownId((prev) => (prev === item.id ? null : item.id))}
                    className={`text-left py-3 px-3.5 text-nav-mobile font-medium rounded-xl flex items-center justify-between transition-colors cursor-pointer w-full bg-transparent border-0 outline-none ${isDropdownActive
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-white/80 hover:text-white hover:bg-white/5 active:bg-white/10'
                      }`}
                    style={{
                      transform: isMobileMenuOpen ? 'translateY(0)' : 'translateY(12px)',
                      opacity: isMobileMenuOpen ? 1 : 0,
                      transition: `transform 400ms cubic-bezier(0.25,1,0.5,1) ${index * 40}ms, opacity 400ms ease ${index * 40}ms, background-color 150ms ease`,
                    }}
                  >
                    <span className="ponnala-nudge">{item.label}</span>
                    <AppIcon
                      icon="lucide:chevron-down"
                      size={16}
                      className={`transition-transform duration-300 ${isDropdownOpen ? 'rotate-180 text-white' : 'text-white/50'
                        }`}
                    />
                  </button>

                  <div
                    className={`transition-all duration-300 ease-in-out overflow-hidden flex flex-col gap-0.5 rounded-lg bg-white/[0.03] px-1 py-0.5 my-1 ${isDropdownOpen ? 'max-h-72 opacity-100' : 'max-h-0 opacity-0 pointer-events-none'
                      }`}
                  >
                    {item.items.map((subItem) => {
                      const isSubActive = isSubItemActive(subItem);
                      return (
                        <Link
                          key={subItem.id}
                          to={getSubItemHref(subItem)}
                          onClick={(e) => handleSubItemLinkClick(subItem, e)}
                          className={`text-left py-2.5 px-3.5 text-nav-sub rounded-lg transition-colors flex items-center justify-between w-full bg-transparent border-0 outline-none cursor-pointer ${isSubActive
                            ? 'text-white font-semibold bg-white/10'
                            : 'text-white/70 hover:text-white hover:bg-white/5 active:bg-white/10'
                            }`}
                        >
                          <span className="ponnala-nudge">{subItem.label}</span>
                          {isSubActive ? (
                            <AppIcon icon="lucide:check" size={14} className="text-white/80 shrink-0" />
                          ) : (
                            <AppIcon icon="lucide:chevron-right" size={14} className="text-white/30 shrink-0" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const isActive = item.type === 'scroll'
              ? (activePage === 'landing' && (activeSection === item.index || activeSection === item.id)) || (activePage === item.id)
              : item.type === 'route'
                ? activePage === item.page
                : activePage === 'journal';

            return (
              <Link
                key={item.id}
                to={getItemHref(item)}
                onClick={(e) => handleItemLinkClick(item, e)}
                className={`text-left py-3 px-3.5 text-nav-mobile font-medium rounded-xl transition-colors cursor-pointer w-full bg-transparent border-0 outline-none flex items-center justify-between ${isActive
                  ? 'bg-white/10 text-white font-semibold'
                  : 'text-white/80 hover:text-white hover:bg-white/5 active:bg-white/10'
                  }`}
                style={{
                  transform: isMobileMenuOpen ? 'translateY(0)' : 'translateY(12px)',
                  opacity: isMobileMenuOpen ? 1 : 0,
                  transition: `transform 400ms cubic-bezier(0.25,1,0.5,1) ${index * 40}ms, opacity 400ms ease ${index * 40}ms, background-color 150ms ease`,
                }}
              >
                <span className="inline-block ponnala-nudge">{item.label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00f2ff] shadow-[0_0_8px_rgba(0,242,255,0.6)] shrink-0" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Profile or Login section inside the same card */}
        {isAuthenticated ? (
          <div className="flex flex-col gap-1 pt-2 border-t border-white/10 mt-1">
            {/* User Info Header */}
            <div className="px-3 py-2.5 rounded-xl bg-white/[0.04] flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-tr from-[#9f5bff] to-[#00f2ff] p-[1.5px] shrink-0">
                {user?.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt={userName} className="w-full h-full rounded-full object-cover" />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#1b142d] flex items-center justify-center text-sm font-bold text-white">
                    {userInitial}
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-[14px] font-semibold text-white truncate">{userName}</span>
                <span className="text-[12px] text-white/50 truncate">{user?.email || ''}</span>
              </div>
            </div>

            <Link
              to={PATHS.PROFILE}
              onClick={() => setIsMobileMenuOpen(false)}
              className="group/item flex items-center justify-between text-white/80 hover:text-[#00f2ff] py-2.5 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-lg active:bg-white/5"
            >
              <div className="flex items-center gap-2.5">
                <AppIcon icon="lucide:user" size={16} className="text-white/60 group-hover/item:text-[#00f2ff] transition-colors" />
                <span className="ponnala-nudge">{t('webapp.sidebar.profile', 'Profilim')}</span>
              </div>
              <AppIcon icon="lucide:chevron-right" size={14} className="text-white/40 group-hover/item:text-[#00f2ff] group-hover/item:translate-x-0.5 transition-all" />
            </Link>

            <Link
              to={PATHS.SETTINGS}
              onClick={() => setIsMobileMenuOpen(false)}
              className="group/item flex items-center justify-between text-white/80 hover:text-[#00f2ff] py-2.5 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-lg active:bg-white/5"
            >
              <div className="flex items-center gap-2.5">
                <AppIcon icon="lucide:settings" size={16} className="text-white/60 group-hover/item:text-[#00f2ff] transition-colors" />
                <span className="ponnala-nudge">{t('webapp.sidebar.settings', 'Tənzimləmələr')}</span>
              </div>
              <AppIcon icon="lucide:chevron-right" size={14} className="text-white/40 group-hover/item:text-[#00f2ff] group-hover/item:translate-x-0.5 transition-all" />
            </Link>

            <div className="h-[1px] bg-white/10 my-1" />

            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                logout();
                navigate(toLocale(PATHS.HOME));
              }}
              className="group/item flex items-center justify-between text-rose-300/90 hover:text-rose-300 py-2.5 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-lg active:bg-rose-500/10"
            >
              <div className="flex items-center gap-2.5">
                <AppIcon icon="lucide:log-out" size={16} className="text-rose-400/80 group-hover/item:text-rose-300 transition-colors" />
                <span className="ponnala-nudge">{t('webapp.settings.logout', 'Çıxış et')}</span>
              </div>
              <AppIcon icon="lucide:chevron-right" size={14} className="text-rose-400/40 group-hover/item:text-rose-300 group-hover/item:translate-x-0.5 transition-all" />
            </button>
          </div>
        ) : (
          <div className="pt-2 border-t border-white/10 mt-1">
            <Link
              to={PATHS.LOGIN}
              onClick={() => {
                setIsMobileMenuOpen(false);
                setOpenDropdownId(null);
              }}
              className="group relative w-full py-3.5 rounded-xl text-center text-white text-nav font-semibold bg-[#4A148F] hover:bg-[#5b1ab0] transition-all duration-300 ease-out active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(74,20,143,0.45)] border-0 outline-none overflow-hidden flex items-center justify-center"
            >
              {/* Animated Border */}
              <div
                className="absolute inset-0 rounded-xl pointer-events-none overflow-hidden"
                style={{
                  padding: '1.5px',
                  WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                }}
              >
                <div
                  className="absolute left-1/2 top-1/2 w-[200%] aspect-square -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:rotate-90"
                  style={{
                    background:
                      'conic-gradient(from 315deg, #6700FF 0%, rgba(255, 255, 255, 0.04) 25%, #FFFFFF 50%, rgba(255, 255, 255, 0.07) 75%, #6700FF 100%)',
                  }}
                />
              </div>

              <span className="relative z-10 inline-block ponnala-nudge">{t('nav.login', 'Giriş et')}</span>
            </Link>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
      : null;

  const isSolid = isScrolled || isMobileMenuOpen;

  return (
    <>
      <header
        ref={headerRef}
        style={{ top: `${headerTop}px` }}
        className={`w-full px-4 sm:px-8 md:px-[72px] py-4 flex items-center justify-between z-50 fixed left-0 right-0 transition-colors duration-300 ease-in-out ${isSolid
          ? 'bg-[#16122d]/85 backdrop-blur-xl border-b border-white/10 shadow-lg shadow-black/25'
          : 'bg-transparent border-b border-transparent'
          }`}
      >
        <Link
          to={toLocale(PATHS.HOME)}
          onClick={(e) => {
            setIsMobileMenuOpen(false);
            setOpenDropdownId(null);
            if (activePage === 'landing' && scrollToSection) {
              e.preventDefault();
              scrollToSection('hero');
            }
          }}
          className="flex items-center gap-2 sm:gap-2.5 cursor-pointer z-50 relative pointer-events-auto select-none"
        >
          <img src={nexusLogo} alt="NexusMind" className="h-10 sm:h-12 md:h-14 w-auto object-contain" />
        </Link>

        <nav className="hidden md:flex items-center gap-5 lg:gap-7 xl:gap-8 text-nav lg:text-nav-lg font-medium z-50 relative">
          {navItems.map((item) => {
            if (item.type === 'dropdown') {
              const isDropdownActive = item.items.some(isSubItemActive);
              return (
                <div key={item.id} className="relative group py-2">
                  <button
                    type="button"
                    className={`transition-colors whitespace-nowrap relative after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:w-full after:h-0.5 after:bg-[#00f2ff] hover:after:opacity-100 z-50 cursor-pointer pointer-events-auto flex items-center gap-1.5 ${isDropdownActive ? 'text-white after:opacity-100' : 'text-white/60 hover:text-white after:opacity-0'
                      }`}
                  >
                    <span className="ponnala-nudge">{item.label}</span>
                    <AppIcon icon="lucide:chevron-down" size={15} className="transition-transform duration-300 group-hover:rotate-180" />
                  </button>

                  {/* pt-2 is a hover bridge so the pointer never leaves the group between trigger and card */}
                  <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2 w-52 opacity-0 invisible pointer-events-none group-hover:opacity-100 group-hover:visible group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto transition-opacity duration-200 z-50">
                    <div className="bg-white border border-slate-200/80 shadow-[0_12px_36px_rgba(0,0,0,0.16)] rounded-xl p-2.5 flex flex-col gap-1">
                      {item.items.map((subItem) => (
                        <Link
                          key={subItem.id}
                          to={getSubItemHref(subItem)}
                          onClick={(e) => handleSubItemLinkClick(subItem, e)}
                          className="group/item flex items-center justify-between rounded-lg py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none text-slate-700 hover:text-[#6700FF] hover:bg-purple-50"
                        >
                          <span className="ponnala-nudge">{subItem.label}</span>
                          <AppIcon
                            icon="lucide:chevron-right"
                            size={15}
                            className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-[#6700FF]"
                          />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              );
            }

            const isActive = item.type === 'scroll'
              ? (activePage === 'landing' && (activeSection === item.index || activeSection === item.id)) || (activePage === item.id)
              : item.type === 'route'
                ? activePage === item.page
                : activePage === 'journal';

            return (
              <Link
                key={item.id}
                to={getItemHref(item)}
                onClick={(e) => handleItemLinkClick(item, e)}
                className={`transition-colors whitespace-nowrap relative after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:w-full after:h-0.5 after:bg-[#00f2ff] hover:after:opacity-100 z-50 cursor-pointer pointer-events-auto outline-none focus:outline-none focus-visible:outline-none ${isActive ? 'text-white after:opacity-100' : 'text-white/60 hover:text-white after:opacity-0'
                  }`}
              >
                <span className="inline-block ponnala-nudge">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions: Search + Language Selector + (Profile OR Login Button) */}
        <div className="hidden md:flex items-center gap-3 z-50">
          <button
            type="button"
            onClick={() => {
              setIsUserMenuOpen(false);
              setIsSearchOpen(true);
            }}
            aria-label={t('search.openAriaLabel', 'Axtarış')}
            title={`${t('search.openAriaLabel', 'Axtarış')} (⌘K / Ctrl+K)`}
            className="flex items-center justify-center w-9 h-9 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#00F2FF]"
          >
            <AppIcon icon="lucide:search" size={19} />
          </button>

          <LanguageSelector direction="down" />

          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              {/* User Menu Container */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(prev => !prev)}
                  className="flex items-center gap-2.5 py-1.5 pl-1.5 pr-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 backdrop-blur-md transition-all duration-200 cursor-pointer text-white"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-tr from-[#9f5bff] to-[#00f2ff] p-[1.5px] shadow-sm">
                    {user?.profileImageUrl ? (
                      <img
                        src={user.profileImageUrl}
                        alt={userName}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#1b142d] flex items-center justify-center text-[13px] font-bold text-white">
                        {userInitial}
                      </div>
                    )}
                  </div>
                  <span className="text-nav-sub font-medium max-w-[120px] truncate text-white/90">
                    {userName}
                  </span>
                  <AppIcon
                    icon="lucide:chevron-down"
                    size={15}
                    className={`text-white/60 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180 text-white' : ''
                      }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {isUserMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-60 rounded-xl p-2.5 z-50 flex flex-col gap-1 animate-fade-in bg-white border border-slate-200/80 shadow-[0_12px_36px_rgba(0,0,0,0.16)] text-slate-800">
                    {/* User Info Header */}
                    <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2.5 mb-1">
                      <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-tr from-[#9f5bff] to-[#00f2ff] p-[1.5px] shrink-0">
                        {user?.profileImageUrl ? (
                          <img
                            src={user.profileImageUrl}
                            alt={userName}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full rounded-full bg-[#1b142d] flex items-center justify-center text-[12px] font-bold text-white">
                            {userInitial}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-[15px] font-semibold truncate text-slate-900">{userName}</span>
                        <span className="text-[13px] truncate text-slate-500">{user?.email || ''}</span>
                      </div>
                    </div>

                    {/* Links */}
                    <Link
                      to={PATHS.PROFILE}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="group/item flex items-center justify-between py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-md text-slate-700 hover:text-[#6700FF] hover:bg-purple-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <AppIcon
                          icon="lucide:user"
                          size={16}
                          className="transition-colors text-slate-400 group-hover/item:text-[#6700FF]"
                        />
                        <span className="ponnala-nudge">{t('webapp.sidebar.profile', 'Profilim')}</span>
                      </div>
                      <AppIcon
                        icon="lucide:chevron-right"
                        size={15}
                        className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-[#6700FF]"
                      />
                    </Link>

                    <Link
                      to={PATHS.SESSIONS}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="group/item flex items-center justify-between py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-md text-slate-700 hover:text-[#6700FF] hover:bg-purple-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <AppIcon
                          icon="lucide:calendar"
                          size={16}
                          className="transition-colors text-slate-400 group-hover/item:text-[#6700FF]"
                        />
                        <span className="ponnala-nudge">{t('webapp.sidebar.sessions', 'Seanslarım')}</span>
                      </div>
                      <AppIcon
                        icon="lucide:chevron-right"
                        size={15}
                        className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-[#6700FF]"
                      />
                    </Link>

                    <Link
                      to={PATHS.SETTINGS}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="group/item flex items-center justify-between py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-md text-slate-700 hover:text-[#6700FF] hover:bg-purple-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <AppIcon
                          icon="lucide:settings"
                          size={16}
                          className="transition-colors text-slate-400 group-hover/item:text-[#6700FF]"
                        />
                        <span className="ponnala-nudge">{t('webapp.sidebar.settings', 'Tənzimləmələr')}</span>
                      </div>
                      <AppIcon
                        icon="lucide:chevron-right"
                        size={15}
                        className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-[#6700FF]"
                      />
                    </Link>

                    <div className="h-[1px] my-1 bg-slate-100" />

                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout();
                        navigate(toLocale(PATHS.HOME));
                      }}
                      className="group/item flex items-center justify-between py-2 px-3 text-nav-sub font-medium transition-colors cursor-pointer w-full text-left bg-transparent border-0 outline-none rounded-md text-slate-700 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <AppIcon
                          icon="lucide:log-out"
                          size={16}
                          className="transition-colors text-slate-400 group-hover/item:text-rose-600"
                        />
                        <span className="ponnala-nudge">{t('webapp.settings.logout', 'Çıxış et')}</span>
                      </div>
                      <AppIcon
                        icon="lucide:chevron-right"
                        size={15}
                        className="opacity-0 -translate-x-2 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-300 text-rose-600"
                      />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="relative group">
              <Link
                ref={loginBtnRef}
                to={PATHS.LOGIN}
                onMouseMove={handleLoginMouseMove}
                onMouseEnter={handleLoginMouseEnter}
                onMouseLeave={handleLoginMouseLeave}
                className="relative min-w-[162.18px] px-6 h-[42px] rounded-[21px] flex items-center justify-center text-white text-nav font-medium transition-all duration-300 hover:opacity-90 cursor-pointer pointer-events-auto whitespace-nowrap"
                style={{
                  background: 'linear-gradient(180deg, rgba(104, 1, 254, 0.06) 0%, rgba(217, 217, 217, 0.06) 100%)',
                  boxShadow: '0 9.13px 36.5px 0 rgba(104, 1, 255, 0.12)',
                }}
              >
                {/* Outer Angular Gradient Border (Idle base) */}
                <div
                  className="absolute -inset-[1.14px] rounded-[21.67px] pointer-events-none transition-opacity duration-500 ease-out"
                  style={{
                    padding: '1.14px',
                    background:
                      'conic-gradient(from 315deg, #6700FF 0%, rgba(255, 255, 255, 0.04) 25%, #FFFFFF 50%, rgba(255, 255, 255, 0.07) 75%, #6700FF 100%)',
                    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMaskComposite: 'xor',
                    maskComposite: 'exclude',
                  }}
                />

                {/* Glowing Spotlight Border (Cursor-Tracking from Purple to Blue) */}
                <div
                  className="absolute -inset-[1.14px] rounded-[21.67px] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out bg-[radial-gradient(120px_circle_at_var(--mouse-x)_var(--mouse-y),var(--spotlight-color,#a855f7)_0%,var(--spotlight-color-end,#6366f1)_50%,transparent_100%)]"
                  style={{
                    padding: '1.14px',
                    WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMaskComposite: 'xor',
                    maskComposite: 'exclude',
                  }}
                />

                {/* Subtle Fill Reflection (Cursor-Tracking from Purple to Blue) */}
                <div
                  className="absolute inset-0 rounded-[20.53px] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out bg-[radial-gradient(140px_circle_at_var(--mouse-x)_var(--mouse-y),var(--spotlight-fill,rgba(168,85,247,0.15)),transparent_70%)]"
                />

                <span className="relative z-10 ponnala-nudge">{t('nav.login', 'Giriş et')}</span>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Header Actions (Search + Language Selector + Hamburger) */}
        <div className="flex md:hidden items-center gap-1 z-50">
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              setOpenDropdownId(null);
              setIsSearchOpen(true);
            }}
            aria-label={t('search.openAriaLabel', 'Axtarış')}
            className="p-2 text-white/85 hover:text-[#00f2ff] transition-colors cursor-pointer w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 outline-none"
          >
            <AppIcon icon="lucide:search" size={20} />
          </button>

          <LanguageSelector direction="down" />

          <button
            type="button"
            aria-expanded={isMobileMenuOpen}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => {
              const nextOpen = !isMobileMenuOpen;
              setIsMobileMenuOpen(nextOpen);
              if (!nextOpen) {
                setOpenDropdownId(null);
              }
            }}
            className="p-2 text-white hover:text-[#00f2ff] transition-colors cursor-pointer relative w-10 h-10 flex items-center justify-center"
          >
            <div className="relative w-6 h-6 flex items-center justify-center">
              {/* Hamburger Icon */}
              <div
                className="absolute transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)]"
                style={{
                  transform: isMobileMenuOpen ? 'rotate(-90deg) scale(0.5)' : 'rotate(0) scale(1)',
                  opacity: isMobileMenuOpen ? 0 : 1,
                }}
              >
                <AppIcon icon="lucide:menu" size={24} />
              </div>
              {/* Close Icon */}
              <div
                className="absolute transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)]"
                style={{
                  transform: isMobileMenuOpen ? 'rotate(0) scale(1)' : 'rotate(90deg) scale(0.5)',
                  opacity: isMobileMenuOpen ? 1 : 0,
                }}
              >
                <AppIcon icon="lucide:x" size={24} />
              </div>
            </div>
          </button>
        </div>
      </header>

      {/* Spacer for non-landing pages so content isn't hidden under the fixed navbar */}
      {activePage !== 'landing' && (
        <div className="w-full h-[72px] sm:h-[80px] md:h-[88px] shrink-0 pointer-events-none" aria-hidden="true" />
      )}

      {/* Mobile drawer rendered into document.body via Portal */}
      {mobileDrawer}

      {/* Centered global search popup rendered into document.body via Portal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        activePage={activePage}
        scrollToSection={scrollToSection}
      />
    </>
  );
};
