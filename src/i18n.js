import { normalize } from "./tag.js";
import { I18N } from "./data/i18n.js";

/**
 * CLDR conventions for a language: plural categories, number separators, numbering system,
 * hour cycle, first day of week (1 = Monday ... 7 = Sunday), weekend and short date order.
 * Falls back from "ur-PK" to "ur". null if unknown.
 */
export function getLocaleInfo(code) {
  const tag = normalize(code);
  if (!tag) return null;
  return I18N[tag.split("-")[0]] ?? null;
}

/** Cardinal plural categories, e.g. "ar" -> ["zero","one","two","few","many","other"]. */
export function getPluralCategories(code, type = "cardinal") {
  const info = getLocaleInfo(code);
  if (!info) return [];
  return type === "ordinal" ? info.ordinal : info.plural;
}

/** Codes of all languages that have locale info. */
export function getLocaleInfoLanguages() {
  return Object.keys(I18N);
}
