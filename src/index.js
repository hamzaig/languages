import { normalize, expand } from "./tag.js";
import { CORE } from "./data/core.js";

export { normalize };

const RTL_SCRIPTS = ["Arab", "Hebr", "Thaa", "Syrc", "Nkoo", "Adlm", "Rohg", "Mand", "Samr", "Mend", "Yezi"];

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

/** Languages whose English or native name contains the query (case-insensitive). Prefix matches come first. */
export function searchLanguages(query) {
  load();
  const q = String(query ?? "").trim().toLocaleLowerCase();
  if (!q) return [];
  const hits = [];
  for (const l of list) {
    const names = [l.name, l.nativeName].filter(Boolean).map((n) => n.toLocaleLowerCase());
    const rank = l.code === q ? 0 : names.some((n) => n.startsWith(q)) ? 1 : names.some((n) => n.includes(q)) ? 2 : -1;
    if (rank >= 0) hits.push([rank, l]);
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}
