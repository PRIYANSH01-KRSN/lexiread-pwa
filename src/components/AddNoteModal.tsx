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
        className="animate-folio w-full max-w-md border p-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--reader-elevated)',
          borderColor: 'var(--reader-border-strong)',
          color: 'var(--reader-text)',
        }}
      >
        <div className="mb-3 flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--reader-border)' }}>
          <div className="flex items-center gap-2 font-semibold">
            <NotebookPen className="h-4 w-4" style={{ color: 'var(--reader-accent)' }} />
            <span className="font-display text-xl">Add Note ({pageLabel})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon p-1 opacity-65 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <blockquote
          className="font-editorial mb-3 max-h-32 overflow-y-auto border-l-2 pl-3 text-base italic opacity-90"
          style={{ borderColor: color }}
        >
          &ldquo;{quote}&rdquo;
        </blockquote>

        <div className="mb-3 flex items-center gap-2">
          <span className="font-mono-meta text-[10px] uppercase tracking-wider" style={{ color: 'var(--reader-muted)' }}>
            Tag:
          </span>
          {NOTE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className="h-5 w-5 cursor-pointer rounded-full border-2 transition"
              style={{
                backgroundColor: c,
                borderColor: color === c ? 'var(--reader-text)' : 'transparent',
                transform: color === c ? 'scale(1.15)' : undefined,
              }}
            />
          ))}
        </div>

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Write your thoughts or summary (optional)..."
          rows={3}
          className="w-full border bg-transparent p-3 text-sm outline-none"
          style={{ borderColor: 'var(--reader-border)' }}
        />

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-surface px-4 py-2 text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </form>
    </div>
  );
};
