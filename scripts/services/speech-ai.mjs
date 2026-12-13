import { getText, tables, textOf, namedCodes, readJSON, uniqBy } from "../lib/util.mjs";

const WHISPER_SRC = "https://raw.githubusercontent.com/openai/whisper/main/whisper/tokenizer.py";
async function whisperLanguages() {
  const py = await getText(WHISPER_SRC);
  const block = py.slice(py.indexOf("LANGUAGES = {"), py.indexOf("}", py.indexOf("LANGUAGES = {")));
  return [...block.matchAll(/"([a-z]{2,3})":\s*"([^"]+)"/g)].map(([, code, name]) => ({
    code,
    name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
  }));
}

/** Pulls "Name (code)" lists out of the markdown section that follows each "Supported languages" heading. */
function mdSections(md) {
  const out = [];
  const lines = md.split("\n");
  let h2 = "";
  for (let i = 0; i < lines.length; i++) {
    if (/^#{2,4} /.test(lines[i]) && !/supported languages/i.test(lines[i])) h2 = lines[i].replace(/^#+\s*|\[|\]\([^)]*\)/g, "").trim();
    if (/^#{2,4} Supported languages/i.test(lines[i])) {
      let body = "";
      for (let j = i + 1; j < lines.length && !/^#{1,4} /.test(lines[j]); j++) body += lines[j] + " ";
      out.push({ heading: h2, codes: namedCodes(body.split("> ")[0]) });
    }
  }
  return out;
}

export default [
  {
    id: "deepl",
    name: "DeepL API",
    provider: "DeepL",
    category: "translation",
    docs: "https://developers.deepl.com/docs/getting-started/supported-languages",
    // The docs table is rendered client-side; the docs search endpoint returns its source.
    api: "https://developers.deepl.com/.well-known/search?q=supported%20languages%20list%20Arabic%20Bengali",
    async load() {
      const t = await getText(this.api);
      const i = t.indexOf("const languageData = [");
      if (i < 0) throw new Error("DeepL languageData not found");
      const block = t.slice(i, t.indexOf("];", i));
      const rows = [...block.matchAll(/\{([\s\S]*?)\}/g)].map((m) =>
        Object.fromEntries([...m[1].matchAll(/(\w+):\s*('[^']*'|true|false)/g)].map(([, k, v]) => [k, v.startsWith("'") ? v.slice(1, -1) : v === "true"])),
      );
      return rows
        .filter((r) => r.translation)
        .map((r) => ({
          code: r.code,
          name: r.name,
          features: ["glossaries", "tagHandling", "textImprovement", "translationMemory", "styleRules"].filter((f) => r[f]),
          ...(r.isVariant ? { targetOnly: true } : {}),
        }));
    },
  },
  {
    id: "openai-whisper",
    name: "OpenAI Whisper / Transcription API",
    provider: "OpenAI",
    category: "stt",
    docs: "https://platform.openai.com/docs/guides/speech-to-text#supported-languages",
    source: WHISPER_SRC,
    load: whisperLanguages,
  },
  {
    id: "openai-tts",
    name: "OpenAI Text-to-Speech",
    provider: "OpenAI",
    category: "tts",
    docs: "https://platform.openai.com/docs/guides/text-to-speech#supported-languages",
    // OpenAI documents TTS language support as "follows the Whisper model".
    async load() {
      const page = textOf(await getText(this.docs.split("#")[0]));
      if (!/generally follows the Whisper model/i.test(page)) throw new Error("OpenAI TTS language note changed; review manually");
      return whisperLanguages();
    },
  },
  {
    id: "elevenlabs-tts",
    name: "ElevenLabs Text-to-Speech",
    provider: "ElevenLabs",
    category: "tts",
    docs: "https://elevenlabs.io/docs/models",
    async load() {
      const sections = mdSections(await getText(this.docs + ".md")).filter((s) => !/scribe|music|realtime/i.test(s.heading));
      const by = new Map();
      for (const s of sections) {
        const model = s.heading.replace(/^Eleven\s*/i, "");
        for (const [name, code] of s.codes) {
          const e = by.get(code) || { code, name, models: [] };
          if (!e.models.includes(model)) e.models.push(model);
          by.set(code, e);
        }
      }
      if (by.size < 20) throw new Error("ElevenLabs TTS list looks too short");
      return [...by.values()];
    },
  },
  {
    id: "elevenlabs-stt",
    name: "ElevenLabs Scribe (Speech-to-Text)",
    provider: "ElevenLabs",
    category: "stt",
    docs: "https://elevenlabs.io/docs/capabilities/speech-to-text",
    async load() {
      const md = await getText(this.docs + ".md");
      const i = md.search(/## Supported languages/i);
      const body = md.slice(i, md.indexOf("###", i + 5));
      return uniqBy(namedCodes(body), (x) => x[1]).map(([name, code]) => ({ code, name }));
    },
  },
  {
    id: "deepgram-stt",
    name: "Deepgram Speech-to-Text",
    provider: "Deepgram",
    category: "stt",
    docs: "https://developers.deepgram.com/docs/models-languages-overview",
    async load() {
      const by = new Map();
      for (const t of tables(await getText(this.docs))) {
        if (!/^Model/.test(t[0]?.[0] || "")) continue;
        for (const [modelCell, langs] of t.slice(1)) {
          const model = modelCell.split(" ")[0];
          if (!langs || /See available/i.test(langs)) continue;
          // Codes appear after "Name:" or inside "(...): a, b, c".
          // Drop "(English, Spanish, ... and Zulu)" prose first, then keep code-shaped tokens.
          let prose = langs;
          while (/\([^()]*\)/.test(prose)) prose = prose.replace(/\([^()]*\)/g, " "); // nested parens
          const codes = prose.split(/[\s,]+/).filter((w) => /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(w));
          for (const code of codes) {
            if (["multi"].includes(code)) continue;
            const e = by.get(code) || { code, models: [] };
            if (!e.models.includes(model)) e.models.push(model);
            by.set(code, e);
          }
        }
      }
      return [...by.values()];
    },
  },
  {
    id: "deepgram-aura",
    name: "Deepgram Aura (Text-to-Speech)",
    provider: "Deepgram",
    category: "tts",
    docs: "https://developers.deepgram.com/docs/tts-models",
    async load() {
      const by = new Map();
      for (const t of tables(await getText(this.docs))) {
        const h = t[0] || [];
        const iModel = h.indexOf("Model"), iLang = h.indexOf("Language"), iGender = h.findIndex((c) => /Gender/i.test(c));
        if (iModel < 0 || iLang < 0) continue;
        for (const r of t.slice(1)) {
          const code = r[iLang];
          if (!code) continue;
          const e = by.get(code) || { code, voices: [] };
          if (!e.voices.some((v) => v.name === r[iModel])) e.voices.push({ name: r[iModel], gender: r[iGender] });
          by.set(code, e);
        }
      }
      return [...by.values()];
    },
  },
  {
    id: "assemblyai",
    name: "AssemblyAI",
    provider: "AssemblyAI",
    category: "stt",
    docs: "https://www.assemblyai.com/docs/speech-to-text/pre-recorded-audio/supported-languages",
    async load() {
      const md = await getText(this.docs + ".md");
      const by = new Map();
      let model = "";
      for (const line of md.split("\n")) {
        const h = line.match(/^##\s+(.+)/);
        if (h) model = /dialects|unsupported/i.test(h[1]) ? "" : h[1].trim();
        const m = model && line.match(/^\s*\*\s+(.+?)\s+\(`([a-z_]{2,6})`\)/);
        if (!m) continue;
        const e = by.get(m[2]) || { code: m[2], name: m[1], models: [] };
        if (!e.models.includes(model)) e.models.push(model);
        by.set(m[2], e);
      }
      return [...by.values()];
    },
  },
  {
    id: "speechmatics",
    name: "Speechmatics",
    provider: "Speechmatics",
    category: "stt",
    docs: "https://docs.speechmatics.com/introduction/supported-languages",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.[1] === "Language code");
      // Skip "auto" and bilingual packs such as "cmn_en_ms_ta".
      return t.slice(1).filter((r) => /^[a-z]{2,3}$/.test(r[1])).map(([name, code]) => ({ code, name }));
    },
  },
  {
    id: "gladia",
    name: "Gladia",
    provider: "Gladia",
    category: "stt",
    docs: "https://docs.gladia.io/chapters/language/supported-languages",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.[1] === "Code");
      const h = t[0];
      return t.slice(1).map((r) => ({
        code: r[1],
        name: r[0],
        models: h.slice(2).filter((c, i) => /^solaria/i.test(c) && /yes/i.test(r[i + 2])).map((c) => c.toLowerCase()),
        translation: /yes/i.test(r[h.indexOf("Translation")]),
      }));
    },
  },
  {
    id: "soniox",
    name: "Soniox",
    provider: "Soniox",
    category: "stt",
    docs: "https://soniox.com/docs/stt/concepts/supported-languages",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => /ISO/i.test(t[0]?.[1] || ""));
      return t.slice(1).map(([name, code]) => ({ code, name }));
    },
  },
  {
    id: "revai",
    name: "Rev.ai",
    provider: "Rev",
    category: "stt",
    docs: "https://docs.rev.ai/api/asynchronous/reference/",
    static: "revai.json",
    async load() {
      const d = readJSON("../../data/static/revai.json");
      return d.languages.map(([code, name]) => ({ code, name, tag: d.tags[code] }));
    },
  },
  {
    id: "cartesia",
    name: "Cartesia Sonic",
    provider: "Cartesia",
    category: "tts",
    docs: "https://docs.cartesia.ai/build-with-cartesia/tts-models",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.includes("Languages") && t[0]?.includes("Snapshot"));
      const stable = t.slice(1).find((r) => /stable/i.test(r.at(-1))) || t[1];
      return stable[2].split(",").map((c) => ({ code: c.trim(), models: [stable[0]] }));
    },
  },
];
