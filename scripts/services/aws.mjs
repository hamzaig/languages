import { aws, getText, tables, textOf } from "../lib/util.mjs";

// Read-only AWS calls. Uses the default credential chain (AWS_PROFILE etc).
const REGION = process.env.AWS_REGION || "us-east-1";
const hasAws = () => !!(process.env.AWS_ACCESS_KEY_ID || process.env.AWS_PROFILE || process.env.AWS_WEB_IDENTITY_TOKEN_FILE);

export default [
  {
    id: "aws-translate",
    name: "Amazon Translate",
    provider: "Amazon",
    category: "translation",
    docs: "https://docs.aws.amazon.com/translate/latest/dg/what-is-languages.html",
    needs: "AWS credentials",
    async load() {
      if (!hasAws()) return null;
      const { Languages } = aws(["translate", "list-languages", "--region", REGION]);
      return Languages.map((l) => ({ code: l.LanguageCode, name: l.LanguageName }));
    },
  },
  {
    id: "aws-transcribe",
    name: "Amazon Transcribe",
    provider: "Amazon",
    category: "stt",
    docs: "https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.[1] === "Language code");
      if (!t) throw new Error("Transcribe table not found");
      return t.slice(1).map(([name, cell, input]) => ({
        // "zh-HK (yue-HK)": the API takes the first code; the second is the real language.
        code: cell.split(" ")[0],
        tag: cell.match(/\(([a-z]{2,3}-[A-Z]{2})\)/)?.[1],
        name,
        modes: input.split(",").map((s) => s.replace("*", "").trim()).filter(Boolean),
      }));
    },
  },
  {
    id: "aws-polly",
    name: "Amazon Polly",
    provider: "Amazon",
    category: "tts",
    docs: "https://docs.aws.amazon.com/polly/latest/dg/available-voices.html",
    needs: "AWS credentials",
    async load() {
      if (!hasAws()) return null;
      const { Voices } = aws(["polly", "describe-voices", "--region", REGION]);
      const by = new Map();
      for (const v of Voices) {
        const codes = [v.LanguageCode, ...(v.AdditionalLanguageCodes || [])];
        for (const code of codes) {
          const e = by.get(code) || { code, name: code === v.LanguageCode ? v.LanguageName : undefined, voices: [] };
          e.name ??= code === v.LanguageCode ? v.LanguageName : undefined;
          e.voices.push({ name: v.Id, gender: v.Gender.toLowerCase(), engines: v.SupportedEngines });
          by.set(code, e);
        }
      }
      return [...by.values()].sort((a, b) => a.code.localeCompare(b.code));
    },
  },
  {
    id: "aws-textract",
    name: "Amazon Textract",
    provider: "Amazon",
    category: "ocr",
    docs: "https://aws.amazon.com/textract/faqs/",
    async load() {
      const text = textOf(await getText(this.docs));
      const m = text.match(/Printed text:\s*(.+?)\s+Forms \(key-value/);
      if (!m) throw new Error("Textract language sentence not found");
      const handwritingEnglishOnly = /Handwriting[^:]*:\s*English only/i.test(text);
      const NAMES = {
        "Chinese (Simplified and Traditional)": ["zh-Hans", "zh-Hant"],
        "Serbian Cyrillic": ["sr-Cyrl"],
        "Serbian Latin": ["sr-Latn"],
      };
      return m[1]
        .split(/,\s*(?:and\s+)?(?![^()]*\))/)
        .map((n) => n.trim())
        .filter(Boolean)
        .flatMap((n) => (NAMES[n] ? NAMES[n].map((code) => ({ code, name: n })) : [{ code: null, name: n }]))
        .map((e) => ({ ...e, kinds: e.name === "English" || !handwritingEnglishOnly ? ["printed", "handwritten"] : ["printed"] }));
    },
  },
];
