import React, { useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Download,
  FileText,
  NotebookPen,
  Plus,
  Settings,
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
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className="min-h-screen px-4 py-6 sm:px-8"
      style={{
        backgroundColor: 'var(--reader-bg)',
        color: 'var(--reader-text)',
      }}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">LexiRead</h1>
              <p className="text-xs opacity-70">
                Offline-first PDF &amp; EPUB reader · English + Hindi meanings · S-Pen ready
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenDrawer('vocab')}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:border-indigo-500"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <BookMarked className="h-4 w-4 text-indigo-500" />
              <span>Wordbook ({vocabCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('notes')}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:border-indigo-500"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <NotebookPen className="h-4 w-4 text-amber-500" />
              <span>Notes ({notesCount})</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="rounded-xl border p-2 transition hover:border-indigo-500"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Dropzone / Quick Start */}
        <div
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
            dragging
              ? 'border-indigo-500 bg-indigo-500/10'
              : 'hover:border-indigo-400'
          }`}
          style={{
            backgroundColor: dragging ? undefined : 'var(--reader-surface)',
            borderColor: dragging ? undefined : 'var(--reader-border)',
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
          <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-500">
              <Upload className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold sm:text-lg">
                Drop any PDF or EPUB book here
              </h2>
              <p className="mt-1 text-xs opacity-70 sm:text-sm">
                No account required. Books stay private on your device and work offline.
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                <span>Open Book from Device</span>
              </button>
              <button
                type="button"
                onClick={() => void onTrySample()}
                className="flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:border-indigo-500"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Try Interactive Sample</span>
              </button>
            </div>
          </div>
        </div>

        {/* Library Grid */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider opacity-70">
              Your Books ({books.length})
            </h2>
          </div>

          {books.length === 0 ? (
            <div
              className="rounded-2xl border p-10 text-center text-sm opacity-65"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              Your library is empty. Open a PDF or EPUB above, or try the interactive sample book!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {books.map((b) => {
                const progress =
                  b.totalPages > 0
                    ? Math.min(100, Math.round((b.currentPage / b.totalPages) * 100))
                    : 0;
                return (
                  <div
                    key={b.id}
                    onClick={() => onOpenBook(b)}
                    className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-500 hover:shadow-md"
                    style={{
                      backgroundColor: 'var(--reader-surface)',
                      borderColor: 'var(--reader-border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/12 text-indigo-500">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold leading-snug">
                            {b.title}
                          </h3>
                          <p className="mt-0.5 text-xs opacity-65">
                            {b.format.toUpperCase()} · {formatBytes(b.fileSize)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteBook(b.id);
                        }}
                        className="rounded-lg p-1.5 opacity-40 transition hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                        title="Remove book"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-[11px] opacity-70">
                        <span>
                          {b.format === 'pdf'
                            ? `Page ${b.currentPage} of ${b.totalPages || '?'}`
                            : `${progress}% read`}
                        </span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
