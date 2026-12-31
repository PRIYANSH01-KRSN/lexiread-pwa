import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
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
    <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[420px]">
      <div
        className="max-h-[76vh] w-full overflow-y-auto rounded-t-2xl border shadow-2xl sm:rounded-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{
            backgroundColor: 'var(--reader-elevated)',
            borderColor: 'var(--reader-border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="font-editorial truncate text-2xl font-semibold tracking-tight">
                {result?.query || query}
              </h3>
              {result?.phonetic && (
                <span className="text-sm" style={{ color: 'var(--reader-muted)' }}>
                  {result.phonetic}
                </span>
              )}
              <button
                type="button"
                onClick={playAudio}
                title="Pronounce"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full transition hover:opacity-80"
                style={{
                  backgroundColor: 'var(--reader-accent-soft)',
                  color: 'var(--reader-accent)',
                }}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {result?.fromCache && (
              <span className="mt-0.5 inline-block text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Saved in offline dictionary
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-10 text-sm" style={{ color: 'var(--reader-muted)' }}>
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--reader-accent)' }} />
              <span>Consulting dictionary...</span>
            </div>
          ) : result?.offlineUnavailable ? (
            <div
              className="flex items-center gap-3 rounded-xl border p-4 text-sm"
              style={{ borderColor: 'var(--reader-border)' }}
            >
              <WifiOff className="h-5 w-5 shrink-0" style={{ color: 'var(--reader-accent)' }} />
              <div>
                <p className="font-semibold">You are offline</p>
                <p className="text-xs opacity-75">
                  This word hasn&apos;t been cached yet. Once looked up online, it stays available offline.
                </p>
              </div>
            </div>
          ) : result ? (
            <>
              {/* Hindi Meaning — Clean Editorial Accent Strip */}
              <div
                className="rounded-r-xl border-l-4 py-2.5 pl-4 pr-3"
                style={{
                  borderColor: 'var(--reader-accent)',
                  backgroundColor: 'var(--reader-accent-soft)',
                }}
              >
                <p
                  className="text-[10px] font-semibold uppercase tracking-widest"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  Hindi Meaning
                </p>
                <p className="mt-1 text-lg font-semibold leading-snug">
                  {result.hindiTranslation || 'Translation unavailable'}
                </p>
              </div>

              {/* Optional AI Context Note */}
              {result.aiContextNote && (
                <div
                  className="rounded-xl border p-3.5 text-sm"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <div
                    className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--reader-accent)' }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>In This Context</span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">
                    {result.aiContextNote}
                  </p>
                </div>
              )}

              {/* English Definitions */}
              {result.meanings.length > 0 ? (
                <div className="space-y-3.5">
                  {result.meanings.map((m, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <span
                        className="font-editorial inline-block text-xs font-semibold italic"
                        style={{ color: 'var(--reader-accent)' }}
                      >
                        {m.partOfSpeech}
                      </span>
                      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                        {m.definitions.map((d, dIdx) => (
                          <li key={dIdx}>
                            <p>{d.definition}</p>
                            {d.example && (
                              <p
                                className="font-editorial mt-0.5 text-sm italic"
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
                  <p className="text-sm" style={{ color: 'var(--reader-muted)' }}>
                    No English dictionary entry found for this word, but Hindi translation is shown above.
                  </p>
                )
              )}

              {/* Synonyms */}
              {result.synonyms.length > 0 && (
                <div>
                  <p
                    className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider"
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
                        className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition hover:opacity-75"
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
                  className="font-editorial border-t pt-2.5 text-xs italic"
                  style={{
                    borderColor: 'var(--reader-border)',
                    color: 'var(--reader-muted)',
                  }}
                >
                  &ldquo;{contextSentence}&rdquo;
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saved}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-80"
                  style={{
                    backgroundColor: saved ? '#15803d' : 'var(--reader-accent)',
                    color: saved ? '#ffffff' : 'var(--reader-accent-text)',
                  }}
                >
                  {saved ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Saved to Wordbook</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>Save to Wordbook</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onAddToNotes(contextSentence || result.query)}
                  className="flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition hover:opacity-80"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <NotebookPen className="h-3.5 w-3.5" />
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
