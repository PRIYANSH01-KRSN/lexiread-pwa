import React, { useState } from 'react';
import { NotebookPen, X } from 'lucide-react';

interface AddNoteModalProps {
  quote: string;
  pageLabel: string;
  onSave: (quote: string, note: string, color: string) => Promise<void>;
  onClose: () => void;
}

const NOTE_COLORS = ['#facc15', '#4ade80', '#60a5fa', '#f472b6', '#fb923c'];

export const AddNoteModal: React.FC<AddNoteModalProps> = ({
  quote,
  pageLabel,
  onSave,
  onClose,
}) => {
  const [note, setNote] = useState('');
  const [color, setColor] = useState(NOTE_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave(quote, note.trim(), color);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border p-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-surface)',
          borderColor: 'var(--reader-border)',
          color: 'var(--reader-text)',
        }}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <NotebookPen className="h-4 w-4 text-indigo-500" />
            <span>Add to Notes ({pageLabel})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <blockquote
          className="mb-3 max-h-32 overflow-y-auto border-l-4 pl-3 text-sm italic opacity-85"
          style={{ borderColor: color }}
        >
          &ldquo;{quote}&rdquo;
        </blockquote>

        <div className="mb-3 flex items-center gap-2">
          <span className="text-xs font-medium opacity-70">Tag color:</span>
          {NOTE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`h-6 w-6 rounded-full border-2 transition ${
                color === c ? 'scale-110 border-indigo-600' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Write your thoughts or summary (optional)..."
          rows={3}
          className="w-full rounded-xl border bg-transparent p-3 text-sm outline-none focus:border-indigo-500"
          style={{ borderColor: 'var(--reader-border)' }}
        />

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-4 py-2 text-sm font-medium"
            style={{ borderColor: 'var(--reader-border)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </form>
    </div>
  );
};
