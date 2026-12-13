import { getJSON, getText, tables } from "../lib/util.mjs";

const MMS_PAGE = "https://dl.fbaipublicfiles.com/mms/misc/language_coverage_mms.html";
let mmsRows;
async function mms() {
  if (!mmsRows) {
    const t = tables(await getText(MMS_PAGE)).find((t) => t[0]?.[0]?.startsWith("ISO"));
    mmsRows = t.slice(1).map(([code, name, asr, tts]) => ({ code, name, asr: !!asr, tts: !!tts }));
  }
  return mmsRows;
}

export default [
  {
    id: "meta-mms-stt",
    name: "Meta MMS (Speech-to-Text)",
    provider: "Meta (open model)",
    category: "stt",
    docs: "https://github.com/facebookresearch/fairseq/tree/main/examples/mms",
    source: MMS_PAGE,
    async load() {
      return (await mms()).filter((r) => r.asr).map(({ code, name }) => ({ code, name }));
    },
  },
  {
    id: "meta-mms-tts",
    name: "Meta MMS (Text-to-Speech)",
    provider: "Meta (open model)",
    category: "tts",
    docs: "https://github.com/facebookresearch/fairseq/tree/main/examples/mms",
    source: MMS_PAGE,
    async load() {
      return (await mms()).filter((r) => r.tts).map(({ code, name }) => ({ code, name }));
    },
  },
  {
    id: "piper",
    name: "Piper (offline TTS)",
    provider: "Piper (open source)",
    category: "tts",
    docs: "https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md",
    api: "https://huggingface.co/rhasspy/piper-voices/raw/main/voices.json",
    async load() {
      const by = new Map();
      for (const v of Object.values(await getJSON(this.api))) {
        const code = v.language.code; // e.g. "en_US"
        const e = by.get(code) || { code, name: v.language.name_english, voices: [] };
        e.voices.push({ name: v.key, quality: v.quality });
        by.set(code, e);
      }
      return [...by.values()];
    },
  },
  {
    id: "tesseract",
    name: "Tesseract OCR",
    provider: "Tesseract (open source)",
    category: "ocr",
    docs: "https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html",
    api: "https://api.github.com/repos/tesseract-ocr/tessdata_fast/contents",
    async load() {
      const files = await getJSON(this.api, { headers: { accept: "application/vnd.github+json" } });
      const SCRIPTS = { sim: "Hans", tra: "Hant", cyrl: "Cyrl", latn: "Latn", vert: null, old: null, frak: null };
      return files
        .map((f) => f.name.match(/^([a-z]{3}(?:_[a-z]+)?)\.traineddata$/)?.[1])
        .filter((c) => c && !["osd", "equ"].includes(c))
        .map((code) => {
          const [lang, suffix] = code.split("_");
          if (suffix && SCRIPTS[suffix] === null) return null; // vertical / historic variants
          return { code, tag: suffix ? `${lang}-${SCRIPTS[suffix] || suffix}` : lang };
        })
        .filter(Boolean)
        .filter((e) => !/^(chi)-/.test(e.tag) || /Hans|Hant/.test(e.tag))
        .map((e) => (e.tag.startsWith("chi-") ? { ...e, tag: e.tag.replace("chi-", "zh-") } : e));
    },
  },
];
