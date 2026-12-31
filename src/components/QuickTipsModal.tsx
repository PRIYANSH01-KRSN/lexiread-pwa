import React from 'react';
import {
  BookOpen,
  Gauge,
  HelpCircle,
  Image,
  Languages,
  Moon,
  PenTool,
  X,
} from 'lucide-react';

interface QuickTipsModalProps {
  open: boolean;
  onClose: () => void;
}

const TIPS = [
  {
    icon: Languages,
    title: 'Instant English & Hindi Meaning',
    desc: 'Select or long-press any word or sentence → tap Meaning at the bottom for definitions, pronunciation & Hindi.',
  },
  {
    icon: Moon,
    title: 'Kindle Night, Warmth & Fonts',
    desc: 'Tap the Moon/Sun icon for instant OLED black. Open Themes/Settings to change fonts (Literata, Atkinson), Warm Light & Dimmer.',
  },
  {
    icon: Gauge,
    title: 'Reading Pointer & Speed Trainer',
    desc: 'Tap Pointer to glide word-by-word with auto-scroll & auto page-turn. Use Speed to calibrate & save your own WPM.',
  },
  {
    icon: Image,
    title: 'Comics & Illustrated Books',
    desc: 'Turn on Comic mode for true original artwork colors and seamless zero-gap vertical scrolling.',
  },
  {
    icon: PenTool,
    title: 'S-Pen, Highlighter & Notes',
    desc: 'Pick Highlighter/Pen (or just write with your S-Pen). Select any paragraph → Add to Notes, then export to Markdown.',
  },
  {
    icon: BookOpen,
    title: 'Laptop & Tablet Shortcuts',
    desc: 'Laptop: Space/Shift+Space to scroll, J/K or Arrows, P for Auto-Scroll, 2-finger swipe to flip. Tablet: 2-finger pinch to zoom.',
  },
];

export const QuickTipsModal: React.FC<QuickTipsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="animate-folio max-h-[86vh] w-full max-w-lg overflow-y-auto border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        <div
          className="mb-4 flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
            <h2 className="font-display text-2xl font-semibold">Quick Guide &amp; Tips</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-65 hover:opacity-100"
            aria-label="Close tips"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--reader-border)' }}>
          {TIPS.map((tip, idx) => {
            const Icon = tip.icon;
            return (
              <div
                key={idx}
                className="flex gap-3.5 py-3.5 first:pt-1"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border"
                  style={{
                    borderColor: 'var(--reader-border)',
                    backgroundColor: 'var(--reader-accent-soft)',
                    color: 'var(--reader-accent)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{tip.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--reader-muted)' }}>
                    {tip.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-primary mt-5 w-full py-2.5 text-xs uppercase tracking-wider"
        >
          Got it, start reading
        </button>
      </div>
    </div>
  );
};
