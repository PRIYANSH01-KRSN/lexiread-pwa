import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Download,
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
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onUploadFiles: (files: FileList | File[]) => Promise<void>;
  onOpenBook: (book: BookRecord) => void;
  onDeleteBook: (id: string) => Promise<void>;
  onTrySample: () => Promise<void>;
  onOpenDrawer: (tab: 'notes' | 'vocab') => void;
  onOpenSettings: () => void;
}

// Curated literary bookcloth palettes (deep, warm, print-inspired)
const COVER_PALETTES = [
  { bg: 'linear-gradient(145deg, #2d3a34 0%, #1d2622 100%)', text: '#f4efe6', accent: '#d4a373' },
  { bg: 'linear-gradient(145deg, #5c2d23 0%, #3d1c15 100%)', text: '#faf3eb', accent: '#e7b897' },
  { bg: 'linear-gradient(145deg, #2b3548 0%, #1a212e 100%)', text: '#f1f3f6', accent: '#c9a96e' },
  { bg: 'linear-gradient(145deg, #4b3d2e 0%, #30261c 100%)', text: '#f8f2e8', accent: '#dfb57b' },
  { bg: 'linear-gradient(145deg, #3c3447 0%, #26202e 100%)', text: '#f3eff6', accent: '#d7b49e' },
  { bg: 'linear-gradient(145deg, #354739 0%, #212e24 100%)', text: '#f2f5f0', accent: '#d9c589' },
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
  canInstallPwa,
  onInstallPwa,
  onUploadFiles,
  onOpenBook,
  onDeleteBook,
  onTrySample,
  onOpenDrawer,
  onOpenSettings,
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
      className="relative min-h-screen px-5 py-7 sm:px-10 sm:py-10"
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

      {/* Full-window drag overlay (only visible when dragging a file) */}
      {dragging && (
        <div
          onDragLeave={() => setDragging(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs"
        >
          <div
            className="mx-4 rounded-2xl border-2 border-dashed px-10 py-12 text-center shadow-2xl"
            style={{
              backgroundColor: 'var(--reader-surface)',
              borderColor: 'var(--reader-accent)',
            }}
          >
            <Upload className="mx-auto mb-3 h-8 w-8" style={{ color: 'var(--reader-accent)' }} />
            <p className="font-editorial text-2xl font-medium">Drop to add to your shelf</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--reader-muted)' }}>
              PDF and EPUB books are stored privately on this device
            </p>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-5xl space-y-10">
        {/* Editorial Masthead */}
        <header
          className="flex flex-wrap items-end justify-between gap-4 border-b pb-5"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div>
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-editorial text-3xl font-semibold tracking-tight sm:text-4xl">
                LexiRead
              </h1>
              <span
                className="text-xs font-medium tracking-wide uppercase"
                style={{ color: 'var(--reader-muted)' }}
              >
                Reading Room
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--reader-muted)' }}>
              Read privately offline · Instant English &amp; Hindi meanings · S-Pen &amp; notes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--reader-accent)',
                  color: 'var(--reader-accent-text)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenDrawer('vocab')}
              className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <BookMarked className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Wordbook</span>
              {vocabCount > 0 && (
                <span className="ml-0.5 opacity-60">({vocabCount})</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('notes')}
              className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <NotebookPen className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Notes</span>
              {notesCount > 0 && (
                <span className="ml-0.5 opacity-60">({notesCount})</span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
              title="Preferences & Themes"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Themes</span>
            </button>
          </div>
        </header>

        {/* Currently Reading Spotlight (when user has books) */}
        {featuredBook ? (
          <section
            className="flex flex-col gap-6 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7"
            style={{
              backgroundColor: 'var(--reader-surface)',
              borderColor: 'var(--reader-border)',
            }}
          >
            <div className="flex items-center gap-5">
              {/* Mini Tactile Book Cover */}
              <div
                onClick={() => onOpenBook(featuredBook)}
                className="book-cover-card hidden h-32 w-24 shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-r-md rounded-l-xs p-3 pl-5 transition hover:-translate-y-0.5 sm:flex"
                style={{
                  background: getCoverPalette(featuredBook.title).bg,
                  color: getCoverPalette(featuredBook.title).text,
                }}
              >
                <div className="book-cover-spine" />
                <span
                  className="text-[9px] font-semibold tracking-widest uppercase opacity-75"
                  style={{ color: getCoverPalette(featuredBook.title).accent }}
                >
                  {featuredBook.format}
                </span>
                <p className="font-editorial line-clamp-3 text-xs font-medium leading-tight">
                  {featuredBook.title}
                </p>
              </div>

              <div className="min-w-0 space-y-2">
                <span
                  className="inline-block text-[11px] font-semibold tracking-widest uppercase"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  Continue Reading
                </span>
                <h2 className="font-editorial truncate text-2xl font-medium tracking-tight sm:text-3xl">
                  {featuredBook.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--reader-muted)' }}>
                  <span>{featuredBook.format.toUpperCase()}</span>
                  <span>·</span>
                  <span>
                    {featuredBook.format === 'pdf'
                      ? `Page ${featuredBook.currentPage} of ${featuredBook.totalPages || '?'}`
                      : `${getProgress(featuredBook)}% complete`}
                  </span>
                  <span>·</span>
                  <span>{formatBytes(featuredBook.fileSize)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenBook(featuredBook)}
                className="flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--reader-accent)',
                  color: 'var(--reader-accent-text)',
                }}
              >
                <span>Resume</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <Plus className="h-4 w-4" />
                <span>Add Book</span>
              </button>
            </div>
          </section>
        ) : (
          /* Warm Literary Empty State */
          <section
            className="rounded-2xl border px-6 py-12 text-center sm:py-16"
            style={{
              backgroundColor: 'var(--reader-surface)',
              borderColor: 'var(--reader-border)',
            }}
          >
            <p
              className="text-xs font-semibold tracking-widest uppercase"
              style={{ color: 'var(--reader-accent)' }}
            >
              Your Shelf Awaits
            </p>
            <h2 className="font-editorial mx-auto mt-2 max-w-md text-2xl font-medium sm:text-3xl">
              Open any PDF or EPUB and read without interruptions.
            </h2>
            <p
              className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed"
              style={{ color: 'var(--reader-muted)' }}
            >
              Tap any word for instant English &amp; Hindi meanings, annotate with your S-Pen, and collect notes—100% private on your device.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--reader-accent)',
                  color: 'var(--reader-accent-text)',
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Open PDF or EPUB</span>
              </button>
              <button
                type="button"
                onClick={() => void onTrySample()}
                className="flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <Sparkles className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
                <span>Try Interactive Guide</span>
              </button>
            </div>
          </section>
        )}

        {/* Bookshelf Grid */}
        {books.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3
                className="text-xs font-semibold tracking-widest uppercase"
                style={{ color: 'var(--reader-muted)' }}
              >
                Library ({books.length})
              </h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void onTrySample()}
                  className="text-xs font-medium underline-offset-4 hover:underline"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  + Sample Guide
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 text-xs font-semibold underline-offset-4 hover:underline"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Import File</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {books.map((b) => {
                const palette = getCoverPalette(b.title);
                const progress = getProgress(b);
                return (
                  <div key={b.id} className="group flex flex-col">
                    {/* Physical Book Cover */}
                    <div
                      onClick={() => onOpenBook(b)}
                      className="book-cover-card relative flex aspect-[3/4] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-r-lg rounded-l-xs p-4 pl-6 transition duration-200 group-hover:-translate-y-1"
                      style={{
                        background: palette.bg,
                        color: palette.text,
                      }}
                    >
                      <div className="book-cover-spine" />

                      <div className="flex items-center justify-between">
                        <span
                          className="text-[10px] font-semibold tracking-widest uppercase"
                          style={{ color: palette.accent }}
                        >
                          {b.format}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteBook(b.id);
                          }}
                          className="rounded-md p-1 opacity-0 transition hover:bg-black/30 group-hover:opacity-80"
                          title="Remove from shelf"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="my-auto py-2">
                        <div
                          className="mb-2 h-px w-8 opacity-50"
                          style={{ backgroundColor: palette.accent }}
                        />
                        <h4 className="font-editorial line-clamp-4 text-base font-medium leading-snug">
                          {b.title}
                        </h4>
                      </div>

                      {/* Subtle bottom progress bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] opacity-70">
                          <span>
                            {b.format === 'pdf'
                              ? `p. ${b.currentPage}/${b.totalPages || '?'}`
                              : `${progress}%`}
                          </span>
                          <span>{formatBytes(b.fileSize)}</span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${progress}%`,
                              backgroundColor: palette.accent,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
