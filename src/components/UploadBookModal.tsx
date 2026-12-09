import { FileText, X } from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Collection } from '../types.ts';
import { formatBytes } from '../utils/format.ts';
import { IconUpload } from './AppIcons.tsx';

interface UploadBookModalProps {
  collections: Collection[];
  initialFiles?: File[];
  onUpload: (payload: {
    filename: string;
    base64: string;
    title?: string;
    author?: string;
    series?: string;
    collectionIds?: string[];
  }) => Promise<void>;
  onClose: () => void;
  lang: LanguageCode;
}

export function UploadBookModal({
  collections,
  initialFiles = [],
  onUpload,
  onClose,
  lang,
}: UploadBookModalProps) {
  const t = translations[lang];
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [customTitle, setCustomTitle] = useState('');
  const [customAuthor, setCustomAuthor] = useState('');
  const [customSeries, setCustomSeries] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const readFileBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const base64 = await readFileBase64(file);
        await onUpload({
          filename: file.name,
          base64,
          title: files.length === 1 && customTitle.trim() ? customTitle.trim() : undefined,
          author: files.length === 1 && customAuthor.trim() ? customAuthor.trim() : undefined,
          series: customSeries.trim() || undefined,
          collectionIds: selectedCollections,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800">
          <h2 className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
            {t.upload.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-neutral-400 coffee:text-[#866953] hover:text-neutral-700 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <label className="block rounded-xl border-2 border-dashed border-neutral-300 coffee:border-[#CBB397] dark:border-neutral-700 hover:border-neutral-500 coffee:hover:border-[#6F482C] bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] p-7 text-center cursor-pointer transition-colors">
            <IconUpload className="h-7 w-7 mx-auto text-neutral-700 coffee:text-[#6F482C] dark:text-neutral-300 mb-2" />
            <div className="text-sm font-medium text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200">
              {t.upload.dropzone}
            </div>
            <input
              type="file"
              accept=".epub,.fb2,.fb2.zip,.mobi,.prc,.azw,.pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) setFiles(Array.from(e.target.files));
              }}
            />
          </label>

          {files.length > 0 && (
            <div className="space-y-2 max-h-36 overflow-y-auto">
              {files.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-xs"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-neutral-700 coffee:text-[#6F482C] dark:text-neutral-300 shrink-0" />
                    <span className="truncate font-medium text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200">
                      {f.name}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-neutral-500 coffee:text-[#785B45] ml-2 shrink-0">
                    {formatBytes(f.size)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {files.length <= 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                  {t.bookModal.title}
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto"
                  className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                  {t.bookModal.author}
                </label>
                <input
                  type="text"
                  value={customAuthor}
                  onChange={(e) => setCustomAuthor(e.target.value)}
                  placeholder="Auto"
                  className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
              {t.bookModal.series}
            </label>
            <input
              type="text"
              value={customSeries}
              onChange={(e) => setCustomSeries(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
            />
          </div>

          {collections.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {collections.map((col) => {
                const active = selectedCollections.includes(col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() =>
                      setSelectedCollections((prev) =>
                        active ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                      active
                        ? 'bg-neutral-900 coffee:bg-[#4A2F1D] dark:bg-neutral-100 border-neutral-900 coffee:border-[#4A2F1D] dark:border-neutral-100 text-white coffee:text-[#FBF7F0] dark:text-neutral-900'
                        : 'bg-white coffee:bg-[#F5EEE3] dark:bg-[#141414] border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400'
                    }`}
                  >
                    {col.name}
                  </button>
                );
              })}
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-9 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300"
            >
              {t.upload.cancel}
            </button>
            <button
              type="submit"
              disabled={files.length === 0 || uploading}
              className="px-5 h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium disabled:opacity-50"
            >
              {uploading ? t.upload.importing : t.upload.importBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
