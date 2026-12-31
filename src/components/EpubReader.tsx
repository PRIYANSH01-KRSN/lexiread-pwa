import React, { useEffect, useRef, useState } from 'react';
import ePub, { type Book, type Rendition } from 'epubjs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LayoutMode, PenTool, ReaderTheme, SpreadMode } from '../types';
import type { TextSelectionPayload } from './PdfReader';
import { PenCanvasOverlay } from './PenCanvasOverlay';

interface EpubReaderProps {
  bookId: string;
  fileData: ArrayBuffer;
  initialCfi?: string;
  layoutMode: LayoutMode;
  spreadMode: SpreadMode;
  theme: ReaderTheme;
  readingFont?: string;
  zoom: number;
  penTool: PenTool;
  penColor: string;
  penSize: number;
  autoSPen: boolean;
  sPenReadBehavior?: 'fade' | 'off' | 'permanent';
  strokeRefreshSignal: number;
  onCfiChange: (cfi: string, progressPct: number) => void;
  onZoomChange: (newZoom: number) => void;
  onTextSelect: (payload: TextSelectionPayload) => void;
}

const THEME_STYLES: Record<ReaderTheme, { bg: string; color: string }> = {
  white: { bg: '#faf9f6', color: '#121211' },
  sepia: { bg: '#fbf7ee', color: '#1c1712' },
  gray: { bg: '#f1f2f3', color: '#171b22' },
  dark: { bg: '#000000', color: '#d8d3c8' },
};

const FONT_STACKS: Record<string, string> = {
  literata: "'Literata', Georgia, serif",
  crimson: "'Crimson Pro', Georgia, serif",
  sans: "'Plus Jakarta Sans', system-ui, sans-serif",
  atkinson: "'Atkinson Hyperlegible', system-ui, sans-serif",
};

