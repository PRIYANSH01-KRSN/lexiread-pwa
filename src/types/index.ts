export type BookFormat = 'pdf' | 'epub';

export type ReaderTheme = 'white' | 'sepia' | 'gray' | 'dark';

export type LayoutMode = 'scroll' | 'flip';

export type SpreadMode = 'single' | 'double';

export type PenTool = 'none' | 'highlighter' | 'pen' | 'eraser';

export interface BookRecord {
  id: string;
  title: string;
  author?: string;
  format: BookFormat;
  fileData: ArrayBuffer;
  fileSize: number;
  addedAt: number;
  lastOpenedAt: number;
  currentPage: number;
  totalPages: number;
  epubCfi?: string;
}

export interface PenPoint {
  x: number; // normalized 0..1 relative to page width
  y: number; // normalized 0..1 relative to page height
}

export interface PenStroke {
  id: string;
  bookId: string;
  pageKey: string; // e.g. "page-3"
  tool: 'highlighter' | 'pen';
  color: string;
  width: number; // normalized relative to page width (e.g. 0.004)
  points: PenPoint[];
  createdAt: number;
}

export interface BookNote {
  id: string;
  bookId: string;
  bookTitle: string;
  pageLabel: string;
  quote: string;
  note: string;
  color: string;
  createdAt: number;
}

export interface VocabEntry {
  id: string;
  word: string;
  phonetic?: string;
  audioUrl?: string;
  hindiMeaning: string;
  englishDefinition: string;
  partOfSpeech?: string;
  example?: string;
  contextSentence?: string;
  bookId?: string;
  bookTitle?: string;
  createdAt: number;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: {
    definition: string;
    example?: string;
    synonyms?: string[];
  }[];
}

export interface WikiSummary {
  title: string;
  description?: string;
  extract: string;
  url?: string;
}

export interface LookupResult {
  query: string;
  isPhrase: boolean;
  phonetic?: string;
  audioUrl?: string;
  hindiTranslation: string;
  meanings: DictionaryMeaning[];
  synonyms: string[];
  wikiSummary?: WikiSummary;
  aiContextNote?: string;
  fromCache?: boolean;
  offlineUnavailable?: boolean;
}
