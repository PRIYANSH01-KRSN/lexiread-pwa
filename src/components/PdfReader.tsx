import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { LayoutMode, PenTool, SpreadMode } from '../types';
import { PenCanvasOverlay } from './PenCanvasOverlay';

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
  strokeRefreshSignal: number;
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
  strokeRefreshSignal: number;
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
  strokeRefreshSignal,
  onVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(true);
  const [dims, setDims] = useState({ width: 600, height: 800 });
  const [penActive, setPenActive] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
          if (entry.isIntersecting && entry.intersectionRatio > 0.35 && onVisible) {
            onVisible(pageNumber);
          }
        }
      },
      { rootMargin: '400px 0px', threshold: [0.1, 0.4] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  useEffect(() => {
    if (!isNearViewport) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetBaseWidth = Math.min(Math.max(containerWidth - 32, 280), 860);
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
        style={{ pointerEvents: penTool === 'none' ? 'auto' : 'none' }}
      />
      <PenCanvasOverlay
        bookId={bookId}
        pageKey={`page-${pageNumber}`}
        activeTool={penTool}
        penColor={penColor}
        penSize={penSize}
        autoSPen={autoSPen}
        forcePointerAuto={autoSPen && penActive}
        width={dims.width}
        height={dims.height}
        refreshSignal={strokeRefreshSignal}
      />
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
  strokeRefreshSignal,
  onTotalPages,
  onPageChange,
  onZoomChange,
  onTextSelect,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(800);
  const [error, setError] = useState<string | null>(null);

  // Pinch-to-zoom state
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(zoom);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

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
        onTotalPages(doc.numPages);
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
  }, [fileData, onTotalPages]);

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

  // Keyboard navigation in flip mode
  useEffect(() => {
    if (layoutMode !== 'flip') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const step = spreadMode === 'double' && containerWidth >= 1000 ? 2 : 1;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        onPageChange(Math.min(totalPages, currentPage + step));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        onPageChange(Math.max(1, currentPage - step));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [layoutMode, spreadMode, containerWidth, currentPage, totalPages, onPageChange]);

  // Text selection listener
  const emitSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().trim();
    if (!text || text.length > 1500) return;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    // Grab surrounding text for context-aware lookup
    const containerText = range.commonAncestorContainer.textContent || '';
    const contextSentence =
      containerText.length > 300 ? text : containerText.trim();

    onTextSelect({
      text,
      contextSentence,
      pageLabel: `Page ${currentPage}`,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  }, [currentPage, onTextSelect]);

  // Ctrl + Wheel zoom on laptop
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      onZoomChange(Math.min(3, Math.max(0.5, Number((zoom + delta).toFixed(2)))));
    }
  };

  // Two-finger pinch-to-zoom & horizontal swipe in flip mode
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartDistRef.current = dist;
      pinchStartZoomRef.current = zoom;
    } else if (e.touches.length === 1 && layoutMode === 'flip' && penTool === 'none') {
      swipeStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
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
      const nextZoom = Math.min(3, Math.max(0.5, Number((pinchStartZoomRef.current * ratio).toFixed(2))));
      onZoomChange(nextZoom);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (swipeStartRef.current && e.changedTouches.length === 1 && layoutMode === 'flip' && penTool === 'none') {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;

      // Only flip if horizontal swipe and no text selected
      const sel = window.getSelection();
      if ((!sel || sel.isCollapsed) && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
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
      onWheel={handleWheel}
      onMouseUp={() => setTimeout(emitSelection, 20)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative h-full w-full overflow-auto px-2 py-4"
      style={{ touchAction: penTool === 'none' ? 'pan-x pan-y' : 'pan-y' }}
    >
      {layoutMode === 'scroll' ? (
        <div className="flex flex-col items-center pb-20">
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
              strokeRefreshSignal={strokeRefreshSignal}
              onVisible={(p) => {
                lastProgrammaticPageRef.current = p;
                onPageChange(p);
              }}
            />
          ))}
        </div>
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

          <div className={`flex items-start justify-center gap-4 ${isDoubleSpread ? 'flex-row' : ''}`}>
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
              strokeRefreshSignal={strokeRefreshSignal}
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
    </div>
  );
};
