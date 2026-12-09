import { Check, Coffee, Download, Moon, RotateCcw, Sun } from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { AppTheme, Book, Profile, ReadingProgress, ServerConfig } from '../types.ts';
import { APP_UI_FONTS } from '../utils/appFonts.ts';
import { formatDuration } from '../utils/format.ts';
import { LanguageDropdown } from './LanguageDropdown.tsx';

interface SettingsViewProps {
  books: Book[];
  progress: ReadingProgress[];
  activeProfile: Profile;
  serverConfig: ServerConfig;
  theme: AppTheme;
  onSetTheme: (theme: AppTheme) => void;
  lang: LanguageCode;
  onSetLang: (lang: LanguageCode) => void;
  appFontId: string;
  onSetAppFont: (fontId: string) => void;
  onSaveServerConfig: (updates: Partial<ServerConfig>) => Promise<void>;
  onResetStats: () => Promise<void>;
  onResetLibrary: () => Promise<void>;
  onExportLibrary: () => void;
  isAdmin: boolean;
}

export function SettingsView({
  books,
  progress,
  activeProfile,
  serverConfig,
  theme,
  onSetTheme,
  lang,
  onSetLang,
  appFontId,
  onSetAppFont,
  onSaveServerConfig,
  onResetStats,
  onResetLibrary,
  onExportLibrary,
  isAdmin,
}: SettingsViewProps) {
  const t = translations[lang];
  const [libraryTitle, setLibraryTitle] = useState(serverConfig.libraryTitle);
  const [allowRegistration, setAllowRegistration] = useState(Boolean(serverConfig.allowRegistration));
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetStats, setConfirmResetStats] = useState(false);

  const profileProgress = progress.filter((p) => p.profileId === activeProfile.id);
  const finishedCount = profileProgress.filter((p) => p.status === 'finished').length;
  const readingCount = profileProgress.filter((p) => p.status === 'reading').length;
  const totalSeconds = profileProgress.reduce((acc, p) => acc + (p.elapsedSeconds || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveServerConfig({
      libraryTitle: libraryTitle.trim() || 'Books',
      allowRegistration,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="p-4 sm:p-6 space-y-8 max-w-4xl">
      <h2 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
        {t.settings.title}
      </h2>

      {/* Reading Statistics */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-neutral-800 coffee:text-[#3E2818] dark:text-neutral-200">
            {t.settings.statsHeading} — {activeProfile.name}
          </h3>
          {!confirmResetStats ? (
            <button
              type="button"
              onClick={() => setConfirmResetStats(true)}
              className="h-8 px-3 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-100 coffee:hover:bg-[#E7DCCB] dark:hover:bg-[#262626] text-xs font-medium text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.settings.resetStats}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetStats();
                  setConfirmResetStats(false);
                }}
                className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
              >
                {t.settings.confirmResetStats}
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetStats(false)}
                className="h-8 px-2.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
              >
                {t.upload.cancel}
              </button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            [t.settings.booksFinished, String(finishedCount)],
            [t.settings.inProgress, String(readingCount)],
            [t.settings.totalTime, formatDuration(totalSeconds)],
            [t.settings.totalBooks, String(books.length)],
          ].map(([label, val]) => (
            <div
              key={label}
              className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-4"
            >
              <div className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                {label}
              </div>
              <div className="mt-1.5 font-display text-2xl font-semibold font-mono tabular-nums text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                {val}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Appearance & Language Dropdown */}
      <section className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-5 space-y-5">
        <h3 className="text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
          {t.settings.appearance}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
              {t.settings.themeLabel}
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#121212] rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 w-fit">
              <button
                type="button"
                onClick={() => onSetTheme('light')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  theme === 'light'
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                {t.settings.light}
              </button>
              <button
                type="button"
                onClick={() => onSetTheme('coffee')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  theme === 'coffee'
                    ? 'bg-[#4A2F1D] text-[#FBF7F0] shadow-xs'
                    : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                }`}
              >
                <Coffee className={`h-3.5 w-3.5 ${theme === 'coffee' ? 'text-[#E6B88A]' : 'text-[#8C4A1F]'}`} />
                {t.settings.coffee}
              </button>
              <button
                type="button"
                onClick={() => onSetTheme('dark')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  theme === 'dark'
                    ? 'bg-[#2A2A2A] text-neutral-100 shadow-xs'
                    : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                }`}
              >
                <Moon className="h-3.5 w-3.5 text-indigo-400" />
                {t.settings.dark}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
              {t.settings.languageLabel}
            </div>
            <LanguageDropdown lang={lang} onSetLang={onSetLang} align="left" />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
              {t.settings.appFontLabel}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {APP_UI_FONTS.map((f) => {
                const selected = appFontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSetAppFont(f.id)}
                    style={{ fontFamily: f.sans }}
                    className={`h-10 px-3 rounded-lg border text-xs font-medium text-left truncate transition-colors ${
                      selected
                        ? 'bg-neutral-900 text-white border-neutral-900 coffee:bg-[#4A2F1D] coffee:text-[#FBF7F0] coffee:border-[#4A2F1D] dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                        : 'bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 hover:border-neutral-400 coffee:hover:border-[#8C6849] dark:hover:border-neutral-500'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Server Config (Admin) */}
      {isAdmin && (
        <form
          onSubmit={handleSave}
          className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
            {t.settings.serverConfig}
          </h3>

          <div className="max-w-md">
            <label className="block text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mb-1">
              {t.settings.libraryTitle}
            </label>
            <input
              type="text"
              value={libraryTitle}
              onChange={(e) => setLibraryTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
            />
          </div>

          <div className="pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="mt-0.5 rounded accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200"
              />
              <div>
                <span className="text-xs font-medium text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200 block">
                  {t.users.allowRegistrationLabel}
                </span>
                <span className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 block mt-0.5">
                  {t.users.allowRegistrationHint}
                </span>
              </div>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium"
            >
              {t.settings.saveSettings}
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 coffee:text-[#4D5A36] dark:text-emerald-400 font-medium">
                <Check className="h-3.5 w-3.5" />
                {t.settings.savedNotice}
              </span>
            )}
          </div>
        </form>
      )}

      {/* Maintenance & Backup */}
      <section className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
          {t.settings.maintenance}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportLibrary}
            className="h-9 px-4 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-[#262626] text-xs font-medium text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-200 inline-flex items-center gap-2"
          >
            <Download className="h-3.5 w-3.5" />
            {t.settings.exportJson}
          </button>

          {isAdmin &&
            (!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="h-9 px-4 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-2"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.settings.resetLibrary}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onResetLibrary();
                    setConfirmReset(false);
                  }}
                  className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                >
                  {t.settings.confirmReset}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-9 px-3 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
                >
                  {t.upload.cancel}
                </button>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
