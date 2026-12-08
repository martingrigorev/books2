import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate.tsx';
import { BookDetailModal } from './components/BookDetailModal.tsx';
import { AuthorsView, CollectionsView, SeriesView } from './components/CatalogViews.tsx';
import { IntegrationsView } from './components/IntegrationsView.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { ProfilesModal } from './components/ProfilesModal.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { UploadBookModal } from './components/UploadBookModal.tsx';
import { UsersView } from './components/UsersView.tsx';
import { WebReader } from './components/WebReader.tsx';
import type { LanguageCode } from './i18n.ts';
import { translations } from './i18n.ts';
import type {
  AuthStatusResponse,
  Book,
  Bookmark,
  Collection,
  LibrarySnapshot,
  Profile,
  PublicUser,
  ReadingProgress,
  ReadingStatus,
  ServerConfig,
} from './types.ts';
import { getAppUiFont } from './utils/appFonts.ts';
import { setClientAuthToken } from './utils/authToken.ts';
import { getBookProgress } from './utils/format.ts';

function detectInitialLanguage(): LanguageCode {
  const saved = localStorage.getItem('books_lang') || localStorage.getItem('bookheaven_lang');
  if (saved === 'en' || saved === 'es' || saved === 'ru') return saved;
  if (typeof navigator !== 'undefined') {
    const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const locale of candidates) {
      const lower = String(locale || '').toLowerCase();
      if (lower.startsWith('ru')) return 'ru';
      if (lower.startsWith('es')) return 'es';
      if (lower.startsWith('en')) return 'en';
    }
  }
  return 'en';
}

