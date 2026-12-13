import { normalize, expand } from "./tag.js";

/**
 * Wraps one provider's language list with lookup helpers.
 * Matching: exact tag first; otherwise same language and script (so zh-TW never maps to
 * Simplified Chinese), preferring the same region, then a region-less entry, then the
 * language's most likely region.
 */
export function createService(meta, languages) {
  for (const l of languages) Object.freeze(l);
  Object.freeze(languages);
  const exact = new Map(languages.map((l) => [l.tag.toLowerCase(), l]));

  function find(code) {
    const tag = normalize(code);
    if (!tag) return null;
    const hit = exact.get(tag.toLowerCase());
    if (hit) return hit;
    const want = expand(tag);
    let best = null;
    let bestScore = -1;
    for (const l of languages) {
      const have = expand(l.tag);
      if (have.language !== want.language || have.script !== want.script) continue;
      const score = have.region && have.region === want.region ? 3 : !have.region ? 2 : have.region === want.likelyRegion ? 1 : 0;
      if (score > bestScore) {
        best = l;
        bestScore = score;
      }
    }
    return best;
  }

  return Object.freeze({
    ...meta,
    languages,
    /** The provider's entry for a language (or null). */
    getLanguage: find,
    /** true when the provider supports the language. */
    supports: (code) => find(code) !== null,
    /** The exact code to send to this provider's API ("zh" -> "zh-CN" for Google Translate), or null. */
    getCode: (code) => find(code)?.code ?? null,
    /** Voices for a language (text-to-speech providers only). */
    getVoices: (code) => find(code)?.voices ?? [],
  });
}
