import { createClient, type User } from '@supabase/supabase-js';
import type { BookNote, BookRecord, VocabEntry } from '../types';
import { dbService } from './db';
import { getActiveWpm, getSavedSpeedProfiles, setActiveWpm, type SpeedProfile } from './speedProfiles';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://lefhfmdxuxrqmblsxpnq.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_mToi3eR-gGrUPDf5lMlXzw_v4lI2Z6I';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function getBookFingerprint(book: Pick<BookRecord, 'title' | 'format' | 'fileSize'>): string {
  return `${book.title.toLowerCase().trim()}::${book.format}::${book.fileSize}`;
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ user?: User | null; error?: string }> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { error: error.message };
  return { user: data.user };
}

export async function signUpWithPassword(
  email: string,
  password: string
): Promise<{ user?: User | null; needsEmailConfirm?: boolean; error?: string }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) return { error: error.message };
  if (data.user && !data.session) {
    return { user: data.user, needsEmailConfirm: true };
  }
  return { user: data.user, needsEmailConfirm: false };
}

export async function sendEmailOtp(email: string): Promise<{ error?: string }> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  return error ? { error: error.message } : {};
}

export async function verifyEmailOtp(
  email: string,
  token: string
): Promise<{ user?: User | null; error?: string }> {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: 'email',
  });
  if (error) return { error: error.message };
  return { user: data.user };
}

export async function signOutAccount(): Promise<void> {
  await supabase.auth.signOut();
}

export async function pushNoteToCloud(userId: string, n: BookNote): Promise<void> {
  await supabase.from('user_notes').upsert({
    user_id: userId,
    id: n.id,
    book_id: n.bookId,
    book_title: n.bookTitle,
    page_label: n.pageLabel,
    quote: n.quote,
    note: n.note,
    color: n.color,
    created_at: n.createdAt,
  });
}

export async function deleteNoteFromCloud(userId: string, id: string): Promise<void> {
  await supabase.from('user_notes').delete().eq('user_id', userId).eq('id', id);
}

export async function pushVocabToCloud(userId: string, v: VocabEntry): Promise<void> {
  await supabase.from('user_vocab').upsert({
    user_id: userId,
    id: v.id,
    word: v.word,
    phonetic: v.phonetic || null,
    audio_url: v.audioUrl || null,
    hindi_meaning: v.hindiMeaning,
    english_definition: v.englishDefinition,
    part_of_speech: v.partOfSpeech || null,
    example: v.example || null,
    context_sentence: v.contextSentence || null,
    book_id: v.bookId || null,
    book_title: v.bookTitle || null,
    created_at: v.createdAt,
  });
}

export async function deleteVocabFromCloud(userId: string, id: string): Promise<void> {
  await supabase.from('user_vocab').delete().eq('user_id', userId).eq('id', id);
}

export async function pushProgressToCloud(userId: string, book: BookRecord): Promise<void> {
  await supabase.from('user_reading_progress').upsert({
    user_id: userId,
    book_key: getBookFingerprint(book),
    current_page: book.currentPage,
    total_pages: book.totalPages,
    epub_cfi: book.epubCfi || null,
    updated_at: Date.now(),
  });
}

/**
 * Bidirectional sync: merges local IndexedDB notes, vocab, book progress, and
 * speed profiles with Supabase so Laptop, Tablet, and Mobile stay in sync.
 */
export async function syncAllWithCloud(userId: string): Promise<{
  notesSynced: number;
  vocabSynced: number;
}> {
  // 1. Notes
  const localNotes = await dbService.getNotesByBook();
  const { data: remoteNotes } = await supabase
    .from('user_notes')
    .select('*')
    .eq('user_id', userId);

  const noteMap = new Map<string, BookNote>();
  for (const r of remoteNotes || []) {
    noteMap.set(r.id, {
      id: r.id,
      bookId: r.book_id,
      bookTitle: r.book_title,
      pageLabel: r.page_label,
      quote: r.quote,
      note: r.note,
      color: r.color,
      createdAt: Number(r.created_at),
    });
  }
  for (const l of localNotes) {
    if (!noteMap.has(l.id)) {
      noteMap.set(l.id, l);
      await pushNoteToCloud(userId, l);
    }
  }
  for (const merged of noteMap.values()) {
    await dbService.saveNote(merged);
  }

  // 2. Vocab / Lexicon
  const localVocab = await dbService.getAllVocab();
  const { data: remoteVocab } = await supabase
    .from('user_vocab')
    .select('*')
    .eq('user_id', userId);

  const vocabMap = new Map<string, VocabEntry>();
  for (const r of remoteVocab || []) {
    vocabMap.set(r.id, {
      id: r.id,
      word: r.word,
      phonetic: r.phonetic || undefined,
      audioUrl: r.audio_url || undefined,
      hindiMeaning: r.hindi_meaning,
      englishDefinition: r.english_definition,
      partOfSpeech: r.part_of_speech || undefined,
      example: r.example || undefined,
      contextSentence: r.context_sentence || undefined,
      bookId: r.book_id || undefined,
      bookTitle: r.book_title || undefined,
      createdAt: Number(r.created_at),
    });
  }
  for (const l of localVocab) {
    if (!vocabMap.has(l.id)) {
      vocabMap.set(l.id, l);
      await pushVocabToCloud(userId, l);
    }
  }
  for (const merged of vocabMap.values()) {
    await dbService.saveVocab(merged);
  }

  // 3. Reading Progress
  const localBooks = await dbService.getAllBooks();
  const { data: remoteProgress } = await supabase
    .from('user_reading_progress')
    .select('*')
    .eq('user_id', userId);

  const progressByKey = new Map<
    string,
    { current_page: number; total_pages: number; epub_cfi: string | null; updated_at: number }
  >();
  for (const p of remoteProgress || []) {
    progressByKey.set(p.book_key, {
      current_page: p.current_page,
      total_pages: p.total_pages,
      epub_cfi: p.epub_cfi,
      updated_at: Number(p.updated_at),
    });
  }

  for (const b of localBooks) {
    const key = getBookFingerprint(b);
    const remote = progressByKey.get(key);
    if (remote && remote.updated_at > b.lastOpenedAt) {
      await dbService.updateBookProgress(b.id, {
        currentPage: remote.current_page,
        totalPages: remote.total_pages || b.totalPages,
        epubCfi: remote.epub_cfi || b.epubCfi,
        lastOpenedAt: remote.updated_at,
      });
    } else {
      await pushProgressToCloud(userId, b);
    }
  }

  // 4. Speed Profiles
  const localProfiles = getSavedSpeedProfiles();
  const { data: remotePrefs } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  const mergedProfilesMap = new Map<string, SpeedProfile>();
  if (Array.isArray(remotePrefs?.speed_profiles)) {
    for (const sp of remotePrefs.speed_profiles as SpeedProfile[]) {
      mergedProfilesMap.set(sp.id, sp);
    }
  }
  for (const lp of localProfiles) {
    mergedProfilesMap.set(lp.id, lp);
  }
  const mergedProfiles = Array.from(mergedProfilesMap.values());
  localStorage.setItem('lexiread_speed_profiles', JSON.stringify(mergedProfiles));

  const wpm = remotePrefs?.active_wpm || getActiveWpm();
  setActiveWpm(wpm);

  await supabase.from('user_preferences').upsert({
    user_id: userId,
    active_wpm: getActiveWpm(),
    speed_profiles: mergedProfiles,
    updated_at: new Date().toISOString(),
  });

  return {
    notesSynced: noteMap.size,
    vocabSynced: vocabMap.size,
  };
}
