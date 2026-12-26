export type Category = "translation" | "stt" | "tts" | "ocr" | "llm";

export interface Voice {
  readonly name: string;
  readonly gender?: string;
  /** Provider voice family, e.g. "Neural2", "Chirp3-HD", "Standard". */
  readonly type?: string;
  /** Amazon Polly engines, e.g. ["neural", "standard"]. */
  readonly engines?: readonly string[];
  /** Piper quality: "x_low" | "low" | "medium" | "high". */
  readonly quality?: string;
}

export interface ServiceLanguage {
  /** The exact code this provider's API expects. */
  readonly code: string;
  /** The same language as a canonical BCP 47 tag. */
  readonly tag: string;
  readonly voices?: readonly Voice[];
  /** Provider models that support it, when the provider documents that. */
  readonly models?: readonly string[];
  /**
   * DeepL only: true for codes that work as `target_lang` but not as `source_lang`, e.g. "EN-US", "PT-BR", "ZH-HANT".
   * For the source, use the base language: deepl.getCode("pt") -> "PT".
   */
  readonly targetOnly?: boolean;
  /** DeepL only: "glossaries", "tagHandling", "textImprovement", "translationMemory", "styleRules". */
  readonly features?: readonly string[];
  readonly [extra: string]: unknown;
}

export interface Service {
  /** e.g. "google-translate", "deepl", "azure-tts". */
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly category: Category;
  /** Official page the list comes from. */
  readonly docs: string;
  /** "api": synced from the provider's API; "docs": parsed from official docs; "static": checked by hand. */
  readonly method: "api" | "docs" | "static";
  /** YYYY-MM-DD of the last sync. */
  readonly updatedAt: string;
  readonly languages: readonly ServiceLanguage[];
  getLanguage(code: string): ServiceLanguage | null;
  supports(code: string): boolean;
  /** Code to send to the provider: googleTranslate.getCode("zh") -> "zh-CN". */
  getCode(code: string): string | null;
  getVoices(code: string): readonly Voice[];
}

export declare function createService(meta: object, languages: object[]): Service;
