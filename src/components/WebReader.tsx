import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  FileText,
  List,
  Plus,
  Sliders,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Book, Bookmark, ReadingProgress, ReadingStatus } from '../types.ts';

const BUILTIN_READER_FONTS: Array<{ id: string; name: string; family: string }> = [
  { id: 'georgia', name: 'Georgia', family: 'Georgia, "Times New Roman", serif' },
  { id: 'charter', name: 'Charter', family: '"Charter", "Bitstream Charter", Georgia, serif' },
  { id: 'palatino', name: 'Palatino', family: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif' },
  { id: 'times', name: 'Times New Roman', family: '"Times New Roman", Times, serif' },
  { id: 'sans', name: 'System Sans', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: 'mono', name: 'System Mono', family: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
];

interface WebReaderProps {
  book: Book;
  progress?: ReadingProgress;
  onSaveProgress: (payload: {
    bookId: string;
    percentage: number;
    status?: ReadingStatus;
    currentChapterIndex: number;
    elapsedDeltaSeconds?: number;
    bookmarks?: Bookmark[];
  }) => Promise<void>;
  onExit: () => void;
  lang: LanguageCode;
}

type ReaderTheme = 'paper' | 'sepia' | 'sage' | 'eink' | 'dark';
type SpreadMode = 'single' | 'double';
type FlipMode = 'slide' | 'fade' | 'instant' | 'scroll';
type TextAlign = 'left' | 'justify';

const READER_PREFS_KEY = 'bookheaven_reader_prefs_v2';

interface ReaderPrefs {
  theme: ReaderTheme;
  spreadMode: SpreadMode;
  flipMode: FlipMode;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  sideMargin: number;
  verticalPadding: number;
  paraSpacing: number;
  textAlign: TextAlign;
}

interface PageParagraph {
  text: string;
  continued?: boolean;
}

interface MeasuredPage {
  showHeader: boolean;
  paragraphs: PageParagraph[];
}

function measureFittingWords(
  scratchP: HTMLParagraphElement,
  words: string[],
  maxHeight: number
): number {
  if (words.length === 0 || maxHeight <= 0) return 0;
  scratchP.textContent = words.join(' ');
  if (scratchP.offsetHeight <= maxHeight) return words.length;

  let low = 1;
  let high = words.length;
  let best = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    scratchP.textContent = words.slice(0, mid).join(' ');
    if (scratchP.offsetHeight <= maxHeight) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

export function WebReader({
  book,
  progress,
  onSaveProgress,
  onExit,
  lang,
}: WebReaderProps) {
  const t = translations[lang];

  const [prefs, setPrefs] = useState<ReaderPrefs>(() => {
    try {
      const saved = localStorage.getItem(READER_PREFS_KEY);
      if (saved) return JSON.parse(saved) as ReaderPrefs;
    } catch {
      // ignore
    }
    return {
      theme: 'paper',
      spreadMode: 'single',
      flipMode: 'slide',
      fontFamily: BUILTIN_READER_FONTS[0].family,
      fontSize: 18,
      lineHeight: 1.7,
      sideMargin: 28,
      verticalPadding: 24,
      paraSpacing: 16,
      textAlign: 'left',
    };
  });

  const [chapterIndex, setChapterIndex] = useState<number>(() =>
    Math.min(book.chapters.length - 1, Math.max(0, progress?.currentChapterIndex || 0))
  );
  const [currentPage, setCurrentPage] = useState(0);
  const [pages, setPages] = useState<MeasuredPage[]>([{ showHeader: true, paragraphs: [] }]);
  const [turnSeq, setTurnSeq] = useState(0);
  const [turnDir, setTurnDir] = useState<'next' | 'prev'>('next');
  const [skipNextAnim, setSkipNextAnim] = useState(false);

  const [drawerTab, setDrawerTab] = useState<'none' | 'toc' | 'bookmarks' | 'typography'>('none');
  // Hidden by default on mobile so 100% of screen goes to reading text; overlay toggles on center tap
  const [hudVisible, setHudVisible] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [syncBadge, setSyncBadge] = useState(false);

  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  // Mobile interactive swipe carousel state
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [carouselTransition, setCarouselTransition] = useState(false);

  const sessionStartRef = useRef<number>(Date.now());
  const stageRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const startAtEndOfChapterRef = useRef(false);
  const carouselTimerRef = useRef<number | null>(null);
  const touchRef = useRef<{
    x: number;
    y: number;
    time: number;
    lock: 'none' | 'horizontal' | 'vertical';
  } | null>(null);

  const isNativePdf = book.format === 'PDF' && Boolean(book.hasUploadedBinary);
  const isMobileViewport = windowWidth < 768;
  // Mobile is strictly single-page; desktop supports 1 or 2 pages
  const isDoubleSpread =
    !isMobileViewport && prefs.flipMode !== 'scroll' && prefs.spreadMode === 'double';

  const currentChapter = book.chapters[chapterIndex] || book.chapters[0];
  const totalChapters = Math.max(1, book.chapters.length);
  const paragraphs = useMemo(
    () => (currentChapter?.content || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean),
    [currentChapter]
  );

  // Compute sheet dimensions (mobile uses full-bleed edge-to-edge canvas for maximum text space)
  const outerPadX = isMobileViewport ? 0 : 20;
  const outerPadY = isMobileViewport
    ? 0
    : Math.min(28, Math.max(8, Math.floor(stageSize.height * 0.04)));

  const spreadContainerWidth = isMobileViewport
    ? stageSize.width
    : isDoubleSpread
    ? Math.min(Math.max(360, stageSize.width - outerPadX * 2), 1360)
    : Math.min(Math.max(280, stageSize.width - outerPadX * 2), 780);

  const spineGap = isDoubleSpread ? 28 : 0;
  const sheetWidth = isDoubleSpread
    ? Math.max(180, Math.floor((spreadContainerWidth - spineGap) / 2))
    : spreadContainerWidth;

  const effectiveMarginX = Math.min(
    prefs.sideMargin,
    Math.max(14, Math.floor(sheetWidth * (isDoubleSpread ? 0.16 : 0.2)))
  );
  const effectiveMarginY = isMobileViewport
    ? Math.max(14, Math.min(prefs.verticalPadding, 44))
    : Math.min(prefs.verticalPadding, Math.max(14, Math.floor(stageSize.height * 0.12)));

  const contentWidth = Math.max(120, sheetWidth - effectiveMarginX * 2);
  const sheetHeight = Math.max(240, stageSize.height - outerPadY * 2);
  const pageFooterHeight = isMobileViewport ? 18 : 30;
  const contentHeight = Math.max(160, sheetHeight - effectiveMarginY * 2 - pageFooterHeight);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [prefs.flipMode, isNativePdf, isMobileViewport]);

  useEffect(() => {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    return () => {
      if (carouselTimerRef.current) window.clearTimeout(carouselTimerRef.current);
    };
  }, []);

  // Exact DOM-measured pagination into discrete sheets
  useLayoutEffect(() => {
    if (prefs.flipMode === 'scroll' || isNativePdf) {
      setPages([{ showHeader: true, paragraphs: paragraphs.map((text) => ({ text })) }]);
      setCurrentPage(0);
      return;
    }

    const measureEl = measureRef.current;
    if (!measureEl || contentWidth <= 0 || contentHeight <= 0) return;

    measureEl.innerHTML = '';

    const metaEl = document.createElement('div');
    metaEl.style.fontSize = '11px';
    metaEl.style.textTransform = 'uppercase';
    metaEl.style.letterSpacing = '0.06em';
    metaEl.style.marginBottom = '10px';
    metaEl.style.fontFamily = 'var(--font-sans)';
    metaEl.textContent = `${book.author} · ${chapterIndex + 1} / ${totalChapters}`;

    const titleEl = document.createElement('h2');
    titleEl.style.fontFamily = 'var(--font-display)';
    titleEl.style.fontSize = isMobileViewport ? '22px' : '24px';
    titleEl.style.fontWeight = '600';
    titleEl.style.lineHeight = '1.25';
    titleEl.style.marginBottom = '18px';
    titleEl.textContent = currentChapter?.title || '';

    measureEl.appendChild(metaEl);
    measureEl.appendChild(titleEl);
    const headerHeight = metaEl.offsetHeight + titleEl.offsetHeight + 28;
    measureEl.innerHTML = '';

    const scratchP = document.createElement('p');
    scratchP.style.margin = '0';
    scratchP.style.padding = '0';
    scratchP.style.fontFamily = prefs.fontFamily;
    scratchP.style.fontSize = `${prefs.fontSize}px`;
    scratchP.style.lineHeight = String(prefs.lineHeight);
    scratchP.style.textAlign = prefs.textAlign;
    scratchP.style.overflowWrap = 'break-word';
    measureEl.appendChild(scratchP);

    const minLinePx = Math.ceil(prefs.fontSize * prefs.lineHeight);
    const nextPages: MeasuredPage[] = [];
    let currentBlocks: PageParagraph[] = [];
    let showHeader = true;
    let usedHeight = Math.min(headerHeight, Math.floor(contentHeight * 0.45));

    const pushPage = () => {
      nextPages.push({ showHeader, paragraphs: currentBlocks });
      currentBlocks = [];
      showHeader = false;
      usedHeight = 0;
    };

    for (let i = 0; i < paragraphs.length; i += 1) {
      let remainingWords = paragraphs[i].split(/\s+/).filter(Boolean);
      let isContinuation = false;

      while (remainingWords.length > 0) {
        const available = contentHeight - usedHeight;
        if (available < minLinePx && (currentBlocks.length > 0 || showHeader)) {
          pushPage();
          continue;
        }

        const fitCount = measureFittingWords(scratchP, remainingWords, Math.max(minLinePx, available));
        if (fitCount === 0) {
          if (currentBlocks.length > 0 || showHeader) {
            pushPage();
            continue;
          }
          scratchP.textContent = remainingWords[0];
          currentBlocks.push({ text: remainingWords[0], continued: isContinuation });
          remainingWords = remainingWords.slice(1);
          pushPage();
          isContinuation = true;
          continue;
        }

        const chunkText = remainingWords.slice(0, fitCount).join(' ');
        scratchP.textContent = chunkText;
        const chunkHeight = scratchP.offsetHeight;

        currentBlocks.push({ text: chunkText, continued: isContinuation });

        if (fitCount === remainingWords.length) {
          usedHeight += chunkHeight + prefs.paraSpacing;
          remainingWords = [];
        } else {
          remainingWords = remainingWords.slice(fitCount);
          isContinuation = true;
          pushPage();
        }
      }
    }

    if (currentBlocks.length > 0 || nextPages.length === 0) {
      nextPages.push({ showHeader, paragraphs: currentBlocks });
    }

    measureEl.innerHTML = '';

    setPages(nextPages);
    setCurrentPage((prev) => {
      if (startAtEndOfChapterRef.current) {
        startAtEndOfChapterRef.current = false;
        const lastIdx = nextPages.length - 1;
        return isDoubleSpread ? lastIdx - (lastIdx % 2) : lastIdx;
      }
      const clamped = Math.min(prev, Math.max(0, nextPages.length - 1));
      return isDoubleSpread ? clamped - (clamped % 2) : clamped;
    });
  }, [
    book.author,
    chapterIndex,
    contentHeight,
    contentWidth,
    currentChapter?.title,
    isDoubleSpread,
    isMobileViewport,
    isNativePdf,
    paragraphs,
    prefs.flipMode,
    prefs.fontFamily,
    prefs.fontSize,
    prefs.lineHeight,
    prefs.paraSpacing,
    prefs.textAlign,
    totalChapters,
  ]);

  const totalPages = Math.max(1, pages.length);
  const stepSize = isDoubleSpread ? 2 : 1;
  const safePageIndex = isDoubleSpread
    ? Math.min(totalPages - 1, currentPage) - (Math.min(totalPages - 1, currentPage) % 2)
    : Math.min(totalPages - 1, currentPage);

  const visiblePageEnd = isDoubleSpread
    ? Math.min(totalPages, safePageIndex + 2)
    : safePageIndex + 1;

  const canCycle =
    prefs.flipMode === 'scroll'
      ? totalChapters > 1
      : totalChapters > 1 || totalPages > stepSize;

  const hasPrev = canCycle;
  const hasNext = canCycle;

  const computedPct = isNativePdf
    ? Math.max(progress?.percentage || 10, 10)
    : totalChapters === 1 && totalPages === 1
    ? Math.max(progress?.percentage || 15, 15)
    : Math.min(
        100,
        Math.round(((chapterIndex + visiblePageEnd / totalPages) / totalChapters) * 100)
      );

  const syncProgress = useCallback(
    async (nextIdx: number, pctOverride?: number, statusOverride?: ReadingStatus) => {
      const now = Date.now();
      const deltaSec = Math.max(0, Math.round((now - sessionStartRef.current) / 1000));
      sessionStartRef.current = now;
      const pct =
        pctOverride !== undefined
          ? pctOverride
          : Math.min(100, Math.max(5, Math.round(((nextIdx + 1) / totalChapters) * 100)));
      await onSaveProgress({
        bookId: book.id,
        percentage: pct,
        status: statusOverride || (pct >= 100 ? 'finished' : 'reading'),
        currentChapterIndex: nextIdx,
        elapsedDeltaSeconds: deltaSec,
      });
      setSyncBadge(true);
      setTimeout(() => setSyncBadge(false), 1200);
    },
    [book.id, onSaveProgress, totalChapters]
  );

  const goToChapter = useCallback(
    (nextIdx: number, startAtLastPage = false, skipAnim = false) => {
      const clamped = Math.max(0, Math.min(totalChapters - 1, nextIdx));
      startAtEndOfChapterRef.current = startAtLastPage;
      setSkipNextAnim(skipAnim);
      setTurnDir(startAtLastPage ? 'prev' : 'next');
      setChapterIndex(clamped);
      setCurrentPage(0);
      setTurnSeq((k) => k + 1);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      void syncProgress(clamped);
    },
    [syncProgress, totalChapters]
  );

  const handleNext = useCallback(
    (skipAnim = false) => {
      if (prefs.flipMode === 'scroll') {
        if (totalChapters > 1) {
          goToChapter((chapterIndex + 1) % totalChapters, false, skipAnim);
        }
        return;
      }
      const nextIdx = safePageIndex + stepSize;
      if (nextIdx < totalPages) {
        setSkipNextAnim(skipAnim);
        setTurnDir('next');
        setCurrentPage(nextIdx);
        setTurnSeq((k) => k + 1);
      } else if (chapterIndex < totalChapters - 1) {
        goToChapter(chapterIndex + 1, false, skipAnim);
      } else if (totalChapters > 1) {
        goToChapter(0, false, skipAnim);
      } else if (totalPages > stepSize) {
        setSkipNextAnim(skipAnim);
        setTurnDir('next');
        setCurrentPage(0);
        setTurnSeq((k) => k + 1);
      }
    },
    [chapterIndex, goToChapter, prefs.flipMode, safePageIndex, stepSize, totalChapters, totalPages]
  );

  const handlePrev = useCallback(
    (skipAnim = false) => {
      if (prefs.flipMode === 'scroll') {
        if (totalChapters > 1) {
          goToChapter((chapterIndex - 1 + totalChapters) % totalChapters, false, skipAnim);
        }
        return;
      }
      const prevIdx = safePageIndex - stepSize;
      if (prevIdx >= 0) {
        setSkipNextAnim(skipAnim);
        setTurnDir('prev');
        setCurrentPage(prevIdx);
        setTurnSeq((k) => k + 1);
      } else if (chapterIndex > 0) {
        goToChapter(chapterIndex - 1, true, skipAnim);
      } else if (totalChapters > 1) {
        goToChapter(totalChapters - 1, true, skipAnim);
      } else if (totalPages > stepSize) {
        const lastIdx = totalPages - 1;
        setSkipNextAnim(skipAnim);
        setTurnDir('prev');
        setCurrentPage(isDoubleSpread ? lastIdx - (lastIdx % 2) : lastIdx);
        setTurnSeq((k) => k + 1);
      }
    },
    [
      chapterIndex,
      goToChapter,
      isDoubleSpread,
      prefs.flipMode,
      safePageIndex,
      stepSize,
      totalChapters,
      totalPages,
    ]
  );

  // Trigger smooth carousel transition on mobile (used by both touch swipe & tap buttons)
  const triggerMobileCarouselTurn = useCallback(
    (dir: 'next' | 'prev') => {
      if (dir === 'next' && !hasNext) return;
      if (dir === 'prev' && !hasPrev) return;
      if (carouselTimerRef.current) window.clearTimeout(carouselTimerRef.current);

      setCarouselTransition(true);
      setDragOffsetX(dir === 'next' ? -sheetWidth : sheetWidth);
      carouselTimerRef.current = window.setTimeout(() => {
        setCarouselTransition(false);
        setDragOffsetX(0);
        if (dir === 'next') handleNext(true);
        else handlePrev(true);
      }, 190);
    },
    [handleNext, handlePrev, hasNext, hasPrev, sheetWidth]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void syncProgress(chapterIndex).then(onExit);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chapterIndex, handleNext, handlePrev, onExit, syncProgress]);

  const handleAddBookmark = async () => {
    const existing = progress?.bookmarks || [];
    const nextBookmarks: Bookmark[] = [
      {
        id: `bm-${Date.now()}`,
        chapterIndex,
        chapterTitle: `${currentChapter.title} (${t.reader.pageOf} ${safePageIndex + 1}/${totalPages})`,
        percentage: computedPct,
        createdAt: new Date().toISOString(),
      },
      ...existing,
    ];
    await onSaveProgress({
      bookId: book.id,
      percentage: computedPct,
      currentChapterIndex: chapterIndex,
      bookmarks: nextBookmarks,
    });
  };

  const handleRemoveBookmark = async (id: string) => {
    const nextBookmarks = (progress?.bookmarks || []).filter((b) => b.id !== id);
    await onSaveProgress({
      bookId: book.id,
      percentage: computedPct,
      currentChapterIndex: chapterIndex,
      bookmarks: nextBookmarks,
    });
  };

  const themeClasses: Record<
    ReaderTheme,
    {
      outer: string;
      sheet: string;
      bar: string;
      text: string;
      muted: string;
      divider: string;
      spineShadow: string;
    }
  > = {
    paper: {
      outer: 'bg-[#F0EFEA] text-neutral-900',
      sheet: 'bg-[#FCFCFA] border-neutral-200/90 shadow-md',
      bar: 'bg-[#FCFCFA]/95 border-neutral-200 text-neutral-800',
      text: 'text-neutral-900',
      muted: 'text-neutral-500',
      divider: 'border-neutral-200',
      spineShadow: 'from-black/[0.04] via-transparent to-black/[0.06]',
    },
    sepia: {
      outer: 'bg-[#E6DCC4] text-[#3B2E1E]',
      sheet: 'bg-[#F4ECD8] border-[#DFD2B4] shadow-md',
      bar: 'bg-[#F4ECD8]/95 border-[#DFD2B4] text-[#3B2E1E]',
      text: 'text-[#3B2E1E]',
      muted: 'text-[#7C684E]',
      divider: 'border-[#DFD2B4]',
      spineShadow: 'from-[#3B2E1E]/[0.06] via-transparent to-[#3B2E1E]/[0.08]',
    },
    sage: {
      outer: 'bg-[#DCE5DD] text-[#1F2C22]',
      sheet: 'bg-[#E9EFEA] border-[#C9D7CB] shadow-md',
      bar: 'bg-[#E9EFEA]/95 border-[#D0DDD2] text-[#1F2C22]',
      text: 'text-[#1F2C22]',
      muted: 'text-[#556B59]',
      divider: 'border-[#D0DDD2]',
      spineShadow: 'from-black/[0.04] via-transparent to-black/[0.06]',
    },
    eink: {
      outer: 'bg-[#EAEAEA] text-black',
      sheet: 'bg-white border-neutral-300 shadow-xs',
      bar: 'bg-white border-black/20 text-black',
      text: 'text-black',
      muted: 'text-neutral-600',
      divider: 'border-neutral-300',
      spineShadow: 'from-transparent via-transparent to-transparent',
    },
    dark: {
      outer: 'bg-[#0F0F0F] text-neutral-200',
      sheet: 'bg-[#171717] border-neutral-800 shadow-xl',
      bar: 'bg-[#171717]/95 border-neutral-800 text-neutral-200',
      text: 'text-neutral-200',
      muted: 'text-neutral-400',
      divider: 'border-neutral-800',
      spineShadow: 'from-black/35 via-transparent to-black/40',
    },
  };

  const th = themeClasses[prefs.theme];

  const renderPageContent = (
    page: MeasuredPage | undefined,
    pageNum: number,
    alignNum: 'left' | 'right' | 'center',
    chapterTransitionHint?: string
  ) => {
    return (
      <div
        className="flex flex-col justify-between h-full overflow-hidden"
        style={{
          paddingLeft: `${effectiveMarginX}px`,
          paddingRight: `${effectiveMarginX}px`,
          paddingTop: `${effectiveMarginY}px`,
          paddingBottom: isMobileViewport
            ? '8px'
            : `${Math.max(10, Math.floor(effectiveMarginY * 0.6))}px`,
        }}
      >
        <div className="overflow-hidden flex-1">
          {!page ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-60 select-none px-4">
              <div className={`w-10 h-px border-t ${th.divider} mb-3`} />
              <div className={`text-xs font-sans ${th.muted}`}>
                {chapterTransitionHint || currentChapter?.title}
              </div>
              <div className={`w-10 h-px border-t ${th.divider} mt-3`} />
            </div>
          ) : (
            <div
              style={{
                fontFamily: prefs.fontFamily,
                fontSize: `${prefs.fontSize}px`,
                lineHeight: prefs.lineHeight,
                textAlign: prefs.textAlign,
              }}
            >
              {page.showHeader && (
                <div className="mb-[18px]">
                  <div
                    className={`text-[11px] font-sans uppercase tracking-[0.06em] mb-[10px] ${th.muted}`}
                  >
                    {book.author} · {chapterIndex + 1} / {totalChapters}
                  </div>
                  <h2
                    className={`font-display font-semibold leading-[1.25] ${
                      isMobileViewport ? 'text-[22px]' : 'text-[24px]'
                    }`}
                  >
                    {currentChapter?.title}
                  </h2>
                </div>
              )}

              {page.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={th.text}
                  style={{
                    marginBottom:
                      idx < page.paragraphs.length - 1 ? `${prefs.paraSpacing}px` : '0px',
                    overflowWrap: 'break-word',
                  }}
                >
                  {para.text}
                </p>
              ))}
            </div>
          )}
        </div>

        {!isMobileViewport && (
          <div
            className={`pt-2 text-[11px] font-mono tabular-nums ${th.muted} ${
              alignNum === 'left'
                ? 'text-left'
                : alignNum === 'right'
                ? 'text-right'
                : 'text-center'
            }`}
          >
            {page ? `${pageNum} / ${totalPages}` : ''}
          </div>
        )}
      </div>
    );
  };

  const flipAnimationClass = skipNextAnim
    ? ''
    : prefs.flipMode === 'slide'
    ? turnDir === 'next'
      ? 'animate-[pageSlideNext_200ms_ease-out]'
      : 'animate-[pageSlidePrev_200ms_ease-out]'
    : prefs.flipMode === 'fade'
    ? 'animate-[fadeIn_180ms_ease-out]'
    : '';

  const settingsContent = (
    <div className="space-y-5">
      {/* 1 Page / 2 Pages Spread (Desktop only — mobile is strictly 1 page) */}
      {!isMobileViewport && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
            {t.reader.layoutMode}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  spreadMode: 'single',
                  flipMode: p.flipMode === 'scroll' ? 'slide' : p.flipMode,
                }))
              }
              className={`h-10 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-2 ${
                prefs.spreadMode === 'single' && prefs.flipMode !== 'scroll'
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                  : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <Square className="h-3.5 w-3.5" />
              {t.reader.onePage}
            </button>
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  spreadMode: 'double',
                  flipMode: p.flipMode === 'scroll' ? 'slide' : p.flipMode,
                }))
              }
              className={`h-10 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-2 ${
                prefs.spreadMode === 'double' && prefs.flipMode !== 'scroll'
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                  : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              {t.reader.twoPages}
            </button>
          </div>
        </div>
      )}

      {/* Page Turn / Flip Type */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t.reader.flipMode}
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['slide', t.reader.flipSlide],
              ['fade', t.reader.flipFade],
              ['instant', t.reader.flipInstant],
              ['scroll', t.reader.flipScroll],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, flipMode: mode }))}
              className={`h-9 px-2 rounded-lg border text-xs font-medium truncate ${
                prefs.flipMode === mode
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 dark:border-neutral-100'
                  : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Color Themes */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t.reader.colorTheme}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['paper', t.reader.themePaper, 'bg-[#FCFCFA] text-neutral-900 border-neutral-300'],
              ['sepia', t.reader.themeSepia, 'bg-[#F4ECD8] text-[#3B2E1E] border-[#DFD2B4]'],
              ['sage', t.reader.themeSage, 'bg-[#E9EFEA] text-[#1F2C22] border-[#C7D8CA]'],
              ['eink', t.reader.themeEink, 'bg-white text-black border-black'],
              ['dark', t.reader.themeDark, 'bg-[#171717] text-neutral-200 border-neutral-700'],
            ] as const
          ).map(([id, label, cls]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, theme: id }))}
              className={`h-9 px-2 rounded-lg border text-xs font-medium truncate ${cls} ${
                prefs.theme === id ? 'ring-2 ring-neutral-900 dark:ring-neutral-200' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Standard Font Family */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t.reader.fontFamily}
        </label>
        <select
          value={prefs.fontFamily}
          onChange={(e) => setPrefs((p) => ({ ...p, fontFamily: e.target.value }))}
          className="w-full h-10 px-2.5 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-xs"
        >
          {BUILTIN_READER_FONTS.map((font) => (
            <option key={font.id} value={font.family}>
              {font.name}
            </option>
          ))}
        </select>
      </div>

      {/* Font Size */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">{t.reader.fontSize}</span>
          <span className="font-mono tabular-nums">{prefs.fontSize}px</span>
        </div>
        <input
          type="range"
          min={12}
          max={28}
          value={prefs.fontSize}
          onChange={(e) => setPrefs((p) => ({ ...p, fontSize: Number(e.target.value) }))}
          className="w-full accent-neutral-900 dark:accent-neutral-200"
        />
      </div>

      {/* Line Height */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">{t.reader.lineHeight}</span>
          <span className="font-mono tabular-nums">{prefs.lineHeight.toFixed(2)}</span>
        </div>
        <input
          type="range"
          min={1.25}
          max={2.2}
          step={0.05}
          value={prefs.lineHeight}
          onChange={(e) => setPrefs((p) => ({ ...p, lineHeight: Number(e.target.value) }))}
          className="w-full accent-neutral-900 dark:accent-neutral-200"
        />
      </div>

      {/* Side Margins */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">{t.reader.sideMargin}</span>
          <span className="font-mono tabular-nums">{prefs.sideMargin}px</span>
        </div>
        <input
          type="range"
          min={12}
          max={88}
          step={4}
          value={prefs.sideMargin}
          onChange={(e) => setPrefs((p) => ({ ...p, sideMargin: Number(e.target.value) }))}
          className="w-full accent-neutral-900 dark:accent-neutral-200"
        />
      </div>

      {/* Top/Bottom Padding */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">{t.reader.verticalPadding}</span>
          <span className="font-mono tabular-nums">{prefs.verticalPadding}px</span>
        </div>
        <input
          type="range"
          min={12}
          max={64}
          step={4}
          value={prefs.verticalPadding}
          onChange={(e) => setPrefs((p) => ({ ...p, verticalPadding: Number(e.target.value) }))}
          className="w-full accent-neutral-900 dark:accent-neutral-200"
        />
      </div>

      {/* Paragraph Spacing */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-500 dark:text-neutral-400">{t.reader.paraSpacing}</span>
          <span className="font-mono tabular-nums">{prefs.paraSpacing}px</span>
        </div>
        <input
          type="range"
          min={6}
          max={28}
          step={2}
          value={prefs.paraSpacing}
          onChange={(e) => setPrefs((p) => ({ ...p, paraSpacing: Number(e.target.value) }))}
          className="w-full accent-neutral-900 dark:accent-neutral-200"
        />
      </div>

      {/* Alignment */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t.reader.textAlign}
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPrefs((p) => ({ ...p, textAlign: 'left' }))}
            className={`h-9 rounded-lg border text-xs font-medium ${
              prefs.textAlign === 'left'
                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900'
                : 'border-neutral-200 dark:border-neutral-700'
            }`}
          >
            {t.reader.alignLeft}
          </button>
          <button
            type="button"
            onClick={() => setPrefs((p) => ({ ...p, textAlign: 'justify' }))}
            className={`h-9 rounded-lg border text-xs font-medium ${
              prefs.textAlign === 'justify'
                ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900'
                : 'border-neutral-200 dark:border-neutral-700'
            }`}
          >
            {t.reader.alignJustify}
          </button>
        </div>
      </div>
    </div>
  );

  const tocContent = (
    <div className="space-y-1">
      {book.chapters.map((ch, idx) => (
        <button
          key={ch.id}
          type="button"
          onClick={() => {
            goToChapter(idx);
            setDrawerTab('none');
          }}
          className={`w-full min-h-[42px] text-left px-3 py-2 rounded-lg text-xs transition-colors ${
            idx === chapterIndex
              ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 font-medium'
              : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <span className="font-mono opacity-60 mr-2">{idx + 1}.</span>
          {ch.title}
        </button>
      ))}
    </div>
  );

  const bookmarksContent = (
    <div className="space-y-4">
      <button
        type="button"
        onClick={handleAddBookmark}
        className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-medium inline-flex items-center justify-center gap-1.5"
      >
        <Plus className="h-3.5 w-3.5" />
        {t.reader.addBookmark}
      </button>

      <div className="space-y-2">
        {(progress?.bookmarks || []).length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">—</p>
        ) : (
          (progress?.bookmarks || []).map((bm) => (
            <div
              key={bm.id}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800"
            >
              <button
                type="button"
                onClick={() => {
                  goToChapter(bm.chapterIndex);
                  setDrawerTab('none');
                }}
                className="text-left min-w-0 flex-1"
              >
                <div className="text-xs font-medium truncate">{bm.chapterTitle}</div>
                <div className="text-[11px] font-mono text-neutral-400 mt-0.5">
                  {bm.percentage}%
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleRemoveBookmark(bm.id)}
                aria-label="Remove bookmark"
                className="p-2 text-neutral-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const prevMobilePage =
    safePageIndex > 0
      ? pages[safePageIndex - 1]
      : totalChapters === 1 && totalPages > 1
      ? pages[totalPages - 1]
      : undefined;
  const nextMobilePage =
    safePageIndex + 1 < totalPages
      ? pages[safePageIndex + 1]
      : totalChapters === 1 && totalPages > 1
      ? pages[0]
      : undefined;
  const prevChapterHint =
    safePageIndex === 0 && totalChapters > 1
      ? `← ${book.chapters[(chapterIndex - 1 + totalChapters) % totalChapters]?.title || ''}`
      : undefined;
  const nextChapterHint =
    safePageIndex === totalPages - 1 && totalChapters > 1
      ? `${book.chapters[(chapterIndex + 1) % totalChapters]?.title || ''} →`
      : undefined;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${
        isMobileViewport && !isNativePdf ? th.sheet : th.outer
      } transition-colors duration-200`}
    >
      {/* Offscreen Measurement Container for Exact Pagination */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 pointer-events-none opacity-0"
        style={{ width: `${contentWidth}px` }}
      />

      {/* Reader Header: Persistent on desktop; floating overlay on mobile toggled by center tap */}
      <header
        className={`h-14 border-b px-3 sm:px-6 flex items-center justify-between gap-2 backdrop-blur-md transition-all duration-200 ${th.bar} ${
          isMobileViewport
            ? `fixed top-0 inset-x-0 z-30 shadow-md ${
                hudVisible
                  ? 'translate-y-0 opacity-100'
                  : '-translate-y-full opacity-0 pointer-events-none'
              }`
            : 'shrink-0'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={async () => {
              await syncProgress(chapterIndex);
              onExit();
            }}
            className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-75 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.reader.backToLibrary}</span>
          </button>
          <span className={`hidden sm:inline text-xs ${th.muted}`}>/</span>
          <span className="hidden sm:inline text-sm font-medium truncate max-w-xs">
            {book.title}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {syncBadge && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 mr-2">
              <Check className="h-3.5 w-3.5" />
              {t.reader.progressSaved}
            </span>
          )}

          {!isMobileViewport && !isNativePdf && (
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  spreadMode: p.spreadMode === 'single' ? 'double' : 'single',
                  flipMode: p.flipMode === 'scroll' ? 'slide' : p.flipMode,
                }))
              }
              title={t.reader.layoutMode}
              className="min-h-[38px] px-2.5 rounded-lg border border-current/15 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10"
            >
              {isDoubleSpread ? (
                <>
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>{t.reader.twoPages}</span>
                </>
              ) : (
                <>
                  <Square className="h-3.5 w-3.5" />
                  <span>{t.reader.onePage}</span>
                </>
              )}
            </button>
          )}

          {!isNativePdf && (
            <>
              <button
                type="button"
                onClick={() => setDrawerTab(drawerTab === 'toc' ? 'none' : 'toc')}
                aria-label={t.reader.chapters}
                className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                  drawerTab === 'toc'
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <List className="h-4 w-4" />
                <span className="hidden md:inline">{t.reader.chapters}</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab(drawerTab === 'bookmarks' ? 'none' : 'bookmarks')}
                aria-label={t.reader.bookmarks}
                className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                  drawerTab === 'bookmarks'
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <BookmarkIcon className="h-4 w-4" />
                <span className="hidden md:inline">{t.reader.bookmarks}</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab(drawerTab === 'typography' ? 'none' : 'typography')}
                aria-label={t.reader.typography}
                className={`min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                  drawerTab === 'typography'
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <Sliders className="h-4 w-4" />
                <span className="hidden md:inline">{t.reader.typography}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative flex-1 flex overflow-hidden">
        {isNativePdf ? (
          <div className="flex-1 flex flex-col">
            <div className={`px-4 py-2 border-b ${th.divider} flex items-center justify-between text-xs`}>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <FileText className="h-4 w-4" />
                {book.title} (PDF)
              </span>
              <a
                href={`/api/books/${book.id}/download`}
                className="inline-flex items-center gap-1.5 font-medium hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                {t.bookModal.downloadFile}
              </a>
            </div>
            <iframe
              title={book.title}
              src={`/api/books/${book.id}/pdf`}
              className="flex-1 w-full border-0 bg-neutral-200 dark:bg-neutral-900"
            />
          </div>
        ) : prefs.flipMode === 'scroll' ? (
          /* Continuous Scroll Mode */
          <div
            ref={scrollContainerRef}
            onClick={() => isMobileViewport && setHudVisible((v) => !v)}
            className="flex-1 overflow-y-auto"
            style={{
              paddingLeft: isMobileViewport ? '0px' : `${effectiveMarginX}px`,
              paddingRight: isMobileViewport ? '0px' : `${effectiveMarginX}px`,
              paddingTop: isMobileViewport ? '0px' : `${prefs.verticalPadding}px`,
              paddingBottom: isMobileViewport ? '40px' : `${prefs.verticalPadding + 40}px`,
            }}
          >
            <article
              className={`mx-auto max-w-3xl ${
                isMobileViewport ? 'px-5 py-6 min-h-full' : `rounded-xl border p-6 sm:p-10 ${th.sheet}`
              }`}
              style={{
                fontFamily: prefs.fontFamily,
                fontSize: `${prefs.fontSize}px`,
                lineHeight: prefs.lineHeight,
                textAlign: prefs.textAlign,
              }}
            >
              <div className={`text-xs font-sans uppercase tracking-wider mb-3 ${th.muted}`}>
                {book.author} · {chapterIndex + 1} / {totalChapters}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold mb-7 leading-snug">
                {currentChapter?.title}
              </h2>

              <div className="flex flex-col" style={{ gap: `${prefs.paraSpacing}px` }}>
                {paragraphs.map((para, i) => (
                  <p key={i} className={th.text}>
                    {para}
                  </p>
                ))}
              </div>

              <div className="mt-14 pt-6 border-t border-current/15 flex items-center justify-between gap-4 font-sans">
                <button
                  type="button"
                  disabled={chapterIndex === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToChapter(chapterIndex - 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-current/20 text-xs font-medium disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t.reader.prevPage}
                </button>

                {chapterIndex < totalChapters - 1 ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goToChapter(chapterIndex + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium"
                  >
                    {t.reader.nextPage}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      await syncProgress(chapterIndex, 100, 'finished');
                      onExit();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
                  >
                    <Check className="h-4 w-4" />
                    {t.reader.markComplete}
                  </button>
                )}
              </div>
            </article>
          </div>
        ) : (
          /* Paginated Stage: Mobile Fullscreen Sheet Carousel / Desktop 1 or 2 Page Book Spread */
          <div
            className="relative flex-1 flex items-stretch overflow-hidden select-none sm:select-text touch-pan-y"
            onTouchStart={(e) => {
              if (!isMobileViewport) return;
              if (carouselTimerRef.current) {
                window.clearTimeout(carouselTimerRef.current);
                carouselTimerRef.current = null;
              }
              setCarouselTransition(false);
              touchRef.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
                time: Date.now(),
                lock: 'none',
              };
            }}
            onTouchMove={(e) => {
              if (!isMobileViewport || !touchRef.current) return;
              const dx = e.touches[0].clientX - touchRef.current.x;
              const dy = e.touches[0].clientY - touchRef.current.y;

              if (touchRef.current.lock === 'none') {
                if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
                  touchRef.current.lock = 'horizontal';
                } else if (Math.abs(dy) > 12) {
                  touchRef.current.lock = 'vertical';
                }
              }

              if (touchRef.current.lock === 'horizontal') {
                if ((dx > 0 && !hasPrev) || (dx < 0 && !hasNext)) {
                  setDragOffsetX(dx * 0.22);
                } else {
                  setDragOffsetX(dx);
                }
              }
            }}
            onTouchEnd={(e) => {
              if (!isMobileViewport || !touchRef.current) return;
              const touch = touchRef.current;
              const dx = e.changedTouches[0].clientX - touch.x;
              const elapsed = Date.now() - touch.time;
              touchRef.current = null;

              if (touch.lock !== 'horizontal') {
                setDragOffsetX(0);
                return;
              }

              const isNextSwipe = (dx < -48 || (elapsed < 260 && dx < -22)) && hasNext;
              const isPrevSwipe = (dx > 48 || (elapsed < 260 && dx > 22)) && hasPrev;

              if (isNextSwipe) {
                triggerMobileCarouselTurn('next');
              } else if (isPrevSwipe) {
                triggerMobileCarouselTurn('prev');
              } else {
                setCarouselTransition(true);
                setDragOffsetX(0);
                carouselTimerRef.current = window.setTimeout(() => {
                  setCarouselTransition(false);
                }, 180);
              }
            }}
            onClick={(e) => {
              if (!isMobileViewport) return;
              if (Math.abs(dragOffsetX) > 6) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              if (relX < 0.22) {
                if (hasPrev) triggerMobileCarouselTurn('prev');
              } else if (relX > 0.78) {
                if (hasNext) triggerMobileCarouselTurn('next');
              } else {
                setHudVisible((v) => !v);
              }
            }}
          >
            {/* Desktop Left Turn Gutter */}
            <button
              type="button"
              onClick={() => handlePrev()}
              disabled={!hasPrev}
              aria-label={t.reader.prevPage}
              className="hidden md:flex w-12 lg:w-14 shrink-0 items-center justify-center opacity-45 hover:opacity-100 disabled:opacity-10 transition-opacity"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* Stage Measured by ResizeObserver */}
            <div ref={stageRef} className="flex-1 flex items-center justify-center overflow-hidden">
              {isMobileViewport ? (
                /* MOBILE FULL-SCREEN INTERACTIVE SHEET CAROUSEL */
                <div
                  className="relative overflow-hidden"
                  style={{ width: `${sheetWidth}px`, height: `${sheetHeight}px` }}
                >
                  <div
                    className={`flex h-full ${
                      carouselTransition ? 'transition-transform duration-200 ease-out' : ''
                    }`}
                    style={{
                      width: `${sheetWidth * 3}px`,
                      transform: `translate3d(${-sheetWidth + dragOffsetX}px, 0, 0)`,
                    }}
                  >
                    {/* Previous Sheet in Carousel */}
                    <div
                      className={`h-full overflow-hidden border-r ${th.divider}`}
                      style={{ width: `${sheetWidth}px` }}
                    >
                      {hasPrev &&
                        renderPageContent(
                          prevMobilePage,
                          safePageIndex,
                          'center',
                          prevChapterHint
                        )}
                    </div>

                    {/* Active Sheet */}
                    <div className="h-full overflow-hidden" style={{ width: `${sheetWidth}px` }}>
                      {renderPageContent(pages[safePageIndex], safePageIndex + 1, 'center')}
                    </div>

                    {/* Next Sheet in Carousel */}
                    <div
                      className={`h-full overflow-hidden border-l ${th.divider}`}
                      style={{ width: `${sheetWidth}px` }}
                    >
                      {hasNext &&
                        renderPageContent(
                          nextMobilePage,
                          safePageIndex + 2,
                          'center',
                          nextChapterHint
                        )}
                    </div>
                  </div>
                </div>
              ) : isDoubleSpread ? (
                /* DESKTOP 2-PAGE FACING BOOK SPREAD */
                <div
                  key={prefs.flipMode === 'instant' ? 'static-spread' : turnSeq}
                  className={`relative grid grid-cols-2 rounded-xl overflow-hidden border ${th.sheet} ${flipAnimationClass}`}
                  style={{
                    width: `${sheetWidth * 2 + spineGap}px`,
                    height: `${sheetHeight}px`,
                  }}
                >
                  <div className="relative h-full overflow-hidden">
                    {renderPageContent(pages[safePageIndex], safePageIndex + 1, 'left')}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l ${th.spineShadow}`}
                    />
                  </div>

                  <div className={`relative h-full overflow-hidden border-l ${th.divider}`}>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r ${th.spineShadow}`}
                    />
                    {renderPageContent(pages[safePageIndex + 1], safePageIndex + 2, 'right')}
                  </div>
                </div>
              ) : (
                /* DESKTOP 1-PAGE SINGLE SHEET */
                <div
                  key={prefs.flipMode === 'instant' ? 'static-single' : turnSeq}
                  className={`rounded-xl border overflow-hidden ${th.sheet} ${flipAnimationClass}`}
                  style={{
                    width: `${sheetWidth}px`,
                    height: `${sheetHeight}px`,
                  }}
                >
                  {renderPageContent(pages[safePageIndex], safePageIndex + 1, 'center')}
                </div>
              )}
            </div>

            {/* Desktop Right Turn Gutter */}
            <button
              type="button"
              onClick={() => handleNext()}
              disabled={!hasNext}
              aria-label={t.reader.nextPage}
              className="hidden md:flex w-12 lg:w-14 shrink-0 items-center justify-center opacity-45 hover:opacity-100 disabled:opacity-10 transition-opacity"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        )}

        {/* Desktop Side Drawer */}
        {drawerTab !== 'none' && !isMobileViewport && (
          <aside className="w-80 border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#181818] text-neutral-900 dark:text-neutral-100 p-5 overflow-y-auto shrink-0 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold">
                {drawerTab === 'toc'
                  ? t.reader.chapters
                  : drawerTab === 'bookmarks'
                  ? t.reader.bookmarks
                  : t.reader.typography}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerTab('none')}
                className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {drawerTab === 'toc' && tocContent}
            {drawerTab === 'bookmarks' && bookmarksContent}
            {drawerTab === 'typography' && settingsContent}
          </aside>
        )}

        {/* Mobile Bottom Sheet Drawer */}
        {drawerTab !== 'none' && isMobileViewport && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setDrawerTab('none')}
              aria-hidden="true"
            />
            <div className="relative z-10 max-h-[78vh] rounded-t-2xl bg-white dark:bg-[#1C1C1C] text-neutral-900 dark:text-neutral-100 border-t border-neutral-200 dark:border-neutral-800 flex flex-col overflow-hidden shadow-2xl">
              <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700 mx-auto mt-2.5" />
              <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-200 dark:border-neutral-800">
                <h3 className="text-sm font-semibold">
                  {drawerTab === 'toc'
                    ? t.reader.chapters
                    : drawerTab === 'bookmarks'
                    ? t.reader.bookmarks
                    : t.reader.typography}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerTab('none')}
                  className="p-2 -mr-2 text-neutral-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto">
                {drawerTab === 'toc' && tocContent}
                {drawerTab === 'bookmarks' && bookmarksContent}
                {drawerTab === 'typography' && settingsContent}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Progress & Turn Overlay (Floating over text on mobile when HUD is open) */}
      <footer
        className={`border-t backdrop-blur-md text-[11px] font-mono tabular-nums transition-all duration-200 ${th.bar} ${th.muted} ${
          isMobileViewport
            ? `fixed bottom-0 inset-x-0 z-30 px-3 py-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.12)] ${
                hudVisible
                  ? 'translate-y-0 opacity-100'
                  : 'translate-y-full opacity-0 pointer-events-none'
              }`
            : 'h-10 px-6 flex items-center justify-between gap-3 shrink-0'
        }`}
      >
        {isMobileViewport ? (
          <div className="space-y-2">
            {!isNativePdf && prefs.flipMode !== 'scroll' && totalPages > 1 && (
              <div className="flex items-center gap-3 px-1">
                <span className="shrink-0">
                  {safePageIndex + 1}/{totalPages}
                </span>
                <input
                  type="range"
                  aria-label="Chapter page"
                  min={0}
                  max={totalPages - 1}
                  step={1}
                  value={safePageIndex}
                  onChange={(e) => {
                    const target = Number(e.target.value);
                    setSkipNextAnim(false);
                    setTurnDir(target >= safePageIndex ? 'next' : 'prev');
                    setCurrentPage(target);
                    setTurnSeq((k) => k + 1);
                  }}
                  className="flex-1 accent-neutral-800 dark:accent-neutral-200"
                />
                <span className="shrink-0">{computedPct}%</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (prefs.flipMode === 'scroll') handlePrev();
                  else triggerMobileCarouselTurn('prev');
                }}
                disabled={!hasPrev}
                className="min-h-[40px] px-3 rounded-lg border border-current/15 inline-flex items-center gap-1 text-xs font-sans font-medium disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
                {t.reader.prevPage}
              </button>

              <span className="truncate text-center text-[11px] font-sans px-1">
                {currentChapter?.title}
                {prefs.flipMode === 'scroll' || isNativePdf || totalPages <= 1
                  ? ` · ${computedPct}%`
                  : ''}
              </span>

              <button
                type="button"
                onClick={() => {
                  if (prefs.flipMode === 'scroll') handleNext();
                  else triggerMobileCarouselTurn('next');
                }}
                disabled={!hasNext}
                className="min-h-[40px] px-3 rounded-lg border border-current/15 inline-flex items-center gap-1 text-xs font-sans font-medium disabled:opacity-30"
              >
                {t.reader.nextPage}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="truncate">{currentChapter?.title}</span>
            </div>

            {!isNativePdf && prefs.flipMode !== 'scroll' && totalPages > 1 && (
              <input
                type="range"
                aria-label="Chapter page"
                min={0}
                max={totalPages - 1}
                step={stepSize}
                value={safePageIndex}
                onChange={(e) => {
                  const target = Number(e.target.value);
                  const aligned = isDoubleSpread ? target - (target % 2) : target;
                  setSkipNextAnim(false);
                  setTurnDir(aligned >= safePageIndex ? 'next' : 'prev');
                  setCurrentPage(aligned);
                  setTurnSeq((k) => k + 1);
                }}
                className="w-32 md:w-48 accent-neutral-700 dark:accent-neutral-300"
              />
            )}

            <div className="flex items-center gap-2 shrink-0">
              <span>
                {prefs.flipMode !== 'scroll' && !isNativePdf
                  ? isDoubleSpread && safePageIndex + 1 < totalPages
                    ? `${t.reader.pageOf} ${safePageIndex + 1}–${safePageIndex + 2}/${totalPages} · `
                    : `${t.reader.pageOf} ${safePageIndex + 1}/${totalPages} · `
                  : ''}
                {computedPct}%
              </span>
            </div>
          </>
        )}
      </footer>
    </div>
  );
}
