import { normalize, expand, closest } from "./tag.js";

const tagOf = (l) => l.tag;

/**
 * Cantonese speech is listed as "yue" by some providers and as "zh-HK" by others.
 * Never used for text: there "zh-HK" means written Chinese, not Cantonese.
 */
function findCantonese(tag, languages) {
  const { language, region } = expand(tag);
  const zhHK = () => languages.find((l) => expand(l.tag).language === "zh" && expand(l.tag).region === "HK");
  if (language === "yue") return closest(tag, languages, tagOf) ?? zhHK() ?? closest(tag, languages, tagOf, true);
  if (language === "zh" && (region === "HK" || region === "MO")) {
    return zhHK() ?? closest("yue-HK", languages, tagOf) ?? closest("yue-HK", languages, tagOf, true);
  }
  return null;
}

/**
 * Wraps one provider's language list with lookup helpers.
 * Matching: exact tag first; otherwise same language and script (so zh-TW never maps to
 * Simplified Chinese), preferring the same region, then a region-less entry, then the
 * language's most likely region.
 * Speech differs, because audio has no script: speech-to-text falls back to the same language in
 * any script, and text-to-speech lets any Chinese tag use a provider's plain "zh" entry.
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
    const { category } = meta;
    if (category !== "stt" && category !== "tts") return closest(tag, languages, tagOf);

    const spoken = findCantonese(tag, languages) ?? closest(tag, languages, tagOf);
    if (spoken) return spoken;
    const { language, region } = expand(tag);
    // A Cantonese speaker is not served by a Mandarin model.
    if (language === "zh" && (region === "HK" || region === "MO")) return null;
    if (category === "stt") return closest(tag, languages, tagOf, true);
    return language === "zh" ? (exact.get("zh") ?? null) : null;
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
