export interface Language {
  /** BCP 47 base language: ISO 639-1 when it exists ("ur"), else ISO 639-3 ("yue"). */
  readonly code: string;
  /** English name, e.g. "Urdu". */
  readonly name: string;
  /** Name in the language itself, e.g. "اردو". Missing when no reliable source has it. */
  readonly nativeName?: string;
  readonly iso639_1?: string;
  readonly iso639_2b?: string;
  readonly iso639_2t?: string;
  readonly iso639_3?: string;
  /** Default ISO 15924 script, e.g. "Arab". */
  readonly script?: string;
  /** Scripts seen across services, e.g. ["Hans", "Hant"] for Chinese. */
  readonly scripts: readonly string[];
  readonly direction: "ltr" | "rtl";
  /** Most likely locale, e.g. "ur-PK". */
  readonly defaultLocale: string;
  /** ISO 3166 countries where it is official or widely spoken, most important first. */
  readonly countries: readonly string[];
  /** Regions that at least one service has a locale for (en-GB, ar-SA ...). */
  readonly regions: readonly string[];
}

/** Canonical BCP 47 tag ("en_us" -> "en-US", "iw" -> "he"), or null if invalid. */
export declare function normalize(code: string): string | null;
/** Accepts BCP 47 tags and ISO 639-2/3 codes. */
export declare function getLanguage(code: string): Language | null;
export declare function isValid(code: string): boolean;
/** English name of the base language: "es-419" -> "Spanish". */
export declare function getLanguageName(code: string): string | null;
export declare function getNativeName(code: string): string | null;
/** Localised name with region: getDisplayName("es-419") -> "Latin American Spanish". */
export declare function getDisplayName(code: string, inLocale?: string): string | null;
export declare function getDirection(code: string): "ltr" | "rtl" | null;
export declare function isRTL(code: string): boolean;
/** v1-compatible. */
export declare function getLanguageWritingStyle(code: string): "LTR" | "RTL" | null;
export declare function getCountries(code: string): readonly string[];
export declare function getAllLanguages(): readonly Language[];
export declare function searchLanguages(query: string): Language[];
/** "en;q=0.5, ur-PK" -> ["ur-PK", "en"] */
export declare function parseAcceptLanguage(header: string | null | undefined): string[];
/**
 * Best entry of `available` for a tag, an Accept-Language header or a list such as navigator.languages.
 * matchLanguage("ur-PK,en;q=0.8", ["en", "ur"]) -> "ur". Returns `fallback` (default null) when nothing fits.
 */
export declare function matchLanguage<T extends string>(
  requested: string | readonly string[] | null | undefined,
  available: readonly T[],
): T | null;
export declare function matchLanguage<T extends string, F>(
  requested: string | readonly string[] | null | undefined,
  available: readonly T[],
  fallback: F,
): T | F;
