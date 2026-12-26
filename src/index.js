import { normalize, expand, closest } from "./tag.js";
import { CORE } from "./data/core.js";

export { normalize };

const RTL_SCRIPTS = ["Arab", "Hebr", "Thaa", "Syrc", "Nkoo", "Adlm", "Rohg", "Mand", "Samr", "Mend", "Yezi", "Avst"];

let list;
let byCode;
function load() {
  if (list) return;
  list = [];
  byCode = new Map();
  for (const line of CORE.split("\n")) {
    const [code, name, nativeName, b, t, i3, script, scripts, dir, region, countries, regions] = line.split("|");
    const iso639_2t = t || b || undefined;
    const lang = {
      code,
      name,
      nativeName: nativeName || undefined,
      iso639_1: code.length === 2 ? code : undefined,
      iso639_2b: b || undefined,
      iso639_2t,
      iso639_3: i3 || iso639_2t || (code.length === 3 ? code : undefined),
      script: script || undefined,
      scripts: scripts ? scripts.split(" ") : script ? [script] : [],
      direction: dir === "r" ? "rtl" : "ltr",
      defaultLocale: region ? `${code}-${region}` : code,
      countries: countries ? countries.split(" ") : [],
      regions: regions ? regions.split(" ") : [],
    };
    Object.freeze(lang.scripts);
    Object.freeze(lang.countries);
    Object.freeze(lang.regions);
    Object.freeze(lang);
    list.push(lang);
    for (const k of [code, lang.iso639_2b, lang.iso639_2t, lang.iso639_3]) {
      if (k && !byCode.has(k)) byCode.set(k, lang);
    }
  }
  Object.freeze(list);
}

/**
 * Full details of a language, or null.
 * Accepts BCP 47 tags ("ur", "ur-PK", "zh-Hant-TW", "en_us") and ISO 639-2/639-3 codes ("urd", "ger").
 */
export function getLanguage(code) {
  const tag = normalize(code);
  if (!tag) return null;
  load();
  const base = tag.split("-")[0].toLowerCase();
  return byCode.get(base) || null;
}

/** true when the code names a language this package knows. */
export function isValid(code) {
  return getLanguage(code) !== null;
}

/** English name of the base language: "es-419" -> "Spanish". null if unknown. */
export function getLanguageName(code) {
  return getLanguage(code)?.name ?? null;
}

/** The language's name in itself: "ur" -> "اردو". null if unknown or not available. */
export function getNativeName(code) {
  return getLanguage(code)?.nativeName ?? null;
}

/**
 * Localised name of any tag, regional variants included, using the runtime's Intl data:
 * getDisplayName("es-419") -> "Latin American Spanish", getDisplayName("de", "ur") -> "جرمن".
 */
export function getDisplayName(code, inLocale = "en") {
  const tag = normalize(code);
  if (!tag) return null;
  try {
    return new Intl.DisplayNames([inLocale], { type: "language", fallback: "none" }).of(tag) ?? getLanguageName(tag);
  } catch {
    return getLanguageName(tag);
  }
}

/**
 * Text direction: "rtl" or "ltr". A script in the tag wins over the language's default,
 * so "pa-Arab" is rtl and "az-Latn" is ltr. null if the language is unknown.
 */
export function getDirection(code) {
  const tag = normalize(code);
  if (!tag) return null;
  const lang = getLanguage(tag);
  const script = new Intl.Locale(tag).script;
  if (script) return RTL_SCRIPTS.includes(script) ? "rtl" : "ltr";
  if (lang) return lang.direction;
  // Not in the core list: fall back to the runtime's likely script.
  const s = expand(tag).script;
  return s && s !== "Zzzz" ? (RTL_SCRIPTS.includes(s) ? "rtl" : "ltr") : null;
}

/** true for right-to-left languages and scripts. */
export function isRTL(code) {
  return getDirection(code) === "rtl";
}

