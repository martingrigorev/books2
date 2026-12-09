import { useEffect, useState } from 'react';
import type { Book } from '../types.ts';
import { ProtectedImage } from './ProtectedImage.tsx';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'coverUrl' | 'coverAccent' | 'format'>;
  className?: string;
  compact?: boolean;
}

export function BookCover({ book, className = '', compact = false }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [book.coverUrl]);

  const showImage = Boolean(book.coverUrl) && !imgFailed;
  const accent = book.coverAccent || '#1E3A5F';

  if (showImage) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden bg-neutral-200 coffee:bg-[#E7DCCB] dark:bg-neutral-800 ${className}`}
      >
        <ProtectedImage
          src={book.coverUrl}
          alt={`${book.title} by ${book.author}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onFinalError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Clothbound editorial typographic cover fallback
  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden flex flex-col justify-between select-none ${
        compact ? 'p-2' : 'p-4'
      } ${className}`}
      style={{
        backgroundColor: accent,
        backgroundImage:
          'radial-gradient(circle at 85% 15%, rgba(255,255,255,0.14), transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.28) 100%)',
      }}
    >
      <div className="border border-white/25 h-full w-full flex flex-col justify-between p-2.5">
        <div className="flex items-center justify-between text-[10px] tracking-wider text-white/75 font-mono">
          <span>{book.format}</span>
          <span>B</span>
        </div>
        <div className="my-auto">
          <div
            className={`font-display font-semibold text-white leading-tight line-clamp-3 ${
              compact ? 'text-[10px]' : 'text-base'
            }`}
          >
            {book.title}
          </div>
          {!compact && (
            <div className="mt-1.5 text-xs text-white/80 line-clamp-2">{book.author}</div>
          )}
        </div>
        {!compact && (
          <div className="h-px w-8 bg-white/40" />
        )}
      </div>
    </div>
  );
}
