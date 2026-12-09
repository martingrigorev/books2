import {
  ChevronRight,
  FolderPlus,
  ImagePlus,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Book, Collection, ReadingProgress } from '../types.ts';
import { getBookProgress } from '../utils/format.ts';
import { BookCover } from './BookCover.tsx';
import { ProtectedImage } from './ProtectedImage.tsx';

type CatalogViewMode = 'grid' | 'list';

function readSavedViewMode(storageKey: string): CatalogViewMode {
  const saved = localStorage.getItem(storageKey);
  return saved === 'list' ? 'list' : 'grid';
}

function CatalogViewToggle({
  mode,
  onChange,
  gridLabel,
  listLabel,
}: {
  mode: CatalogViewMode;
  onChange: (next: CatalogViewMode) => void;
  gridLabel: string;
  listLabel: string;
}) {
  return (
    <div className="flex items-center p-0.5 rounded-lg bg-neutral-200/70 coffee:bg-[#EFE6D8] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shrink-0">
      <button
        type="button"
        onClick={() => onChange('grid')}
        aria-label={gridLabel}
        title={gridLabel}
        className={`p-1.5 rounded-md transition-colors whitespace-nowrap ${
          mode === 'grid'
            ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2C2C2C] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
            : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:text-neutral-400'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onChange('list')}
        aria-label={listLabel}
        title={listLabel}
        className={`p-1.5 rounded-md transition-colors whitespace-nowrap ${
          mode === 'list'
            ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#2C2C2C] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
            : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:text-neutral-400'
        }`}
      >
        <List className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface AuthorsViewProps {
  books: Book[];
  onSelectAuthor: (author: string) => void;
  lang: LanguageCode;
}

export function AuthorsView({ books, onSelectAuthor, lang }: AuthorsViewProps) {
  const t = translations[lang];
  const [viewMode, setViewMode] = useState<CatalogViewMode>(() =>
    readSavedViewMode('books_authors_view')
  );

  const handleSetViewMode = (next: CatalogViewMode) => {
    setViewMode(next);
    localStorage.setItem('books_authors_view', next);
  };

  const authors = useMemo(() => {
    const map = new Map<string, Book[]>();
    for (const book of books) {
      const list = map.get(book.author) || [];
      list.push(book);
      map.set(book.author, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [books]);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
            {t.catalog.authorsTitle}
          </h2>
          <span className="text-xs font-mono tabular-nums text-neutral-500 coffee:text-[#785B45]">
            {authors.length}
          </span>
        </div>
        <CatalogViewToggle
          mode={viewMode}
          onChange={handleSetViewMode}
          gridLabel={t.catalog.gridView}
          listLabel={t.catalog.listView}
        />
      </div>

      {authors.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 coffee:border-[#CBB397] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#181818] p-10 text-center text-sm text-neutral-500 coffee:text-[#785B45]">
          {t.catalog.noAuthors}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {authors.map(([author, authorBooks]) => (
            <button
              key={author}
              type="button"
              onClick={() => onSelectAuthor(author)}
              className="group flex items-center gap-4 p-4 rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 hover:border-neutral-400 coffee:hover:border-[#8C6849] dark:hover:border-neutral-600 transition-colors text-left"
            >
              <div className="flex -space-x-3 shrink-0">
                {authorBooks.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="w-11 rounded-md overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 shadow-xs"
                  >
                    <BookCover book={b} compact />
                  </div>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-neutral-400 coffee:text-[#866953] shrink-0" />
                  <span className="text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 truncate">
                    {author}
                  </span>
                </div>
                <div className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mt-1 font-mono tabular-nums">
                  {authorBooks.length} {t.library.booksCount}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] divide-y divide-neutral-100 coffee:divide-[#E8D8C6] dark:divide-neutral-800">
          {authors.map(([author, authorBooks]) => (
            <button
              key={author}
              type="button"
              onClick={() => onSelectAuthor(author)}
              className="w-full flex items-center justify-between gap-4 px-4 py-3 hover:bg-neutral-50 coffee:hover:bg-[#F3ECE1] dark:hover:bg-[#252525] transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="flex -space-x-2 shrink-0">
                  {authorBooks.slice(0, 3).map((b) => (
                    <div
                      key={b.id}
                      className="w-7 rounded overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700"
                    >
                      <BookCover book={b} compact />
                    </div>
                  ))}
                </div>
                <span className="text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 truncate">
                  {author}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono tabular-nums text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                  {authorBooks.length} {t.library.booksCount}
                </span>
                <ChevronRight className="h-4 w-4 text-neutral-400 coffee:text-[#866953]" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface SeriesViewProps {
  books: Book[];
  progress: ReadingProgress[];
  activeProfileId: string;
  onSelectSeries: (series: string) => void;
  onOpenBook: (book: Book) => void;
  lang: LanguageCode;
}

export function SeriesView({
  books,
  progress,
  activeProfileId,
  onSelectSeries,
  onOpenBook,
  lang,
}: SeriesViewProps) {
  const t = translations[lang];
  const [viewMode, setViewMode] = useState<CatalogViewMode>(() =>
    readSavedViewMode('books_series_view')
  );

  const handleSetViewMode = (next: CatalogViewMode) => {
    setViewMode(next);
    localStorage.setItem('books_series_view', next);
  };

  const seriesList = useMemo(() => {
    const map = new Map<string, Book[]>();
    for (const book of books) {
      if (!book.series) continue;
      const list = map.get(book.series) || [];
      list.push(book);
      map.set(book.series, list);
    }
    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        books: items.sort((a, b) => (a.seriesIndex || 0) - (b.seriesIndex || 0)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [books]);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
            {t.catalog.seriesTitle}
          </h2>
          <span className="text-xs font-mono tabular-nums text-neutral-500 coffee:text-[#785B45]">
            {seriesList.length}
          </span>
        </div>
        <CatalogViewToggle
          mode={viewMode}
          onChange={handleSetViewMode}
          gridLabel={t.catalog.gridView}
          listLabel={t.catalog.listView}
        />
      </div>

      {seriesList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 coffee:border-[#CBB397] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#181818] p-10 text-center text-sm text-neutral-500 coffee:text-[#785B45]">
          {t.catalog.noSeries}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {seriesList.map(({ name, books: seriesBooks }) => {
            const avgProgress = Math.round(
              seriesBooks.reduce((acc, b) => {
                const p = getBookProgress(progress, b.id, activeProfileId)?.percentage || 0;
                return acc + p;
              }, 0) / seriesBooks.length
            );
            return (
              <div
                key={name}
                className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectSeries(name)}
                      className="flex items-center gap-2 font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:underline text-left"
                    >
                      <Layers className="h-4 w-4 text-neutral-600 coffee:text-[#6F482C] dark:text-neutral-400" />
                      {name}
                    </button>
                    <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mt-0.5 font-mono tabular-nums">
                      {seriesBooks.length} {t.catalog.volumes} · {avgProgress}%
                    </p>
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-neutral-100 coffee:bg-[#E7DCCB] dark:bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-neutral-900 coffee:bg-[#8C4A1F] dark:bg-neutral-200"
                    style={{ width: `${avgProgress}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  {seriesBooks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onOpenBook(b)}
                      className="group flex items-center gap-2.5 p-2 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 hover:border-neutral-300 coffee:hover:border-[#8C6849] dark:hover:border-neutral-700 text-left"
                    >
                      <div className="w-9 shrink-0 rounded overflow-hidden">
                        <BookCover book={b} compact />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-neutral-400 coffee:text-[#866953]">
                          {t.catalog.volume} {b.seriesIndex || '—'}
                        </div>
                        <div className="text-xs font-medium text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200 truncate">
                          {b.title}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-neutral-50/70 coffee:bg-[#EFE6D8] dark:bg-[#171717] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                <th className="py-3 px-4 font-semibold">{t.catalog.seriesTitle}</th>
                <th className="py-3 px-3 font-semibold">{t.catalog.volumes}</th>
                <th className="py-3 px-3 hidden sm:table-cell font-semibold">{t.catalog.progressLabel}</th>
                <th className="py-3 px-4 text-right font-semibold">{t.library.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 coffee:divide-[#E8D8C6] dark:divide-neutral-800">
              {seriesList.map(({ name, books: seriesBooks }) => {
                const avgProgress = Math.round(
                  seriesBooks.reduce((acc, b) => {
                    const p = getBookProgress(progress, b.id, activeProfileId)?.percentage || 0;
                    return acc + p;
                  }, 0) / seriesBooks.length
                );
                return (
                  <tr
                    key={name}
                    className="hover:bg-neutral-50 coffee:hover:bg-[#F3ECE1] dark:hover:bg-[#252525] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectSeries(name)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <div className="flex -space-x-2 shrink-0">
                          {seriesBooks.slice(0, 3).map((b) => (
                            <div
                              key={b.id}
                              className="w-7 rounded overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700"
                            >
                              <BookCover book={b} compact />
                            </div>
                          ))}
                        </div>
                        <span className="font-display text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 group-hover:underline">
                          {name}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 whitespace-nowrap">
                      {seriesBooks.length}
                    </td>
                    <td className="py-3 px-3 hidden sm:table-cell">
                      <div className="flex items-center gap-2.5 max-w-[180px]">
                        <div className="h-1.5 flex-1 rounded-full bg-neutral-100 coffee:bg-[#E7DCCB] dark:bg-neutral-800 overflow-hidden">
                          <div
                            className="h-full bg-neutral-900 coffee:bg-[#8C4A1F] dark:bg-neutral-200"
                            style={{ width: `${avgProgress}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 w-9 text-right">
                          {avgProgress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectSeries(name)}
                        className="text-xs font-medium text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200 hover:underline inline-flex items-center gap-1"
                      >
                        {t.library.details}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

interface CollectionsViewProps {
  collections: Collection[];
  books: Book[];
  onCreateCollection: (name: string, description: string, coverBase64?: string) => Promise<void>;
  onUpdateCollection: (
    id: string,
    updates: { name: string; description: string; coverBase64?: string; coverUrl?: string }
  ) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
  onSelectCollection: (col: Collection) => void;
  lang: LanguageCode;
}

async function processCollectionImage(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  // Resize/re-encode oversized photos or non-standard image MIME types via canvas
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1024;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) {
        resolve(rawDataUrl);
        return;
      }
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const keepPng = file.type === 'image/png' || file.type === 'image/webp';
      const encoded = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', 0.86);
      resolve(encoded.startsWith('data:image/') ? encoded : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function CollectionsView({
  collections,
  books,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onSelectCollection,
  lang,
}: CollectionsViewProps) {
  const t = translations[lang];
  const [viewMode, setViewMode] = useState<CatalogViewMode>(() =>
    readSavedViewMode('books_collections_view')
  );
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createImageBase64, setCreateImageBase64] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const createFileRef = useRef<HTMLInputElement>(null);

  const [editingCol, setEditingCol] = useState<Collection | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPreviewUrl, setEditPreviewUrl] = useState<string>('');
  const [editCoverBase64, setEditCoverBase64] = useState<string | undefined>(undefined);
  const [editClearImage, setEditClearImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [failedCoverMap, setFailedCoverMap] = useState<Record<string, boolean>>({});
  const editFileRef = useRef<HTMLInputElement>(null);

  const handleSetViewMode = (next: CatalogViewMode) => {
    setViewMode(next);
    localStorage.setItem('books_collections_view', next);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setCreateError('');
    try {
      await onCreateCollection(
        name.trim(),
        description.trim(),
        createImageBase64 || undefined
      );
      setName('');
      setDescription('');
      setCreateImageBase64('');
      if (createFileRef.current) createFileRef.current.value = '';
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create collection');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (col: Collection) => {
    setEditingCol(col);
    setEditName(col.name);
    setEditDesc(col.description || '');
    setEditPreviewUrl(col.coverUrl || '');
    setEditCoverBase64(undefined);
    setEditClearImage(false);
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCol || !editName.trim()) return;
    setSavingEdit(true);
    setEditError('');
    try {
      await onUpdateCollection(editingCol.id, {
        name: editName.trim(),
        description: editDesc.trim(),
        ...(editCoverBase64 ? { coverBase64: editCoverBase64 } : {}),
        ...(editClearImage && !editCoverBase64 ? { coverUrl: '' } : {}),
      });
      setFailedCoverMap((prev) => {
        const next = { ...prev };
        delete next[editingCol.id];
        return next;
      });
      setEditingCol(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save collection');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
            {t.catalog.collectionsTitle}
          </h2>
          <span className="text-xs font-mono tabular-nums text-neutral-500 coffee:text-[#785B45]">
            {collections.length}
          </span>
        </div>
        <CatalogViewToggle
          mode={viewMode}
          onChange={handleSetViewMode}
          gridLabel={t.catalog.gridView}
          listLabel={t.catalog.listView}
        />
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
              {t.catalog.collectionName}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Weekend Reads"
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
            />
          </div>
          <div className="flex-[1.3]">
            <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
              {t.catalog.collectionDesc}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="..."
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={createFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const dataUrl = await processCollectionImage(file);
                setCreateImageBase64(dataUrl);
              }}
            />
            <button
              type="button"
              onClick={() => createFileRef.current?.click()}
              title={t.catalog.collectionImage}
              className="h-9 px-3 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-[#262626] text-xs font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {createImageBase64 ? (
                <img
                  src={createImageBase64}
                  alt=""
                  className="h-5 w-5 rounded object-cover"
                />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{t.catalog.chooseImage}</span>
            </button>
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              {t.catalog.create}
            </button>
          </div>
        </div>
        {createError && <p className="text-xs text-red-600 dark:text-red-400">{createError}</p>}
      </form>

      {collections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 coffee:border-[#CBB397] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#181818] p-10 text-center text-sm text-neutral-500 coffee:text-[#785B45]">
          {t.catalog.noCollections}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {collections.map((col) => {
            const colBooks = books.filter((b) => b.collectionIds.includes(col.id));
            const hasCustomCover = Boolean(col.coverUrl) && !failedCoverMap[`${col.id}:${col.coverUrl}`];
            return (
              <div
                key={col.id}
                className="group rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 overflow-hidden flex flex-col justify-between"
              >
                <div
                  onClick={() => onSelectCollection(col)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCollection(col);
                    }
                  }}
                  className="relative h-36 w-full bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#161616] border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 overflow-hidden cursor-pointer"
                >
                  {hasCustomCover && col.coverUrl ? (
                    <ProtectedImage
                      src={col.coverUrl}
                      alt={col.name}
                      onFinalError={() =>
                        setFailedCoverMap((prev) => ({
                          ...prev,
                          [`${col.id}:${col.coverUrl}`]: true,
                        }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center gap-2.5 px-4">
                      {colBooks.length > 0 ? (
                        colBooks.slice(0, 4).map((b) => (
                          <div
                            key={b.id}
                            className="w-16 rounded-md shadow-sm overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 transition-transform duration-200 group-hover:-translate-y-0.5"
                          >
                            <BookCover book={b} compact />
                          </div>
                        ))
                      ) : (
                        <ImagePlus className="h-6 w-6 text-neutral-300 coffee:text-[#C5AD91] dark:text-neutral-700" />
                      )}
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCollection(col)}
                        className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 hover:underline text-left"
                      >
                        {col.name}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(col)}
                          aria-label={`${t.catalog.editCollection} ${col.name}`}
                          className="p-1.5 rounded-md text-neutral-400 coffee:text-[#866953] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-100 hover:bg-neutral-100 coffee:hover:bg-[#E7DCCB] dark:hover:bg-neutral-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCollection(col.id)}
                          aria-label={`${t.catalog.delete} ${col.name}`}
                          className="p-1.5 rounded-md text-neutral-400 coffee:text-[#866953] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {col.description && (
                      <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mt-1 line-clamp-2">
                        {col.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-neutral-100 coffee:border-[#E8D8C6] dark:border-neutral-800">
                    <div className="flex -space-x-2">
                      {colBooks.slice(0, 4).map((b) => (
                        <div
                          key={b.id}
                          className="w-8 rounded overflow-hidden border border-white coffee:border-[#FBF7F0] dark:border-neutral-900 shadow-xs"
                        >
                          <BookCover book={b} compact />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCollection(col)}
                      className="text-xs font-mono tabular-nums font-medium text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200 hover:underline"
                    >
                      {colBooks.length} {t.library.booksCount}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-neutral-50/70 coffee:bg-[#EFE6D8] dark:bg-[#171717] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                <th className="py-3 px-4 font-semibold">{t.catalog.collectionName}</th>
                <th className="py-3 px-3 hidden sm:table-cell font-semibold">{t.catalog.collectionDesc}</th>
                <th className="py-3 px-3 text-right font-semibold">{t.library.booksCount}</th>
                <th className="py-3 px-4 text-right font-semibold">{t.library.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 coffee:divide-[#E8D8C6] dark:divide-neutral-800">
              {collections.map((col) => {
                const colBooks = books.filter((b) => b.collectionIds.includes(col.id));
                const hasCustomCover = Boolean(col.coverUrl) && !failedCoverMap[`${col.id}:${col.coverUrl}`];
                return (
                  <tr
                    key={col.id}
                    className="hover:bg-neutral-50 coffee:hover:bg-[#F3ECE1] dark:hover:bg-[#252525] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectCollection(col)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <div className="h-10 w-10 rounded-lg overflow-hidden bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#161616] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 shrink-0 flex items-center justify-center">
                          {hasCustomCover && col.coverUrl ? (
                            <ProtectedImage
                              src={col.coverUrl}
                              alt={col.name}
                              onFinalError={() =>
                                setFailedCoverMap((prev) => ({
                                  ...prev,
                                  [`${col.id}:${col.coverUrl}`]: true,
                                }))
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : colBooks[0] ? (
                            <BookCover book={colBooks[0]} compact />
                          ) : (
                            <ImagePlus className="h-4 w-4 text-neutral-400 coffee:text-[#866953]" />
                          )}
                        </div>
                        <span className="font-display text-sm font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 group-hover:underline">
                          {col.name}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 hidden sm:table-cell max-w-xs truncate">
                      {col.description || '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                      {colBooks.length}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(col)}
                          aria-label={`${t.catalog.editCollection} ${col.name}`}
                          className="p-1.5 rounded-md text-neutral-400 coffee:text-[#866953] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-100 hover:bg-neutral-100 coffee:hover:bg-[#E7DCCB] dark:hover:bg-neutral-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCollection(col.id)}
                          aria-label={`${t.catalog.delete} ${col.name}`}
                          className="p-1.5 rounded-md text-neutral-400 coffee:text-[#866953] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editingCol && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                {t.catalog.editCollection}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCol(null)}
                className="p-1.5 rounded-lg text-neutral-400 coffee:text-[#866953] hover:text-neutral-800 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400">
                {t.catalog.collectionImage}
              </label>
              <div className="relative h-36 w-full rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#141414] overflow-hidden flex items-center justify-center">
                {editPreviewUrl ? (
                  <ProtectedImage
                    src={editPreviewUrl}
                    alt={editName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center gap-2 px-4">
                    {(() => {
                      const colBooks = books.filter((b) => b.collectionIds.includes(editingCol.id));
                      return colBooks.length > 0 ? (
                        colBooks.slice(0, 4).map((b) => (
                          <div
                            key={b.id}
                            className="w-14 rounded overflow-hidden border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700"
                          >
                            <BookCover book={b} compact />
                          </div>
                        ))
                      ) : (
                        <ImagePlus className="h-7 w-7 text-neutral-400 coffee:text-[#866953]" />
                      );
                    })()}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={editFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const dataUrl = await processCollectionImage(file);
                    setEditCoverBase64(dataUrl);
                    setEditPreviewUrl(dataUrl);
                    setEditClearImage(false);
                  }}
                />
                <button
                  type="button"
                  onClick={() => editFileRef.current?.click()}
                  className="h-8 px-3 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-[#262626] text-xs font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-200 inline-flex items-center gap-1.5"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {t.catalog.chooseImage}
                </button>
                {editPreviewUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditPreviewUrl('');
                      setEditCoverBase64(undefined);
                      setEditClearImage(true);
                      if (editFileRef.current) editFileRef.current.value = '';
                    }}
                    className="h-8 px-3 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium text-red-600 dark:text-red-400"
                  >
                    {t.catalog.removeImage}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                {t.catalog.collectionName}
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                {t.catalog.collectionDesc}
              </label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 resize-none"
              />
            </div>

            {editError && <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingCol(null)}
                className="h-9 px-3.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
              >
                {t.catalog.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit || !editName.trim()}
                className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium disabled:opacity-50"
              >
                {t.catalog.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
