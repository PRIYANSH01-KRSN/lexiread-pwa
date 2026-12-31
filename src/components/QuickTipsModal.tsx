import React from 'react';
import {
  BookOpen,
  Gauge,
  HelpCircle,
  Image,
  Languages,
  Maximize2,
  Moon,
  PenTool,
  X,
} from 'lucide-react';

interface QuickTipsModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    step: '01',
    icon: BookOpen,
    title: 'Open PDF, EPUB or Comic — 100% Private',
    desc: 'Import any file from your device (no login needed). Everything stays offline on your device and you can install ReadDeck like a native app.',
  },
  {
    step: '02',
    icon: Languages,
    title: 'Get Instant English & Hindi Meaning',
    desc: 'Select or long-press any word or sentence → tap Meaning at the bottom for Google-style English definitions, audio pronunciation & Hindi meaning. Save words to build Flashcards.',
  },
  {
    step: '03',
    icon: Moon,
    title: 'Kindle Night, Fonts & Warm Light',
    desc: 'Kindle Night (OLED black) with Literata font is on by default. Tap Moon/Sun anytime to toggle Day/Night, or open Themes to tweak fonts (Crimson, Atkinson), Warm Light & Dimmer.',
  },
  {
    step: '04',
    icon: Maximize2,
    title: 'Go True Fullscreen on Tablet & Mobile',
    desc: 'Tap the Maximize icon in the reader toolbar to hide your phone/tablet status bar (time, battery), bottom navigation bar, and toolbars for pure book immersion.',
  },
  {
    step: '05',
    icon: Gauge,
    title: 'Train Your Pace & Use Reading Pointer',
    desc: 'Open Speed to measure your natural reading pace (WPM) with your cursor and save custom profiles. Then tap Pointer to glide word-by-word with auto-scroll & auto page-turn.',
  },
  {
    step: '06',
    icon: Image,
    title: 'Comics, 3D Page Flip & 60fps Zoom',
    desc: 'Turn on Comic mode for true original artwork colors and zero-gap vertical strip scrolling. Use Flip mode for realistic 3D page turns and smooth pinch-zoom that never flips accidentally while zoomed in.',
  },
  {
    step: '07',
    icon: PenTool,
    title: 'S-Pen, Margin Notes & Export',
    desc: 'In Arrow mode, S-Pen marks auto-fade in 1.5s (switch to Select Only or Permanent in Settings). Pick Highlighter/Pen for permanent ink, or select a paragraph → Add to Notes and export as .md or CSV.',
  },
];

export const QuickTipsModal: React.FC<QuickTipsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div
        className="animate-folio max-h-[88vh] w-full max-w-xl overflow-y-auto border p-6 shadow-2xl"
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
            <div>
              <h2 className="font-display text-2xl font-semibold leading-none">
                Improve Your Reading Experience
              </h2>
              <p className="font-mono-meta mt-1 text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--reader-muted)' }}>
                Quick step-by-step guide to every ReadDeck feature
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-65 hover:opacity-100"
            aria-label="Close guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--reader-border)' }}>
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex gap-3.5 py-3.5 first:pt-1"
                style={{ borderColor: 'var(--reader-border)' }}
              >
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 flex-col items-center justify-center border"
                  style={{
                    borderColor: 'var(--reader-border)',
                    backgroundColor: 'var(--reader-accent-soft)',
                    color: 'var(--reader-accent)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="font-mono-meta text-[8px] leading-none opacity-80">
                    {item.step}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--reader-muted)' }}>
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Laptop Shortcuts Strip */}
        <div
          className="mt-4 border p-3 text-[11px]"
          style={{
            backgroundColor: 'var(--reader-surface)',
            borderColor: 'var(--reader-border)',
            color: 'var(--reader-muted)',
          }}
        >
          <span className="font-mono-meta mr-2 uppercase tracking-wider font-semibold" style={{ color: 'var(--reader-accent)' }}>
            Laptop Keys:
          </span>
          <b>Space / Shift+Space</b> scroll · <b>J / K</b> line step · <b>← / →</b> flip · <b>P</b> auto-scroll · <b>+ / −</b> zoom · <b>2-finger swipe</b> flip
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
