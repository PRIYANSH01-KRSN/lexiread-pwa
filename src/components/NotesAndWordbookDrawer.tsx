import React, { useState } from 'react';
import {
  BookMarked,
  Download,
  GraduationCap,
  NotebookPen,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { BookNote, VocabEntry } from '../types';

interface NotesAndWordbookDrawerProps {
  open: boolean;
  initialTab?: 'notes' | 'vocab';
  bookTitle?: string;
  notes: BookNote[];
  vocab: VocabEntry[];
  onClose: () => void;
  onDeleteNote: (id: string) => Promise<void>;
  onDeleteVocab: (id: string) => Promise<void>;
}

export const NotesAndWordbookDrawer: React.FC<NotesAndWordbookDrawerProps> = ({
  open,
  initialTab = 'notes',
  bookTitle,
  notes,
  vocab,
  onClose,
  onDeleteNote,
  onDeleteVocab,
}) => {
  const [tab, setTab] = useState<'notes' | 'vocab'>(initialTab);
  const [quizMode, setQuizMode] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  if (!open) return null;

  const exportNotesMarkdown = () => {
    const lines = [
      `# ${bookTitle ? `Notes — ${bookTitle}` : 'ReadDeck Notes'}`,
      `Exported on ${new Date().toLocaleDateString()}`,
      '',
    ];
    for (const n of notes) {
      lines.push(`## ${n.bookTitle} (${n.pageLabel})`);
      if (n.quote) lines.push(`> ${n.quote}`);
      if (n.note) lines.push(`\n**Note:** ${n.note}`);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `readdeck-notes-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportVocabCsv = () => {
    const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const rows = [
      ['Word', 'Phonetic', 'Hindi Meaning', 'English Definition', 'Context Sentence', 'Book'].join(','),
      ...vocab.map((v) =>
        [
          escape(v.word),
          escape(v.phonetic || ''),
          escape(v.hindiMeaning),
          escape(v.englishDefinition),
          escape(v.contextSentence || ''),
          escape(v.bookTitle || ''),
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `readdeck-wordbook-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    }
  };

  const currentCard = vocab[quizIndex];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div
        className="animate-folio flex h-[100dvh] w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div className="segmented-group">
            <button
              type="button"
              onClick={() => {
                setTab('notes');
                setQuizMode(false);
              }}
              className={`segmented-item ${tab === 'notes' ? 'segmented-item-active' : ''}`}
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>Notes ({notes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('vocab')}
              className={`segmented-item ${tab === 'vocab' ? 'segmented-item-active' : ''}`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>Lexicon ({vocab.length})</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-70 hover:opacity-100"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-toolbar */}
        <div
          className="flex items-center justify-between border-b px-4 py-2.5 text-xs"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          {tab === 'notes' ? (
            <>
              <span className="font-mono-meta text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                Margin Notes
              </span>
              <button
                type="button"
                disabled={notes.length === 0}
                onClick={exportNotesMarkdown}
                className="btn-surface px-2.5 py-1 text-xs disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
                <span>Export .md</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={() => {
                  setQuizMode((q) => !q);
                  setQuizIndex(0);
                  setShowAnswer(false);
                }}
                className={quizMode ? 'btn-accent px-2.5 py-1 text-xs disabled:opacity-40' : 'btn-surface px-2.5 py-1 text-xs disabled:opacity-40'}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>{quizMode ? 'Exit Quiz' : 'Flashcards'}</span>
              </button>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={exportVocabCsv}
                className="btn-surface px-2.5 py-1 text-xs disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
                <span>Export CSV</span>
              </button>
            </>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'notes' ? (
            notes.length === 0 ? (
              <div className="py-16 text-center text-sm" style={{ color: 'var(--reader-muted)' }}>
                <p className="font-editorial text-lg italic">No notes yet.</p>
                <p className="mt-1 text-xs">
                  Select any sentence or paragraph in your book and tap <b>Add to Notes</b>.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="border p-3.5"
                    style={{
                      backgroundColor: 'var(--reader-surface)',
                      borderColor: 'var(--reader-border)',
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span
                        className="font-mono-meta text-[10px] uppercase tracking-wider font-medium"
                        style={{ color: 'var(--reader-accent)' }}
                      >
                        {n.bookTitle} · {n.pageLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(n.id)}
                        className="btn-icon p-1 text-rose-500 opacity-75 hover:opacity-100"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {n.quote && (
                      <blockquote
                        className="font-editorial border-l-2 pl-3 text-[15px] italic leading-relaxed"
                        style={{ borderColor: n.color || 'var(--reader-accent)' }}
                      >
                        &ldquo;{n.quote}&rdquo;
                      </blockquote>
                    )}
                    {n.note && <p className="mt-2 text-sm leading-snug">{n.note}</p>}
                  </div>
                ))}
              </div>
            )
          ) : quizMode && currentCard ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 py-6">
              <span className="font-mono-meta text-[11px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
                Card {quizIndex + 1} / {vocab.length}
              </span>
              <div
                onClick={() => setShowAnswer((s) => !s)}
                className="flex min-h-[240px] w-full cursor-pointer flex-col items-center justify-center border p-6 text-center transition"
                style={{
                  backgroundColor: 'var(--reader-surface)',
                  borderColor: 'var(--reader-border-strong)',
                }}
              >
                <h4 className="font-display text-3xl font-semibold">{currentCard.word}</h4>
                {currentCard.phonetic && (
                  <p className="font-mono-meta mt-1 text-xs" style={{ color: 'var(--reader-muted)' }}>
                    {currentCard.phonetic}
                  </p>
                )}
                {!showAnswer ? (
                  <p className="font-mono-meta mt-6 text-[10px] uppercase tracking-widest" style={{ color: 'var(--reader-accent)' }}>
                    Tap to reveal meaning
                  </p>
                ) : (
                  <div className="mt-5 w-full space-y-2 border-t pt-4" style={{ borderColor: 'var(--reader-border)' }}>
                    <p className="text-lg font-semibold" style={{ color: 'var(--reader-accent)' }}>
                      {currentCard.hindiMeaning}
                    </p>
                    <p className="font-editorial text-base leading-relaxed">
                      {currentCard.englishDefinition}
                    </p>
                  </div>
                )}
              </div>
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuizIndex((i) => (i - 1 + vocab.length) % vocab.length);
                    setShowAnswer(false);
                  }}
                  className="btn-surface flex-1 py-2.5 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnswer((s) => !s)}
                  className="btn-surface px-3.5 py-2.5"
                  aria-label="Flip card"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizIndex((i) => (i + 1) % vocab.length);
                    setShowAnswer(false);
                  }}
                  className="btn-primary flex-1 py-2.5 text-xs"
                >
                  Next Card
                </button>
              </div>
            </div>
          ) : vocab.length === 0 ? (
            <div className="py-16 text-center text-sm" style={{ color: 'var(--reader-muted)' }}>
              <p className="font-editorial text-lg italic">Your lexicon is empty.</p>
              <p className="mt-1 text-xs">
                Look up any word while reading and tap <b>Save to Lexicon</b>.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {vocab.map((v) => (
                <div
                  key={v.id}
                  className="border p-3.5"
                  style={{
                    backgroundColor: 'var(--reader-surface)',
                    borderColor: 'var(--reader-border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-xl font-semibold">{v.word}</span>
                        {v.phonetic && (
                          <span className="font-mono-meta text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                            {v.phonetic}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => speak(v.word)}
                          className="btn-icon p-1"
                          style={{ color: 'var(--reader-accent)' }}
                          aria-label="Pronounce word"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-sm font-semibold" style={{ color: 'var(--reader-accent)' }}>
                        {v.hindiMeaning}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteVocab(v.id)}
                      className="btn-icon p-1 text-rose-500 opacity-75 hover:opacity-100"
                      aria-label="Delete word"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {v.englishDefinition && (
                    <p className="font-editorial mt-1.5 text-sm leading-relaxed opacity-90">
                      {v.englishDefinition}
                    </p>
                  )}
                  {v.contextSentence && (
                    <p className="font-editorial mt-1.5 text-xs italic" style={{ color: 'var(--reader-muted)' }}>
                      &ldquo;{v.contextSentence}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
