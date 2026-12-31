import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Columns2,
  Eraser,
  Highlighter,
  Languages,
  Maximize2,
  MousePointer,
  NotebookPen,
  Pen,
  ScrollText,
  Settings,
  Trash,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BookNote,
  BookRecord,
  LayoutMode,
  LookupResult,
  PenTool,
  ReaderTheme,
  SpreadMode,
  VocabEntry,
} from './types';
import { dbService } from './services/db';
import { lookupMeaning } from './services/dictionary';
import { createSampleBook } from './services/sampleBook';
import { LibraryView } from './components/LibraryView';
import { PdfReader, type TextSelectionPayload } from './components/PdfReader';
import { EpubReader } from './components/EpubReader';
import { DictionaryCard } from './components/DictionaryCard';
import { NotesAndWordbookDrawer } from './components/NotesAndWordbookDrawer';
import { AddNoteModal } from './components/AddNoteModal';
import { SettingsModal } from './components/SettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PEN_COLORS = ['#facc15', '#4ade80', '#60a5fa', '#f472b6', '#ef4444'];

export function App() {
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [activeBook, setActiveBook] = useState<BookRecord | null>(null);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [vocab, setVocab] = useState<VocabEntry[]>([]);

  // Reader preferences
  const [theme, setTheme] = useState<ReaderTheme>(
    () => (localStorage.getItem('lexiread_theme') as ReaderTheme) || 'sepia'
  );
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(
    () => (localStorage.getItem('lexiread_layout') as LayoutMode) || 'scroll'
  );
  const [spreadMode, setSpreadMode] = useState<SpreadMode>('single');
  const [zoom, setZoom] = useState<number>(1);
  const [autoSPen, setAutoSPen] = useState<boolean>(
    () => localStorage.getItem('lexiread_autospen') !== 'false'
  );

  // S-Pen / Annotation tool state
  const [penTool, setPenTool] = useState<PenTool>('none');
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0]);
  const [penSize, setPenSize] = useState<number>(2);
  const [strokeRefreshSignal, setStrokeRefreshSignal] = useState(0);

  // Selection & Dictionary state
  const [selection, setSelection] = useState<TextSelectionPayload | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupContext, setLookupContext] = useState<string | undefined>();
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);

  // Modals & Drawers
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'notes' | 'vocab'>('notes');
  const [noteModalData, setNoteModalData] = useState<{
    quote: string;
    pageLabel: string;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('lexiread_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('lexiread_layout', layoutMode);
  }, [layoutMode]);

  useEffect(() => {
    localStorage.setItem('lexiread_autospen', String(autoSPen));
  }, [autoSPen]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const reloadLibraryData = useCallback(async () => {
    const [b, n, v] = await Promise.all([
      dbService.getAllBooks(),
      dbService.getNotesByBook(),
      dbService.getAllVocab(),
    ]);
    setBooks(b);
    setNotes(n);
    setVocab(v);
  }, []);

  useEffect(() => {
    void reloadLibraryData();
  }, [reloadLibraryData]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleUploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    let lastOpened: BookRecord | null = null;

    for (const file of list) {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.pdf') && !lower.endsWith('.epub')) continue;
      const format = lower.endsWith('.epub') ? 'epub' : 'pdf';
      const fileData = await file.arrayBuffer();
      const now = Date.now();
      const record: BookRecord = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        title: file.name.replace(/\.(pdf|epub)$/i, ''),
        format,
        fileData,
        fileSize: file.size,
        addedAt: now,
        lastOpenedAt: now,
        currentPage: 1,
        totalPages: 0,
      };
      await dbService.saveBook(record);
      lastOpened = record;
    }

    await reloadLibraryData();
    if (lastOpened) {
      setActiveBook(lastOpened);
      setZoom(1);
    }
  };

  const handleTrySample = async () => {
    const sample = createSampleBook();
    await dbService.saveBook(sample);
    await reloadLibraryData();
    setActiveBook(sample);
    setZoom(1);
  };

  const handleOpenBook = async (book: BookRecord) => {
    const now = Date.now();
    await dbService.updateBookProgress(book.id, { lastOpenedAt: now });
    setActiveBook({ ...book, lastOpenedAt: now });
    setZoom(1);
    setSelection(null);
    setLookupOpen(false);
  };

  const handleDeleteBook = async (id: string) => {
    await dbService.deleteBook(id);
    if (activeBook?.id === id) setActiveBook(null);
    await reloadLibraryData();
  };

  const handleTotalPages = useCallback(
    (total: number) => {
      if (!activeBook) return;
      if (activeBook.totalPages !== total) {
        setActiveBook((prev) => (prev ? { ...prev, totalPages: total } : prev));
        void dbService.updateBookProgress(activeBook.id, { totalPages: total });
      }
    },
    [activeBook]
  );

  const handlePageChange = useCallback(
    (page: number) => {
      if (!activeBook) return;
      setActiveBook((prev) => (prev ? { ...prev, currentPage: page } : prev));
      void dbService.updateBookProgress(activeBook.id, {
        currentPage: page,
        lastOpenedAt: Date.now(),
      });
    },
    [activeBook]
  );

  const handleEpubCfiChange = useCallback(
    (cfi: string, progressPct: number) => {
      if (!activeBook) return;
      setActiveBook((prev) =>
        prev
          ? { ...prev, epubCfi: cfi, currentPage: progressPct, totalPages: 100 }
          : prev
      );
      void dbService.updateBookProgress(activeBook.id, {
        epubCfi: cfi,
        currentPage: progressPct,
        totalPages: 100,
        lastOpenedAt: Date.now(),
      });
    },
    [activeBook]
  );

  const runLookup = async (text: string, contextSentence?: string) => {
    setSelection(null);
    setLookupQuery(text);
    setLookupContext(contextSentence);
    setLookupOpen(true);
    setLookupLoading(true);
    const res = await lookupMeaning(text, contextSentence);
    setLookupResult(res);
    setLookupLoading(false);
  };

  const handleSaveVocab = async (res: LookupResult) => {
    const firstDef = res.meanings[0]?.definitions[0]?.definition || '';
    const entry: VocabEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      word: res.query,
      phonetic: res.phonetic,
      audioUrl: res.audioUrl,
      hindiMeaning: res.hindiTranslation,
      englishDefinition: firstDef,
      partOfSpeech: res.meanings[0]?.partOfSpeech,
      example: res.meanings[0]?.definitions[0]?.example,
      contextSentence: lookupContext,
      bookId: activeBook?.id,
      bookTitle: activeBook?.title,
      createdAt: Date.now(),
    };
    await dbService.saveVocab(entry);
    await reloadLibraryData();
  };

  const handleSaveNote = async (quote: string, note: string, color: string) => {
    if (!activeBook) return;
    const item: BookNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bookId: activeBook.id,
      bookTitle: activeBook.title,
      pageLabel:
        activeBook.format === 'pdf'
          ? `Page ${activeBook.currentPage}`
          : `${activeBook.currentPage}%`,
      quote,
      note,
      color,
      createdAt: Date.now(),
    };
    await dbService.saveNote(item);
    await reloadLibraryData();
  };

  const handleClearCurrentPageStrokes = async () => {
    if (!activeBook) return;
    const pageKey =
      activeBook.format === 'pdf'
        ? `page-${activeBook.currentPage}`
        : `epub-${(activeBook.epubCfi || 'start').slice(0, 24)}`;
    await dbService.clearPageStrokes(activeBook.id, pageKey);
    setStrokeRefreshSignal((s) => s + 1);
  };

  return (
    <div className="h-full w-full">
      {!activeBook ? (
        <LibraryView
          books={books}
          vocabCount={vocab.length}
          notesCount={notes.length}
          canInstallPwa={Boolean(installPrompt)}
          onInstallPwa={() => void handleInstallPwa()}
          onUploadFiles={handleUploadFiles}
          onOpenBook={(b) => void handleOpenBook(b)}
          onDeleteBook={handleDeleteBook}
          onTrySample={handleTrySample}
          onOpenDrawer={(tab) => {
            setDrawerTab(tab);
            setDrawerOpen(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <div
          className="flex h-screen flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--reader-bg)',
            color: 'var(--reader-text)',
          }}
        >
          {/* Reader Top Toolbar (hidden in Zen Focus Mode) */}
          {!zenMode ? (
            <header
              className="z-30 flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              {/* Left: Back + Editorial Title */}
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveBook(null);
                    setSelection(null);
                    setLookupOpen(false);
                    setZenMode(false);
                  }}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Shelf</span>
                </button>
                <h1 className="font-editorial max-w-[140px] truncate text-base font-medium sm:max-w-[260px]">
                  {activeBook.title}
                </h1>
              </div>

              {/* Center: Layout + Zoom + Pen Tools */}
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Flip vs Scroll Toggle */}
                <div
                  className="flex rounded-full border p-0.5"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setLayoutMode('scroll')}
                    title="Scroll Down Mode"
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition"
                    style={
                      layoutMode === 'scroll'
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                          }
                        : { opacity: 0.7 }
                    }
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Scroll</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('flip')}
                    title="Side Flip Mode"
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition"
                    style={
                      layoutMode === 'flip'
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                          }
                        : { opacity: 0.7 }
                    }
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Flip</span>
                  </button>
                </div>

                {/* 2-Page Spread toggle on Flip mode */}
                {layoutMode === 'flip' && (
                  <button
                    type="button"
                    onClick={() =>
                      setSpreadMode((s) => (s === 'single' ? 'double' : 'single'))
                    }
                    title="Toggle 2-Page Spread (Wide Screens)"
                    className="hidden items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition lg:flex"
                    style={
                      spreadMode === 'double'
                        ? {
                            borderColor: 'var(--reader-accent)',
                            backgroundColor: 'var(--reader-accent-soft)',
                            color: 'var(--reader-accent)',
                          }
                        : { borderColor: 'var(--reader-border)', opacity: 0.8 }
                    }
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span>2-Page</span>
                  </button>
                )}

                {/* Zoom controls */}
                <div
                  className="flex items-center rounded-full border px-1 py-0.5"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))
                    }
                    title="Zoom Out"
                    className="rounded-full p-1 hover:bg-black/5"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    title="Reset Zoom"
                    className="px-1.5 text-xs font-semibold tabular-nums"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))
                    }
                    title="Zoom In"
                    className="rounded-full p-1 hover:bg-black/5"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* S-Pen / Annotation Tools */}
                <div
                  className="flex items-center gap-0.5 rounded-full border p-0.5"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setPenTool('none')}
                    title="Select Text / Read"
                    className="rounded-full p-1.5 transition"
                    style={
                      penTool === 'none'
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                          }
                        : { opacity: 0.65 }
                    }
                  >
                    <MousePointer className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('highlighter')}
                    title="Highlighter (or use S-Pen)"
                    className={`rounded-full p-1.5 transition ${
                      penTool === 'highlighter'
                        ? 'bg-amber-500 text-white'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <Highlighter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('pen')}
                    title="Fine Pen (or use S-Pen)"
                    className="rounded-full p-1.5 transition"
                    style={
                      penTool === 'pen'
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                          }
                        : { opacity: 0.65 }
                    }
                  >
                    <Pen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('eraser')}
                    title="Eraser"
                    className={`rounded-full p-1.5 transition ${
                      penTool === 'eraser'
                        ? 'bg-rose-600 text-white'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Pen Color & Size */}
                {(penTool === 'pen' || penTool === 'highlighter') && (
                  <div
                    className="flex items-center gap-1 rounded-full border px-2 py-1"
                    style={{ borderColor: 'var(--reader-border)' }}
                  >
                    {PEN_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPenColor(c)}
                        className={`h-3.5 w-3.5 rounded-full border transition ${
                          penColor === c ? 'scale-125 border-current' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setPenSize((s) => (s % 3) + 1)}
                      title="Stroke Size"
                      className="ml-0.5 rounded px-1 text-[10px] font-bold opacity-75 hover:bg-black/5"
                    >
                      {penSize === 1 ? 'S' : penSize === 2 ? 'M' : 'L'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleClearCurrentPageStrokes()}
                      title="Clear page drawings"
                      className="rounded p-0.5 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Notes, Wordbook, Focus, Settings */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('vocab');
                    setDrawerOpen(true);
                  }}
                  title="Wordbook & Flashcards"
                  className="rounded-full p-1.5 transition hover:bg-black/5"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <BookMarked className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('notes');
                    setDrawerOpen(true);
                  }}
                  title="Notes & Highlights"
                  className="rounded-full p-1.5 transition hover:bg-black/5"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <NotebookPen className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZenMode(true)}
                  title="Focus Mode (Hide Toolbars)"
                  className="rounded-full p-1.5 opacity-75 transition hover:bg-black/5 hover:opacity-100"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  title="Themes & Settings"
                  className="rounded-full p-1.5 opacity-75 transition hover:bg-black/5 hover:opacity-100"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </header>
          ) : (
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className="fixed right-4 top-3 z-40 rounded-full border px-3 py-1 text-xs font-medium shadow-md backdrop-blur-md transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
                color: 'var(--reader-text)',
              }}
            >
              Show Controls
            </button>
          )}

          {/* Main Reader Canvas */}
          <main className="relative flex-1 overflow-hidden">
            {activeBook.format === 'pdf' ? (
              <PdfReader
                bookId={activeBook.id}
                fileData={activeBook.fileData}
                currentPage={activeBook.currentPage || 1}
                layoutMode={layoutMode}
                spreadMode={spreadMode}
                zoom={zoom}
                penTool={penTool}
                penColor={penColor}
                penSize={penSize}
                autoSPen={autoSPen}
                strokeRefreshSignal={strokeRefreshSignal}
                onTotalPages={handleTotalPages}
                onPageChange={handlePageChange}
                onZoomChange={setZoom}
                onTextSelect={(payload) => setSelection(payload)}
              />
            ) : (
              <EpubReader
                bookId={activeBook.id}
                fileData={activeBook.fileData}
                initialCfi={activeBook.epubCfi}
                layoutMode={layoutMode}
                spreadMode={spreadMode}
                theme={theme}
                zoom={zoom}
                penTool={penTool}
                penColor={penColor}
                penSize={penSize}
                autoSPen={autoSPen}
                strokeRefreshSignal={strokeRefreshSignal}
                onCfiChange={handleEpubCfiChange}
                onZoomChange={setZoom}
                onTextSelect={(payload) => setSelection(payload)}
              />
            )}

            {/* Floating Action Pill when text/paragraph is selected */}
            {selection && (
              <div
                className="fixed z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#1c1917] p-1 text-xs font-semibold text-[#faf7f2] shadow-2xl ring-1 ring-white/15"
                style={{
                  left: Math.min(window.innerWidth - 130, Math.max(130, selection.x)),
                  top: Math.max(64, selection.y - 52),
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    void runLookup(selection.text, selection.contextSentence)
                  }
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--reader-accent)',
                    color: 'var(--reader-accent-text)',
                  }}
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>Meaning</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNoteModalData({
                      quote: selection.text,
                      pageLabel: selection.pageLabel,
                    });
                    setSelection(null);
                  }}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-white/10"
                >
                  <NotebookPen className="h-3.5 w-3.5 text-amber-300" />
                  <span>Add to Notes</span>
                </button>
              </div>
            )}
          </main>

          {/* Bottom Page Scrubber for PDF */}
          {!zenMode && activeBook.format === 'pdf' && activeBook.totalPages > 1 && (
            <footer
              className="flex items-center gap-3 border-t px-4 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <span className="font-semibold tabular-nums opacity-75">
                Page {activeBook.currentPage} / {activeBook.totalPages}
              </span>
              <input
                type="range"
                min={1}
                max={activeBook.totalPages}
                value={activeBook.currentPage}
                onChange={(e) => handlePageChange(Number(e.target.value))}
                className="flex-1"
                style={{ accentColor: 'var(--reader-accent)' }}
              />
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="Fit to Width"
                className="hidden items-center gap-1 rounded-full px-2 py-0.5 font-medium opacity-70 hover:bg-black/5 hover:opacity-100 sm:flex"
              >
                <span>Fit</span>
              </button>
            </footer>
          )}
        </div>
      )}

      {/* Google-Style Dictionary & Hindi Meaning Card */}
      {lookupOpen && (
        <DictionaryCard
          query={lookupQuery}
          contextSentence={lookupContext}
          loading={lookupLoading}
          result={lookupResult}
          onClose={() => setLookupOpen(false)}
          onLookupWord={(w) => void runLookup(w)}
          onSaveVocab={handleSaveVocab}
          onAddToNotes={(quote) => {
            setLookupOpen(false);
            setNoteModalData({
              quote,
              pageLabel: activeBook
                ? activeBook.format === 'pdf'
                  ? `Page ${activeBook.currentPage}`
                  : `${activeBook.currentPage}%`
                : 'Book',
            });
          }}
        />
      )}

      {/* Add to Notes Modal */}
      {noteModalData && (
        <AddNoteModal
          quote={noteModalData.quote}
          pageLabel={noteModalData.pageLabel}
          onSave={handleSaveNote}
          onClose={() => setNoteModalData(null)}
        />
      )}

      {/* Notes & Wordbook Drawer */}
      <NotesAndWordbookDrawer
        open={drawerOpen}
        initialTab={drawerTab}
        bookTitle={activeBook?.title}
        notes={
          activeBook
            ? notes.filter((n) => n.bookId === activeBook.id)
            : notes
        }
        vocab={vocab}
        onClose={() => setDrawerOpen(false)}
        onDeleteNote={async (id) => {
          await dbService.deleteNote(id);
          await reloadLibraryData();
        }}
        onDeleteVocab={async (id) => {
          await dbService.deleteVocab(id);
          await reloadLibraryData();
        }}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        theme={theme}
        autoSPen={autoSPen}
        onThemeChange={setTheme}
        onAutoSPenChange={setAutoSPen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
