import type { DictionaryMeaning, LookupResult, WikiSummary } from '../types';
import { dbService } from './db';

function cleanQuery(raw: string): string {
  return raw
    .trim()
    .replace(/^[\s"'“”‘’.,!?;:()\[\]{}—–-]+|[\s"'“”‘’.,!?;:()\[\]{}—–-]+$/g, '');
}

async function fetchHindiTranslation(text: string): Promise<string> {
  // Primary: public Google Translate gtx endpoint (no API key needed)
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.[0])) {
        const translated = data[0]
          .map((chunk: unknown[]) => (typeof chunk?.[0] === 'string' ? chunk[0] : ''))
          .join('')
          .trim();
        if (translated) return translated;
      }
    }
  } catch {
    // Fall through to MyMemory fallback
  }

  // Fallback: MyMemory free translation API
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text.slice(0, 480)
    )}&langpair=en|hi`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      if (typeof translated === 'string' && translated.trim()) {
        return translated.trim();
      }
    }
  } catch {
    // Offline or blocked
  }

  return '';
}

interface FreeDictEntry {
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech?: string;
    synonyms?: string[];
    definitions?: {
      definition?: string;
      example?: string;
      synonyms?: string[];
    }[];
  }[];
}

async function fetchEnglishDictionary(word: string): Promise<{
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryMeaning[];
  synonyms: string[];
}> {
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`
    );
    if (!res.ok) {
      return { meanings: [], synonyms: [] };
    }
    const entries: FreeDictEntry[] = await res.json();
    const first = entries[0];
    if (!first) return { meanings: [], synonyms: [] };

    const phonetic =
      first.phonetic ||
      first.phonetics?.find((p) => p.text)?.text ||
      undefined;

    const audioUrl =
      first.phonetics?.find((p) => p.audio && p.audio.length > 0)?.audio ||
      undefined;

    const synSet = new Set<string>();
    const meanings: DictionaryMeaning[] = (first.meanings || []).map((m) => {
      (m.synonyms || []).forEach((s) => synSet.add(s));
      const defs = (m.definitions || []).slice(0, 3).map((d) => {
        (d.synonyms || []).forEach((s) => synSet.add(s));
        return {
          definition: d.definition || '',
          example: d.example,
          synonyms: d.synonyms?.slice(0, 4),
        };
      });
      return {
        partOfSpeech: m.partOfSpeech || 'word',
        definitions: defs,
      };
    });

    return {
      phonetic,
      audioUrl,
      meanings,
      synonyms: Array.from(synSet).slice(0, 8),
    };
  } catch {
    return { meanings: [], synonyms: [] };
  }
}

async function fetchWikiConcept(term: string): Promise<WikiSummary | undefined> {
  const words = term.trim().split(/\s+/);
  if (words.length === 0 || words.length > 5 || term.length > 80) return undefined;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(words.join('_'))}`
    );
    if (!res.ok) return undefined;
    const data = await res.json();
    if (!data?.extract || data.type === 'disambiguation') return undefined;
    return {
      title: String(data.title || term),
      description: typeof data.description === 'string' ? data.description : undefined,
      extract: String(data.extract).slice(0, 420),
      url: data?.content_urls?.desktop?.page,
    };
  } catch {
    return undefined;
  }
}

async function fetchGeminiContextNote(
  query: string,
  contextSentence?: string
): Promise<string | undefined> {
  const apiKey = localStorage.getItem('lexiread_gemini_key')?.trim();
  if (!apiKey) return undefined;

  const prompt = contextSentence
    ? `Explain the word/phrase "${query}" as used in this sentence: "${contextSentence}". Give a 1-sentence simple English meaning and 1-sentence natural Hindi meaning (in Devanagari). Be very concise.`
    : `Explain "${query}" concisely in 1 simple English sentence and 1 natural Hindi sentence (in Devanagari).`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return undefined;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === 'string' ? text.trim() : undefined;
  } catch {
    return undefined;
  }
}

export async function lookupMeaning(
  rawQuery: string,
  contextSentence?: string
): Promise<LookupResult> {
  const query = cleanQuery(rawQuery);
  if (!query) {
    return {
      query: rawQuery,
      isPhrase: false,
      hindiTranslation: '',
      meanings: [],
      synonyms: [],
    };
  }

  const isPhrase = query.includes(' ');
  const cacheKey = query.toLowerCase();

  // Check offline cache first
  const cached = await dbService.getCachedLookup(cacheKey);
  if (cached && (!contextSentence || !localStorage.getItem('lexiread_gemini_key'))) {
    return cached;
  }

  if (!navigator.onLine) {
    if (cached) return cached;
    return {
      query,
      isPhrase,
      hindiTranslation: '',
      meanings: [],
      synonyms: [],
      offlineUnavailable: true,
    };
  }

  // Primary: Netlify Edge Caching Proxy (/api/lookup) — 15ms global CDN cache, zero IP rate limits
  let edgeData: Omit<LookupResult, 'aiContextNote' | 'fromCache' | 'offlineUnavailable'> | null =
    null;
  try {
    const res = await fetch(`/api/lookup?q=${encodeURIComponent(query)}`);
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const json = await res.json();
      if (json && (json.hindiTranslation || (Array.isArray(json.meanings) && json.meanings.length > 0))) {
        edgeData = json;
      }
    }
  } catch {
    // Running on localhost or edge unavailable — fall through to direct fetch
  }

  const [hindiTranslation, dictData, wikiSummary, aiContextNote] = edgeData
    ? [
        edgeData.hindiTranslation,
        {
          phonetic: edgeData.phonetic,
          audioUrl: edgeData.audioUrl,
          meanings: edgeData.meanings,
          synonyms: edgeData.synonyms,
        },
        edgeData.wikiSummary,
        await fetchGeminiContextNote(query, contextSentence),
      ]
    : await Promise.all([
        fetchHindiTranslation(query),
        isPhrase
          ? Promise.resolve<{
              phonetic?: string;
              audioUrl?: string;
              meanings: DictionaryMeaning[];
              synonyms: string[];
            }>({ meanings: [], synonyms: [] })
          : fetchEnglishDictionary(query),
        fetchWikiConcept(query),
        fetchGeminiContextNote(query, contextSentence),
      ]);

  const result: LookupResult = {
    query,
    isPhrase,
    phonetic: dictData.phonetic,
    audioUrl: dictData.audioUrl,
    hindiTranslation,
    meanings: dictData.meanings,
    synonyms: dictData.synonyms,
    wikiSummary,
    aiContextNote,
  };

  if (hindiTranslation || dictData.meanings.length > 0 || wikiSummary) {
    await dbService.cacheLookup(result);
  }

  return result;
}
