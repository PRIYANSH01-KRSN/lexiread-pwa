import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BookNote, BookRecord, LookupResult, PenStroke, VocabEntry } from '../types';

interface LexiReadDB extends DBSchema {
  books: {
    key: string;
    value: BookRecord;
    indexes: { 'by-lastOpened': number };
  };
  notes: {
    key: string;
    value: BookNote;
    indexes: { 'by-bookId': string; 'by-createdAt': number };
  };
  vocab: {
    key: string;
    value: VocabEntry;
    indexes: { 'by-word': string; 'by-createdAt': number };
  };
  strokes: {
    key: string;
    value: PenStroke;
    indexes: { 'by-book-page': [string, string] };
  };
  dictCache: {
    key: string;
    value: LookupResult & { cachedAt: number };
  };
}

let dbPromise: Promise<IDBPDatabase<LexiReadDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<LexiReadDB>('lexiread-db', 1, {
      upgrade(db) {
        const bookStore = db.createObjectStore('books', { keyPath: 'id' });
        bookStore.createIndex('by-lastOpened', 'lastOpenedAt');

        const noteStore = db.createObjectStore('notes', { keyPath: 'id' });
        noteStore.createIndex('by-bookId', 'bookId');
        noteStore.createIndex('by-createdAt', 'createdAt');

        const vocabStore = db.createObjectStore('vocab', { keyPath: 'id' });
        vocabStore.createIndex('by-word', 'word');
        vocabStore.createIndex('by-createdAt', 'createdAt');

        const strokeStore = db.createObjectStore('strokes', { keyPath: 'id' });
        strokeStore.createIndex('by-book-page', ['bookId', 'pageKey']);

        db.createObjectStore('dictCache', { keyPath: 'query' });
      },
    });
  }
  return dbPromise;
}

export const dbService = {
  async getAllBooks(): Promise<BookRecord[]> {
    const db = await getDB();
    const books = await db.getAllFromIndex('books', 'by-lastOpened');
    return books.reverse();
  },

  async getBook(id: string): Promise<BookRecord | undefined> {
    const db = await getDB();
    return db.get('books', id);
  },

  async saveBook(book: BookRecord): Promise<void> {
    const db = await getDB();
    await db.put('books', book);
  },

  async updateBookProgress(
    id: string,
    updates: Partial<Pick<BookRecord, 'currentPage' | 'totalPages' | 'epubCfi' | 'lastOpenedAt'>>
  ): Promise<void> {
    const db = await getDB();
    const existing = await db.get('books', id);
    if (!existing) return;
    await db.put('books', { ...existing, ...updates });
  },

  async deleteBook(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('books', id);
    // Clean up associated strokes
    const tx = db.transaction('strokes', 'readwrite');
    const allStrokes = await tx.store.getAll();
    for (const s of allStrokes) {
      if (s.bookId === id) {
        await tx.store.delete(s.id);
      }
    }
    await tx.done;
  },

  async getNotesByBook(bookId?: string): Promise<BookNote[]> {
    const db = await getDB();
    const notes = bookId
      ? await db.getAllFromIndex('notes', 'by-bookId', bookId)
      : await db.getAllFromIndex('notes', 'by-createdAt');
    return notes.sort((a, b) => b.createdAt - a.createdAt);
  },

  async saveNote(note: BookNote): Promise<void> {
    const db = await getDB();
    await db.put('notes', note);
  },

  async deleteNote(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('notes', id);
  },

  async getAllVocab(): Promise<VocabEntry[]> {
    const db = await getDB();
    const items = await db.getAllFromIndex('vocab', 'by-createdAt');
    return items.reverse();
  },

  async saveVocab(entry: VocabEntry): Promise<void> {
    const db = await getDB();
    await db.put('vocab', entry);
  },

  async deleteVocab(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('vocab', id);
  },

  async getStrokes(bookId: string, pageKey: string): Promise<PenStroke[]> {
    const db = await getDB();
    return db.getAllFromIndex('strokes', 'by-book-page', [bookId, pageKey]);
  },

  async saveStroke(stroke: PenStroke): Promise<void> {
    const db = await getDB();
    await db.put('strokes', stroke);
  },

  async deleteStroke(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('strokes', id);
  },

  async clearPageStrokes(bookId: string, pageKey: string): Promise<void> {
    const db = await getDB();
    const strokes = await db.getAllFromIndex('strokes', 'by-book-page', [bookId, pageKey]);
    const tx = db.transaction('strokes', 'readwrite');
    for (const s of strokes) {
      await tx.store.delete(s.id);
    }
    await tx.done;
  },

  async getCachedLookup(query: string): Promise<LookupResult | undefined> {
    const db = await getDB();
    const item = await db.get('dictCache', query.toLowerCase());
    if (!item) return undefined;
    return { ...item, fromCache: true };
  },

  async cacheLookup(result: LookupResult): Promise<void> {
    const db = await getDB();
    await db.put('dictCache', {
      ...result,
      query: result.query.toLowerCase(),
      cachedAt: Date.now(),
    });
  },
};
