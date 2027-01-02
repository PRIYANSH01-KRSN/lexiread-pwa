import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Cloud,
  Download,
  Gauge,
  HelpCircle,
  NotebookPen,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BookRecord } from '../types';

interface LibraryViewProps {
  books: BookRecord[];
  vocabCount: number;
  notesCount: number;
  activeWpm: number;
  syncEmail?: string | null;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onUploadFiles: (files: FileList | File[]) => Promise<void>;
  onOpenBook: (book: BookRecord) => void;
  onDeleteBook: (id: string) => Promise<void>;
  onTrySample: () => Promise<void>;
  onOpenDrawer: (tab: 'notes' | 'vocab') => void;
  onOpenSpeedTrainer: () => void;
  onOpenSettings: () => void;
  onOpenTips: () => void;
  onOpenSync: () => void;
}

// Curated scholarly bookcloth palettes (Penguin Clothbound / Folio Society inspired)
const COVER_PALETTES = [
  { bg: 'linear-gradient(155deg, #25332d 0%, #17211d 100%)', text: '#f3ede1', foil: '#d7a86e' },
  { bg: 'linear-gradient(155deg, #54281e 0%, #361811 100%)', text: '#f8f0e6', foil: '#e3b888' },
  { bg: 'linear-gradient(155deg, #222c3c 0%, #141b26 100%)', text: '#eef1f4', foil: '#cfb074' },
  { bg: 'linear-gradient(155deg, #433628 0%, #2a2117 100%)', text: '#f5efe4', foil: '#dbb474' },
  { bg: 'linear-gradient(155deg, #352c3e 0%, #201a26 100%)', text: '#f1ecf4', foil: '#d5b28f' },
  { bg: 'linear-gradient(155deg, #2d3e31 0%, #1c271f 100%)', text: '#eff3ed', foil: '#d6c184' },
];

