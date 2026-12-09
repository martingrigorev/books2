import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import { IconLanguage } from './AppIcons.tsx';

const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; short: string; name: string }> = [
  { code: 'en', short: 'ENG', name: 'English' },
  { code: 'es', short: 'ESP', name: 'Español' },
  { code: 'ru', short: 'RU', name: 'Русский' },
];

interface LanguageDropdownProps {
  lang: LanguageCode;
  onSetLang: (lang: LanguageCode) => void;
  align?: 'left' | 'right';
}

export function LanguageDropdown({ lang, onSetLang, align = 'right' }: LanguageDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const t = translations[lang];
  const current = LANGUAGE_OPTIONS.find((item) => item.code === lang) || LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.topbar.language}
        title={t.topbar.language}
        className="h-9 px-2.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] text-neutral-700 coffee:text-[#4A3220] dark:text-neutral-200 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-[#252525] inline-flex items-center gap-1.5 text-xs font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
      >
        <IconLanguage className="h-4 w-4 text-neutral-500 coffee:text-[#866953] dark:text-neutral-400 shrink-0" />
        <span>{current.short}</span>
        <ChevronDown className={`h-3 w-3 text-neutral-400 coffee:text-[#866953] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.topbar.language}
          className={`absolute top-full mt-1.5 z-50 w-36 rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-lg py-1 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const active = option.code === lang;
            return (
              <button
                key={option.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSetLang(option.code);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-neutral-100 coffee:bg-[#EAE0D0] dark:bg-neutral-800 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 font-medium'
                    : 'text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300 hover:bg-neutral-50 coffee:hover:bg-[#F3ECE1] dark:hover:bg-[#262626]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-neutral-400 coffee:text-[#866953] dark:text-neutral-500 w-7">
                    {option.short}
                  </span>
                  <span>{option.name}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 text-neutral-900 coffee:text-[#4A2F1D] dark:text-neutral-100 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
