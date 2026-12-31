import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Languages,
  Loader2,
  NotebookPen,
  Sparkles,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import type { LookupResult } from '../types';

interface DictionaryCardProps {
  query: string;
  contextSentence?: string;
  loading: boolean;
  result: LookupResult | null;
  onClose: () => void;
  onLookupWord: (word: string) => void;
  onSaveVocab: (result: LookupResult) => Promise<void>;
  onAddToNotes: (quote: string) => void;
}

export const DictionaryCard: React.FC<DictionaryCardProps> = ({
  query,
  contextSentence,
  loading,
  result,
  onClose,
  onLookupWord,
  onSaveVocab,
  onAddToNotes,
}) => {
  const [saved, setSaved] = useState(false);

  const playAudio = () => {
    if (result?.audioUrl) {
      const audio = new Audio(result.audioUrl);
      void audio.play();
    } else if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(result?.query || query);
      utter.lang = 'en-US';
      window.speechSynthesis.speak(utter);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    await onSaveVocab(result);
    setSaved(true);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-0 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[420px] sm:p-0">
      <div
        className="max-h-[75vh] w-full overflow-y-auto rounded-t-2xl border shadow-2xl sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b px-5 py-4 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--reader-surface)',
            borderColor: 'var(--reader-border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-xl font-bold tracking-tight">
                {result?.query || query}
              </h3>
              {result?.phonetic && (
                <span
                  className="text-sm font-normal"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  {result.phonetic}
                </span>
              )}
              <button
                type="button"
                onClick={playAudio}
                title="Pronounce"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-500 transition hover:bg-indigo-500/20"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            {result?.fromCache && (
              <span className="mt-0.5 inline-block text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Available offline (cached)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm opacity-75">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
              <span>Looking up English &amp; Hindi meaning...</span>
            </div>
          ) : result?.offlineUnavailable ? (
            <div className="flex items-center gap-3 rounded-xl border border-amber-300/60 bg-amber-500/10 p-4 text-sm">
              <WifiOff className="h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">You are offline</p>
                <p className="opacity-80">
                  This word hasn&apos;t been cached yet. Once looked up online, it stays available offline.
                </p>
              </div>
            </div>
          ) : result ? (
            <>
              {/* Hindi Meaning Box */}
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-500">
                  <Languages className="h-3.5 w-3.5" />
                  <span>Hindi Meaning</span>
                </div>
                <p className="text-lg font-semibold leading-snug">
                  {result.hindiTranslation || 'Translation unavailable'}
                </p>
              </div>

              {/* Optional AI Context Note */}
              {result.aiContextNote && (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-sm">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Context Explanation</span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">
                    {result.aiContextNote}
                  </p>
                </div>
              )}

              {/* English Definitions (Google-style) */}
              {result.meanings.length > 0 ? (
                <div className="space-y-3">
                  {result.meanings.map((m, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <span className="inline-block rounded-md bg-black/5 px-2 py-0.5 text-xs font-semibold italic dark:bg-white/10">
                        {m.partOfSpeech}
                      </span>
                      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                        {m.definitions.map((d, dIdx) => (
                          <li key={dIdx}>
                            <p>{d.definition}</p>
                            {d.example && (
                              <p
                                className="mt-0.5 text-xs italic"
                                style={{ color: 'var(--reader-muted)' }}
                              >
                                &ldquo;{d.example}&rdquo;
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              ) : (
                !result.isPhrase && (
                  <p className="text-sm opacity-70">
                    No English dictionary entry found for this word, but Hindi translation is shown above.
                  </p>
                )
              )}

              {/* Synonyms */}
              {result.synonyms.length > 0 && (
                <div>
                  <p
                    className="mb-1.5 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--reader-muted)' }}
                  >
                    Similar Words
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.synonyms.map((syn) => (
                      <button
                        key={syn}
                        type="button"
                        onClick={() => onLookupWord(syn)}
                        className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition hover:border-indigo-500 hover:text-indigo-500"
                        style={{ borderColor: 'var(--reader-border)' }}
                      >
                        {syn}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Context quote preview */}
              {contextSentence && contextSentence !== result.query && (
                <div
                  className="rounded-lg border px-3 py-2 text-xs italic"
                  style={{
                    borderColor: 'var(--reader-border)',
                    color: 'var(--reader-muted)',
                  }}
                >
                  From book: &ldquo;{contextSentence}&rdquo;
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saved}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    saved
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {saved ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Saved to Wordbook</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-4 w-4" />
                      <span>Save to Wordbook</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onAddToNotes(contextSentence || result.query)}
                  className="flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition hover:bg-black/5"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <NotebookPen className="h-4 w-4" />
                  <span>Note</span>
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
