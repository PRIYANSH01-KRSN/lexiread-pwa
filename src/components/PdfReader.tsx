import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Gauge, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { LayoutMode, PenTool, SpreadMode } from '../types';
import { PenCanvasOverlay } from './PenCanvasOverlay';

type PacerMode = 'phrase' | 'line' | 'word';

const SHORT_WORDS = new Set([
  'a', 'an', 'the', 'of', 'in', 'on', 'to', 'is', 'it', 'at', 'as', 'by', 'or', 'and', 'for', 'be', 'if', 'so', 'we', 'he', 'to',
]);

function getChunkTimingFactor(chunkText: string, wordCount: number): number {
  const words = chunkText.trim().split(/\s+/);
  let total = 0;
  for (const w of words) {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    if (SHORT_WORDS.has(clean)) total += 0.72;
    else if (clean.length >= 9) total += 1.32;
    else if (clean.length >= 6) total += 1.12;
    else total += 0.95;
  }
  const avg = Math.max(0.7, total / Math.max(1, words.length));
  const last = words[words.length - 1] || '';
  const punctBonus = /[.!?]["”']?$/.test(last)
    ? 1.75
    : /[,;:]["”']?$/.test(last)
      ? 1.35
      : 1;
  return wordCount * avg * punctBonus;
}

function buildPacerChunks(words: WordRect[], mode: PacerMode): (WordRect & { count: number })[] {
  if (words.length === 0) return [];
  if (mode === 'word') {
    return words.map((w) => ({ ...w, count: 1 }));
  }

  const chunks: (WordRect & { count: number })[] = [];
  let i = 0;
  while (i < words.length) {
    const first = words[i];
    let minL = first.left;
    let minT = first.top;
    let maxR = first.left + first.width;
    let maxB = first.top + first.height;
    const textParts: string[] = [first.text];
    let count = 1;

    const maxGroup = mode === 'line' ? 40 : 3;
    while (i + count < words.length && count < maxGroup) {
      const prev = words[i + count - 1];
      const next = words[i + count];
      const sameLine = Math.abs(next.top - first.top) < Math.max(10, first.height * 0.65);
      if (!sameLine) break;
      if (mode === 'phrase' && /[.!?,;:]["”']?$/.test(prev.text)) break;
      minL = Math.min(minL, next.left);
      minT = Math.min(minT, next.top);
      maxR = Math.max(maxR, next.left + next.width);
      maxB = Math.max(maxB, next.top + next.height);
      textParts.push(next.text);
      count += 1;
    }

    chunks.push({
      left: minL,
      top: minT,
      width: Math.max(4, maxR - minL),
      height: Math.max(8, maxB - minT),
      text: textParts.join(' '),
      count,
    });
    i += count;
  }
  return chunks;
}

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface TextSelectionPayload {
  text: string;
  contextSentence: string;
  pageLabel: string;
  x: number;
  y: number;
}

interface WordRect {
  left: number;
  top: number;
  width: number;
  height: number;
  text: string;
}

interface PdfReaderProps {
  bookId: string;
  fileData: ArrayBuffer;
  currentPage: number;
  layoutMode: LayoutMode;
  spreadMode: SpreadMode;
  zoom: number;
  penTool: PenTool;
  penColor: string;
  penSize: number;
  autoSPen: boolean;
  sPenReadBehavior?: 'fade' | 'off' | 'permanent';
  strokeRefreshSignal: number;
  pacerActive: boolean;
  pacerPaused?: boolean;
  pacerWpm: number;
  onTogglePacer: () => void;
  onOpenSpeedTrainer: () => void;
  onTotalPages: (total: number) => void;
  onPageChange: (page: number) => void;
  onZoomChange: (newZoom: number) => void;
  onTextSelect: (payload: TextSelectionPayload) => void;
}

interface PdfPageViewProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  bookId: string;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
  penTool: PenTool;
  penColor: string;
  penSize: number;
  autoSPen: boolean;
  sPenReadBehavior?: 'fade' | 'off' | 'permanent';
  strokeRefreshSignal: number;
  activeWordRect?: WordRect | null;
  onVisible?: (pageNumber: number) => void;
}

const PdfPageView: React.FC<PdfPageViewProps> = ({
  pdfDoc,
  bookId,
  pageNumber,
  zoom,
  containerWidth,
  penTool,
  penColor,
  penSize,
  autoSPen,
  sPenReadBehavior = 'fade',
  strokeRefreshSignal,
  activeWordRect,
  onVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 2);
  const [dims, setDims] = useState({ width: 600, height: 800 });
  const [penActive, setPenActive] = useState(false);
  const onVisibleRef = useRef(onVisible);
  onVisibleRef.current = onVisible;

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
          if (entry.isIntersecting && entry.intersectionRatio > 0.35) {
            onVisibleRef.current?.(pageNumber);
          }
        }
      },
      { rootMargin: '350px 0px', threshold: [0.05, 0.38] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber]);

  useEffect(() => {
    if (!isNearViewport) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        // Expansive Kindle / Samsung Notes-like full-width page fit
        const horizontalPadding = containerWidth < 640 ? 8 : 24;
        const targetBaseWidth = Math.min(Math.max(containerWidth - horizontalPadding, 280), 1040);
        const fitScale = targetBaseWidth / baseViewport.width;
        const effectiveScale = fitScale * zoom;
        const viewport = page.getViewport({ scale: effectiveScale });

        setDims({ width: viewport.width, height: viewport.height });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
        if (cancelled) return;

        // Render selectable text layer
        const textLayerEl = textLayerRef.current;
        if (textLayerEl) {
          textLayerEl.innerHTML = '';
          textLayerEl.style.width = `${viewport.width}px`;
          textLayerEl.style.height = `${viewport.height}px`;
          textLayerEl.style.setProperty('--scale-factor', `${viewport.scale}`);
          textLayerEl.style.setProperty('--total-scale-factor', `${viewport.scale}`);

          const textContent = await page.getTextContent();
          if (cancelled) return;

          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerEl,
            viewport,
          });
          await textLayer.render();
        }
      } catch (err) {
        // Ignore cancellation errors
        if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'RenderingCancelledException') {
          return;
        }
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, zoom, containerWidth, isNearViewport]);

  return (
    <div
      ref={wrapperRef}
      data-page={pageNumber}
      onPointerMoveCapture={(e) => {
        if (autoSPen) setPenActive(e.pointerType === 'pen');
      }}
      onPointerDownCapture={(e) => {
        if (autoSPen) setPenActive(e.pointerType === 'pen');
      }}
      style={{ width: `${dims.width}px`, height: `${dims.height}px` }}
      className="pdf-page-container mx-auto my-3 rounded-sm overflow-hidden select-text"
    >
      <canvas ref={canvasRef} className="pdf-page-canvas block" />
      <div
        ref={textLayerRef}
        className="textLayer"
        onContextMenu={(e) => e.preventDefault()}
        style={{ pointerEvents: penTool === 'none' ? 'auto' : 'none' }}
      />
      <PenCanvasOverlay
        bookId={bookId}
        pageKey={`page-${pageNumber}`}
        activeTool={penTool}
        penColor={penColor}
        penSize={penSize}
        autoSPen={autoSPen}
        sPenReadBehavior={sPenReadBehavior}
        forcePointerAuto={autoSPen && sPenReadBehavior !== 'off' && penActive}
        width={dims.width}
        height={dims.height}
        refreshSignal={strokeRefreshSignal}
      />
      {activeWordRect && (
        <>
          {/* Soft horizontal line guide so peripheral vision stays anchored */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 z-19"
            style={{
              top: `${activeWordRect.top - 2}px`,
              height: `${activeWordRect.height + 4}px`,
              backgroundColor: 'rgba(217, 138, 78, 0.08)',
              transition: 'top 140ms ease-out',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-20 rounded-[3px]"
            style={{
              transform: `translate3d(${activeWordRect.left - 3}px, ${activeWordRect.top - 2}px, 0)`,
              width: `${activeWordRect.width + 6}px`,
              height: `${activeWordRect.height + 4}px`,
              backgroundColor: 'rgba(245, 158, 11, 0.28)',
              borderBottom: '2.5px solid var(--reader-accent)',
              boxShadow: '0 0 12px rgba(245, 158, 11, 0.18)',
              willChange: 'transform, width, height',
              transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1), width 130ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </>
      )}
      <div className="pointer-events-none absolute bottom-2 right-3 z-20 rounded bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
        {pageNumber}
      </div>
    </div>
  );
};

export const PdfReader: React.FC<PdfReaderProps> = ({
  bookId,
  fileData,
  currentPage,
  layoutMode,
  spreadMode,
  zoom,
  penTool,
  penColor,
  penSize,
  autoSPen,
  sPenReadBehavior = 'fade',
  strokeRefreshSignal,
  pacerActive,
  pacerPaused = false,
  pacerWpm,
  onTogglePacer,
  onOpenSpeedTrainer,
  onTotalPages,
  onPageChange,
  onZoomChange,
  onTextSelect,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zoomContentRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(800);
  const [error, setError] = useState<string | null>(null);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<0 | 1 | 2 | 3>(0);
  const [wordRects, setWordRects] = useState<(WordRect & { count: number })[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [pacerMode, setPacerMode] = useState<PacerMode>(
    () => (localStorage.getItem('readdeck_pacer_mode') as PacerMode) || 'phrase'
  );
  const [pacerSpeak, setPacerSpeak] = useState<boolean>(false);

  useEffect(() => {
    localStorage.setItem('readdeck_pacer_mode', pacerMode);
  }, [pacerMode]);

  // Cancel speech synthesis whenever pointer stops or pauses
  useEffect(() => {
    if ((!pacerActive || pacerPaused || !pacerSpeak) && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [pacerActive, pacerPaused, pacerSpeak]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Live GPU preview scale, swipe, and trackpad cooldown state
  const [liveZoomScale, setLiveZoomScale] = useState<number>(1);
  const pendingZoomRef = useRef<number>(zoom);
  const zoomCommitTimerRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const wheelFlipCooldownRef = useRef<number>(0);
  const prevPageRef = useRef<number>(currentPage);
  const flipDirRef = useRef<'next' | 'prev'>('next');

  useEffect(() => {
    pendingZoomRef.current = zoom;
    setLiveZoomScale(1);
  }, [zoom]);

  const scheduleZoomCommit = useCallback(
    (targetZoom: number) => {
      const clamped = Math.min(3, Math.max(0.5, Number(targetZoom.toFixed(2))));
      pendingZoomRef.current = clamped;
      // Show silky 60fps GPU scale immediately while pinching/scrolling
      setLiveZoomScale(clamped / Math.max(0.1, zoom));
      window.clearTimeout(zoomCommitTimerRef.current);
      // Commit crisp PDF.js canvas re-render ONCE after gesture settles
      zoomCommitTimerRef.current = window.setTimeout(() => {
        onZoomChange(pendingZoomRef.current);
      }, 170);
    },
    [zoom, onZoomChange]
  );

  useEffect(() => {
    return () => window.clearTimeout(zoomCommitTimerRef.current);
  }, []);

  if (currentPage !== prevPageRef.current) {
    flipDirRef.current = currentPage > prevPageRef.current ? 'next' : 'prev';
    prevPageRef.current = currentPage;
  }

  const onTotalPagesRef = useRef(onTotalPages);
  onTotalPagesRef.current = onTotalPages;

  useEffect(() => {
    let cancelled = false;
    setError(null);

    const load = async () => {
      try {
        // Clone buffer so PDF.js worker transfer doesn't detach caller's copy
        const copy = fileData.slice(0);
        const doc = await pdfjsLib.getDocument({ data: copy }).promise;
        if (cancelled) {
          void doc.cleanup();
          return;
        }
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        onTotalPagesRef.current(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to open PDF');
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [fileData]);

  // Measure container width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scroll to currentPage when switching into scroll mode or jumping via slider
  const lastProgrammaticPageRef = useRef<number>(currentPage);
  useEffect(() => {
    if (layoutMode !== 'scroll' || !containerRef.current) return;
    if (Math.abs(lastProgrammaticPageRef.current - currentPage) > 1) {
      const target = containerRef.current.querySelector(`[data-page="${currentPage}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    lastProgrammaticPageRef.current = currentPage;
  }, [currentPage, layoutMode]);

  // Auto-focus scroll container on load so laptop wheel/keyboard work immediately without clicking
  useEffect(() => {
    if (pdfDoc && containerRef.current) {
      containerRef.current.focus({ preventScroll: true });
    }
  }, [pdfDoc]);

  // Word-by-word Reading Pacer: extract word bounding boxes on currentPage
  useEffect(() => {
    if (!pacerActive || !containerRef.current) {
      setWordRects([]);
      setWordIndex(0);
      return;
    }

    const extractWords = () => {
      const pageEl = containerRef.current?.querySelector(
        `[data-page="${currentPage}"]`
      ) as HTMLElement | null;
      const textLayer = pageEl?.querySelector('.textLayer') as HTMLElement | null;
      if (!pageEl || !textLayer) return false;

      const spans = Array.from(textLayer.querySelectorAll('span'));
      if (spans.length === 0) return false;

      const pageRect = pageEl.getBoundingClientRect();
      const collected: WordRect[] = [];
      const range = document.createRange();

      for (const span of spans) {
        const textNode = span.firstChild;
        if (!textNode || textNode.nodeType !== Node.TEXT_NODE) continue;
        const text = textNode.textContent || '';
        const regex = /\S+/g;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          range.setStart(textNode, match.index);
          range.setEnd(textNode, match.index + match[0].length);
          const rects = range.getClientRects();
          if (rects.length > 0) {
            const r = rects[0];
            if (r.width > 0 && r.height > 0) {
              collected.push({
                left: r.left - pageRect.left,
                top: r.top - pageRect.top,
                width: r.width,
                height: r.height,
                text: match[0],
              });
            }
          }
        }
      }

      if (collected.length > 0) {
        setWordRects(buildPacerChunks(collected, pacerMode));
        setWordIndex(0);
        return true;
      }
      return false;
    };

    if (extractWords()) return;

    // Wait briefly if textLayer is still rendering
    const timer = window.setInterval(() => {
      if (extractWords()) {
        window.clearInterval(timer);
      }
    }, 150);

    return () => window.clearInterval(timer);
  }, [pacerActive, currentPage, zoom, layoutMode, spreadMode, pacerMode]);

  // Advance Reading Pacer with 2D auto-scroll/pan, auto-pause on lookup, and optional Read-Aloud TTS sync!
  useEffect(() => {
    if (!pacerActive || pacerPaused || wordRects.length === 0) return;

    const currentChunk = wordRects[wordIndex];
    if (!currentChunk) return;

    const container = containerRef.current;
    if (container) {
      const pageEl = container.querySelector(
        `[data-page="${currentPage}"]`
      ) as HTMLElement | null;
      if (pageEl) {
        const containerRect = container.getBoundingClientRect();
        const pageRect = pageEl.getBoundingClientRect();
        const wordLeftVp = pageRect.left + currentChunk.left;
        const wordRightVp = wordLeftVp + currentChunk.width;
        const wordTopVp = pageRect.top + currentChunk.top;
        const wordBottomVp = wordTopVp + currentChunk.height;

        const scrollDelta: ScrollToOptions = { behavior: 'smooth' };
        let shouldScroll = false;

        // Vertical auto-follow (Scroll & zoomed Flip!)
        const vMarginBottom = 115;
        const vMarginTop = 58;
        if (wordBottomVp > containerRect.bottom - vMarginBottom || wordTopVp < containerRect.top + vMarginTop) {
          const offsetFromTop = wordTopVp - containerRect.top;
          scrollDelta.top = Math.max(0, container.scrollTop + offsetFromTop - container.clientHeight * 0.36);
          shouldScroll = true;
        }

        // Horizontal auto-follow when zoomed in!
        const hMargin = 32;
        if (container.scrollWidth > container.clientWidth + 4) {
          if (wordRightVp > containerRect.right - hMargin || wordLeftVp < containerRect.left + hMargin) {
            const offsetFromLeft = wordLeftVp - containerRect.left;
            scrollDelta.left = Math.max(0, container.scrollLeft + offsetFromLeft - container.clientWidth * 0.16);
            shouldScroll = true;
          }
        }

        if (shouldScroll) {
          container.scrollTo(scrollDelta);
        }
      }
    }

    const advance = () => {
      if (wordIndex + 1 < wordRects.length) {
        setWordIndex((i) => i + 1);
      } else if (currentPage < totalPages) {
        onPageChange(currentPage + 1);
        containerRef.current?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      } else {
        onTogglePacer();
      }
    };

    // Read-Aloud TTS synced mode
    if (pacerSpeak && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      let cancelled = false;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(currentChunk.text);
      utter.lang = 'en-US';
      utter.rate = Math.min(1.65, Math.max(0.7, pacerWpm / 190));
      utter.onend = () => {
        if (!cancelled) advance();
      };
      utter.onerror = () => {
        if (!cancelled) advance();
      };
      window.speechSynthesis.speak(utter);
      return () => {
        cancelled = true;
        window.speechSynthesis.cancel();
      };
    }

    const baseMs = 60000 / Math.max(60, pacerWpm);
    const delayMs = baseMs * getChunkTimingFactor(currentChunk.text, currentChunk.count);

    const timeout = window.setTimeout(advance, delayMs);

    return () => window.clearTimeout(timeout);
  }, [pacerActive, pacerPaused, pacerSpeak, wordRects, wordIndex, pacerWpm, currentPage, totalPages, onPageChange, onTogglePacer]);

  // Hands-free silky Auto-Scroll (great for laptop reading without touching mouse/keys)
  useEffect(() => {
    if (layoutMode !== 'scroll' || autoScrollSpeed === 0) return;
    let rafId = 0;
    const pixelsPerFrame = autoScrollSpeed === 1 ? 0.55 : autoScrollSpeed === 2 ? 1.15 : 2.1;

    const tick = () => {
      const el = containerRef.current;
      if (el) {
        el.scrollTop += pixelsPerFrame;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [layoutMode, autoScrollSpeed]);

  // Global keyboard navigation (works even if user never clicked inside the PDF)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const el = containerRef.current;
      const step = spreadMode === 'double' && containerWidth >= 1000 ? 2 : 1;

      if (e.key === 'p' || e.key === 'P') {
        if (layoutMode === 'scroll') {
          e.preventDefault();
          setAutoScrollSpeed((s) => (s === 0 ? 1 : 0));
        }
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        onZoomChange(Math.min(3, Number((zoom + 0.15).toFixed(2))));
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        onZoomChange(Math.max(0.5, Number((zoom - 0.15).toFixed(2))));
        return;
      }

      if (layoutMode === 'scroll' && el) {
        if (e.key === ' ' || e.key === 'PageDown') {
          e.preventDefault();
          el.scrollBy({
            top: e.shiftKey ? -el.clientHeight * 0.78 : el.clientHeight * 0.78,
            behavior: 'smooth',
          });
        } else if (e.key === 'PageUp') {
          e.preventDefault();
          el.scrollBy({ top: -el.clientHeight * 0.78, behavior: 'smooth' });
        } else if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
          e.preventDefault();
          el.scrollBy({ top: 150, behavior: 'smooth' });
        } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
          e.preventDefault();
          el.scrollBy({ top: -150, behavior: 'smooth' });
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          onPageChange(Math.min(totalPages, currentPage + 1));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onPageChange(Math.max(1, currentPage - 1));
        }
      } else if (layoutMode === 'flip') {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
          e.preventDefault();
          onPageChange(Math.min(totalPages, currentPage + step));
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          onPageChange(Math.max(1, currentPage - step));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [layoutMode, spreadMode, containerWidth, currentPage, totalPages, zoom, onPageChange, onZoomChange]);

  // Text selection listener with true neighboring-span sentence/paragraph extraction
  const emitSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const rawText = sel.toString().replace(/-\s*\n\s*/g, '').replace(/\s+/g, ' ').trim();
    if (!rawText || rawText.length > 1800) return;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    // Extract true surrounding sentence/paragraph across neighboring PDF.js textLayer spans
    let contextSentence = rawText;
    const startEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;
    const textLayer = startEl?.closest('.textLayer');
    const anchorSpan = startEl?.closest('span');

    if (textLayer && anchorSpan) {
      const spans = Array.from(textLayer.querySelectorAll('span'));
      const idx = spans.indexOf(anchorSpan);
      if (idx !== -1) {
        const slice = spans
          .slice(Math.max(0, idx - 14), Math.min(spans.length, idx + 15))
          .map((s) => (s.textContent || '').trim())
          .filter(Boolean)
          .join(' ')
          .replace(/-\s+/g, '')
          .replace(/\s+/g, ' ');

        // Trim cleanly around the selected text to nearest sentence boundaries if possible
        const hitIdx = slice.toLowerCase().indexOf(rawText.toLowerCase().slice(0, 24));
        if (hitIdx !== -1) {
          const before = slice.slice(0, hitIdx);
          const after = slice.slice(hitIdx + rawText.length);
          const lastBreak = Math.max(before.lastIndexOf('. '), before.lastIndexOf('? '), before.lastIndexOf('! '));
          const sentStart = lastBreak !== -1 ? lastBreak + 2 : Math.max(0, before.length - 110);
          const nextDot = after.search(/[.!?](\s|$)/);
          const sentEnd = nextDot !== -1 ? hitIdx + rawText.length + nextDot + 1 : Math.min(slice.length, hitIdx + rawText.length + 120);
          const extracted = slice.slice(sentStart, sentEnd).trim();
          if (extracted.length >= rawText.length) {
            contextSentence = extracted;
          }
        } else if (slice.length > rawText.length) {
          contextSentence = slice.slice(0, 260);
        }
      }
    }

    onTextSelect({
      text: rawText,
      contextSentence,
      pageLabel: `Page ${currentPage}`,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  }, [currentPage, onTextSelect]);

  // Click / Tap anywhere on active page while Pacer is ON to jump the pointer straight there
  const handlePacerJumpClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!pacerActive || penTool !== 'none' || wordRects.length === 0) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

      const pageEl = (e.target as HTMLElement)?.closest(
        `[data-page="${currentPage}"]`
      ) as HTMLElement | null;
      if (!pageEl) return;

      const rect = pageEl.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < wordRects.length; i++) {
        const w = wordRects[i];
        const cx = w.left + w.width / 2;
        const cy = w.top + w.height / 2;
        // Strongly prioritize matching the same line vertically
        const dy = Math.abs(cy - clickY) * 3;
        const dx = Math.abs(cx - clickX);
        const dist = dy + dx;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      setWordIndex(bestIdx);
    },
    [pacerActive, penTool, wordRects, currentPage]
  );

  // Listen to selectionchange so Android/Samsung Tab long-press & handle drags show our bar IMMEDIATELY
  useEffect(() => {
    let timer = 0;
    const handleSelectionChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) return;
        const container = containerRef.current;
        if (container && sel.anchorNode && container.contains(sel.anchorNode)) {
          emitSelection();
        }
      }, 180);
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [emitSelection]);

  // Ctrl/Pinch + Wheel zoom (60fps GPU preview + single crisp re-render) AND Two-finger horizontal swipe
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const step = -e.deltaY * 0.0022;
      scheduleZoomCommit(pendingZoomRef.current * (1 + step));
      return;
    }

    if (layoutMode === 'flip' && Math.abs(e.deltaX) > 35 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.3) {
      // If zoomed in, let horizontal trackpad pan the page unless already at edge!
      const el = containerRef.current;
      const isZoomed = zoom > 1.05;
      if (isZoomed && el) {
        const atRightEdge = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
        const atLeftEdge = el.scrollLeft <= 4;
        if (e.deltaX > 0 && !atRightEdge) return;
        if (e.deltaX < 0 && !atLeftEdge) return;
      }

      const now = Date.now();
      if (now - wheelFlipCooldownRef.current < 420) return;
      wheelFlipCooldownRef.current = now;
      const step = spreadMode === 'double' && containerWidth >= 1000 ? 2 : 1;
      if (e.deltaX > 0) {
        onPageChange(Math.min(totalPages, currentPage + step));
      } else {
        onPageChange(Math.max(1, currentPage - step));
      }
    }
  };

  // Native NON-PASSIVE two-finger pinch-to-zoom (bypasses React passive listener limitation so Chrome/Samsung never fights our zoom!)
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let startDist: number | null = null;
    let startZoom = 1;
    let originX = '50%';
    let originY = '0px';
    let rafId = 0;
    let latestScale = 1;

    const applyTransform = () => {
      rafId = 0;
      const content = zoomContentRef.current;
      if (!content) return;
      if (latestScale !== 1) {
        content.style.transformOrigin = `${originX} ${originY}`;
        content.style.transform = `scale(${latestScale})`;
        content.style.willChange = 'transform';
      } else {
        content.style.transform = '';
        content.style.willChange = '';
      }
    };

    const onNativeTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        startDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        startZoom = zoomRef.current;

        const content = zoomContentRef.current;
        if (content) {
          const rect = content.getBoundingClientRect();
          const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
          const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
          originX = `${Math.max(0, midX)}px`;
          originY = `${Math.max(0, midY)}px`;
        }
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && startDist) {
        e.preventDefault();
        e.stopPropagation();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const ratio = dist / startDist;
        const targetZoom = Math.min(3.5, Math.max(0.5, startZoom * ratio));
        pendingZoomRef.current = Number(targetZoom.toFixed(2));
        latestScale = targetZoom / Math.max(0.1, zoomRef.current);
        if (!rafId) {
          rafId = requestAnimationFrame(applyTransform);
        }
      }
    };

    const onNativeTouchEnd = (e: TouchEvent) => {
      if (startDist && e.touches.length < 2) {
        startDist = null;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        const finalZoom = pendingZoomRef.current;
        const content = zoomContentRef.current;
        if (content) {
          content.style.transform = '';
          content.style.willChange = '';
        }
        if (Math.abs(finalZoom - zoomRef.current) > 0.01) {
          onZoomChangeRef.current(finalZoom);
        }
      }
    };

    el.addEventListener('touchstart', onNativeTouchStart, { passive: false });
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    el.addEventListener('touchend', onNativeTouchEnd);
    el.addEventListener('touchcancel', onNativeTouchEnd);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener('touchstart', onNativeTouchStart);
      el.removeEventListener('touchmove', onNativeTouchMove);
      el.removeEventListener('touchend', onNativeTouchEnd);
      el.removeEventListener('touchcancel', onNativeTouchEnd);
    };
  }, [pdfDoc]);

  // Single-finger horizontal swipe in flip mode
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1 && layoutMode === 'flip' && penTool === 'none') {
      swipeStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeStartRef.current && e.changedTouches.length === 1 && layoutMode === 'flip' && penTool === 'none') {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;

      // Only flip if horizontal swipe, no text selected, and NOT panning a zoomed-in page
      const sel = window.getSelection();
      const el = containerRef.current;
      const isZoomed = zoom > 1.05;
      if ((!sel || sel.isCollapsed) && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (isZoomed && el) {
          const atRightEdge = el.scrollLeft + el.clientWidth >= el.scrollWidth - 6;
          const atLeftEdge = el.scrollLeft <= 6;
          if (dx < 0 && !atRightEdge) return;
          if (dx > 0 && !atLeftEdge) return;
        }
        const step = spreadMode === 'double' && containerWidth >= 1000 ? 2 : 1;
        if (dx < 0) onPageChange(Math.min(totalPages, currentPage + step));
        else onPageChange(Math.max(1, currentPage - step));
      }
    }
    setTimeout(emitSelection, 60);
  };

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="max-w-md rounded-xl border border-red-300 bg-red-50 p-6 text-red-800">
          <p className="font-semibold">Could not open PDF</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!pdfDoc) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-pulse text-sm opacity-70">Loading PDF pages...</div>
      </div>
    );
  }

  const isDoubleSpread =
    layoutMode === 'flip' && spreadMode === 'double' && containerWidth >= 1000;
  const pageWidthBudget = isDoubleSpread ? containerWidth / 2 : containerWidth;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onWheel={handleWheel}
      onClick={handlePacerJumpClick}
      onMouseUp={() => setTimeout(emitSelection, 20)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative h-full w-full overflow-auto px-0 sm:px-2 py-1 sm:py-4 outline-none"
      style={{
        touchAction: penTool === 'none' ? 'pan-x pan-y' : 'pan-y',
        overscrollBehavior: 'contain',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {layoutMode === 'scroll' ? (
        <>
          <div
            ref={zoomContentRef}
            className="flex flex-col items-center pb-20"
            style={{
              transform: liveZoomScale !== 1 ? `scale(${liveZoomScale})` : undefined,
              transformOrigin: 'top center',
              willChange: liveZoomScale !== 1 ? 'transform' : undefined,
            }}
          >
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <PdfPageView
                key={pageNum}
                pdfDoc={pdfDoc}
                bookId={bookId}
                pageNumber={pageNum}
                zoom={zoom}
                containerWidth={containerWidth}
                penTool={penTool}
                penColor={penColor}
                penSize={penSize}
                autoSPen={autoSPen}
                sPenReadBehavior={sPenReadBehavior}
                strokeRefreshSignal={strokeRefreshSignal}
                activeWordRect={
                  pacerActive && pageNum === currentPage
                    ? wordRects[wordIndex] || null
                    : null
                }
                onVisible={(p) => {
                  lastProgrammaticPageRef.current = p;
                  onPageChange(p);
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="relative flex min-h-full items-center justify-center pb-16">
          {/* Left flip button */}
          <button
            type="button"
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() =>
              onPageChange(Math.max(1, currentPage - (isDoubleSpread ? 2 : 1)))
            }
            className="fixed left-3 top-1/2 z-30 -translate-y-1/2 rounded-full bg-black/35 p-2.5 text-white backdrop-blur-md transition hover:bg-black/60 disabled:opacity-20"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            ref={zoomContentRef}
            key={`flip-${currentPage}`}
            className={`flex items-start justify-center gap-4 ${
              flipDirRef.current === 'next' ? 'page-flip-next' : 'page-flip-prev'
            } ${isDoubleSpread ? 'flex-row' : ''}`}
            style={{
              transform: liveZoomScale !== 1 ? `scale(${liveZoomScale})` : undefined,
              transformOrigin: 'center top',
              willChange: liveZoomScale !== 1 ? 'transform' : undefined,
            }}
          >
            <PdfPageView
              pdfDoc={pdfDoc}
              bookId={bookId}
              pageNumber={currentPage}
              zoom={zoom}
              containerWidth={pageWidthBudget}
              penTool={penTool}
              penColor={penColor}
              penSize={penSize}
              autoSPen={autoSPen}
              sPenReadBehavior={sPenReadBehavior}
              strokeRefreshSignal={strokeRefreshSignal}
              activeWordRect={pacerActive ? wordRects[wordIndex] || null : null}
            />
            {isDoubleSpread && currentPage + 1 <= totalPages && (
              <PdfPageView
                pdfDoc={pdfDoc}
                bookId={bookId}
                pageNumber={currentPage + 1}
                zoom={zoom}
                containerWidth={pageWidthBudget}
                penTool={penTool}
                penColor={penColor}
                penSize={penSize}
                autoSPen={autoSPen}
                sPenReadBehavior={sPenReadBehavior}
                strokeRefreshSignal={strokeRefreshSignal}
              />
            )}
          </div>

          {/* Right flip button */}
          <button
            type="button"
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() =>
              onPageChange(Math.min(totalPages, currentPage + (isDoubleSpread ? 2 : 1)))
            }
            className="fixed right-3 top-1/2 z-30 -translate-y-1/2 rounded-full bg-black/35 p-2.5 text-white backdrop-blur-md transition hover:bg-black/60 disabled:opacity-20"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Floating Reading Pointer, Speed & Quick-Scroll Pill (visible in BOTH Scroll & Flip on ALL devices) */}
      <div
        className="fixed bottom-4 right-3 z-30 flex items-center gap-0.5 rounded-xl border p-1 shadow-xl backdrop-blur-md sm:bottom-5 sm:right-5 sm:gap-1"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        {layoutMode === 'scroll' && (
          <>
            <button
              type="button"
              onClick={() =>
                containerRef.current?.scrollBy({
                  top: -containerRef.current.clientHeight * 0.65,
                  behavior: 'smooth',
                })
              }
              title="Scroll Up (Shift+Space)"
              className="btn-icon h-8 w-8"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                containerRef.current?.scrollBy({
                  top: containerRef.current.clientHeight * 0.65,
                  behavior: 'smooth',
                })
              }
              title="Scroll Down (Space)"
              className="btn-icon h-8 w-8"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <div className="mx-0.5 h-4 w-px opacity-25" style={{ backgroundColor: 'var(--reader-text)' }} />
          </>
        )}
        {pacerActive && (
          <>
            <button
              type="button"
              onClick={() => setWordIndex((i) => Math.max(0, i - 1))}
              title="Previous phrase/word"
              className="btn-icon h-7 w-7"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWordIndex((i) => Math.min(Math.max(0, wordRects.length - 1), i + 1))}
              title="Next phrase/word"
              className="btn-icon h-7 w-7"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setPacerMode((m) =>
                  m === 'phrase' ? 'line' : m === 'line' ? 'word' : 'phrase'
                )
              }
              title="Switch Reading Mode: Phrase (Best Comprehension) / Line Ruler / Single Word"
              className="btn-icon px-2 py-1 text-[11px] font-semibold capitalize"
              style={{ color: 'var(--reader-text)' }}
            >
              {pacerMode}
            </button>
            <button
              type="button"
              onClick={() => setPacerSpeak((s) => !s)}
              title={pacerSpeak ? 'Mute Read-Aloud' : 'Sync Read-Aloud Voice with Pointer'}
              className="btn-icon h-7 w-7"
              style={
                pacerSpeak
                  ? {
                      backgroundColor: 'var(--reader-accent-soft)',
                      color: 'var(--reader-accent)',
                    }
                  : undefined
              }
            >
              {pacerSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onTogglePacer}
          title="Smart Reading Pointer (Phrase / Line / Word)"
          className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
          style={
            pacerActive
              ? {
                  backgroundColor: 'var(--reader-accent)',
                  color: 'var(--reader-accent-text)',
                }
              : { color: 'var(--reader-text)' }
          }
        >
          <Gauge className="h-3.5 w-3.5" />
          <span>{pacerActive ? `${pacerWpm}` : 'Pointer'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSpeedTrainer}
          title="Train / Change Reading Speed"
          className="btn-icon px-2 py-1.5 text-[11px] font-semibold"
          style={{ color: 'var(--reader-accent)' }}
        >
          Speed
        </button>
        {layoutMode === 'scroll' && (
          <>
            <div className="mx-0.5 h-4 w-px opacity-25" style={{ backgroundColor: 'var(--reader-text)' }} />
            <button
              type="button"
              onClick={() =>
                setAutoScrollSpeed((s) => ((s + 1) % 4) as 0 | 1 | 2 | 3)
              }
              title="Hands-Free Auto-Scroll (Press P)"
              className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
              style={
                autoScrollSpeed > 0
                  ? {
                      backgroundColor: 'var(--reader-accent)',
                      color: 'var(--reader-accent-text)',
                    }
                  : { color: 'var(--reader-muted)' }
              }
            >
              {autoScrollSpeed > 0 ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>
                {autoScrollSpeed === 0
                  ? 'Auto'
                  : autoScrollSpeed === 1
                    ? '1×'
                    : autoScrollSpeed === 2
                      ? '2×'
                      : '3×'}
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