function getCoverPalette(title: string) {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return COVER_PALETTES[Math.abs(hash) % COVER_PALETTES.length];
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  vocabCount,
  notesCount,
  activeWpm,
  syncEmail,
  canInstallPwa,
  onInstallPwa,
  onUploadFiles,
  onOpenBook,
  onDeleteBook,
  onTrySample,
  onOpenDrawer,
  onOpenSpeedTrainer,
  onOpenSettings,
  onOpenTips,
  onOpenSync,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) {
      await onUploadFiles(e.dataTransfer.files);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getProgress = (b: BookRecord) =>
    b.totalPages > 0 ? Math.min(100, Math.round((b.currentPage / b.totalPages) * 100)) : 0;

  const featuredBook = books[0] || null;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={handleDrop}
      className="relative min-h-screen"
      style={{
        backgroundColor: 'var(--reader-bg)',
        color: 'var(--reader-text)',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.epub,application/pdf,application/epub+zip"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Full-window drag overlay */}
      {dragging && (
        <div
          onDragLeave={() => setDragging(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs"
        >
          <div
            className="mx-4 border-2 border-dashed px-12 py-14 text-center shadow-2xl"
            style={{
              backgroundColor: 'var(--reader-surface)',
              borderColor: 'var(--reader-accent)',
            }}
          >
            <Upload className="mx-auto mb-3 h-7 w-7" style={{ color: 'var(--reader-accent)' }} />
            <p className="font-display text-3xl font-semibold">Add to Reading Room</p>
            <p className="font-mono-meta mt-2 text-[11px] uppercase tracking-widest" style={{ color: 'var(--reader-muted)' }}>
              PDF &amp; EPUB · Stored privately on device
            </p>
          </div>
        </div>
      )}

      {/* Top Editorial Utility Bar */}
      <header
        className="border-b"
        style={{
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <h1 className="font-display text-3xl font-semibold tracking-tight leading-none sm:text-[34px]">
              ReadDeck
            </h1>
            <div className="hidden h-6 w-px sm:block" style={{ backgroundColor: 'var(--reader-border-strong)' }} />
            <div className="hidden flex-col sm:flex">
              <span className="font-mono-meta text-[10px] uppercase tracking-[0.18em]" style={{ color: 'var(--reader-muted)' }}>
                Archival Reading Room
              </span>
              <span className="font-mono-meta flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em]" style={{ color: 'var(--reader-muted)' }}>
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: isOnline ? '#15803d' : '#b45309' }}
                />
                {isOnline ? 'Local & Online Ready' : 'Offline Mode'}
              </span>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            {canInstallPwa && (
              <button
                type="button"
                data-tour="library-install"
                onClick={onInstallPwa}
                className="btn-accent px-3.5 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenDrawer('vocab')}
              className="btn-surface px-3.5 py-2 text-xs"
            >
              <BookMarked className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Lexicon</span>
              {vocabCount > 0 && (
                <span className="font-mono-meta text-[10px] opacity-65">{vocabCount}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('notes')}
              className="btn-surface px-3.5 py-2 text-xs"
            >
              <NotebookPen className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Notes</span>
              {notesCount > 0 && (
                <span className="font-mono-meta text-[10px] opacity-65">{notesCount}</span>
              )}
            </button>
            <button
              type="button"
              data-tour="library-sync"
              onClick={onOpenSync}
              className="btn-surface px-3 py-2 text-xs"
              title={syncEmail ? `Synced: ${syncEmail}` : 'Optional Cloud Sync'}
            >
              <Cloud className="h-3.5 w-3.5" style={{ color: syncEmail ? '#15803d' : 'var(--reader-accent)' }} />
              <span>{syncEmail ? 'Synced' : 'Sync'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTips}
              className="btn-surface px-3 py-2 text-xs"
              title="Quick Guide & Tips"
            >
              <HelpCircle className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span className="hidden sm:inline">Tips</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="btn-surface px-3 py-2 text-xs"
              title="Themes & Preferences"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Themes</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12 space-y-12">
        {/* Swiss 12-Column Asymmetric Desk & Ledger */}
        <section
          className="animate-folio grid grid-cols-1 border lg:grid-cols-12"
          style={{
            backgroundColor: 'var(--reader-surface)',
            borderColor: 'var(--reader-border)',
          }}
        >
          {/* Left 8 columns: On the Desk Spotlight OR Editorial Welcome */}
          <div
            className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-8 lg:border-r border-b lg:border-b-0"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            {featuredBook ? (
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                {/* Tactile Clothbound Cover */}
                <button
                  type="button"
                  onClick={() => onOpenBook(featuredBook)}
                  className="book-cover-card group relative hidden h-48 w-36 shrink-0 flex-col justify-between overflow-hidden rounded-r-sm p-4 pl-7 text-left sm:flex"
                  style={{
                    background: getCoverPalette(featuredBook.title).bg,
                    color: getCoverPalette(featuredBook.title).text,
                  }}
                >
                  <div className="book-cover-spine" />
                  <div className="book-cover-frame" />
                  <span
                    className="font-mono-meta relative z-10 text-[9px] uppercase tracking-[0.2em]"
                    style={{ color: getCoverPalette(featuredBook.title).foil }}
                  >
                    {featuredBook.format} · No. 01
                  </span>
                  <p className="font-display relative z-10 line-clamp-4 text-lg font-medium leading-tight">
                    {featuredBook.title}
                  </p>
                  <span
                    className="font-mono-meta relative z-10 text-[9px] opacity-70"
                  >
                    {getProgress(featuredBook)}% read
                  </span>
                </button>

                <div className="min-w-0 flex-1 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-block h-px w-6"
                      style={{ backgroundColor: 'var(--reader-accent)' }}
                    />
                    <span
                      className="font-mono-meta text-[11px] uppercase tracking-[0.18em]"
                      style={{ color: 'var(--reader-accent)' }}
                    >
                      Open on Desk
                    </span>
                  </div>

                  <h2 className="font-display text-4xl font-medium tracking-tight leading-[1.08] sm:text-5xl">
                    {featuredBook.title}
                  </h2>

                  {/* Progress Bookmark Rule */}
                  <div className="max-w-sm space-y-1.5 pt-1">
                    <div
                      className="font-mono-meta flex justify-between text-[11px]"
                      style={{ color: 'var(--reader-muted)' }}
                    >
                      <span>
                        {featuredBook.format === 'pdf'
                          ? `Page ${featuredBook.currentPage} of ${featuredBook.totalPages || '—'}`
                          : `${getProgress(featuredBook)}% complete`}
                      </span>
                      <span>{formatBytes(featuredBook.fileSize)}</span>
                    </div>
                    <div className="h-[3px] w-full overflow-hidden" style={{ backgroundColor: 'var(--reader-border)' }}>
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${getProgress(featuredBook)}%`,
                          backgroundColor: 'var(--reader-accent)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenBook(featuredBook)}
                      className="btn-primary px-5 py-2.5 text-xs uppercase tracking-wider"
                    >
                      <span>Resume Reading</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      data-tour="library-open-book"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-surface px-4 py-2.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Import Book</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-block h-px w-8"
                    style={{ backgroundColor: 'var(--reader-accent)' }}
                  />
                  <span
                    className="font-mono-meta text-[11px] uppercase tracking-[0.2em]"
                    style={{ color: 'var(--reader-accent)' }}
                  >
                    Private · Offline · Ad-Free
                  </span>
                </div>

                <h2 className="font-display max-w-xl text-4xl font-medium tracking-tight leading-[1.05] sm:text-6xl">
                  A quiet desk for <em className="italic">deep</em> reading.
                </h2>

                <p
                  className="font-editorial max-w-lg text-lg leading-relaxed"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  Open any PDF or EPUB directly from your device. Select words for instant English &amp; Hindi meanings, pace your eyes across every line, and keep margin notes with your S-Pen.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    data-tour="library-open-book"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary px-6 py-3 text-xs uppercase tracking-wider"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Open PDF or EPUB</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onTrySample()}
                    className="btn-surface px-5 py-3 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
                    <span>Try Sample Guide</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 columns: Swiss Index Ledger */}
          <aside className="flex flex-col justify-between lg:col-span-4">
            <div
              className="border-b px-6 py-3"
              style={{ borderColor: 'var(--reader-border)' }}
            >
              <span
                className="font-mono-meta text-[10px] uppercase tracking-[0.2em]"
                style={{ color: 'var(--reader-muted)' }}
              >
                Desk Index
              </span>
            </div>

            <div className="flex flex-1 flex-col divide-y" style={{ borderColor: 'var(--reader-border)' }}>
              <div className="flex items-baseline justify-between px-6 py-4" style={{ borderColor: 'var(--reader-border)' }}>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-meta text-[11px] opacity-45">01</span>
                  <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Volumes
                  </span>
                </div>
                <span className="font-display text-3xl font-semibold tabular-nums leading-none">
                  {String(books.length).padStart(2, '0')}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenDrawer('vocab')}
                className="flex w-full items-baseline justify-between px-6 py-4 text-left transition hover:bg-[var(--reader-hover)] cursor-pointer"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-meta text-[11px] opacity-45">02</span>
                  <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Lexicon
                  </span>
                </div>
                <span className="font-display text-3xl font-semibold tabular-nums leading-none">
                  {String(vocabCount).padStart(2, '0')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDrawer('notes')}
                className="flex w-full items-baseline justify-between px-6 py-4 text-left transition hover:bg-[var(--reader-hover)] cursor-pointer"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-meta text-[11px] opacity-45">03</span>
                  <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                    Margin Notes
                  </span>
                </div>
                <span className="font-display text-3xl font-semibold tabular-nums leading-none">
                  {String(notesCount).padStart(2, '0')}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenSpeedTrainer}
                className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-[var(--reader-hover)] cursor-pointer"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-meta text-[11px] opacity-45">04</span>
                  <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--reader-accent)' }}>
                    <Gauge className="h-3.5 w-3.5" />
                    Reading Pace
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-display text-3xl font-semibold tabular-nums leading-none">
                    {activeWpm}
                  </span>
                  <span className="font-mono-meta ml-1 text-[10px] uppercase opacity-60">
                    WPM
                  </span>
                </div>
              </button>
            </div>
          </aside>
        </section>

        {/* Archival Catalog Bookshelf */}
        {books.length > 0 && (
          <section className="space-y-6">
            <div
              className="flex items-end justify-between border-b pb-3"
              style={{ borderColor: 'var(--reader-border)' }}
            >
              <div className="flex items-baseline gap-3">
                <h3 className="font-display text-2xl font-semibold tracking-tight">
                  Shelf Catalogue
                </h3>
                <span className="font-mono-meta text-[11px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                  {books.length} {books.length === 1 ? 'volume' : 'volumes'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => void onTrySample()}
                  className="font-mono-meta text-[11px] uppercase tracking-wider underline-offset-4 hover:underline cursor-pointer"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  + Sample Guide
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-mono-meta flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider underline-offset-4 hover:underline cursor-pointer"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Import File
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {books.map((b, idx) => {
                const palette = getCoverPalette(b.title);
                const progress = getProgress(b);
                return (
                  <article
                    key={b.id}
                    className="animate-folio group flex flex-col"
                    style={{ animationDelay: `${Math.min(idx * 45, 320)}ms` }}
                  >
                    {/* Foil-Framed Clothbound Cover */}
                    <div
                      onClick={() => onOpenBook(b)}
                      className="book-cover-card relative flex aspect-[3/4] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-r-sm p-4 pl-6"
                      style={{
                        background: palette.bg,
                        color: palette.text,
                      }}
                    >
                      <div className="book-cover-spine" />
                      <div className="book-cover-frame" />

                      <div className="relative z-10 flex items-center justify-between">
                        <span
                          className="font-mono-meta text-[9px] font-medium uppercase tracking-[0.18em]"
                          style={{ color: palette.foil }}
                        >
                          No. {String(idx + 1).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteBook(b.id);
                          }}
                          className="rounded p-1 opacity-75 transition hover:bg-black/35 sm:opacity-0 sm:group-hover:opacity-85 cursor-pointer"
                          title="Remove from shelf"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="relative z-10 my-auto py-2">
                        <div
                          className="mb-2.5 h-px w-8 opacity-60"
                          style={{ backgroundColor: palette.foil }}
                        />
                        <h4 className="font-display line-clamp-4 text-lg font-medium leading-[1.15]">
                          {b.title}
                        </h4>
                      </div>

                      <div className="relative z-10 flex items-center justify-between text-[9px] uppercase tracking-[0.15em] opacity-75">
                        <span className="font-mono-meta">{b.format}</span>
                        <span className="font-mono-meta">{progress}%</span>
                      </div>
                    </div>

                    {/* Library Catalog Caption Underneath */}
                    <div className="mt-3 space-y-1.5">
                      <p
                        onClick={() => onOpenBook(b)}
                        className="font-editorial cursor-pointer truncate text-base font-medium leading-tight hover:underline underline-offset-2"
                      >
                        {b.title}
                      </p>
                      <div
                        className="font-mono-meta flex items-center justify-between text-[10px]"
                        style={{ color: 'var(--reader-muted)' }}
                      >
                        <span>
                          {b.format === 'pdf'
                            ? `p. ${b.currentPage}/${b.totalPages || '—'}`
                            : `${progress}% read`}
                        </span>
                        <span>{formatBytes(b.fileSize)}</span>
                      </div>
                      <div className="h-[2px] w-full overflow-hidden" style={{ backgroundColor: 'var(--reader-border)' }}>
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${progress}%`,
                            backgroundColor: 'var(--reader-accent)',
                          }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
