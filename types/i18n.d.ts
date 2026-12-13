export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

export interface LocaleInfo {
  readonly plural: readonly PluralCategory[];
  readonly ordinal: readonly PluralCategory[];
  /** Decimal separator, e.g. "," for German. */
  readonly decimal?: string;
  /** Thousands separator. */
  readonly group?: string;
  /** e.g. "latn", "arab", "deva". */
  readonly numberingSystem: string;
  readonly hourCycle?: "h11" | "h12" | "h23" | "h24";
  /** 1 = Monday ... 7 = Sunday. */
  readonly firstDayOfWeek?: number;
  readonly weekend?: readonly number[];
  /** Short numeric date order, e.g. "d/M/y" or "M/d/y". */
  readonly dateFormat: string;
}

export declare function getLocaleInfo(code: string): LocaleInfo | null;
export declare function getPluralCategories(code: string, type?: "cardinal" | "ordinal"): readonly PluralCategory[];
export declare function getLocaleInfoLanguages(): string[];
