import type { Config } from "@netlify/edge-functions";

interface DictMeaning {
  partOfSpeech: string;
  definitions: {
    definition: string;
    example?: string;
    synonyms?: string[];
  }[];
}

async function fetchHindi(text: string): Promise<string> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.[0])) {
        const translated = data[0]
          .map((chunk: unknown[]) => (typeof chunk?.[0] === "string" ? chunk[0] : ""))
          .join("")
          .trim();
        if (translated) return translated;
      }
    }
  } catch {
    // Fall through to MyMemory
  }

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text.slice(0, 480)
    )}&langpair=en|hi`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText;
      if (typeof translated === "string" && translated.trim()) {
        return translated.trim();
      }
    }
  } catch {
    // Ignore
  }

  return "";
}

function getLemmaCandidates(word: string): string[] {
  const w = word.toLowerCase();
  const candidates = [w];
  if (w.endsWith("ies") && w.length > 4) candidates.push(w.slice(0, -3) + "y");
  if (w.endsWith("es") && w.length > 4) candidates.push(w.slice(0, -2));
  if (w.endsWith("s") && w.length > 3 && !w.endsWith("ss")) candidates.push(w.slice(0, -1));
  if (w.endsWith("ing") && w.length > 5) {
    candidates.push(w.slice(0, -3));
    candidates.push(w.slice(0, -3) + "e");
  }
  if (w.endsWith("ed") && w.length > 4) {
    candidates.push(w.slice(0, -2));
    candidates.push(w.slice(0, -1));
  }
  if (w.endsWith("ly") && w.length > 4) candidates.push(w.slice(0, -2));
  return Array.from(new Set(candidates));
}

async function fetchEnglishDict(word: string): Promise<{
  phonetic?: string;
  audioUrl?: string;
  meanings: DictMeaning[];
  synonyms: string[];
}> {
  for (const candidate of getLemmaCandidates(word)) {
    try {
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(candidate)}`
      );
      if (!res.ok) continue;
      const entries = await res.json();
      const first = entries?.[0];
      if (!first) continue;

      const phonetic =
        first.phonetic ||
        first.phonetics?.find((p: { text?: string }) => p.text)?.text ||
        undefined;
      const audioUrl =
        first.phonetics?.find((p: { audio?: string }) => p.audio && p.audio.length > 0)?.audio ||
        undefined;

      const synSet = new Set<string>();
      const meanings: DictMeaning[] = (first.meanings || []).map(
        (m: {
          partOfSpeech?: string;
          synonyms?: string[];
          definitions?: { definition?: string; example?: string; synonyms?: string[] }[];
        }) => {
          (m.synonyms || []).forEach((s) => synSet.add(s));
          const defs = (m.definitions || []).slice(0, 3).map((d) => {
            (d.synonyms || []).forEach((s) => synSet.add(s));
            return {
              definition: d.definition || "",
              example: d.example,
              synonyms: d.synonyms?.slice(0, 4),
            };
          });
          return {
            partOfSpeech: m.partOfSpeech || "word",
            definitions: defs,
          };
        }
      );

      return {
        phonetic,
        audioUrl,
        meanings,
        synonyms: Array.from(synSet).slice(0, 8),
      };
    } catch {
      // Try next lemma
    }
  }
  return { meanings: [], synonyms: [] };
}

async function fetchWikiSummaryByTitle(title: string) {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/\s+/g, "_")
    )}`,
    {
      headers: {
        accept: "application/json",
        "user-agent": "ReadDeck/1.0 (https://readdeck.netlify.app)",
      },
    }
  );
  if (!res.ok) return undefined;
  const data = await res.json();
  if (!data?.extract || data.type === "disambiguation") return undefined;
  return {
    title: String(data.title || title),
    description: typeof data.description === "string" ? data.description : undefined,
    extract: String(data.extract).slice(0, 420),
    url: data?.content_urls?.desktop?.page,
  };
}

async function fetchWikiConcept(term: string) {
  const words = term.trim().split(/\s+/);
  if (words.length === 0 || words.length > 5 || term.length > 80) return undefined;

  try {
    const direct = await fetchWikiSummaryByTitle(term);
    if (direct) return direct;

    // Fallback: Wikipedia search API to find the exact canonical article title
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        term
      )}&srlimit=1&format=json&origin=*`,
      {
        headers: {
          "user-agent": "ReadDeck/1.0 (https://readdeck.netlify.app)",
        },
      }
    );
    if (!searchRes.ok) return undefined;
    const searchData = await searchRes.json();
    const topTitle = searchData?.query?.search?.[0]?.title;
    if (typeof topTitle === "string" && topTitle.trim()) {
      return await fetchWikiSummaryByTitle(topTitle);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export default async (request: Request) => {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") || "").trim();

  if (!rawQuery || rawQuery.length > 600) {
    return new Response(JSON.stringify({ error: "Invalid query" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }

  const normalized = rawQuery.toLowerCase();
  const isPhrase = normalized.includes(" ");

  const [hindiTranslation, dictData, wikiSummary] = await Promise.all([
    fetchHindi(rawQuery),
    isPhrase
      ? Promise.resolve({ meanings: [], synonyms: [] })
      : fetchEnglishDict(normalized),
    fetchWikiConcept(rawQuery),
  ]);

  const payload = {
    query: rawQuery,
    isPhrase,
    phonetic: dictData.phonetic,
    audioUrl: dictData.audioUrl,
    hindiTranslation,
    meanings: dictData.meanings,
    synonyms: dictData.synonyms,
    wikiSummary,
  };

  const hasContent = Boolean(
    hindiTranslation || dictData.meanings.length > 0 || wikiSummary
  );

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      // Only cache successful lookups at Netlify Edge CDN (30 days)
      "cache-control": hasContent
        ? "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400"
        : "no-store",
      "netlify-cdn-cache-control": hasContent
        ? "public, s-maxage=2592000, stale-while-revalidate=86400"
        : "no-store",
    },
  });
};

export const config: Config = {
  path: "/api/lookup",
  cache: "manual",
};
