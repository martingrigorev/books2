import { BookOpen, LayoutGrid, List, SlidersHorizontal, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Book, BookFormat, ReadingProgress, ReadingStatus } from '../types.ts';
import { formatBytes, getBookProgress } from '../utils/format.ts';
import { BookCover } from './BookCover.tsx';

interface LibraryViewProps {
  books: Book[];
  progress: ReadingProgress[];
  activeProfileId: string;
  searchQuery: string;
  onlyReading?: boolean;
  resetSignal?: number;
  filterBanner?: { label: string; onClear: () => void };
  onOpenBook: (book: Book) => void;
  onReadBook: (book: Book) => void;
  onOpenUpload: () => void;
  onDropFiles: (files: FileList) => void;
  lang: LanguageCode;
}

type SortKey = 'title' | 'author' | 'recent' | 'progress';

export function LibraryView({
  books,
  progress,
  activeProfileId,
  searchQuery,
  onlyReading = false,
  resetSignal = 0,
  filterBanner,
  onOpenBook,
  onReadBook,
  onOpenUpload,
  onDropFiles,
  lang,
}: LibraryViewProps) {
  const t = translations[lang];
  const [statusFilter, setStatusFilter] = useState<'all' | ReadingStatus>(
    onlyReading ? 'reading' : 'all'
  );
  const [formatFilter, setFormatFilter] = useState<'all' | BookFormat>('all');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (resetSignal > 0) {
      setStatusFilter('all');
      setFormatFilter('all');
      setSortBy('recent');
    }
  }, [resetSignal]);

  const effectiveStatus = onlyReading ? 'reading' : statusFilter;

  const continueReadingBooks = useMemo(() => {
    return books
      .map((book) => ({
        book,
        prog: getBookProgress(progress, book.id, activeProfileId),
      }))
      .filter(({ prog }) => prog && prog.status === 'reading' && prog.percentage > 0 && prog.percentage < 100)
      .sort((a, b) => (b.prog?.lastReadAt || '').localeCompare(a.prog?.lastReadAt || ''));
  }, [books, progress, activeProfileId]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books
      .filter((book) => {
        if (q) {
          const hay = `${book.title} ${book.subtitle || ''} ${book.author} ${book.series || ''} ${book.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (formatFilter !== 'all' && book.format !== formatFilter) return false;
        const prog = getBookProgress(progress, book.id, activeProfileId);
        const bookStatus: ReadingStatus = prog?.status || 'unread';
        if (effectiveStatus !== 'all' && bookStatus !== effectiveStatus) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'author') return a.author.localeCompare(b.author);
        if (sortBy === 'progress') {
          const pa = getBookProgress(progress, a.id, activeProfileId)?.percentage || 0;
          const pb = getBookProgress(progress, b.id, activeProfileId)?.percentage || 0;
          return pb - pa;
        }
        return b.addedAt.localeCompare(a.addedAt);
      });
  }, [books, progress, activeProfileId, searchQuery, formatFilter, effectiveStatus, sortBy]);

  return (
    <div
      className="relative min-h-[calc(100vh-4rem)] p-4 sm:p-6 space-y-6 sm:space-y-8"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-neutral-900/20 coffee:bg-[#2A1B10]/20 dark:bg-black/40 backdrop-blur-xs border-2 border-dashed border-neutral-500 coffee:border-[#6F482C] flex items-center justify-center pointer-events-none">
          <div className="bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 rounded-xl px-8 py-6 shadow-lg flex items-center gap-3">
            <Upload className="h-6 w-6 text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200" />
            <span className="text-base font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {t.library.dropHere}
            </span>
          </div>
        </div>
      )}

      {filterBanner && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
          <span className="text-sm font-medium text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200">
            {filterBanner.label}
          </span>
          <button
            type="button"
            onClick={filterBanner.onClear}
            className="text-xs font-medium text-neutral-700 coffee:text-[#6F482C] dark:text-neutral-300 hover:underline whitespace-nowrap"
          >
            {t.library.filterAll}
          </button>
        </div>
      )}

      {/* Continue Reading Shelf */}
      {!onlyReading && !filterBanner && !searchQuery && continueReadingBooks.length > 0 && (
        <section aria-labelledby="continue-reading-heading" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2
              id="continue-reading-heading"
              className="font-display text-base sm:text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
            >
              {t.library.continueReading}
            </h2>
            <span className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 font-mono tabular-nums">
              {continueReadingBooks.length}
            </span>
          </div>

          <div className="flex md:grid md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto no-scrollbar pb-1 md:pb-0 snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0">
            {continueReadingBooks.slice(0, 3).map(({ book, prog }) => (
              <div
                key={book.id}
                className="group w-[78vw] max-w-[290px] shrink-0 md:w-auto md:max-w-none snap-start flex items-stretch gap-3 p-3 rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 hover:border-neutral-300 coffee:hover:border-[#B99C7C] dark:hover:border-neutral-700 shadow-xs transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onReadBook(book)}
                  className="w-16 sm:w-20 shrink-0 rounded-md overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
                >
                  <BookCover book={book} compact />
                </button>
                <div className="flex flex-col justify-between min-w-0 flex-1 py-0.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className="text-left font-medium text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:underline line-clamp-1"
                    >
                      {book.title}
                    </button>
                    <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 truncate mt-0.5">
                      {book.author}
                    </p>
                  </div>

                  <div className="space-y-2 mt-2.5">
                    <div className="flex items-center justify-between text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                      <span className="truncate">
                        {book.chapters[prog?.currentChapterIndex || 0]?.title || ''}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200 ml-2">
                        {prog?.percentage || 0}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-neutral-100 coffee:bg-[#E7DCCB] dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-neutral-900 coffee:bg-[#8C4A1F] dark:bg-neutral-200 transition-all duration-200"
                        style={{ width: `${prog?.percentage || 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => onReadBook(book)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200 hover:underline whitespace-nowrap"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {t.library.resume}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter & View Toolbar */}
      <section className="space-y-4">
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          {!onlyReading ? (
            <div className="flex items-center gap-1 p-1 bg-neutral-200/70 coffee:bg-[#EFE6D8] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 rounded-lg overflow-x-auto max-w-full">
              {(['all', 'reading', 'unread', 'finished'] as const).map((status) => {
                const labelMap = {
                  all: t.library.filterAll,
                  reading: t.library.filterReading,
                  unread: t.library.filterUnread,
                  finished: t.library.filterFinished,
                };
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2C2C2C] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-600 coffee:text-[#785B45] dark:text-neutral-400 hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                    }`}
                  >
                    {labelMap[status]}
                  </button>
                );
              })}
            </div>
          ) : (
            <h2 className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {t.nav.reading}
            </h2>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Format filter"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as 'all' | BookFormat)}
              className="h-8 px-2.5 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-xs font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 focus:outline-none focus:ring-2 focus:ring-neutral-500 coffee:focus:ring-[#6F482C]"
            >
              <option value="all">{t.library.formatAll}</option>
              <option value="EPUB">EPUB</option>
              <option value="FB2">FB2</option>
              <option value="MOBI">MOBI</option>
              <option value="PDF">PDF</option>
            </select>

            <div className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
              <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-400 coffee:text-[#866953]" />
              <select
                aria-label="Sort books"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="bg-transparent text-xs font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 focus:outline-none"
              >
                <option value="recent">{t.library.sortRecent}</option>
                <option value="title">{t.library.sortTitle}</option>
                <option value="author">{t.library.sortAuthor}</option>
                <option value="progress">{t.library.sortProgress}</option>
              </select>
            </div>

            <div className="hidden sm:flex items-center p-0.5 rounded-lg bg-neutral-200/70 coffee:bg-[#EFE6D8] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={t.library.gridView}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2C2C2C] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:text-neutral-400'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={t.library.tableView}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2C2C2C] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:text-neutral-400'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredBooks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 coffee:border-[#CBB397] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#181818] py-16 px-6 text-center max-w-xl mx-auto">
            <h3 className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {t.library.emptyTitle}
            </h3>
            <p className="mt-1.5 text-sm text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
              {t.library.emptyDesc}
            </p>
            <button
              type="button"
              onClick={onOpenUpload}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium transition-colors"
            >
              <Upload className="h-4 w-4" />
              {t.topbar.uploadBook}
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 sm:gap-x-5 gap-y-6 sm:gap-y-7">
            {filteredBooks.map((book) => {
              const prog = getBookProgress(progress, book.id, activeProfileId);
              const pct = prog?.percentage || 0;
              return (
                <article key={book.id} className="group flex flex-col">
                  <div className="relative rounded-lg overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] transition-shadow duration-200 group-hover:shadow-md">
                    <button
                      type="button"
                      onClick={() => onReadBook(book)}
                      className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 coffee:focus-visible:ring-[#6F482C]"
                    >
                      <BookCover book={book} />
                    </button>

                    <div className="hidden sm:flex pointer-events-none absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150 items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onReadBook(book)}
                        className="pointer-events-auto px-2.5 py-1 rounded-md bg-white coffee:bg-[#FBF7F0] text-neutral-900 coffee:text-[#2A1B10] text-xs font-medium hover:bg-neutral-100 coffee:hover:bg-[#EFE6D8] transition-colors whitespace-nowrap"
                      >
                        {t.library.read}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="pointer-events-auto px-2.5 py-1 rounded-md bg-black/75 coffee:bg-[#2A1B10]/85 text-white coffee:text-[#FBF7F0] text-xs font-medium hover:bg-black coffee:hover:bg-[#2A1B10] transition-colors whitespace-nowrap"
                      >
                        {t.library.details}
                      </button>
                    </div>

                    {pct > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
                        <div
                          className={`h-full ${
                            pct >= 100
                              ? 'bg-emerald-500 coffee:bg-[#4D5A36]'
                              : 'bg-blue-500 coffee:bg-[#8C4A1F] dark:bg-neutral-200'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-2 space-y-0.5 px-0.5">
                    <div className="flex items-start justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="block text-left text-sm font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:underline line-clamp-1"
                      >
                        {book.title}
                      </button>
                    </div>
                    <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 truncate">
                      {book.author}
                      {book.series ? ` · ${book.series}${book.seriesIndex ? ` #${book.seriesIndex}` : ''}` : ''}
                    </p>
                    <div className="flex items-center justify-between text-xs text-neutral-400 coffee:text-[#866953] dark:text-neutral-500 font-mono tabular-nums">
                      <span>
                        {book.format} · {book.pageCount} {t.library.pages}
                        {pct > 0 ? ` · ${pct}%` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="sm:hidden text-[11px] font-sans font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300 underline"
                      >
                        {t.library.details}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-neutral-50/70 coffee:bg-[#EFE6D8] dark:bg-[#171717] text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                  <th className="py-2.5 px-4">{t.bookModal.title}</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">{t.bookModal.author}</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">{t.bookModal.series}</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">{t.library.formatAll}</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">{t.library.sizeCol}</th>
                  <th className="py-2.5 px-3 text-right">{t.library.sortProgress}</th>
                  <th className="py-2.5 px-4 text-right">{t.library.actionsCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 coffee:divide-[#E8D8C6] dark:divide-neutral-800 text-sm">
                {filteredBooks.map((book) => {
                  const prog = getBookProgress(progress, book.id, activeProfileId);
                  const pct = prog?.percentage || 0;
                  return (
                    <tr
                      key={book.id}
                      className="hover:bg-neutral-50 coffee:hover:bg-[#F3ECE1] dark:hover:bg-[#252525] transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 shrink-0 rounded overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700">
                            <BookCover book={book} compact />
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenBook(book)}
                            className="font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:underline truncate text-left"
                          >
                            {book.title}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 hidden sm:table-cell truncate max-w-[180px]">
                        {book.author}
                      </td>
                      <td className="py-2.5 px-3 text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 hidden md:table-cell">
                        {book.series ? `${book.series}${book.seriesIndex ? ` #${book.seriesIndex}` : ''}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 hidden sm:table-cell whitespace-nowrap">
                        {book.format} · {book.pageCount} {t.library.pages}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 hidden sm:table-cell">
                        {formatBytes(book.fileSizeBytes)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                        {pct}%
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onReadBook(book)}
                          className="text-xs font-medium text-neutral-900 coffee:text-[#4A2F1D] dark:text-neutral-100 hover:underline mr-3"
                        >
                          {t.library.read}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenBook(book)}
                          className="text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-100"
                        >
                          {t.library.details}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
