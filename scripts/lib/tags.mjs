// Turns any provider's language code into a canonical BCP 47 tag.
import { getText } from "./util.mjs";

export const ISO_URL = "https://iso639-3.sil.org/sites/iso639-3/files/downloads/iso-639-3.tab";

/** Parses SIL's iso-639-3.tab into rows {id, part2b, part2t, part1, scope, type, name}. */
export async function loadIso6393() {
  const tab = await getText(ISO_URL);
  return tab
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [id, part2b, part2t, part1, scope, type, name] = line.split("\t");
      return { id, part2b, part2t, part1, scope, type, name };
    });
}

const enNames = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });

// Codes that are neither in ISO 639-3 nor in CLDR but are fine BCP 47 (collectives, macro groups).
const EXTRA_VALID = new Set(["ber", "sh", "zh", "ar", "fa", "ms", "no", "sw", "uz", "et", "lv", "mn", "ne", "om", "or", "ps", "qu", "sq", "yi", "ku",
  // ISO 639-5 collectives used by Google Vision and Baidu.
  "alg", "ath", "bnt", "btk", "nah", "son"]);

// Provider codes that use a non-standard region or language.
const FIXES = {
  "en-uk": "en-GB",
  "zh-chs": "zh-Hans",
  "zh-cht": "zh-Hant",
  "zh-tw": "zh-TW",
  "pt-pt": "pt-PT",
  "es-latam": "es-419",
  "fil-ph": "fil-PH",
  "mni-mtei": "mni-Mtei",
  "en-gb-wls": "en-GB",
};

export function createNormalizer(iso) {
  const known = new Set();
  const byPart2 = new Map();
  for (const r of iso) {
    known.add(r.id);
    if (r.part1) known.add(r.part1);
    for (const c of [r.part2b, r.part2t]) if (c) byPart2.set(c, r.part1 || r.id);
  }
  const isKnown = (lang) => known.has(lang) || EXTRA_VALID.has(lang) || enNames.of(lang) !== undefined;

  /** Returns a canonical tag or undefined when the code is not a language. */
  function toTag(code) {
    if (!code || typeof code !== "string") return undefined;
    let c = code.trim().replace(/_/g, "-");
    c = FIXES[c.toLowerCase()] || c;
    let [lang, ...rest] = c.split("-");
    lang = lang.toLowerCase();
    // ISO 639-2/B codes such as "alb", "baq", "ice" are not aliased by ICU.
    if (lang.length === 3 && byPart2.has(lang)) lang = byPart2.get(lang);
    let tag;
    try {
      tag = Intl.getCanonicalLocales([lang, ...rest].join("-"))[0];
    } catch {
      return undefined;
    }
    return isKnown(tag.split("-")[0]) ? tag : undefined;
  }

  // English name -> tag, for providers that only publish names.
  const byName = new Map();
  for (const r of iso) {
    const tag = r.part1 || r.id;
    const n = enNames.of(tag);
    if (n && !byName.has(n.toLowerCase())) byName.set(n.toLowerCase(), tag);
    if (!byName.has(r.name.toLowerCase())) byName.set(r.name.toLowerCase(), tag);
  }
  const fromName = (name) => byName.get(String(name).toLowerCase().trim());

  return { toTag, fromName, isKnown };
}
