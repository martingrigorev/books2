import { Pin, PinOff, X } from 'lucide-react';
import { useRef, useState, type SVGProps } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Profile, PublicUser } from '../types.ts';
import {
  BrandBooksIcon,
  IconAuthors,
  IconCollections,
  IconLibrary,
  IconReading,
  IconSeries,
  IconSettings,
  IconSignOut,
  IconUpload,
  IconUsersShield,
} from './AppIcons.tsx';

export type NavSection =
  | 'library'
  | 'reading'
  | 'authors'
  | 'series'
  | 'collections'
  | 'users'
  | 'settings';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeProfile: Profile;
  authUser: PublicUser;
  onOpenProfiles: () => void;
  onOpenUpload: () => void;
  onSignOut: () => void;
  counts: {
    books: number;
    reading: number;
    authors: number;
    series: number;
    collections: number;
  };
  lang: LanguageCode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopPinned: boolean;
  onToggleDesktopPin: () => void;
  desktopSlideOpen: boolean;
  onSetDesktopSlideOpen: (open: boolean) => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  activeProfile,
  authUser,
  onOpenProfiles,
  onOpenUpload,
  onSignOut,
  counts,
  lang,
  mobileOpen,
  onCloseMobile,
  desktopPinned,
  onToggleDesktopPin,
  desktopSlideOpen,
  onSetDesktopSlideOpen,
}: SidebarProps) {
  const t = translations[lang];
  const [drawerDragX, setDrawerDragX] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean } | null>(null);

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: (props: SVGProps<SVGSVGElement>) => ReturnType<typeof IconLibrary>;
    count?: number;
  }> = [
    { id: 'library', label: t.nav.library, icon: IconLibrary, count: counts.books },
    { id: 'reading', label: t.nav.reading, icon: IconReading, count: counts.reading },
    { id: 'authors', label: t.nav.authors, icon: IconAuthors, count: counts.authors },
    { id: 'series', label: t.nav.series, icon: IconSeries, count: counts.series },
    { id: 'collections', label: t.nav.collections, icon: IconCollections, count: counts.collections },
    ...(authUser.role === 'admin'
      ? [{ id: 'users' as NavSection, label: t.nav.users, icon: IconUsersShield }]
      : []),
    { id: 'settings', label: t.nav.settings, icon: IconSettings },
  ];

  const renderPanelContent = (isDrawer: boolean, showDesktopPin: boolean) => (
    <div
      className={`relative flex h-full w-60 flex-col justify-between bg-white coffee:bg-[#FBF7F0] dark:bg-[#181818] border-r border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 ${
        isDrawer ? 'rounded-r-2xl shadow-2xl overflow-hidden' : ''
      }`}
    >
      {isDrawer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full bg-neutral-300/70 coffee:bg-[#C9B39A]/80 dark:bg-neutral-700/80"
        />
      )}

      <div className="overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between px-5 h-14 sm:h-16 border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
          <button
            type="button"
            onClick={() => {
              onSelectSection('library');
              onCloseMobile();
              if (!desktopPinned) onSetDesktopSlideOpen(false);
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C] rounded-md"
          >
            <BrandBooksIcon className="h-6 w-6 shrink-0" />
            <span className="font-display text-lg font-semibold tracking-tight text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 whitespace-nowrap">
              {t.brand}
            </span>
          </button>

          {showDesktopPin && (
            <button
              type="button"
              onClick={onToggleDesktopPin}
              aria-label={desktopPinned ? t.nav.unpinSidebar : t.nav.pinSidebar}
              title={desktopPinned ? t.nav.unpinSidebar : t.nav.pinSidebar}
              className={`hidden lg:flex h-8 w-8 -mr-1.5 items-center justify-center rounded-lg transition-colors ${
                desktopPinned
                  ? 'text-neutral-700 coffee:text-[#4A2F1D] bg-neutral-100 coffee:bg-[#EAE0D0] hover:bg-neutral-200 coffee:hover:bg-[#E0D2BE] dark:text-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700'
                  : 'text-neutral-400 coffee:text-[#866953] hover:text-neutral-900 coffee:hover:text-[#2A1B10] hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:hover:text-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {desktopPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-md text-neutral-500 coffee:text-[#866953] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="md:hidden px-3 pt-3">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenUpload();
            }}
            className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <IconUpload className="h-4 w-4" />
            <span>{t.topbar.uploadBook}</span>
          </button>
        </div>

        <nav className="p-3 space-y-0.5" aria-label="Primary">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                  if (!desktopPinned) onSetDesktopSlideOpen(false);
                }}
                className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C] ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-950 coffee:bg-[#EAE0D0] coffee:text-[#2A1B10] dark:bg-neutral-800 dark:text-neutral-50'
                    : 'text-neutral-600 coffee:text-[#5B402D] hover:bg-neutral-100/70 coffee:hover:bg-[#F3ECE1] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-neutral-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums ml-2 ${
                      isActive
                        ? 'text-neutral-900 coffee:text-[#4A2F1D] dark:text-neutral-200'
                        : 'text-neutral-400 coffee:text-[#8C705A] dark:text-neutral-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onOpenProfiles();
            onCloseMobile();
            if (!desktopPinned) onSetDesktopSlideOpen(false);
          }}
          className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
        >
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
            style={{ backgroundColor: activeProfile.avatarColor }}
          >
            {activeProfile.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 truncate">
              {activeProfile.name}
            </div>
            <div className="text-xs text-neutral-500 coffee:text-[#866953] dark:text-neutral-400 truncate font-mono tabular-nums">
              @{authUser.username} · {activeProfile.dailyGoalMinutes}m
            </div>
          </div>
        </button>

        <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#222222] text-xs">
          <span className="truncate text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300 font-mono">
            {authUser.username} · {authUser.role === 'admin' ? t.auth.adminBadge : t.auth.userBadge}
          </span>
          <button
            type="button"
            onClick={() => {
              onSignOut();
              onCloseMobile();
            }}
            aria-label={t.auth.signOut}
            title={t.auth.signOut}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-neutral-600 coffee:text-[#5B402D] hover:text-neutral-950 coffee:hover:text-[#2A1B10] hover:bg-neutral-200/70 coffee:hover:bg-[#E4D5C1] dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-700 transition-colors"
          >
            <IconSignOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {desktopPinned && (
        <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
          {renderPanelContent(false, true)}
        </aside>
      )}

      {!desktopPinned && (
        <>
          <div
            aria-hidden="true"
            onMouseEnter={() => onSetDesktopSlideOpen(true)}
            className="hidden lg:block fixed left-0 top-16 bottom-0 w-3 z-30"
          />
          <div
            className={`hidden lg:block fixed inset-0 z-40 transition-opacity duration-200 ${
              desktopSlideOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`}
            aria-hidden={!desktopSlideOpen}
          >
            <div
              className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
              onClick={() => onSetDesktopSlideOpen(false)}
            />
            <aside
              onMouseLeave={() => onSetDesktopSlideOpen(false)}
              className={`relative z-10 w-60 h-full transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                desktopSlideOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              {renderPanelContent(true, true)}
            </aside>
          </div>
        </>
      )}

      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-250 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          onClick={onCloseMobile}
        />
        <aside
          onTouchStart={(e) => {
            swipeStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
              active: false,
            };
          }}
          onTouchMove={(e) => {
            if (!swipeStartRef.current) return;
            const dx = e.touches[0].clientX - swipeStartRef.current.x;
            const dy = e.touches[0].clientY - swipeStartRef.current.y;
            if (!swipeStartRef.current.active && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
              swipeStartRef.current.active = true;
            }
            if (swipeStartRef.current.active && dx < 0) {
              setDrawerDragX(dx);
            }
          }}
          onTouchEnd={() => {
            if (drawerDragX < -72) {
              onCloseMobile();
            }
            setDrawerDragX(0);
            swipeStartRef.current = null;
          }}
          className={`relative z-10 w-76 max-w-[84vw] h-full ${
            drawerDragX === 0 ? 'transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]' : ''
          }`}
          style={{
            transform: mobileOpen
              ? `translate3d(${drawerDragX}px, 0, 0)`
              : 'translate3d(-100%, 0, 0)',
          }}
        >
          {renderPanelContent(true, false)}
        </aside>
      </div>
    </>
  );
}
