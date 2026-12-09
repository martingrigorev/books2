import {
  BookOpen,
  Check,
  Download,
  Globe,
  ImagePlus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type {
  Book,
  Collection,
  InternetMetadataResult,
  ReadingProgress,
  ReadingStatus,
} from '../types.ts';
import { getClientAuthToken } from '../utils/authToken.ts';
import { cleanMetadataText, formatBytes, formatDuration, formatShortDate } from '../utils/format.ts';
import { optimizeImageDataUrl, optimizeImageFile } from '../utils/imageOptimizer.ts';
import { BookCover } from './BookCover.tsx';

interface BookDetailModalProps {
  book: Book;
  progress?: ReadingProgress;
  collections: Collection[];
  onClose: () => void;
  onReadNow: (book: Book) => void;
  onSaveMetadata: (bookId: string, updates: Partial<Book> & { coverBase64?: string }) => Promise<void>;
  onImportCoverUrl: (bookId: string, url: string, fallbackBase64?: string) => Promise<void>;
  onUpdateProgress: (bookId: string, percentage: number, status?: ReadingStatus) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  lang: LanguageCode;
}

export function BookDetailModal({
  book,
  progress,
  collections,
  onClose,
  onReadNow,
  onSaveMetadata,
  onImportCoverUrl,
  onUpdateProgress,
  onDeleteBook,
  lang,
}: BookDetailModalProps) {
  const t = translations[lang];
  const [activeTab, setActiveTab] = useState<'overview' | 'edit'>('overview');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [title, setTitle] = useState(book.title);
  const [subtitle, setSubtitle] = useState(book.subtitle || '');
  const [author, setAuthor] = useState(book.author);
  const [series, setSeries] = useState(book.series || '');
  const [seriesIndex, setSeriesIndex] = useState(book.seriesIndex ? String(book.seriesIndex) : '');
  const [publisher, setPublisher] = useState(book.publisher || '');
  const [publishedYear, setPublishedYear] = useState(book.publishedYear || '');
  const [isbn, setIsbn] = useState(book.isbn || '');
  const [language, setLanguage] = useState(book.language || 'en');
  const [tagsText, setTagsText] = useState(book.tags.join(', '));
  const [description, setDescription] = useState(() => cleanMetadataText(book.description));
  const [coverBase64, setCoverBase64] = useState<string | undefined>(undefined);
  const [previewCoverUrl, setPreviewCoverUrl] = useState<string>(book.coverUrl);
  const [saving, setSaving] = useState(false);

  const defaultOnlineQuery =
    book.author && book.author !== 'Unknown Author'
      ? `${book.title} ${book.author}`.replace(/[_]+/g, ' ').trim()
      : book.title.replace(/[_]+/g, ' ').trim();

  const [onlineQuery, setOnlineQuery] = useState(defaultOnlineQuery);
  const [onlineResults, setOnlineResults] = useState<InternetMetadataResult[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<'none' | 'empty' | 'error'>('none');
  const [appliedKey, setAppliedKey] = useState<string | null>(null);
  const [pendingRemoteCover, setPendingRemoteCover] = useState<{
    url?: string;
    fallbackBase64?: string;
  } | null>(null);

  const pct = progress?.percentage || 0;

  const handleCoverFile = async (file?: File) => {
    if (!file) return;
    try {
      const optimized = await optimizeImageFile(file, 'book-cover');
      setCoverBase64(optimized);
      setPreviewCoverUrl(optimized);
      setPendingRemoteCover(null);
    } catch {
      // Ignore unreadable image file
    }
  };

  const handleSearchOnline = async () => {
    if (!onlineQuery.trim()) return;
    setSearchingOnline(true);
    setSearchFeedback('none');
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'BooksApp' };
      const token = getClientAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`/api/metadata/search?q=${encodeURIComponent(onlineQuery.trim())}`, {
        credentials: 'include',
        headers,
      });
      if (!res.ok) {
        setOnlineResults([]);
        setSearchFeedback('error');
        return;
      }
      const data = (await res.json()) as { results?: InternetMetadataResult[]; offline?: boolean };
      const list = data.results || [];
      setOnlineResults(list);
      if (list.length === 0) {
        setSearchFeedback(data.offline ? 'error' : 'empty');
      }
    } catch {
      setOnlineResults([]);
      setSearchFeedback('error');
    } finally {
      setSearchingOnline(false);
    }
  };

  const handleApplyOnlineResult = async (item: InternetMetadataResult) => {
    if (item.title) setTitle(cleanMetadataText(item.title));
    if (item.author) setAuthor(cleanMetadataText(item.author));
    if (item.publisher) setPublisher(cleanMetadataText(item.publisher));
    if (item.publishedYear) setPublishedYear(item.publishedYear);
    if (item.isbn) setIsbn(item.isbn);
    if (item.language) setLanguage(item.language);
    if (item.description) setDescription(cleanMetadataText(item.description));
    if (item.subjects && item.subjects.length > 0) {
      setTagsText(item.subjects.join(', '));
    }
    const displayImg = item.previewDataUrl || item.coverUrl;
    if (displayImg) {
      const optimizedFallback = item.previewDataUrl
        ? await optimizeImageDataUrl(item.previewDataUrl, 'book-cover')
        : undefined;
      setPreviewCoverUrl(optimizedFallback || displayImg);
      setPendingRemoteCover({
        url: item.coverUrl,
        fallbackBase64: optimizedFallback,
      });
      setCoverBase64(undefined);
    }
    setAppliedKey(item.key);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveMetadata(book.id, {
        title: title.trim() || book.title,
        subtitle: subtitle.trim() || undefined,
        author: author.trim() || book.author,
        series: series.trim() || undefined,
        seriesIndex: seriesIndex ? Number(seriesIndex) : undefined,
        publisher: publisher.trim() || undefined,
        publishedYear: publishedYear.trim() || undefined,
        isbn: isbn.trim() || undefined,
        language: language.trim() || 'en',
        tags: tagsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: cleanMetadataText(description),
        coverBase64,
      });
      if (pendingRemoteCover && (pendingRemoteCover.url || pendingRemoteCover.fallbackBase64)) {
        await onImportCoverUrl(
          book.id,
          pendingRemoteCover.url || '',
          pendingRemoteCover.fallbackBase64
        );
        setPendingRemoteCover(null);
      }
      setActiveTab('overview');
    } finally {
      setSaving(false);
    }
  };

  const toggleCollection = async (colId: string) => {
    const exists = book.collectionIds.includes(colId);
    const next = exists
      ? book.collectionIds.filter((c) => c !== colId)
      : [...book.collectionIds, colId];
    await onSaveMetadata(book.id, { collectionIds: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#141414] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2A2A2A] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 coffee:text-[#785B45] dark:text-neutral-400 hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
              }`}
            >
              {t.bookModal.overview}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('edit')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'edit'
                  ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2A2A2A] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 coffee:text-[#785B45] dark:text-neutral-400 hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
              }`}
            >
              {t.bookModal.editMetadata}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-neutral-400 coffee:text-[#866953] hover:text-neutral-700 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200 hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          {activeTab === 'overview' ? (
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 sm:gap-8">
              <div className="space-y-4">
                <div className="w-40 sm:w-full mx-auto rounded-xl overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
                  <BookCover book={{ ...book, coverUrl: previewCoverUrl || book.coverUrl }} />
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onReadNow(book)}
                    className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <BookOpen className="h-4 w-4" />
                    {t.bookModal.readNow}
                  </button>

                  <a
                    href={`/api/books/${book.id}/download`}
                    className="w-full h-9 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] hover:bg-neutral-50 coffee:hover:bg-[#E7DCCB] dark:hover:bg-[#262626] text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-200 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {book.format === 'EPUB' ? t.bookModal.downloadEpub : `${t.bookModal.downloadFile} (${book.format})`}
                  </a>

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="w-full h-9 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t.bookModal.deleteBook}
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteBook(book.id);
                          onClose();
                        }}
                        className="flex-1 h-9 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                      >
                        {t.bookModal.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 h-9 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
                      >
                        {t.upload.cancel}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6 min-w-0">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                    {book.title}
                  </h2>
                  {book.subtitle && (
                    <p className="text-sm text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mt-0.5">
                      {book.subtitle}
                    </p>
                  )}
                  <p className="text-base font-medium text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300 mt-1.5">
                    {book.author}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                    <span>{book.format}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatBytes(book.fileSizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {book.pageCount} {t.library.pages}
                    </span>
                    {book.publishedYear && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{book.publishedYear}</span>
                      </>
                    )}
                    {book.series && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {book.series}
                          {book.seriesIndex ? ` #${book.seriesIndex}` : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-neutral-600 coffee:text-[#3E2818] dark:text-neutral-300 whitespace-pre-line">
                  {cleanMetadataText(book.description)}
                </p>

                {book.tags.length > 0 && (
                  <div className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                    {book.tags.join('  ·  ')}
                  </div>
                )}

                <div className="pt-4 border-t border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                      {t.bookModal.readingProgress}
                    </span>
                    <span className="text-sm font-mono tabular-nums font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                      {pct}%
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    aria-label={t.bookModal.readingProgress}
                    onChange={(e) => onUpdateProgress(book.id, Number(e.target.value))}
                    className="w-full accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200 cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                    <div className="flex items-center gap-4">
                      <span>
                        {t.bookModal.readingTime}:{' '}
                        <strong className="font-mono tabular-nums text-neutral-700 coffee:text-[#2A1B10] dark:text-neutral-200">
                          {formatDuration(progress?.elapsedSeconds || 0)}
                        </strong>
                      </span>
                      <span>
                        {t.bookModal.lastRead}:{' '}
                        <strong className="text-neutral-700 coffee:text-[#2A1B10] dark:text-neutral-200">
                          {progress?.lastReadAt ? formatShortDate(progress.lastReadAt) : t.bookModal.never}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateProgress(book.id, 0, 'unread')}
                        className="px-2.5 py-1 rounded-md border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
                      >
                        {t.bookModal.markUnread}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateProgress(book.id, 100, 'finished')}
                        className="px-2.5 py-1 rounded-md border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
                      >
                        {t.bookModal.markFinished}
                      </button>
                    </div>
                  </div>
                </div>

                {collections.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 space-y-2.5">
                    <div className="text-xs font-semibold text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                      {t.bookModal.collections}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {collections.map((col) => {
                        const checked = book.collectionIds.includes(col.id);
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => toggleCollection(col.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              checked
                                ? 'bg-neutral-900 coffee:bg-[#4A2F1D] dark:bg-neutral-100 border-neutral-900 coffee:border-[#4A2F1D] dark:border-neutral-100 text-white coffee:text-[#FBF7F0] dark:text-neutral-900'
                                : 'bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 hover:border-neutral-300 coffee:hover:border-[#8C6849]'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                            {col.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-neutral-400 coffee:text-[#866953] dark:text-neutral-500">
                      {t.bookModal.publisher}
                    </div>
                    <div className="text-neutral-700 coffee:text-[#2A1B10] dark:text-neutral-300 mt-0.5 truncate">
                      {book.publisher || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400 coffee:text-[#866953] dark:text-neutral-500">
                      {t.bookModal.isbn}
                    </div>
                    <div className="font-mono text-neutral-700 coffee:text-[#2A1B10] dark:text-neutral-300 mt-0.5">
                      {book.isbn || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400 coffee:text-[#866953] dark:text-neutral-500">
                      {t.bookModal.checksum}
                    </div>
                    <div className="font-mono text-neutral-700 coffee:text-[#2A1B10] dark:text-neutral-300 mt-0.5 truncate">
                      {book.documentHash}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200">
                  <Globe className="h-4 w-4 text-neutral-600 coffee:text-[#6F482C] dark:text-neutral-400" />
                  {t.bookModal.fetchOnline}
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400 coffee:text-[#866953]" />
                    <input
                      type="text"
                      value={onlineQuery}
                      onChange={(e) => setOnlineQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchOnline();
                        }
                      }}
                      placeholder={t.bookModal.searchOpenLibrary}
                      className="w-full h-9 pl-8 pr-3 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSearchOnline}
                    disabled={searchingOnline}
                    className="h-9 px-4 rounded-lg bg-neutral-900 coffee:bg-[#4A2F1D] dark:bg-neutral-100 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                  >
                    {searchingOnline ? t.bookModal.searching : t.bookModal.searchBtn}
                  </button>
                </div>

                {searchFeedback !== 'none' && onlineResults.length === 0 && (
                  <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 pt-1">
                    {searchFeedback === 'error' ? t.bookModal.searchError : t.bookModal.noResults}
                  </p>
                )}

                {onlineResults.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pt-1">
                    {onlineResults.map((res) => {
                      const isApplied = appliedKey === res.key;
                      return (
                        <div
                          key={res.key}
                          className="flex items-center gap-3 p-2.5 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800"
                        >
                          <div className="w-10 h-14 rounded overflow-hidden bg-neutral-100 coffee:bg-[#E7DCCB] dark:bg-neutral-800 shrink-0">
                            {res.previewDataUrl || res.coverUrl ? (
                              <img
                                src={res.previewDataUrl || res.coverUrl}
                                alt={res.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center text-[10px] text-neutral-400 coffee:text-[#866953]">
                                —
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 truncate">
                              {res.title}
                            </div>
                            <div className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 truncate">
                              {res.author} {res.publishedYear ? `· ${res.publishedYear}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleApplyOnlineResult(res)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 transition-colors ${
                              isApplied
                                ? 'bg-neutral-900 coffee:bg-[#4A2F1D] text-white coffee:text-[#FBF7F0] dark:bg-neutral-100 dark:text-neutral-900'
                                : 'bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-neutral-800 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:bg-neutral-200 coffee:hover:bg-[#E7DCCB] dark:hover:bg-neutral-700'
                            }`}
                          >
                            {isApplied ? t.bookModal.applied : t.bookModal.applyMetadata}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-6">
                <div className="space-y-3">
                  <div className="w-36 sm:w-full mx-auto rounded-xl overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
                    <BookCover book={{ ...book, title, author, coverUrl: previewCoverUrl }} />
                  </div>
                  <label className="w-full h-9 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] hover:bg-neutral-50 coffee:hover:bg-[#E7DCCB] dark:hover:bg-[#262626] text-xs font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-200 inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {t.bookModal.uploadCover}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleCoverFile(e.target.files?.[0])}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.title}
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.subtitle}
                    </label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.author}
                    </label>
                    <input
                      type="text"
                      required
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.series}
                    </label>
                    <input
                      type="text"
                      value={series}
                      onChange={(e) => setSeries(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.seriesIndex}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={seriesIndex}
                      onChange={(e) => setSeriesIndex(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.publisher}
                    </label>
                    <input
                      type="text"
                      value={publisher}
                      onChange={(e) => setPublisher(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                        {t.bookModal.year}
                      </label>
                      <input
                        type="text"
                        value={publishedYear}
                        onChange={(e) => setPublishedYear(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                        {t.bookModal.language}
                      </label>
                      <input
                        type="text"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.isbn}
                    </label>
                    <input
                      type="text"
                      value={isbn}
                      onChange={(e) => setIsbn(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.tags}
                    </label>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                      {t.bookModal.description}
                    </label>
                    <textarea
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full p-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                  </div>

                  <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('overview')}
                      className="px-4 h-9 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
                    >
                      {t.upload.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium disabled:opacity-50"
                    >
                      {saving ? t.bookModal.saving : t.bookModal.saveChanges}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
