import { Coffee, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { AppTheme } from '../types.ts';
import { IconMenu, IconMoon, IconSearch, IconSun, IconUpload } from './AppIcons.tsx';

interface TopBarProps {
  title: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenUpload: () => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  desktopPinned: boolean;
  onOpenDesktopSlide: () => void;
  lang: LanguageCode;
}

export function TopBar({
  title,
  searchQuery,
  onSearchChange,
  onOpenUpload,
  theme,
  onToggleTheme,
  onOpenMobileNav,
  desktopPinned,
  onOpenDesktopSlide,
  lang,
}: TopBarProps) {
  const t = translations[lang];
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <header className="sticky top-0 z-20 bg-neutral-50/90 coffee:bg-[#F3ECE1]/92 dark:bg-[#121212]/90 backdrop-blur-md border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 px-3 sm:px-6">
      <div className="h-14 sm:h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label={t.nav.openSidebar}
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-lg text-neutral-700 coffee:text-[#4A3220] hover:bg-neutral-200/70 coffee:hover:bg-[#E7DCCB] dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <IconMenu className="h-5 w-5" />
          </button>
          {!desktopPinned && (
            <button
              type="button"
              onClick={onOpenDesktopSlide}
              aria-label={t.nav.openSidebar}
              title={t.nav.openSidebar}
              className="hidden lg:flex h-9 w-9 -ml-1 items-center justify-center rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] text-neutral-700 coffee:text-[#4A3220] hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:text-neutral-200 dark:hover:bg-neutral-800 transition-colors"
            >
              <IconMenu className="h-4 w-4" />
            </button>
          )}
          <h1
            className={`font-display text-base sm:text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 truncate whitespace-nowrap ${
              desktopPinned ? 'lg:hidden' : ''
            }`}
          >
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 justify-end">
          <div className="relative hidden md:block w-40 lg:w-52">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 coffee:text-[#866953]" />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.topbar.searchPlaceholder}
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 placeholder:text-neutral-400 coffee:placeholder:text-[#9A7F68] dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-500 coffee:focus:ring-[#6F482C] focus:border-transparent"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 coffee:text-[#866953] hover:text-neutral-700 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={t.topbar.switchTheme}
            title={`${t.topbar.switchTheme} (${
              theme === 'coffee'
                ? t.settings.coffee
                : theme === 'dark'
                ? t.settings.dark
                : t.settings.light
            })`}
            className="min-h-[36px] min-w-[36px] sm:h-9 sm:w-9 shrink-0 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300 hover:text-neutral-900 coffee:hover:text-[#2A1B10] coffee:hover:bg-[#EFE6D8] dark:hover:text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
          >
            {theme === 'coffee' ? (
              <Coffee className="h-4 w-4 text-[#8C4A1F]" />
            ) : theme === 'dark' ? (
              <IconMoon className="h-4 w-4" />
            ) : (
              <IconSun className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenUpload}
            className="hidden md:inline-flex h-9 px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
          >
            <IconUpload className="h-4 w-4 shrink-0" />
            <span>{t.topbar.uploadBook}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
