import { getJSON, getText, tables } from "../lib/util.mjs";

const SPEECH_DOCS = "https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support";
let speechPage;
const speech = async () => (speechPage ??= tables(await getText(SPEECH_DOCS)));

export default [
  {
    id: "microsoft-translator",
    name: "Azure AI Translator",
    provider: "Microsoft",
    category: "translation",
    docs: "https://learn.microsoft.com/en-us/azure/ai-services/translator/language-support",
    api: "https://api.cognitive.microsofttranslator.com/languages?api-version=3.0",
    async load() {
      const { translation } = await getJSON(this.api);
      return Object.entries(translation).map(([code, v]) => ({ code, name: v.name, nativeName: v.nativeName, direction: v.dir }));
    },
  },
  {
    id: "azure-stt",
    name: "Azure AI Speech (Speech-to-Text)",
    provider: "Microsoft",
    category: "stt",
    docs: SPEECH_DOCS + "?tabs=stt",
    async load() {
      const all = await speech();
      const realtime = all.find((t) => t[0]?.[0]?.startsWith("Locale") && t[0].some((c) => /Real-time transcription/i.test(c)));
      const fast = all.find((t) => t[0]?.[0]?.startsWith("Locale") && t[0].some((c) => /Fast transcription/i.test(c)));
      if (!realtime) throw new Error("Azure STT table not found");
      const by = new Map();
      for (const [code, name] of realtime.slice(1)) by.set(code, { code, name, modes: ["real-time", "batch"] });
      for (const [code, name, ok] of fast?.slice(1) || []) {
        if (!ok) continue;
        const e = by.get(code) || { code, name, modes: [] };
        e.modes.push("fast");
        by.set(code, e);
      }
      return [...by.values()];
    },
  },
  {
    id: "azure-tts",
    name: "Azure AI Speech (Text-to-Speech)",
    provider: "Microsoft",
    category: "tts",
    docs: SPEECH_DOCS + "?tabs=tts",
    async load() {
      const t = (await speech()).find((t) => t[0]?.some((c) => /Text to speech voices/i.test(c)));
      if (!t) throw new Error("Azure TTS table not found");
      const by = new Map();
      for (const [code, name, type, voiceCell] of t.slice(1)) {
        const e = by.get(code) || { code, name, voices: [] };
        for (const m of voiceCell.matchAll(/([A-Za-z]{2,3}-[A-Za-z0-9-]+?(?:Neural|HD)[A-Za-z0-9:.-]*)\d*\s*\((Female|Male|Neutral)\)/g)) {
          e.voices.push({ name: m[1], gender: m[2].toLowerCase(), type });
        }
        by.set(code, e);
      }
      return [...by.values()];
    },
  },
  {
    id: "azure-ocr",
    name: "Azure AI Vision OCR (Read)",
    provider: "Microsoft",
    category: "ocr",
    docs: "https://learn.microsoft.com/en-us/azure/ai-services/computer-vision/language-support",
    async load() {
      const out = [];
      for (const t of tables(await getText(this.docs))) {
        const hand = /handwritten/i.test(t.heading), printed = /printed/i.test(t.heading);
        if (!hand && !printed) continue;
        // Two language/code pairs per row.
        for (const r of t.slice(1)) {
          for (let i = 0; i + 1 < r.length; i += 2) {
            // A cell can hold several codes ("be, be-cyrl"): the most specific one is last.
            const code = r[i + 1]?.split(",").map((c) => c.trim()).filter(Boolean).at(-1);
            if (code) out.push({ code, name: r[i], kind: hand ? "handwritten" : "printed" });
          }
        }
      }
      const by = new Map();
      for (const e of out) {
        const cur = by.get(e.code) || { code: e.code, name: e.name, kinds: [] };
        if (!cur.kinds.includes(e.kind)) cur.kinds.push(e.kind);
        by.set(e.code, cur);
      }
      return [...by.values()];
    },
  },
];
