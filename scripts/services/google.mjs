import { getText, tables, textOf, namedCodes } from "../lib/util.mjs";

const pick = (all, test, what) => {
  const t = all.find(test);
  if (!t) throw new Error(`table not found: ${what}`);
  return t;
};

export default [
  {
    id: "google-translate",
    name: "Google Cloud Translation",
    provider: "Google",
    category: "translation",
    docs: "https://cloud.google.com/translate/docs/languages",
    async load() {
      const all = tables(await getText(this.docs));
      // The NMT table is the big "Language | ISO-639 code" one; the LLM table has support columns.
      const nmt = pick(all, (t) => t[0]?.[1] === "ISO-639 code" && t[0].length === 2 && t.length > 150, "NMT");
      const llm = pick(all, (t) => t[0]?.includes("Official Support"), "LLM");
      const llmCodes = new Set(llm.slice(1).map((r) => r[1]));
      return nmt.slice(1).map(([name, cell]) => {
        // Cells like "iw or he" / "zh-CN or zh (BCP-47)": both work; keep the first.
        const code = cell.split(/\s+/)[0];
        return { code, name, models: llmCodes.has(code) ? ["nmt", "translation-llm"] : ["nmt"] };
      });
    },
  },
  {
    id: "google-stt",
    name: "Google Cloud Speech-to-Text",
    provider: "Google",
    category: "stt",
    docs: "https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages",
    async load() {
      const [t] = tables(await getText(this.docs)).filter((t) => t[0]?.includes("BCP-47"));
      const by = new Map();
      for (const r of t.slice(1)) {
        const [, name, code, model] = r;
        const e = by.get(code) || { code, name, models: [] };
        if (model && !e.models.includes(model)) e.models.push(model);
        by.set(code, e);
      }
      return [...by.values()];
    },
  },
  {
    id: "google-tts",
    name: "Google Cloud Text-to-Speech",
    provider: "Google",
    category: "tts",
    docs: "https://cloud.google.com/text-to-speech/docs/list-voices-and-types",
    async load() {
      const t = pick(tables(await getText(this.docs)), (t) => t[0]?.includes("Voice name"), "voices");
      const by = new Map();
      for (const [name, type, code, voice, gender] of t.slice(1)) {
        const e = by.get(code) || { code, name, voices: [] };
        e.voices.push({ name: voice, gender: gender.toLowerCase(), type });
        by.set(code, e);
      }
      return [...by.values()];
    },
  },
  {
    id: "google-vision-ocr",
    name: "Google Cloud Vision OCR",
    provider: "Google",
    category: "ocr",
    docs: "https://cloud.google.com/vision/docs/languages",
    async load() {
      const out = [];
      for (const t of tables(await getText(this.docs))) {
        if (!t[0]?.some((c) => /languageHints/i.test(c))) continue;
        const level = /experimental/i.test(t.heading) ? "experimental" : /mapped|unsupported/i.test(t.heading) ? "mapped" : "supported";
        for (const [, name, code] of t.slice(1)) if (code) out.push({ code, name, status: level });
      }
      return out;
    },
  },
  {
    id: "gemini",
    name: "Google Gemini",
    provider: "Google",
    category: "llm",
    docs: "https://cloud.google.com/vertex-ai/generative-ai/docs/learn/models",
    async load() {
      const text = textOf(await getText(this.docs));
      const start = text.indexOf("All Gemini models can understand");
      const end = text.indexOf("Gemma", start);
      if (start < 0 || end < 0) throw new Error("Gemini language list not found");
      return namedCodes(text.slice(start, end)).map(([name, code]) => ({ code, name }));
    },
  },
];
