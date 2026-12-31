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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div className="flex gap-1 rounded-xl bg-black/5 p-1 dark:bg-white/5">
            <button
              type="button"
              onClick={() => {
                setTab('notes');
                setQuizMode(false);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'notes' ? 'bg-indigo-600 text-white shadow-sm' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <NotebookPen className="h-3.5 w-3.5" />
              <span>Notes ({notes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('vocab')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'vocab' ? 'bg-indigo-600 text-white shadow-sm' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>Wordbook ({vocab.length})</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-toolbar */}
        <div
          className="flex items-center justify-between border-b px-4 py-2 text-xs"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          {tab === 'notes' ? (
            <>
              <span style={{ color: 'var(--reader-muted)' }}>
                Saved highlights &amp; paragraphs
              </span>
              <button
                type="button"
                disabled={notes.length === 0}
                onClick={exportNotesMarkdown}
                className="flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2.5 py-1 font-semibold text-indigo-500 transition hover:bg-indigo-500/20 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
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
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition disabled:opacity-40 ${
                  quizMode
                    ? 'bg-amber-500 text-white'
                    : 'bg-amber-500/15 text-amber-600 hover:bg-amber-500/25'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>{quizMode ? 'Exit Flashcards' : 'Flashcard Quiz'}</span>
              </button>
              <button
                type="button"
                disabled={vocab.length === 0}
                onClick={exportVocabCsv}
                className="flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2.5 py-1 font-semibold text-indigo-500 transition hover:bg-indigo-500/20 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            </>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'notes' ? (
            notes.length === 0 ? (
              <div className="py-16 text-center text-sm opacity-60">
                Select any paragraph or sentence in your book and tap <b>Add to Notes</b> to save it here.
              </div>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border p-3.5 transition"
                    style={{ borderColor: 'var(--reader-border)' }}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-indigo-500">
                        {n.bookTitle} · {n.pageLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(n.id)}
                        className="rounded p-1 opacity-50 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {n.quote && (
                      <blockquote
                        className="border-l-4 pl-3 text-sm italic leading-relaxed"
                        style={{ borderColor: n.color || '#facc15' }}
                      >
                        &ldquo;{n.quote}&rdquo;
                      </blockquote>
                    )}
                    {n.note && <p className="mt-2 text-sm font-medium">{n.note}</p>}
                  </div>
                ))}
              </div>
            )
          ) : quizMode && currentCard ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 py-6">
              <span className="text-xs font-medium opacity-60">
                Card {quizIndex + 1} of {vocab.length}
              </span>
              <div
                onClick={() => setShowAnswer((s) => !s)}
                className="flex min-h-[240px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border p-6 text-center shadow-md transition hover:border-indigo-500"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <h4 className="text-2xl font-bold">{currentCard.word}</h4>
                {currentCard.phonetic && (
                  <p className="mt-1 text-sm opacity-60">{currentCard.phonetic}</p>
                )}
                {!showAnswer ? (
                  <p className="mt-6 text-xs font-medium text-indigo-500">
                    Tap card to reveal Hindi &amp; English meaning
                  </p>
                ) : (
                  <div className="mt-5 space-y-2 border-t pt-4 text-sm" style={{ borderColor: 'var(--reader-border)' }}>
                    <p className="text-lg font-semibold text-indigo-500">
                      {currentCard.hindiMeaning}
                    </p>
                    <p className="leading-relaxed opacity-85">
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
                  className="flex-1 rounded-xl border py-2.5 text-sm font-semibold"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnswer((s) => !s)}
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizIndex((i) => (i + 1) % vocab.length);
                    setShowAnswer(false);
                  }}
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
                >
                  Next Card
                </button>
              </div>
            </div>
          ) : vocab.length === 0 ? (
            <div className="py-16 text-center text-sm opacity-60">
              Look up any word while reading and tap <b>Save to Wordbook</b> to build your personal dictionary &amp; flashcards.
            </div>
          ) : (
            <div className="space-y-3">
              {vocab.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border p-3.5"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold">{v.word}</span>
                        {v.phonetic && (
                          <span className="text-xs opacity-60">{v.phonetic}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => speak(v.word)}
                          className="text-indigo-500 opacity-75 hover:opacity-100"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-indigo-500">
                        {v.hindiMeaning}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteVocab(v.id)}
                      className="rounded p-1 opacity-50 hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {v.englishDefinition && (
                    <p className="mt-1.5 text-xs leading-relaxed opacity-80">
                      {v.englishDefinition}
                    </p>
                  )}
                  {v.contextSentence && (
                    <p className="mt-1.5 text-[11px] italic opacity-60">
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
