import React, { useMemo, useRef, useState } from 'react';
import { Check, Gauge, MousePointer2, Play, RotateCcw, Square, Trash2, X } from 'lucide-react';
import {
  DEFAULT_PRESETS,
  deleteSpeedProfile,
  getSavedSpeedProfiles,
  saveSpeedProfile,
  type SpeedProfile,
} from '../services/speedProfiles';

interface SpeedTrainerModalProps {
  open: boolean;
  currentWpm: number;
  onSelectWpm: (wpm: number) => void;
  onClose: () => void;
}

const CALIBRATION_TEXT =
  'Reading at your own natural rhythm allows your mind to absorb ideas without fatigue. Move your eyes or cursor steadily across each phrase, pausing only when a concept feels worth savoring. Over a few sessions, your comfortable pace becomes second nature, letting you glide through chapters effortlessly while keeping full comprehension.';

export const SpeedTrainerModal: React.FC<SpeedTrainerModalProps> = ({
  open,
  currentWpm,
  onSelectWpm,
  onClose,
}) => {
  const [customProfiles, setCustomProfiles] = useState<SpeedProfile[]>(() =>
    getSavedSpeedProfiles()
  );
  const [mode, setMode] = useState<'timer' | 'cursor'>('cursor');
  const [training, setTraining] = useState(false);
  const [measuredWpm, setMeasuredWpm] = useState<number | null>(null);
  const [profileName, setProfileName] = useState('');
  const [cursorWordIdx, setCursorWordIdx] = useState<number>(-1);

  const startTimeRef = useRef<number>(0);
  const words = useMemo(() => CALIBRATION_TEXT.split(/\s+/), []);

  if (!open) return null;

  const startTraining = () => {
    startTimeRef.current = performance.now();
    setTraining(true);
    setMeasuredWpm(null);
    setCursorWordIdx(0);
  };

  const finishTraining = (wordCountOverride?: number) => {
    if (!training) return;
    const elapsedMin = (performance.now() - startTimeRef.current) / 60000;
    const count = wordCountOverride ?? words.length;
    setTraining(false);
    if (elapsedMin > 0.02) {
      const wpm = Math.min(550, Math.max(60, Math.round(count / elapsedMin)));
      setMeasuredWpm(wpm);
    }
  };

  const handleCursorWordHover = (idx: number) => {
    if (!training || mode !== 'cursor') return;
    if (idx > cursorWordIdx) {
      setCursorWordIdx(idx);
      if (idx === words.length - 1) {
        finishTraining(words.length);
      }
    }
  };

  const handleSaveMeasured = () => {
    if (!measuredWpm) return;
    const name = profileName.trim() || `My Pace (${measuredWpm} WPM)`;
    saveSpeedProfile(name, measuredWpm);
    setCustomProfiles(getSavedSpeedProfiles());
    onSelectWpm(measuredWpm);
    setProfileName('');
    setMeasuredWpm(null);
  };

  const handleDelete = (id: string) => {
    deleteSpeedProfile(id);
    setCustomProfiles(getSavedSpeedProfiles());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-6"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5" style={{ color: 'var(--reader-accent)' }} />
            <h2 className="font-editorial text-xl font-semibold">
              Reading Speed Trainer &amp; Profiles
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Training Section */}
        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--reader-surface)',
            borderColor: 'var(--reader-border)',
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
              Calibrate Your Speed
            </span>
            <div className="segmented-group">
              <button
                type="button"
                onClick={() => {
                  setMode('cursor');
                  setTraining(false);
                }}
                className={`segmented-item ${mode === 'cursor' ? 'segmented-item-active' : ''}`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                <span>Cursor Pace</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('timer');
                  setTraining(false);
                }}
                className={`segmented-item ${mode === 'timer' ? 'segmented-item-active' : ''}`}
              >
                <Play className="h-3.5 w-3.5" />
                <span>Read Timer</span>
              </button>
            </div>
          </div>

          <p className="mb-3 text-xs" style={{ color: 'var(--reader-muted)' }}>
            {mode === 'cursor'
              ? 'Click Start, then glide your mouse or finger across each word at your natural reading speed. When you reach the last word, your exact WPM is saved.'
              : 'Click Start, read the passage silently at your comfortable pace, and click Finish.'}
          </p>

          {/* Passage */}
          <div
            onTouchMove={(e) => {
              if (!training || mode !== 'cursor') return;
              const touch = e.touches[0];
              if (!touch) return;
              const el = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
              const idxStr = el?.dataset?.wordIdx;
              if (idxStr !== undefined) {
                handleCursorWordHover(Number(idxStr));
              }
            }}
            className="font-editorial mb-4 rounded-xl border p-4 text-base leading-relaxed select-none"
            style={{
              backgroundColor: 'var(--reader-elevated)',
              borderColor: 'var(--reader-border)',
              touchAction: training && mode === 'cursor' ? 'none' : 'auto',
            }}
          >
            {words.map((w, i) => {
              const isPassed = training && mode === 'cursor' && i <= cursorWordIdx;
              const isCurrent = training && mode === 'cursor' && i === cursorWordIdx;
              return (
                <span
                  key={i}
                  data-word-idx={i}
                  onMouseEnter={() => handleCursorWordHover(i)}
                  onPointerMove={() => handleCursorWordHover(i)}
                  className="inline-block rounded px-0.5 transition-colors"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--reader-accent)'
                      : isPassed
                        ? 'var(--reader-accent-soft)'
                        : 'transparent',
                    color: isCurrent ? 'var(--reader-accent-text)' : undefined,
                  }}
                >
                  {w}{' '}
                </span>
              );
            })}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!training ? (
              <button
                type="button"
                onClick={startTraining}
                className="btn-primary px-4 py-2 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{measuredWpm ? 'Retrain Speed' : 'Start Calibration'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => finishTraining()}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Finish &amp; Measure</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTraining(false);
                    setCursorWordIdx(-1);
                  }}
                  className="btn-surface px-3 py-2 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </>
            )}
          </div>

          {/* Result & Save Profile */}
          {measuredWpm !== null && (
            <div
              className="mt-4 rounded-xl border p-3.5"
              style={{
                borderColor: 'var(--reader-accent)',
                backgroundColor: 'var(--reader-accent-soft)',
              }}
            >
              <p className="text-sm font-bold">
                Your Measured Speed: {measuredWpm} WPM
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder={`Profile name (e.g. "Novel Pace")`}
                  className="flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--reader-elevated)',
                    borderColor: 'var(--reader-border)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleSaveMeasured}
                  className="btn-primary px-3.5 py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Save &amp; Use</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Saved Custom Profiles + Presets */}
        <div className="mt-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
            Select Speed Profile (Active: {currentWpm} WPM)
          </p>

          {customProfiles.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {customProfiles.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectWpm(p.wpm)}
                  className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 transition"
                  style={{
                    backgroundColor:
                      currentWpm === p.wpm ? 'var(--reader-accent-soft)' : 'var(--reader-surface)',
                    borderColor:
                      currentWpm === p.wpm ? 'var(--reader-accent)' : 'var(--reader-border)',
                  }}
                >
                  <div>
                    <p className="text-xs font-bold">{p.name}</p>
                    <p className="text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                      {p.wpm} WPM · Trained
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(p.id);
                    }}
                    className="btn-icon p-1 text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEFAULT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectWpm(p.wpm)}
                className="rounded-xl border px-3 py-2 text-left transition"
                style={{
                  backgroundColor:
                    currentWpm === p.wpm ? 'var(--reader-accent-soft)' : 'var(--reader-surface)',
                  borderColor:
                    currentWpm === p.wpm ? 'var(--reader-accent)' : 'var(--reader-border)',
                }}
              >
                <p className="text-xs font-bold">{p.name}</p>
                <p className="text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                  {p.wpm} WPM
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
