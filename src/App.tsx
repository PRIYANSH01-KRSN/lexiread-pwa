import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Columns2,
  Eraser,
  Gauge,
  HelpCircle,
  Highlighter,
  Image,
  Languages,
  Maximize2,
  Moon,
  MousePointer,
  NotebookPen,
  Pen,
  ScrollText,
  Settings,
  Sun,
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
import { QuickTipsModal } from './components/QuickTipsModal';
import { InteractiveTour, type TourStep } from './components/InteractiveTour';
import { SpeedTrainerModal } from './components/SpeedTrainerModal';
import { SyncAccountModal } from './components/SyncAccountModal';
import { getActiveWpm, setActiveWpm } from './services/speedProfiles';
import { trackEvent } from './services/analytics';
import {
  deleteNoteFromCloud,
  deleteVocabFromCloud,
  pushNoteToCloud,
  pushProgressToCloud,
  pushVocabToCloud,
  supabase,
  syncAllWithCloud,
} from './services/supabase';
import type { User } from '@supabase/supabase-js';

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

  // Reader preferences — Kindle Night (OLED Black) + Literata default
  const [theme, setTheme] = useState<ReaderTheme>(
    () => (localStorage.getItem('readdeck_theme') as ReaderTheme) || 'dark'
  );
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(
    () => (localStorage.getItem('lexiread_layout') as LayoutMode) || 'flip'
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
  const [pacerActive, setPacerActive] = useState(false);
  const [pacerWpm, setPacerWpm] = useState<number>(() => getActiveWpm());
  const [speedTrainerOpen, setSpeedTrainerOpen] = useState(false);
  const [comicMode, setComicMode] = useState<boolean>(
    () => localStorage.getItem('readdeck_comic_mode') === 'true'
  );
  const [readingFont, setReadingFont] = useState<string>(
    () => localStorage.getItem('readdeck_font') || 'literata'
  );
  const [warmth, setWarmth] = useState<number>(() => {
    const raw = localStorage.getItem('readdeck_warmth');
    return raw ? Number(raw) : 100;
  });
  const [brightness, setBrightness] = useState<number>(() => {
    const raw = localStorage.getItem('readdeck_brightness');
    return raw ? Number(raw) : 100;
  });
  const [tipsOpen, setTipsOpen] = useState<boolean>(false);
  const [tourStage, setTourStage] = useState<'library' | 'reader' | null>(() =>
    !localStorage.getItem('readdeck_tour_library_done') ? 'library' : null
  );
  const [tourStep, setTourStep] = useState<number>(0);
  const [sPenReadBehavior, setSPenReadBehavior] = useState<'fade' | 'off' | 'permanent'>(
    () => (localStorage.getItem('readdeck_spen_behavior') as 'fade' | 'off' | 'permanent') || 'fade'
  );
  const [syncUser, setSyncUser] = useState<User | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem('readdeck_spen_behavior', sPenReadBehavior);
  }, [sPenReadBehavior]);

  useEffect(() => {
    document.documentElement.setAttribute('data-comic', String(comicMode));
    localStorage.setItem('readdeck_comic_mode', String(comicMode));
  }, [comicMode]);

  useEffect(() => {
    localStorage.setItem('readdeck_font', readingFont);
  }, [readingFont]);

  useEffect(() => {
    localStorage.setItem('readdeck_warmth', String(warmth));
  }, [warmth]);

  useEffect(() => {
    localStorage.setItem('readdeck_brightness', String(brightness));
  }, [brightness]);

  // PWA install prompt & fallback guide modal
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true);

  const libraryTourSteps = useMemo<TourStep[]>(() => {
    const steps: TourStep[] = [
      {
        id: 'lib-open',
        target: 'library-open-book',
        title: 'Open Your First Book',
        description:
          'Tap here to import any PDF or EPUB from your device, or try the built-in Sample Guide.',
        actionHint: 'Opening a book starts the Reader Guide automatically.',
      },
      {
        id: 'lib-sync',
        target: 'library-sync',
        title: 'Optional Cloud Sync',
        description:
          'Sign in anytime to back up your notes, vocabulary flashcards, reading speed, and last page across devices.',
        actionHint: 'Tap Sync to sign in, or press Next to continue.',
      },
    ];
    if (!isStandalone) {
      steps.push({
        id: 'lib-install',
        target: installPrompt ? 'library-install' : undefined,
        title: 'Install ReadDeck App (PWA)',
        description: installPrompt
          ? 'Tap Install App to add ReadDeck to your home screen for full-screen offline reading.'
          : 'Use your browser menu (⋮ or Share) → Add to Home Screen / Install App for a native offline reader.',
        actionHint: 'Works offline on Laptop, Tablet & Mobile.',
      });
    }
    return steps;
  }, [isStandalone, installPrompt]);

  const readerTourSteps = useMemo<TourStep[]>(() => {
    const steps: TourStep[] = [
      {
        id: 'read-meaning',
        title: 'Instant Word & Line Meaning',
        description:
          'Select or tap any word or paragraph on the page to see English definitions, pronunciation, and Hindi meaning.',
        actionHint: 'Try selecting a word now, or tap Next.',
      },
    ];
    if (activeBook?.format === 'pdf') {
      steps.push({
        id: 'read-pointer',
        target: 'reader-pointer',
        title: 'Reading Pointer & Speed Trainer',
        description:
          'Turn on the gliding word-by-word pointer with auto-scroll & auto page-turn. Tap the WPM badge next to it to train your reading speed.',
        actionHint: 'Tap Pointer to try it, or press Next.',
      });
    }
    steps.push(
      {
        id: 'read-settings',
        target: 'reader-settings',
        title: 'Kindle Themes, Warmth & Flip/Scroll',
        description:
          'Customize Kindle Night (OLED Black), Literata font, blue-light warmth, screen dimmer, Comic Mode, and Flip or Scroll layout.',
        actionHint: 'Tap Settings to explore themes, or press Next.',
      },
      {
        id: 'read-notes',
        target: 'reader-notes',
        title: 'S-Pen, Highlights & Notes',
        description:
          'View your saved highlights, margin notes, and flashcards. On tablets, use your S-Pen to highlight or arrow-point.',
        actionHint: 'Tap Notes or press Next.',
      },
      {
        id: 'read-zen',
        target: 'reader-zen',
        title: 'Distraction-Free Fullscreen',
        description:
          'Tap here to enter True Fullscreen Zen Mode and hide top & bottom bars while reading.',
        actionHint: "You're all set — enjoy reading on ReadDeck!",
      }
    );
    return steps;
  }, [activeBook?.format]);

  const handleTourClose = useCallback(() => {
    if (tourStage === 'library') {
      localStorage.setItem('readdeck_tour_library_done', 'true');
    } else if (tourStage === 'reader') {
      localStorage.setItem('readdeck_tour_reader_done', 'true');
    }
    setTourStage(null);
  }, [tourStage]);

  const handleTourNext = useCallback(() => {
    const steps = tourStage === 'reader' ? readerTourSteps : libraryTourSteps;
    if (tourStep >= steps.length - 1) {
      handleTourClose();
    } else {
      setTourStep((s) => s + 1);
    }
  }, [tourStage, tourStep, readerTourSteps, libraryTourSteps, handleTourClose]);

  // Switch between Library tour and Reader tour automatically on first visit
  useEffect(() => {
    if (activeBook) {
      if (tourStage === 'library') {
        localStorage.setItem('readdeck_tour_library_done', 'true');
      }
      if (!localStorage.getItem('readdeck_tour_reader_done')) {
        setTourStep(0);
        setTourStage('reader');
      } else if (tourStage === 'library') {
        setTourStage(null);
      }
    } else {
      if (tourStage === 'reader') {
        setTourStage(null);
      }
    }
  }, [activeBook]);

  // Auto-advance interactive tour when the user performs the highlighted action
  useEffect(() => {
    if (!tourStage) return;
    const steps = tourStage === 'reader' ? readerTourSteps : libraryTourSteps;
    const current = steps[tourStep];
    if (!current) return;

    if (
      (current.id === 'lib-sync' && syncOpen) ||
      (current.id === 'read-meaning' && lookupOpen) ||
      (current.id === 'read-pointer' && pacerActive) ||
      (current.id === 'read-settings' && settingsOpen) ||
      (current.id === 'read-notes' && drawerOpen) ||
      (current.id === 'read-zen' && zenMode)
    ) {
      handleTourNext();
    }
  }, [
    tourStage,
    tourStep,
    libraryTourSteps,
    readerTourSteps,
    syncOpen,
    lookupOpen,
    pacerActive,
    settingsOpen,
    drawerOpen,
    zenMode,
    handleTourNext,
  ]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('readdeck_theme', theme);

    // Explicitly tell Android Chrome / Samsung Internet NOT to override our theme with Force Dark
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) {
      colorSchemeMeta.setAttribute('content', theme === 'dark' ? 'dark' : 'light');
    }
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      const colors: Record<ReaderTheme, string> = {
        sepia: '#f5efe3',
        white: '#f4f3ef',
        gray: '#e6e7e9',
        dark: '#000000',
      };
      themeColorMeta.setAttribute('content', colors[theme]);
    }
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

  const runSync = useCallback(
    async (userId: string) => {
      setSyncing(true);
      try {
        await syncAllWithCloud(userId);
        await reloadLibraryData();
        setLastSyncedAt(Date.now());
      } finally {
        setSyncing(false);
      }
    },
    [reloadLibraryData]
  );

  useEffect(() => {
    void reloadLibraryData();
    trackEvent('app_open');

    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setSyncUser(data.user);
        void runSync(data.user.id);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setSyncUser(nextUser);
      if (nextUser) {
        void runSync(nextUser.id);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [reloadLibraryData, runSync]);

  const handleInstallPwa = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } else {
      setShowInstallGuide(true);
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
    trackEvent('book_open', { format: book.format });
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

  const handleTotalPages = useCallback((total: number) => {
    setActiveBook((prev) => {
      if (!prev || prev.totalPages === total) return prev;
      void dbService.updateBookProgress(prev.id, { totalPages: total });
      return { ...prev, totalPages: total };
    });
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setActiveBook((prev) => {
      if (!prev || prev.currentPage === page) return prev;
      const updated = { ...prev, currentPage: page, lastOpenedAt: Date.now() };
      void dbService.updateBookProgress(prev.id, {
        currentPage: page,
        lastOpenedAt: updated.lastOpenedAt,
      });
      if (syncUser) {
        void pushProgressToCloud(syncUser.id, updated);
      }
      return updated;
    });
  }, [syncUser]);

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

  const lookupReqIdRef = useRef(0);

  const runLookup = async (text: string, contextSentence?: string) => {
    const reqId = ++lookupReqIdRef.current;
    setSelection(null);
    setLookupQuery(text);
    setLookupContext(contextSentence);
    setLookupResult(null);
    setLookupOpen(true);
    setLookupLoading(true);
    const res = await lookupMeaning(text, contextSentence);
    if (reqId !== lookupReqIdRef.current) return;
    trackEvent('meaning_lookup', { cached: Boolean(res.fromCache) });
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
    if (syncUser) {
      void pushVocabToCloud(syncUser.id, entry);
    }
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
    if (syncUser) {
      void pushNoteToCloud(syncUser.id, item);
    }
    trackEvent('note_saved');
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
          activeWpm={pacerWpm}
          syncEmail={syncUser?.email || null}
          canInstallPwa={!isStandalone}
          onInstallPwa={() => void handleInstallPwa()}
          onUploadFiles={handleUploadFiles}
          onOpenBook={(b) => void handleOpenBook(b)}
          onDeleteBook={handleDeleteBook}
          onTrySample={handleTrySample}
          onOpenDrawer={(tab) => {
            setDrawerTab(tab);
            setDrawerOpen(true);
          }}
          onOpenSpeedTrainer={() => setSpeedTrainerOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenTips={() => {
            setTourStep(0);
            setTourStage('library');
          }}
          onOpenSync={() => setSyncOpen(true)}
        />
      ) : (
        <div
          className="flex h-[100dvh] flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--reader-bg)',
            color: 'var(--reader-text)',
          }}
        >
          {/* Reader Top Toolbar (hidden in Zen Focus Mode) */}
          {!zenMode ? (
            <header
              className="no-scrollbar z-30 flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b px-3 py-2 sm:flex-wrap sm:overflow-visible sm:px-3.5"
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
                  className="btn-surface px-2.5 py-1.5 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Shelf</span>
                </button>
                <h1 className="font-editorial max-w-[140px] truncate text-base font-medium sm:max-w-[260px]">
                  {activeBook.title}
                </h1>
              </div>

              {/* Center: Layout + Zoom + Pen Tools */}
              <div className="flex shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-2">
                {/* Flip vs Scroll Toggle */}
                <div className="segmented-group">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('scroll')}
                    title="Scroll Down Mode"
                    className={`segmented-item ${
                      layoutMode === 'scroll' ? 'segmented-item-active' : ''
                    }`}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Scroll</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('flip')}
                    title="Side Flip Mode"
                    className={`segmented-item ${
                      layoutMode === 'flip' ? 'segmented-item-active' : ''
                    }`}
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
                    className="btn-surface hidden px-2.5 py-1.5 text-xs lg:inline-flex"
                    style={
                      spreadMode === 'double'
                        ? {
                            borderColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent)',
                          }
                        : undefined
                    }
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span>2-Page</span>
                  </button>
                )}

                {/* Zoom controls */}
                <div className="segmented-group">
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))
                    }
                    title="Zoom Out (-)"
                    className="btn-icon p-1.5"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    title="Reset Zoom"
                    className="px-2 text-xs font-semibold tabular-nums"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))
                    }
                    title="Zoom In (+)"
                    className="btn-icon p-1.5"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* S-Pen / Annotation Tools */}
                <div className="segmented-group">
                  <button
                    type="button"
                    onClick={() => setPenTool('none')}
                    title="Select Text / Read"
                    className={`segmented-item px-2 ${
                      penTool === 'none' ? 'segmented-item-active' : ''
                    }`}
                  >
                    <MousePointer className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('highlighter')}
                    title="Highlighter (or use S-Pen)"
                    className={`segmented-item px-2 ${
                      penTool === 'highlighter' ? 'segmented-item-active' : ''
                    }`}
                    style={
                      penTool === 'highlighter'
                        ? { color: '#d97706' }
                        : undefined
                    }
                  >
                    <Highlighter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('pen')}
                    title="Fine Pen (or use S-Pen)"
                    className={`segmented-item px-2 ${
                      penTool === 'pen' ? 'segmented-item-active' : ''
                    }`}
                    style={
                      penTool === 'pen'
                        ? { color: 'var(--reader-accent)' }
                        : undefined
                    }
                  >
                    <Pen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPenTool('eraser')}
                    title="Eraser"
                    className={`segmented-item px-2 ${
                      penTool === 'eraser' ? 'segmented-item-active' : ''
                    }`}
                    style={
                      penTool === 'eraser' ? { color: '#e11d48' } : undefined
                    }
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
                      className="btn-icon ml-0.5 px-1.5 text-[10px] font-bold opacity-80"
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

              {/* Right: Pacer, Notes, Wordbook, Focus, Settings */}
              <div className="flex shrink-0 items-center gap-1">
                {activeBook.format === 'pdf' && (
                  <button
                    type="button"
                    onClick={() => setComicMode((c) => !c)}
                    title="Comic / Art Mode (Original Colors + Seamless Scroll)"
                    className="btn-surface px-2.5 py-1 text-xs shrink-0"
                    style={
                      comicMode
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                            borderColor: 'var(--reader-accent)',
                          }
                        : undefined
                    }
                  >
                    <Image className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Comic</span>
                  </button>
                )}
                {activeBook.format === 'pdf' && (
                  <button
                    type="button"
                    data-tour="reader-pointer"
                    onClick={() => setPacerActive((p) => !p)}
                    title={`Word-by-Word Reading Pointer (${pacerWpm} WPM)`}
                    className="btn-surface px-2.5 py-1 text-xs shrink-0"
                    style={
                      pacerActive
                        ? {
                            backgroundColor: 'var(--reader-accent)',
                            color: 'var(--reader-accent-text)',
                            borderColor: 'var(--reader-accent)',
                          }
                        : undefined
                    }
                  >
                    <Gauge className="h-3.5 w-3.5" />
                    <span>
                      {pacerActive ? `${pacerWpm} WPM` : 'Pointer'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSpeedTrainerOpen(true)}
                  title="Train & Select Reading Speed"
                  className="btn-icon px-2 py-1 text-[11px] font-semibold"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  {pacerWpm}w
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('vocab');
                    setDrawerOpen(true);
                  }}
                  title="Wordbook & Flashcards"
                  className="btn-icon p-2"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <BookMarked className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-tour="reader-notes"
                  onClick={() => {
                    setDrawerTab('notes');
                    setDrawerOpen(true);
                  }}
                  title="Notes & Highlights"
                  className="btn-icon p-2"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <NotebookPen className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-tour="reader-zen"
                  onClick={() => {
                    setZenMode(true);
                    const el = document.documentElement as HTMLElement & {
                      webkitRequestFullscreen?: () => Promise<void>;
                    };
                    if (el.requestFullscreen) {
                      void el.requestFullscreen().catch(() => {});
                    } else if (el.webkitRequestFullscreen) {
                      void el.webkitRequestFullscreen();
                    }
                  }}
                  title="True Fullscreen Focus Mode (Hides Top & Bottom Bars)"
                  className="btn-icon p-2 opacity-80 shrink-0"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTheme((t) => {
                      const next = t === 'dark' ? 'sepia' : 'dark';
                      if (next === 'dark' && comicMode) {
                        setComicMode(false);
                      }
                      return next;
                    });
                  }}
                  title={theme === 'dark' ? 'Switch to Warm Day Mode' : 'Switch to Kindle Night (OLED Black)'}
                  className="btn-icon p-2 shrink-0"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTourStep(0);
                    setTourStage('reader');
                  }}
                  title="Interactive Guide & Tips"
                  className="btn-icon p-2 opacity-80 shrink-0"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-tour="reader-settings"
                  onClick={() => setSettingsOpen(true)}
                  title="Themes & Settings"
                  className="btn-icon p-2 opacity-80"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </header>
          ) : (
            <button
              type="button"
              onClick={() => {
                setZenMode(false);
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => {});
                }
              }}
              className="btn-surface fixed right-4 top-3 z-40 px-3.5 py-1.5 text-xs shadow-lg"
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
                sPenReadBehavior={sPenReadBehavior}
                strokeRefreshSignal={strokeRefreshSignal}
                pacerActive={pacerActive}
                pacerPaused={lookupOpen || Boolean(selection) || Boolean(noteModalData)}
                pacerWpm={pacerWpm}
                onTogglePacer={() => setPacerActive((p) => !p)}
                onOpenSpeedTrainer={() => setSpeedTrainerOpen(true)}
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
                readingFont={readingFont}
                zoom={zoom}
                penTool={penTool}
                penColor={penColor}
                penSize={penSize}
                autoSPen={autoSPen}
                sPenReadBehavior={sPenReadBehavior}
                strokeRefreshSignal={strokeRefreshSignal}
                onCfiChange={handleEpubCfiChange}
                onZoomChange={setZoom}
                onTextSelect={(payload) => setSelection(payload)}
              />
            )}

            {/* Floating Action Pill when text/paragraph is selected
                Docked at bottom-center on mobile/tablet so it NEVER collides with Chrome's Copy/Share popup */}
            {selection && (
              <div
                className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#1c1917] p-1 text-xs font-semibold text-[#faf7f2] shadow-2xl ring-1 ring-white/15 sm:bottom-auto"
                style={
                  typeof window !== 'undefined' && window.innerWidth >= 640
                    ? {
                        left: Math.min(window.innerWidth - 140, Math.max(140, selection.x)),
                        top: Math.max(68, selection.y - 58),
                      }
                    : undefined
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    void runLookup(selection.text, selection.contextSentence)
                  }
                  className="flex items-center gap-1.5 rounded-full px-4 py-2 transition hover:opacity-90 sm:px-3.5 sm:py-1.5"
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
                  className="flex items-center gap-1.5 rounded-full px-4 py-2 transition hover:bg-white/10 sm:px-3 sm:py-1.5"
                >
                  <NotebookPen className="h-3.5 w-3.5 text-amber-300" />
                  <span>Add to Notes</span>
                </button>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Google-Style Dictionary & Hindi Meaning Card */}
      {lookupOpen && (
        <DictionaryCard
          key={lookupQuery}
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
          if (syncUser) void deleteNoteFromCloud(syncUser.id, id);
          await reloadLibraryData();
        }}
        onDeleteVocab={async (id) => {
          await dbService.deleteVocab(id);
          if (syncUser) void deleteVocabFromCloud(syncUser.id, id);
          await reloadLibraryData();
        }}
      />

      {/* Optional Cloud Sync & Account Modal */}
      <SyncAccountModal
        open={syncOpen}
        user={syncUser}
        syncing={syncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={() => (syncUser ? runSync(syncUser.id) : Promise.resolve())}
        onSignedIn={async (u) => {
          setSyncUser(u);
          await runSync(u.id);
        }}
        onSignedOut={() => {
          setSyncUser(null);
          setLastSyncedAt(null);
        }}
        onClose={() => setSyncOpen(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        theme={theme}
        autoSPen={autoSPen}
        sPenReadBehavior={sPenReadBehavior}
        readingFont={readingFont}
        warmth={warmth}
        brightness={brightness}
        onThemeChange={setTheme}
        onAutoSPenChange={setAutoSPen}
        onSPenReadBehaviorChange={setSPenReadBehavior}
        onReadingFontChange={setReadingFont}
        onWarmthChange={setWarmth}
        onBrightnessChange={setBrightness}
        onClose={() => setSettingsOpen(false)}
      />

      {/* PWA Install Guide Modal (for Samsung Internet / iOS Safari / Firefox) */}
      {showInstallGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div
            className="animate-folio w-full max-w-sm border p-6 shadow-2xl"
            style={{
              backgroundColor: 'var(--reader-elevated)',
              borderColor: 'var(--reader-border-strong)',
              color: 'var(--reader-text)',
            }}
          >
            <h3 className="font-display text-2xl font-semibold">Install ReadDeck</h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--reader-muted)' }}>
              Install ReadDeck on your home screen for fullscreen offline reading:
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed">
              <li>
                <b>Samsung Tab / Android Chrome:</b> Tap the browser menu (<b>⋮</b> or <b>≡</b>) → <b>Add to Home screen</b> / <b>Install app</b>.
              </li>
              <li>
                <b>iPhone / iPad Safari:</b> Tap the <b>Share</b> button → <b>Add to Home Screen</b>.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="btn-primary mt-5 w-full py-2.5 text-xs uppercase tracking-wider"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Quick Tips Modal (accessible from Interactive Tour "All tips") */}
      <QuickTipsModal
        open={tipsOpen}
        onClose={() => {
          localStorage.setItem('readdeck_tips_seen', 'true');
          setTipsOpen(false);
        }}
      />

      {/* Interactive Step-by-Step Spotlight Tour */}
      <InteractiveTour
        open={tourStage !== null && !tipsOpen && !speedTrainerOpen}
        steps={tourStage === 'reader' ? readerTourSteps : libraryTourSteps}
        stepIndex={tourStep}
        stageLabel={tourStage === 'reader' ? 'Reader Guide' : 'Welcome Guide'}
        onNext={handleTourNext}
        onPrev={() => setTourStep((s) => Math.max(0, s - 1))}
        onSkip={handleTourClose}
        onOpenAllTips={() => {
          handleTourClose();
          setTipsOpen(true);
        }}
      />

      {/* Non-blocking Kindle Warm Light & Screen Dimmer Overlays */}
      {warmth > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[900]"
          style={{
            backgroundColor: `rgba(255, 175, 70, ${(warmth / 100) * 0.16})`,
            mixBlendMode: 'multiply',
          }}
        />
      )}
      {brightness < 100 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[901]"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${(100 - brightness) / 100})`,
          }}
        />
      )}

      {/* Reading Speed Trainer & Profiles Modal */}
      <SpeedTrainerModal
        open={speedTrainerOpen}
        currentWpm={pacerWpm}
        onSelectWpm={(wpm) => {
          setPacerWpm(wpm);
          setActiveWpm(wpm);
        }}
        onClose={() => setSpeedTrainerOpen(false)}
      />
    </div>
  );
}

export default App;
