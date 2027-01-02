import React, { useState } from 'react';
import {
  Atom,
  BookmarkPlus,
  Check,
  ExternalLink,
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
        className="animate-folio max-h-[78vh] w-full overflow-y-auto border shadow-2xl sm:rounded-md"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Print Dictionary Headword Header */}
        <div
          className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{
            backgroundColor: 'var(--reader-elevated)',
            borderColor: 'var(--reader-border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="font-display truncate text-3xl font-semibold tracking-tight leading-none">
                {result?.query || query}
              </h3>
              {result?.phonetic && (
                <span className="font-mono-meta text-xs" style={{ color: 'var(--reader-muted)' }}>
                  {result.phonetic}
                </span>
              )}
              <button
                type="button"
                onClick={playAudio}
                title="Pronounce"
                className="btn-icon h-7 w-7 border"
                style={{
                  borderColor: 'var(--reader-border)',
                  color: 'var(--reader-accent)',
                }}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {result?.fromCache && (
              <span className="font-mono-meta mt-1 inline-block text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Offline Cache
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-65 hover:opacity-100"
            aria-label="Close dictionary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-10 text-sm" style={{ color: 'var(--reader-muted)' }}>
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--reader-accent)' }} />
              <span className="font-editorial italic text-base">Consulting lexicon...</span>
            </div>
          ) : result?.offlineUnavailable ? (
            <div
              className="flex items-center gap-3 border p-4 text-sm"
              style={{ borderColor: 'var(--reader-border)' }}
            >
              <WifiOff className="h-5 w-5 shrink-0" style={{ color: 'var(--reader-accent)' }} />
              <div>
                <p className="font-semibold">Offline</p>
                <p className="text-xs opacity-75">
                  This word has not been cached yet. Look it up once while online to keep it forever.
                </p>
              </div>
            </div>
          ) : result ? (
            <>
              {/* Hindi Meaning — Clean Ruled Editorial Strip */}
              <div
                className="border-l-2 py-2 pl-4 pr-3"
                style={{
                  borderColor: 'var(--reader-accent)',
                  backgroundColor: 'var(--reader-accent-soft)',
                }}
              >
                <p
                  className="font-mono-meta text-[10px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--reader-accent)' }}
                >
                  Hindi · हिन्दी अर्थ
                </p>
                <p className="mt-1 text-lg font-semibold leading-snug">
                  {result.hindiTranslation || 'Translation unavailable'}
                </p>
              </div>

              {/* Optional AI Context Note */}
              {result.aiContextNote && (
                <div
                  className="border p-3.5 text-sm"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <div
                    className="font-mono-meta mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--reader-accent)' }}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>In This Context</span>
                  </div>
                  <p className="font-editorial whitespace-pre-line text-base leading-relaxed">
                    {result.aiContextNote}
                  </p>
                </div>
              )}

              {/* English Definitions — Oxford / Print Style (OR Full Line + Key Words for Phrases) */}
              {result.meanings.length > 0 ? (
                <div className="space-y-4">
                  {result.meanings.map((m, idx) => (
                    <div key={idx} className="space-y-1.5 border-b pb-3 last:border-b-0 last:pb-0" style={{ borderColor: 'var(--reader-border)' }}>
                      <span
                        className="font-editorial inline-block text-sm font-semibold italic"
                        style={{ color: 'var(--reader-accent)' }}
                      >
                        {m.partOfSpeech}
                      </span>
                      <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed">
                        {m.definitions.map((d, dIdx) => (
                          <li key={dIdx}>
                            <p className="font-editorial text-[16px] leading-snug">{d.definition}</p>
                            {d.example && (
                              <p
                                className="font-editorial mt-1 text-sm italic"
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
              ) : result.isPhrase ? (
                <div className="space-y-2.5">
                  <div
                    className="border p-3"
                    style={{
                      backgroundColor: 'var(--reader-surface)',
                      borderColor: 'var(--reader-border)',
                    }}
                  >
                    <p
                      className="font-mono-meta mb-1 text-[10px] uppercase tracking-[0.16em]"
                      style={{ color: 'var(--reader-muted)' }}
                    >
                      English Passage
                    </p>
                    <p className="font-editorial text-[15px] leading-relaxed">
                      {result.query}
                    </p>
                  </div>
                  {(() => {
                    const keyWords = Array.from(
                      new Set(
                        result.query
                          .split(/[^a-zA-Z]+/)
                          .filter((w) => w.length >= 6)
                      )
                    ).slice(0, 8);
                    if (keyWords.length === 0) return null;
                    return (
                      <div>
                        <p
                          className="font-mono-meta mb-1.5 text-[10px] uppercase tracking-[0.16em]"
                          style={{ color: 'var(--reader-muted)' }}
                        >
                          Tap Any Word for English Meaning
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {keyWords.map((kw) => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => onLookupWord(kw)}
                              className="btn-surface px-2.5 py-1 text-xs"
                            >
                              {kw}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <p className="font-editorial italic text-base" style={{ color: 'var(--reader-muted)' }}>
                  No English dictionary entry found, though the Hindi meaning is shown above.
                </p>
              )}

              {/* Science, Technology & Exam Concept Reference */}
              {result.wikiSummary && (
                <div
                  className="border p-3.5 text-sm"
                  style={{
                    backgroundColor: 'var(--reader-surface)',
                    borderColor: 'var(--reader-border)',
                  }}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span
                      className="font-mono-meta flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em]"
                      style={{ color: 'var(--reader-accent)' }}
                    >
                      <Atom className="h-3.5 w-3.5" />
                      <span>Science &amp; Concept Reference</span>
                    </span>
                    {result.wikiSummary.url && (
                      <a
                        href={result.wikiSummary.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-meta flex items-center gap-1 text-[10px] uppercase tracking-wider hover:underline"
                        style={{ color: 'var(--reader-muted)' }}
                      >
                        <span>Read More</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {result.wikiSummary.description && (
                    <p className="text-xs font-semibold opacity-80">
                      {result.wikiSummary.description}
                    </p>
                  )}
                  <p className="font-editorial mt-1.5 text-[15px] leading-relaxed">
                    {result.wikiSummary.extract}
                  </p>
                </div>
              )}

              {/* Synonyms */}
              {result.synonyms.length > 0 && (
                <div>
                  <p
                    className="font-mono-meta mb-2 text-[10px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--reader-muted)' }}
                  >
                    See Also
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.synonyms.map((syn) => (
                      <button
                        key={syn}
                        type="button"
                        onClick={() => onLookupWord(syn)}
                        className="btn-surface px-2.5 py-0.5 text-xs"
                      >
                        {syn}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Context quote preview + 1-Tap Full Sentence Translation */}
              {contextSentence && contextSentence !== result.query && (
                <div
                  className="border-t pt-3 space-y-2"
                  style={{ borderColor: 'var(--reader-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-meta text-[10px] uppercase tracking-[0.16em]"
                      style={{ color: 'var(--reader-muted)' }}
                    >
                      Line / Paragraph Context
                    </span>
                    <button
                      type="button"
                      onClick={() => onLookupWord(contextSentence)}
                      className="btn-surface px-2.5 py-0.5 text-[11px]"
                      style={{ color: 'var(--reader-accent)' }}
                    >
                      Translate Full Line
                    </button>
                  </div>
                  <p
                    className="font-editorial text-sm italic leading-relaxed"
                    style={{ color: 'var(--reader-muted)' }}
                  >
                    &ldquo;{contextSentence}&rdquo;
                  </p>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saved}
                  className="btn-primary flex-1 px-4 py-2.5 text-xs uppercase tracking-wider disabled:opacity-80"
                  style={
                    saved
                      ? { backgroundColor: '#166534', borderColor: '#166534', color: '#ffffff' }
                      : undefined
                  }
                >
                  {saved ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Saved to Lexicon</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>Save to Lexicon</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onAddToNotes(contextSentence || result.query)}
                  className="btn-surface px-4 py-2.5 text-xs"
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
