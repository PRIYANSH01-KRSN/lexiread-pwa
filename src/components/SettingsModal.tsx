import React, { useState } from 'react';
import { PenTool, Settings, Sparkles, X } from 'lucide-react';
import type { ReaderTheme } from '../types';

interface SettingsModalProps {
  open: boolean;
  theme: ReaderTheme;
  autoSPen: boolean;
  onThemeChange: (t: ReaderTheme) => void;
  onAutoSPenChange: (v: boolean) => void;
  onClose: () => void;
}

const THEMES: { id: ReaderTheme; label: string; bg: string; text: string }[] = [
  { id: 'white', label: 'Crisp White', bg: '#ffffff', text: '#18181b' },
  { id: 'sepia', label: 'Warm Sepia', bg: '#fbf6ec', text: '#3b2f23' },
  { id: 'gray', label: 'Soft Gray', bg: '#f3f4f6', text: '#1f2937' },
  { id: 'dark', label: 'AMOLED Dark', bg: '#09090b', text: '#e4e4e7' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  theme,
  autoSPen,
  onThemeChange,
  onAutoSPenChange,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        className="animate-folio w-full max-w-md border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        <div className="mb-5 flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--reader-border)' }}>
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
            <span className="font-display text-2xl font-semibold">Reader Preferences</span>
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
            <p className="font-mono-meta mb-2.5 text-[10px] uppercase tracking-[0.18em]" style={{ color: 'var(--reader-muted)' }}>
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

          {/* Auto S-Pen Mode */}
          <div
            className="flex items-start justify-between gap-3 border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="flex gap-2.5">
              <PenTool className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--reader-accent)' }} />
              <div>
                <p className="text-xs font-semibold">Auto S-Pen / Stylus Mode</p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--reader-muted)' }}>
                  Automatically draw/highlight with S-Pen while fingers continue to scroll and pinch-zoom.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoSPen}
              onChange={(e) => onAutoSPenChange(e.target.checked)}
              className="mt-1 h-4 w-4 cursor-pointer"
              style={{ accentColor: 'var(--reader-accent)' }}
            />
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
