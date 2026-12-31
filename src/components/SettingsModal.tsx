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
        className="w-full max-w-md rounded-2xl border p-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-bold">
            <Settings className="h-4 w-4 text-indigo-500" />
            <span>Reader Settings</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Theme Picker */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-70">
              Reading Theme
            </p>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                    theme === t.id
                      ? 'border-indigo-600 ring-2 ring-indigo-500/30'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: t.bg,
                    color: t.text,
                    borderColor: theme === t.id ? '#4f46e5' : 'var(--reader-border)',
                  }}
                >
                  <span
                    className="h-4 w-4 rounded-full border"
                    style={{ backgroundColor: t.bg, borderColor: t.text }}
                  />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Auto S-Pen Mode */}
          <div
            className="flex items-start justify-between gap-3 rounded-xl border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="flex gap-2.5">
              <PenTool className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <div>
                <p className="text-sm font-semibold">Auto S-Pen / Stylus Mode</p>
                <p className="text-xs opacity-70">
                  Automatically draw/highlight with S-Pen while fingers continue to scroll and pinch-zoom.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoSPen}
              onChange={(e) => onAutoSPenChange(e.target.checked)}
              className="mt-1 h-4 w-4 accent-indigo-600"
            />
          </div>

          {/* Optional AI Context Key */}
          <div
            className="rounded-xl border p-3.5"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>Optional AI Context Key (Gemini)</span>
            </div>
            <p className="mb-2.5 text-xs opacity-70">
              Free dictionary &amp; Hindi translation work out-of-the-box. Add a Gemini API key (stored only on your device) for smart idiom &amp; sentence-context explanations.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                className="flex-1 rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--reader-border)' }}
              />
              <button
                type="button"
                onClick={handleSaveKey}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save
              </button>
            </div>
            {savedKeyMsg && (
              <p className="mt-1.5 text-xs font-medium text-emerald-500">
                Saved locally!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