/** v1-compatible: "LTR" | "RTL" | null. */
export function getLanguageWritingStyle(code) {
  const d = getDirection(code);
  return d ? d.toUpperCase() : null;
}

/** Countries (ISO 3166 codes) where the language is official or widely spoken, most important first. */
export function getCountries(code) {
  return getLanguage(code)?.countries ?? [];
}

/** Every language, sorted by code. */
export function getAllLanguages() {
  load();
  return list;
}

// Common names that differ from the CLDR name.
const ALIASES = {
  ak: ["twi"],
  av: ["avar"],
  bn: ["bengali"],
  ca: ["valencian"],
  ckb: ["sorani"],
  cu: ["old church slavonic", "church slavonic"],
  es: ["castilian"],
  fa: ["farsi"],
  fil: ["tagalog"],
  ii: ["nuosu"],
  kj: ["kwanyama"],
  ku: ["kurmanji"],
  ky: ["kirghiz"],
  my: ["myanmar"],
  nd: ["northern ndebele"],
  nl: ["flemish"],
  nr: ["southern ndebele"],
  ny: ["chichewa", "chewa"],
  oj: ["ojibwe"],
  or: ["oriya"],
  os: ["ossetian"],
  pa: ["panjabi"],
  ps: ["pushto"],
  ro: ["moldovan"],
  si: ["sinhalese"],
  ug: ["uighur"],
  zh: ["mandarin"],
};
/** Lower case without accents: "Español" -> "espanol". Vowel signs of Hindi and others stay. */
const fold = (s) => s.normalize("NFD").replace(/\p{Script=Inherited}/gu, "").toLowerCase();

/**
 * Languages whose English, native or common name ("Farsi", "Mandarin") contains the query.
 * Case and accents are ignored. Exact matches come first, then prefix matches.
 */
export function searchLanguages(query) {
  load();
  const q = fold(String(query ?? "").trim());
  if (!q) return [];
  const hits = [];
  for (const l of list) {
    const names = [l.name, l.nativeName].filter(Boolean).map(fold);
    const aliases = ALIASES[l.code] ?? [];
    const rank = l.code === q || names.includes(q) || aliases.includes(q) ? 0 : names.some((n) => n.startsWith(q)) ? 1 : names.some((n) => n.includes(q)) || aliases.some((n) => n.startsWith(q)) ? 2 : -1;
    if (rank >= 0) hits.push([rank, l]);
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}

/** Tags of an Accept-Language header, most wanted first: "en;q=0.5, ur-PK" -> ["ur-PK", "en"]. */
export function parseAcceptLanguage(header) {
  const out = [];
  for (const part of String(header ?? "").split(",")) {
    const [range, ...params] = part.split(";").map((s) => s.trim());
    const tag = normalize(range);
    if (!tag) continue; // "*" and malformed ranges
    const qParam = params.find((p) => /^q\s*=/i.test(p));
    const q = qParam ? Number(qParam.split("=")[1]) : 1;
    if (q > 0) out.push([q, tag]);
  }
  return out.sort((x, y) => y[0] - x[0]).map((x) => x[1]);
}

/**
 * Picks the language to serve: matchLanguage("ur-PK,en;q=0.8", ["en", "ur"]) -> "ur".
 * `requested` is a tag, an Accept-Language header or an array of tags (navigator.languages).
 * Returns the entry of `available` as you wrote it, or `fallback`.
 * Never crosses scripts: zh-TW does not match a site that only has zh-CN.
 */
export function matchLanguage(requested, available, fallback = null) {
  const wanted = Array.isArray(requested) ? requested.map(normalize).filter(Boolean) : parseAcceptLanguage(requested);
  const items = available.map((raw) => ({ raw, tag: normalize(raw) })).filter((i) => i.tag);
  for (const tag of wanted) {
    const hit = items.find((i) => i.tag === tag) ?? closest(tag, items, (i) => i.tag);
    if (hit) return hit.raw;
  }
  return fallback;
}