export const EpubReader: React.FC<EpubReaderProps> = ({
  bookId,
  fileData,
  initialCfi,
  layoutMode,
  spreadMode,
  theme,
  readingFont = 'literata',
  zoom,
  penTool,
  penColor,
  penSize,
  autoSPen,
  sPenReadBehavior = 'fade',
  strokeRefreshSignal,
  onCfiChange,
  onZoomChange,
  onTextSelect,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const [dims, setDims] = useState({ width: 800, height: 600 });
  const [currentCfi, setCurrentCfi] = useState(initialCfi || '');
  const [error, setError] = useState<string | null>(null);

  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(zoom);

  // Measure host size for PenCanvasOverlay
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDims({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Initialize EPUB book & rendition when fileData or layoutMode or spreadMode changes
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.innerHTML = '';
    setError(null);

    let destroyed = false;

    try {
      const copy = fileData.slice(0);
      const book = ePub(copy);
      bookRef.current = book;

      const rendition = book.renderTo(viewer, {
        width: '100%',
        height: '100%',
        flow: layoutMode === 'scroll' ? 'scrolled-doc' : 'paginated',
        spread: spreadMode === 'double' ? 'auto' : 'none',
        allowScriptedContent: false,
      });
      renditionRef.current = rendition;

      const t = THEME_STYLES[theme];
      const fontStack = FONT_STACKS[readingFont] || FONT_STACKS.literata;
      rendition.themes.default({
        body: {
          background: `${t.bg} !important`,
          color: `${t.color} !important`,
          'font-family': `${fontStack} !important`,
          'line-height': '1.72 !important',
          padding: '24px 28px !important',
        },
        'p, div, span, li': {
          color: `${t.color} !important`,
          'font-family': `${fontStack} !important`,
        },
        a: {
          color: '#d98a4e !important',
        },
      });
      rendition.themes.fontSize(`${Math.round(zoom * 100)}%`);

      rendition.display(currentCfi || undefined);

      void book.ready.then(() => {
        if (!destroyed) {
          void book.locations.generate(1200);
        }
      });

      rendition.on('relocated', (location: { start?: { cfi?: string; percentage?: number } }) => {
        const cfi = location?.start?.cfi;
        if (cfi) {
          setCurrentCfi(cfi);
          const pct = Math.round((location?.start?.percentage || 0) * 100);
          onCfiChange(cfi, pct);
        }
      });

      rendition.on('selected', (cfiRange: string, contents: { window: Window }) => {
        const sel = contents.window.getSelection();
        const text = sel?.toString().trim() || '';
        if (!text || text.length > 1500) return;

        let x = window.innerWidth / 2;
        let y = window.innerHeight / 3;

        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          const iframe = viewer.querySelector('iframe');
          const iframeRect = iframe?.getBoundingClientRect();
          if (iframeRect) {
            x = iframeRect.left + rect.left + rect.width / 2;
            y = iframeRect.top + rect.top;
          }
          const contextSentence = (range.commonAncestorContainer.textContent || '').trim();
          onTextSelect({
            text,
            contextSentence: contextSentence.length > 300 ? text : contextSentence,
            pageLabel: `EPUB (${cfiRange.slice(0, 18)}...)`,
            x,
            y,
          });
        }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open EPUB');
    }

    return () => {
      destroyed = true;
      renditionRef.current?.destroy();
      bookRef.current?.destroy();
      renditionRef.current = null;
      bookRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileData, layoutMode, spreadMode]);

  // Update theme and font dynamically across ALL devices/iframes without reloading book
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;
    const t = THEME_STYLES[theme];
    const fontStack = FONT_STACKS[readingFont] || FONT_STACKS.literata;
    const darkGlow = theme === 'dark' ? '0 0 10px rgba(232, 222, 200, 0.14)' : 'none';
    rendition.themes.default({
      body: {
        background: `${t.bg} !important`,
        color: `${t.color} !important`,
        'font-family': `${fontStack} !important`,
        'line-height': '1.72 !important',
        padding: '24px 28px !important',
        'text-shadow': `${darkGlow} !important`,
      },
      'p, div, span, li': {
        color: `${t.color} !important`,
        'font-family': `${fontStack} !important`,
      },
    });
    // Directly apply to existing iframe documents for Android/Samsung Tab/iOS reliability
    const iframes = viewerRef.current?.querySelectorAll('iframe') || [];
    iframes.forEach((iframe) => {
      try {
        const doc = iframe.contentDocument;
        if (doc?.documentElement) {
          doc.documentElement.style.backgroundColor = t.bg;
        }
        if (doc?.body) {
          doc.body.style.backgroundColor = t.bg;
          doc.body.style.color = t.color;
          doc.body.style.fontFamily = fontStack;
          doc.body.style.lineHeight = '1.72';
          doc.body.style.textShadow = darkGlow;
        }
      } catch {
        // Ignore cross-origin frame access
      }
    });
  }, [theme, readingFont]);

  // Update font size / zoom dynamically
  useEffect(() => {
    renditionRef.current?.themes.fontSize(`${Math.round(zoom * 100)}%`);
  }, [zoom]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        void renditionRef.current?.next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        void renditionRef.current?.prev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / pinchStartDistRef.current;
      onZoomChange(Math.min(2.5, Math.max(0.7, Number((pinchStartZoomRef.current * ratio).toFixed(2)))));
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="max-w-md rounded-xl border border-red-300 bg-red-50 p-6 text-red-800">
          <p className="font-semibold">Could not open EPUB</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative h-full w-full overflow-hidden"
    >
      <div
        ref={viewerRef}
        className="mx-auto h-full w-full max-w-5xl"
        style={{ backgroundColor: THEME_STYLES[theme].bg }}
      />

      <PenCanvasOverlay
        bookId={bookId}
        pageKey={`epub-${currentCfi.slice(0, 24) || 'start'}`}
        activeTool={penTool}
        penColor={penColor}
        penSize={penSize}
        autoSPen={autoSPen}
        sPenReadBehavior={sPenReadBehavior}
        width={dims.width}
        height={dims.height}
        refreshSignal={strokeRefreshSignal}
      />

      {layoutMode === 'flip' && (
        <>
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => void renditionRef.current?.prev()}
            className="fixed left-3 top-1/2 z-30 -translate-y-1/2 rounded-full bg-black/30 p-2.5 text-white backdrop-blur-md transition hover:bg-black/55"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next page"
            onClick={() => void renditionRef.current?.next()}
            className="fixed right-3 top-1/2 z-30 -translate-y-1/2 rounded-full bg-black/30 p-2.5 text-white backdrop-blur-md transition hover:bg-black/55"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
    </div>
  );
};
