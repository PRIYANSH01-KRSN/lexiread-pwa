import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';

export interface TourStep {
  id: string;
  /** Value of `data-tour="..."` attribute to spotlight. Omit to show a centered card. */
  target?: string;
  title: string;
  description: string;
  actionHint?: string;
}

interface InteractiveTourProps {
  open: boolean;
  steps: TourStep[];
  stepIndex: number;
  stageLabel: string;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  onOpenAllTips?: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const InteractiveTour: React.FC<InteractiveTourProps> = ({
  open,
  steps,
  stepIndex,
  stageLabel,
  onNext,
  onPrev,
  onSkip,
  onOpenAllTips,
}) => {
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const step = steps[stepIndex];

  useLayoutEffect(() => {
    if (!open || !step) return;

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!step.target) {
        setTargetRect(null);
        return;
      }
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, step, stepIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
      if (e.key === 'ArrowRight') onNext();
      if (e.key === 'ArrowLeft' && stepIndex > 0) onPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stepIndex, onNext, onPrev, onSkip]);

  if (!open || !step) return null;

  const isLast = stepIndex === steps.length - 1;
  const pad = 6;

  // Responsive card positioning that never overflows the viewport
  const cardWidth = Math.min(340, viewport.w - 24);
  const estimatedCardHeight = 230;
  let cardTop: number;
  let cardLeft: number;

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height + pad);
    const spaceAbove = targetRect.top - pad;
    if (spaceBelow >= estimatedCardHeight || spaceBelow >= spaceAbove) {
      cardTop = Math.min(
        targetRect.top + targetRect.height + pad + 10,
        viewport.h - estimatedCardHeight - 12
      );
    } else {
      cardTop = Math.max(12, targetRect.top - pad - estimatedCardHeight - 10);
    }
    const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(12, Math.min(desiredLeft, viewport.w - cardWidth - 12));
  } else {
    cardTop = Math.max(16, (viewport.h - estimatedCardHeight) / 2);
    cardLeft = Math.max(12, (viewport.w - cardWidth) / 2);
  }

  return (
    <div
      className="fixed inset-0 z-[80] pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={`ReadDeck Guide: ${step.title}`}
    >
      {/* Dimmed backdrop when no element is spotlighted */}
      {!targetRect && (
        <div
          className="fixed inset-0 bg-black/65 transition-opacity duration-200 pointer-events-none"
        />
      )}

      {/* Spotlight cutout ring around the target element */}
      {targetRect && (
        <div
          className="fixed rounded-lg transition-all duration-200 pointer-events-none"
          style={{
            top: targetRect.top - pad,
            left: targetRect.left - pad,
            width: targetRect.width + pad * 2,
            height: targetRect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.68)',
            border: '2px solid var(--reader-accent)',
          }}
        />
      )}

      {/* Floating Guide Card */}
      <div
        className="fixed pointer-events-auto rounded-xl border p-4 shadow-2xl transition-all duration-200"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
            <span
              className="font-mono-meta text-[10px] uppercase tracking-wider font-semibold"
              style={{ color: 'var(--reader-accent)' }}
            >
              {stageLabel} · {stepIndex + 1}/{steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="btn-icon p-1 opacity-70 hover:opacity-100"
            title="Skip guide"
            aria-label="Skip guide"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="text-sm font-semibold leading-snug">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed opacity-85">{step.description}</p>

        {step.actionHint && (
          <p
            className="mt-2 rounded-md px-2.5 py-1.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--reader-pill)',
              color: 'var(--reader-accent)',
            }}
          >
            {step.actionHint}
          </p>
        )}

        {/* Step progress dots */}
        <div className="mt-3 flex items-center gap-1">
          {steps.map((s, idx) => (
            <span
              key={s.id}
              className="h-1 flex-1 rounded-full transition-all"
              style={{
                backgroundColor:
                  idx <= stepIndex ? 'var(--reader-accent)' : 'var(--reader-border)',
                opacity: idx === stepIndex ? 1 : idx < stepIndex ? 0.6 : 0.4,
              }}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={onPrev}
                className="btn-surface px-2.5 py-1.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSkip}
                className="text-[11px] opacity-65 hover:opacity-100 px-1 py-1"
              >
                Skip
              </button>
            )}
            {onOpenAllTips && (
              <button
                type="button"
                onClick={onOpenAllTips}
                className="text-[11px] underline opacity-65 hover:opacity-100 px-1 py-1"
              >
                All tips
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onNext}
            className="btn-primary px-3.5 py-1.5 text-xs"
          >
            {isLast ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Done</span>
              </>
            ) : (
              <>
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
