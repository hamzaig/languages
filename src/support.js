// Cross-service lookups. Importing this module pulls in every provider's data:
// fine on a server, but in a browser prefer importing only the services you use.
import { services as translation } from "./translation.js";
import { services as stt } from "./stt.js";
import { services as tts } from "./tts.js";
import { services as ocr } from "./ocr.js";
import { services as llm } from "./llm.js";

const ALL = [...translation, ...stt, ...tts, ...ocr, ...llm];

/** All services, or those of one category: "translation" | "stt" | "tts" | "ocr" | "llm". */
export function getServices(category) {
  return category ? ALL.filter((s) => s.category === category) : ALL;
}

/** One service by id, e.g. "deepl" or "google-tts". */
export function getService(id) {
  return ALL.find((s) => s.id === id) ?? null;
}

/**
 * Support map for a language: { "google-translate": "ur", "deepl": "UR", "papago": false, ... }.
 * Each value is the code that provider expects, or false.
 */
export function getSupport(code, options = {}) {
  const out = {};
  for (const s of getServices(options.category)) out[s.id] = s.getCode(code) ?? false;
  return out;
}

/** Services that support a language: [{ id, name, provider, category, code }]. */
export function findServices(code, options = {}) {
  const out = [];
  for (const s of getServices(options.category)) {
    const c = s.getCode(code);
    if (c !== null) out.push({ id: s.id, name: s.name, provider: s.provider, category: s.category, code: c });
  }
  return out;
}

/**
 * Services that support every one of the given languages:
 * findCommonServices(["ur", "ar"], { category: "tts" }) -> [{ id, name, provider, category, codes: { ur: "ur-PK", ar: "ar-EG" } }].
 */
export function findCommonServices(codes, options = {}) {
  const out = [];
  if (!codes.length) return out;
  for (const s of getServices(options.category)) {
    const found = codes.map((c) => [c, s.getCode(c)]);
    if (found.every(([, c]) => c !== null)) {
      out.push({ id: s.id, name: s.name, provider: s.provider, category: s.category, codes: Object.fromEntries(found) });
    }
  }
  return out;
}