export default function App() {
  const [snapshot, setSnapshot] = useState<LibrarySnapshot | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<PublicUser | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeSection, setActiveSection] = useState<NavSection>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopPinned, setDesktopPinned] = useState<boolean>(() => {
    return localStorage.getItem('books_sidebar_pinned') !== 'false';
  });
  const [desktopSlideOpen, setDesktopSlideOpen] = useState(false);

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    return localStorage.getItem('bookheaven_profile_id') || 'profile-alex';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    return localStorage.getItem('bookheaven_theme') === 'dark';
  });

  const [appFontId, setAppFontId] = useState<string>(() => {
    return localStorage.getItem('books_app_font') || 'modern';
  });

  const [lang, setLang] = useState<LanguageCode>(() => detectInitialLanguage());

  const [libraryFilter, setLibraryFilter] = useState<
    | { type: 'author'; value: string }
    | { type: 'series'; value: string }
    | { type: 'collection'; value: Collection }
    | null
  >(null);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [readingBookId, setReadingBookId] = useState<string | null>(null);
  const [uploadModalFiles, setUploadModalFiles] = useState<File[] | null>(null);
  const [uploadResetNonce, setUploadResetNonce] = useState(0);
  const [profilesModalOpen, setProfilesModalOpen] = useState(false);

  const handleSelectLang = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
    localStorage.setItem('books_lang', nextLang);
  }, []);

  const authHeaders = useCallback(
    (tokenOverride?: string | null): Record<string, string> => {
      const h: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BooksApp',
      };
      const effectiveToken = tokenOverride !== undefined ? tokenOverride : authToken;
      if (effectiveToken) h.Authorization = `Bearer ${effectiveToken}`;
      return h;
    },
    [authToken]
  );

  const loadSnapshot = useCallback(
    async (tokenOverride?: string | null) => {
      const headers: Record<string, string> = { 'X-Requested-With': 'BooksApp' };
      const effectiveToken = tokenOverride !== undefined ? tokenOverride : authToken;
      if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

      const snapRes = await fetch('/api/snapshot', {
        cache: 'no-store',
        credentials: 'include',
        headers,
      });
      if (snapRes.status === 401) {
        setAuthUser(null);
        setAuthToken(null);
        setSnapshot(null);
        return;
      }
      if (!snapRes.ok) throw new Error('Failed to load library');
      const data = (await snapRes.json()) as LibrarySnapshot;
      setSnapshot(data);
      setError('');
    },
    [authToken]
  );

  const bootstrapAuthAndLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, meRes] = await Promise.all([
        fetch('/api/auth/status', { cache: 'no-store', credentials: 'include' }),
        fetch('/api/auth/me', { cache: 'no-store', credentials: 'include' }),
      ]);
      if (statusRes.ok) {
        const statusData = (await statusRes.json()) as AuthStatusResponse;
        setAuthStatus(statusData);
      }
      if (meRes.ok) {
        const meData = (await meRes.json()) as { user: PublicUser };
        setAuthUser(meData.user);
        setMustChangePassword(Boolean(meData.user.mustChangePassword));
        if (meData.user.profileId) setActiveProfileId(meData.user.profileId);
        if (!meData.user.mustChangePassword) {
          await loadSnapshot(null);
        }
      } else {
        setAuthUser(null);
        setSnapshot(null);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Books server');
    } finally {
      setLoading(false);
    }
  }, [loadSnapshot]);

  useEffect(() => {
    void bootstrapAuthAndLibrary();
  }, [bootstrapAuthAndLibrary]);

  useEffect(() => {
    setClientAuthToken(authToken);
  }, [authToken]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('bookheaven_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    localStorage.setItem('bookheaven_profile_id', activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    localStorage.setItem('books_sidebar_pinned', desktopPinned ? 'true' : 'false');
  }, [desktopPinned]);

  useEffect(() => {
    const preset = getAppUiFont(appFontId);
    const root = document.documentElement;
    root.style.setProperty('--font-sans', preset.sans);
    root.style.setProperty('--font-display', preset.display);
    localStorage.setItem('books_app_font', preset.id);
  }, [appFontId]);

  const activeProfile = useMemo(() => {
    if (!snapshot) return null;
    return snapshot.profiles.find((p) => p.id === activeProfileId) || snapshot.profiles[0];
  }, [snapshot, activeProfileId]);

  const counts = useMemo(() => {
    if (!snapshot || !activeProfile) {
      return { books: 0, reading: 0, authors: 0, series: 0, collections: 0 };
    }
    const authorsSet = new Set(snapshot.books.map((b) => b.author));
    const seriesSet = new Set(snapshot.books.map((b) => b.series).filter(Boolean));
    const readingCount = snapshot.progress.filter(
      (p) => p.profileId === activeProfile.id && p.status === 'reading'
    ).length;

    return {
      books: snapshot.books.length,
      reading: readingCount,
      authors: authorsSet.size,
      series: seriesSet.size,
      collections: snapshot.collections.length,
    };
  }, [snapshot, activeProfile]);

  const displayedBooks = useMemo(() => {
    if (!snapshot) return [];
    if (!libraryFilter) return snapshot.books;
    if (libraryFilter.type === 'author') {
      return snapshot.books.filter((b) => b.author === libraryFilter.value);
    }
    if (libraryFilter.type === 'series') {
      return snapshot.books
        .filter((b) => b.series === libraryFilter.value)
        .sort((a, b) => (a.seriesIndex || 0) - (b.seriesIndex || 0));
    }
    return snapshot.books.filter((b) => b.collectionIds.includes(libraryFilter.value.id));
  }, [snapshot, libraryFilter]);

  const t = translations[lang];
  const sectionTitles: Record<NavSection, string> = {
    library: snapshot?.serverConfig.libraryTitle || t.brand,
    reading: t.nav.reading,
    authors: t.nav.authors,
    series: t.nav.series,
    collections: t.nav.collections,
    integrations: t.nav.integrations,
    users: t.nav.users,
    settings: t.nav.settings,
  };

  // =========================================================================
  // Server Mutations (Authenticated via 30-day HttpOnly cookie + Bearer)
  // =========================================================================
  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'BooksApp' },
      });
    } finally {
      setAuthToken(null);
      setAuthUser(null);
      setMustChangePassword(false);
      setSnapshot(null);
      setSelectedBookId(null);
      setReadingBookId(null);
      setUploadModalFiles(null);
      setProfilesModalOpen(false);
      setActiveSection('library');
    }
  };

  const handleUploadBook = async (payload: {
    filename: string;
    base64: string;
    title?: string;
    author?: string;
    series?: string;
    collectionIds?: string[];
  }) => {
    const res = await fetch('/api/books/upload', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      throw new Error(err.error || 'Upload failed');
    }
    const { book } = (await res.json()) as { book: Book };
    setSnapshot((prev) =>
      prev ? { ...prev, books: [book, ...prev.books.filter((b) => b.id !== book.id)] } : prev
    );
    setActiveSection('library');
    setLibraryFilter(null);
    setSearchQuery('');
    setUploadResetNonce((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMetadata = async (
    bookId: string,
    updates: Partial<Book> & { coverBase64?: string }
  ) => {
    const res = await fetch(`/api/books/${bookId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });
    if (!res.ok) return;
    const { book } = (await res.json()) as { book: Book };
    setSnapshot((prev) =>
      prev ? { ...prev, books: prev.books.map((b) => (b.id === bookId ? book : b)) } : prev
    );
  };

  const handleImportCoverUrl = async (bookId: string, url: string, fallbackBase64?: string) => {
    const res = await fetch(`/api/books/${bookId}/import-cover-url`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({ url, fallbackBase64 }),
    });
    if (!res.ok) return;
    const { book } = (await res.json()) as { book: Book };
    setSnapshot((prev) =>
      prev ? { ...prev, books: prev.books.map((b) => (b.id === bookId ? book : b)) } : prev
    );
  };

  const handleDeleteBook = async (bookId: string) => {
    const res = await fetch(`/api/books/${bookId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            books: prev.books.filter((b) => b.id !== bookId),
            progress: prev.progress.filter((p) => p.bookId !== bookId),
          }
        : prev
    );
  };

  const handleUpdateProgress = async (payload: {
    bookId: string;
    percentage: number;
    status?: ReadingStatus;
    currentChapterIndex?: number;
    elapsedDeltaSeconds?: number;
    bookmarks?: Bookmark[];
  }) => {
    if (!activeProfile) return;
    setSnapshot((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      const idx = prev.progress.findIndex(
        (p) => p.bookId === payload.bookId && p.profileId === activeProfile.id
      );
      const nextProgress = [...prev.progress];
      const pct = Math.max(0, Math.min(100, Math.round(payload.percentage)));
      const status: ReadingStatus =
        payload.status || (pct >= 100 ? 'finished' : pct > 0 ? 'reading' : 'unread');
      if (idx >= 0) {
        const cur = nextProgress[idx];
        nextProgress[idx] = {
          ...cur,
          percentage: pct,
          status,
          currentChapterIndex: payload.currentChapterIndex ?? cur.currentChapterIndex,
          elapsedSeconds: cur.elapsedSeconds + (payload.elapsedDeltaSeconds || 0),
          lastReadAt: now,
          bookmarks: payload.bookmarks !== undefined ? payload.bookmarks : cur.bookmarks,
        };
      } else {
        nextProgress.push({
          bookId: payload.bookId,
          profileId: activeProfile.id,
          percentage: pct,
          status,
          currentChapterIndex: payload.currentChapterIndex || 0,
          elapsedSeconds: payload.elapsedDeltaSeconds || 0,
          startedAt: now,
          lastReadAt: now,
          bookmarks: payload.bookmarks || [],
        });
      }
      return { ...prev, progress: nextProgress };
    });

    const res = await fetch('/api/progress', {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({
        ...payload,
        profileId: activeProfile.id,
      }),
    });
    if (!res.ok) return;
    const { progress } = (await res.json()) as { progress: ReadingProgress };
    setSnapshot((prev) => {
      if (!prev) return prev;
      const idx = prev.progress.findIndex(
        (p) => p.bookId === progress.bookId && p.profileId === progress.profileId
      );
      const nextProgress = [...prev.progress];
      if (idx >= 0) nextProgress[idx] = progress;
      else nextProgress.push(progress);
      return { ...prev, progress: nextProgress };
    });
  };

  const handleCreateCollection = async (
    name: string,
    description: string,
    coverBase64?: string
  ) => {
    const res = await fetch('/api/collections', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({ name, description, coverBase64 }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to create collection');
    }
    const { collection } = (await res.json()) as { collection: Collection };
    setSnapshot((prev) =>
      prev ? { ...prev, collections: [...prev.collections, collection] } : prev
    );
  };

  const handleUpdateCollection = async (
    id: string,
    updates: { name: string; description: string; coverBase64?: string; coverUrl?: string }
  ) => {
    const res = await fetch(`/api/collections/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to save collection');
    }
    const { collection } = (await res.json()) as { collection: Collection };
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            collections: prev.collections.map((c) => (c.id === id ? collection : c)),
          }
        : prev
    );
  };

  const handleDeleteCollection = async (id: string) => {
    const res = await fetch(`/api/collections/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            collections: prev.collections.filter((c) => c.id !== id),
            books: prev.books.map((b) => ({
              ...b,
              collectionIds: b.collectionIds.filter((cid) => cid !== id),
            })),
          }
        : prev
    );
  };

  const handleResetStats = async () => {
    if (!activeProfile) return;
    const res = await fetch('/api/progress/reset', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify({ profileId: activeProfile.id }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { progress: ReadingProgress[] };
    setSnapshot((prev) => (prev ? { ...prev, progress: data.progress } : prev));
  };

  const handleCreateProfile = async (payload: {
    name: string;
    avatarColor: string;
    koreaderUsername: string;
    koreaderPasswordHash: string;
    dailyGoalMinutes: number;
  }) => {
    const res = await fetch('/api/profiles', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const { profile } = (await res.json()) as { profile: Profile };
    setSnapshot((prev) => (prev ? { ...prev, profiles: [...prev.profiles, profile] } : prev));
    setActiveProfileId(profile.id);
  };

  const handleDeleteProfile = async (id: string) => {
    const res = await fetch(`/api/profiles/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return;
    setSnapshot((prev) => {
      if (!prev) return prev;
      const nextProfiles = prev.profiles.filter((p) => p.id !== id);
      if (activeProfileId === id && nextProfiles[0]) {
        setActiveProfileId(nextProfiles[0].id);
      }
      return {
        ...prev,
        profiles: nextProfiles,
        progress: prev.progress.filter((p) => p.profileId !== id),
      };
    });
  };

  const handleSaveServerConfig = async (updates: Partial<ServerConfig>) => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      credentials: 'include',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });
    if (!res.ok) return;
    const { serverConfig } = (await res.json()) as { serverConfig: ServerConfig };
    setSnapshot((prev) => (prev ? { ...prev, serverConfig } : prev));
  };

  const handleResetLibrary = async () => {
    const res = await fetch('/api/library/reset', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return;
    const fresh = (await res.json()) as LibrarySnapshot;
    setSnapshot(fresh);
    setActiveProfileId(fresh.profiles[0]?.id || 'profile-alex');
    setLibraryFilter(null);
  };

  const handleExportLibrary = () => {
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `books-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-[#121212]">
        <div className="space-y-3 text-center">
          <div className="h-6 w-6 rounded-full border-2 border-neutral-900 dark:border-neutral-200 border-t-transparent animate-spin mx-auto" />
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            {t.brand}
          </div>
        </div>
      </div>
    );
  }

  if (error || !authStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-neutral-50 dark:bg-[#121212]">
        <div className="max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E1E1E] p-6 text-center space-y-3">
          <h1 className="font-display text-lg font-semibold">Unable to connect to {t.brand}</h1>
          <p className="text-sm text-neutral-500">{error}</p>
          <button
            type="button"
            onClick={() => void bootstrapAuthAndLibrary()}
            className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Strictly closed page until authenticated & initial admin password configured
  const needsFirstStartAdmin = !authStatus.adminConfigured && !authStatus.envAdminOverride;
  if (needsFirstStartAdmin || !authUser || mustChangePassword) {
    return (
      <AuthGate
        authStatus={authStatus}
        mustChangeUser={mustChangePassword ? authUser : null}
        authToken={authToken}
        onAuthenticated={async (token, user, mustChange) => {
          setAuthToken(token);
          setAuthUser(user);
          setMustChangePassword(mustChange);
          setAuthStatus((prev) =>
            prev
              ? { ...prev, adminConfigured: true }
              : { adminConfigured: true, envAdminOverride: false, userCount: 1 }
          );
          if (user.profileId) setActiveProfileId(user.profileId);
          if (!mustChange) {
            await loadSnapshot(token);
          }
        }}
        onPasswordChanged={async (user, refreshedToken) => {
          const effectiveToken = refreshedToken || authToken;
          if (refreshedToken) setAuthToken(refreshedToken);
          setAuthUser(user);
          setMustChangePassword(false);
          await loadSnapshot(effectiveToken);
        }}
        lang={lang}
        onSetLang={handleSelectLang}
      />
    );
  }

  if (!snapshot || !activeProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-[#121212]">
        <div className="h-6 w-6 rounded-full border-2 border-neutral-900 dark:border-neutral-200 border-t-transparent animate-spin" />
      </div>
    );
  }

  const selectedBook = selectedBookId
    ? snapshot.books.find((b) => b.id === selectedBookId) || null
    : null;
  const readingBook = readingBookId
    ? snapshot.books.find((b) => b.id === readingBookId) || null
    : null;

  return (
    <div className="min-h-screen flex bg-neutral-50 dark:bg-[#121212] text-neutral-900 dark:text-neutral-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec !== 'library') setLibraryFilter(null);
        }}
        activeProfile={activeProfile}
        authUser={authUser}
        onOpenProfiles={() => setProfilesModalOpen(true)}
        onOpenUpload={() => setUploadModalFiles([])}
        onSignOut={() => void handleSignOut()}
        counts={counts}
        lang={lang}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        desktopPinned={desktopPinned}
        onToggleDesktopPin={() => {
          setDesktopPinned((prev) => {
            const next = !prev;
            setDesktopSlideOpen(false);
            return next;
          });
        }}
        desktopSlideOpen={desktopSlideOpen}
        onSetDesktopSlideOpen={setDesktopSlideOpen}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={sectionTitles[activeSection]}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q && activeSection !== 'library' && activeSection !== 'reading') {
              setActiveSection('library');
            }
          }}
          onOpenUpload={() => setUploadModalFiles([])}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          desktopPinned={desktopPinned}
          onOpenDesktopSlide={() => setDesktopSlideOpen((o) => !o)}
          lang={lang}
        />

        <main className="flex-1">
          {(activeSection === 'library' || activeSection === 'reading') && (
            <LibraryView
              books={displayedBooks}
              progress={snapshot.progress}
              activeProfileId={activeProfile.id}
              searchQuery={searchQuery}
              onlyReading={activeSection === 'reading'}
              resetSignal={uploadResetNonce}
              filterBanner={
                libraryFilter
                  ? {
                      label:
                        libraryFilter.type === 'collection'
                          ? `${t.nav.collections}: ${libraryFilter.value.name}`
                          : libraryFilter.type === 'author'
                          ? `${t.nav.authors}: ${libraryFilter.value}`
                          : `${t.nav.series}: ${libraryFilter.value}`,
                      onClear: () => setLibraryFilter(null),
                    }
                  : undefined
              }
              onOpenBook={(book) => setSelectedBookId(book.id)}
              onReadBook={(book) => setReadingBookId(book.id)}
              onOpenUpload={() => setUploadModalFiles([])}
              onDropFiles={(fileList) => setUploadModalFiles(Array.from(fileList))}
              lang={lang}
            />
          )}

          {activeSection === 'authors' && (
            <AuthorsView
              books={snapshot.books}
              onSelectAuthor={(author) => {
                setLibraryFilter({ type: 'author', value: author });
                setActiveSection('library');
              }}
              lang={lang}
            />
          )}

          {activeSection === 'series' && (
            <SeriesView
              books={snapshot.books}
              progress={snapshot.progress}
              activeProfileId={activeProfile.id}
              onSelectSeries={(series) => {
                setLibraryFilter({ type: 'series', value: series });
                setActiveSection('library');
              }}
              onOpenBook={(book) => setSelectedBookId(book.id)}
              lang={lang}
            />
          )}

          {activeSection === 'collections' && (
            <CollectionsView
              collections={snapshot.collections}
              books={snapshot.books}
              onCreateCollection={handleCreateCollection}
              onUpdateCollection={handleUpdateCollection}
              onDeleteCollection={handleDeleteCollection}
              onSelectCollection={(col) => {
                setLibraryFilter({ type: 'collection', value: col });
                setActiveSection('library');
              }}
              lang={lang}
            />
          )}

          {activeSection === 'integrations' && (
            <IntegrationsView
              books={snapshot.books}
              activeProfile={activeProfile}
              serverConfig={snapshot.serverConfig}
              syncEvents={snapshot.syncEvents}
              onRefreshSnapshot={() => loadSnapshot(null)}
              lang={lang}
            />
          )}

          {activeSection === 'users' && authUser.role === 'admin' && (
            <UsersView
              authToken={authToken}
              currentUser={authUser}
              onUserCreated={() => loadSnapshot(null)}
              lang={lang}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              books={snapshot.books}
              progress={snapshot.progress}
              activeProfile={activeProfile}
              serverConfig={snapshot.serverConfig}
              isDark={isDark}
              onSetTheme={setIsDark}
              lang={lang}
              onSetLang={handleSelectLang}
              appFontId={appFontId}
              onSetAppFont={setAppFontId}
              onSaveServerConfig={handleSaveServerConfig}
              onResetStats={handleResetStats}
              onResetLibrary={handleResetLibrary}
              onExportLibrary={handleExportLibrary}
              isAdmin={authUser.role === 'admin'}
            />
          )}
        </main>
      </div>

      {selectedBook && (
        <BookDetailModal
          book={selectedBook}
          progress={getBookProgress(snapshot.progress, selectedBook.id, activeProfile.id)}
          collections={snapshot.collections}
          onClose={() => setSelectedBookId(null)}
          onReadNow={(book) => {
            setSelectedBookId(null);
            setReadingBookId(book.id);
          }}
          onSaveMetadata={handleSaveMetadata}
          onImportCoverUrl={handleImportCoverUrl}
          onUpdateProgress={(bookId, percentage, status) =>
            handleUpdateProgress({ bookId, percentage, status })
          }
          onDeleteBook={handleDeleteBook}
          lang={lang}
        />
      )}

      {readingBook && (
        <WebReader
          book={readingBook}
          progress={getBookProgress(snapshot.progress, readingBook.id, activeProfile.id)}
          onSaveProgress={handleUpdateProgress}
          onExit={() => setReadingBookId(null)}
          lang={lang}
        />
      )}

      {uploadModalFiles !== null && (
        <UploadBookModal
          collections={snapshot.collections}
          initialFiles={uploadModalFiles}
          onUpload={handleUploadBook}
          onClose={() => setUploadModalFiles(null)}
          lang={lang}
        />
      )}

      {profilesModalOpen && (
        <ProfilesModal
          profiles={snapshot.profiles}
          activeProfileId={activeProfile.id}
          onSelectProfile={(id) => setActiveProfileId(id)}
          onCreateProfile={handleCreateProfile}
          onDeleteProfile={handleDeleteProfile}
          onClose={() => setProfilesModalOpen(false)}
          lang={lang}
        />
      )}
    </div>
  );
}
