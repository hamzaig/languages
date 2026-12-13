export interface Iso639Language {
  readonly iso639_3: string;
  readonly iso639_1?: string;
  readonly iso639_2b?: string;
  readonly iso639_2t?: string;
  readonly name: string;
  readonly scope?: "individual" | "macrolanguage";
  readonly type?: "living" | "extinct" | "ancient" | "historical" | "constructed";
}
export declare function getAllIso6393(): readonly Iso639Language[];
/** Looks up a code in any ISO 639 part (1, 2B, 2T or 3). */
export declare function getIso639(code: string): Iso639Language | null;
