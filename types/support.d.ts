import type { Category, Service } from "./service.js";

export interface SupportOptions {
  category?: Category;
}
export declare function getServices(category?: Category): Service[];
export declare function getService(id: string): Service | null;
/** { "google-translate": "ur", "deepl": "UR", "papago": false, ... } */
export declare function getSupport(code: string, options?: SupportOptions): Record<string, string | false>;
export declare function findServices(
  code: string,
  options?: SupportOptions,
): { id: string; name: string; provider: string; category: Category; code: string }[];
