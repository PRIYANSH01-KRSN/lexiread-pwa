import React, { useState } from 'react';
import { PenTool, Settings, Sparkles, Sun, X } from 'lucide-react';
import type { ReaderTheme } from '../types';

interface SettingsModalProps {
  open: boolean;
  theme: ReaderTheme;
  autoSPen: boolean;
  sPenReadBehavior: 'fade' | 'off' | 'permanent';
  readingFont: string;
  warmth: number; // 0..100
  brightness: number; // 45..100
  onThemeChange: (t: ReaderTheme) => void;
  onAutoSPenChange: (v: boolean) => void;
  onSPenReadBehaviorChange: (b: 'fade' | 'off' | 'permanent') => void;
  onReadingFontChange: (f: string) => void;
  onWarmthChange: (w: number) => void;
  onBrightnessChange: (b: number) => void;
  onClose: () => void;
}

const THEMES: { id: ReaderTheme; label: string; bg: string; text: string }[] = [
  { id: 'sepia', label: 'Warm Parchment', bg: '#fbf7ee', text: '#1c1712' },
  { id: 'white', label: 'Gallery Cotton', bg: '#faf9f6', text: '#121211' },
  { id: 'gray', label: 'Archival Slate', bg: '#f1f2f3', text: '#171b22' },
  { id: 'dark', label: 'Kindle Night (OLED)', bg: '#000000', text: '#d8d3c8' },
];

const FONTS = [
  { id: 'literata', label: 'Literata', sub: 'Kindle-style', family: "'Literata', Georgia, serif" },
  { id: 'crimson', label: 'Crimson Pro', sub: 'Classic print', family: "'Crimson Pro', Georgia, serif" },
  { id: 'sans', label: 'Plus Jakarta', sub: 'Clean modern', family: "'Plus Jakarta Sans', sans-serif" },
  { id: 'atkinson', label: 'Atkinson', sub: 'Easy-read', family: "'Atkinson Hyperlegible', sans-serif" },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  theme,
  autoSPen,
  sPenReadBehavior,
  readingFont,
  warmth,
  brightness,
  onThemeChange,
  onAutoSPenChange,
  onSPenReadBehaviorChange,
  onReadingFontChange,
  onWarmthChange,
  onBrightnessChange,
  onClose,
}) => {
  const [geminiKey, setGeminiKey] = useState(
    () => localStorage.getItem('lexiread_gemini_key') || ''
  );
  const [savedKeyMsg, setSavedKeyMsg] = useState(false);

  if (!open) return null;

  const handleSaveKey = () => {
    if (geminiKey.trim()) {
      localStorage.setItem('lexiread_gemini_key', geminiKey.trim());
    } else {
      localStorage.removeItem('lexiread_gemini_key');
    }
    setSavedKeyMsg(true);
    setTimeout(() => setSavedKeyMsg(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className="animate-folio max-h-[88vh] w-full max-w-md overflow-y-auto border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        <div
          className="mb-5 flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--reader-border)' }}
        >
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
            <span className="font-display text-2xl font-semibold">Reader Comfort</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1.5 opacity-65 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Theme Picker */}
          <div>
            <p
              className="font-mono-meta mb-2.5 text-[10px] uppercase tracking-[0.18em]"
              style={{ color: 'var(--reader-muted)' }}
            >
              Paper &amp; Ink Theme
            </p>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  className="flex cursor-pointer items-center gap-2.5 border px-3 py-2.5 text-left text-xs font-semibold transition"
                  style={{
                    backgroundColor: t.bg,
                    color: t.text,
                    borderColor: theme === t.id ? 'var(--reader-accent)' : 'var(--reader-border)',
                    boxShadow: theme === t.id ? '0 0 0 1px var(--reader-accent)' : undefined,
                  }}
                >
                  <span
                    className="h-3.5 w-3.5 border"
                    style={{ backgroundColor: t.bg, borderColor: t.text }}
                  />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Kindle Reading Font Picker */}
          <div>
            <p
              className="font-mono-meta mb-2.5 text-[10px] uppercase tracking-[0.18em]"
              style={{ color: 'var(--reader-muted)' }}
            >
              Book Font (EPUB &amp; Notes)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onReadingFontChange(f.id)}
                  className="cursor-pointer border px-3 py-2 text-left transition"
                  style={{
                    backgroundColor:
                      readingFont === f.id ? 'var(--reader-accent-soft)' : 'var(--reader-surface)',
                    borderColor:
                      readingFont === f.id ? 'var(--reader-accent)' : 'var(--reader-border)',
                  }}
                >
                  <p className="text-sm font-medium" style={{ fontFamily: f.family }}>
                    {f.label}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--reader-muted)' }}>
                    {f.sub}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Kindle Warm Light & Dimmer */}
          <div
            className="space-y-3 border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Sun className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Kindle Warm Light &amp; Dimmer</span>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                <span>Warmth (Blue-Light Filter)</span>
                <span className="font-mono-meta">{warmth}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={warmth}
                onChange={(e) => onWarmthChange(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: 'var(--reader-accent)' }}
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                <span>Screen Dimmer</span>
                <span className="font-mono-meta">{brightness}%</span>
              </div>
              <input
                type="range"
                min={45}
                max={100}
                value={brightness}
                onChange={(e) => onBrightnessChange(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: 'var(--reader-accent)' }}
              />
            </div>
          </div>

          {/* Auto S-Pen Mode + Read-Mode Behavior */}
          <div
            className="space-y-3 border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-2.5">
                <PenTool className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--reader-accent)' }} />
                <div>
                  <p className="text-xs font-semibold">S-Pen in Arrow / Read Mode</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--reader-muted)' }}>
                    Choose what happens when you touch the page with an S-Pen while in Arrow mode.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoSPen}
                onChange={(e) => onAutoSPenChange(e.target.checked)}
                className="mt-1 h-4 w-4 cursor-pointer"
                style={{ accentColor: 'var(--reader-accent)' }}
                title="Enable Auto S-Pen"
              />
            </div>

            {autoSPen && (
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'fade', label: 'Auto-Fade (1.5s)' },
                    { id: 'off', label: 'Select Only' },
                    { id: 'permanent', label: 'Permanent' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSPenReadBehaviorChange(opt.id)}
                    className="cursor-pointer border px-2 py-1.5 text-[11px] font-semibold transition"
                    style={{
                      backgroundColor:
                        sPenReadBehavior === opt.id
                          ? 'var(--reader-accent-soft)'
                          : 'var(--reader-surface)',
                      borderColor:
                        sPenReadBehavior === opt.id
                          ? 'var(--reader-accent)'
                          : 'var(--reader-border)',
                      color:
                        sPenReadBehavior === opt.id
                          ? 'var(--reader-accent)'
                          : 'var(--reader-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional AI Context Key */}
          <div
            className="border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--reader-accent)' }} />
              <span>Optional AI Context Key (Gemini)</span>
            </div>
            <p className="mb-2.5 text-xs" style={{ color: 'var(--reader-muted)' }}>
              Free dictionary &amp; Hindi translation work out-of-the-box. Add a Gemini API key (stored only on your device) for smart idiom &amp; sentence-context explanations.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                className="flex-1 border bg-transparent px-3 py-1.5 text-xs outline-none"
                style={{ borderColor: 'var(--reader-border)' }}
              />
              <button
                type="button"
                onClick={handleSaveKey}
                className="btn-primary px-3.5 py-1.5 text-xs"
              >
                Save
              </button>
            </div>
            {savedKeyMsg && (
              <p className="mt-1.5 text-xs font-medium text-emerald-600">
                Saved locally!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
