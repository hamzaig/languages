import { getJSON, getText, tables, readJSON } from "../lib/util.mjs";

const fromStatic = (file) =>
  async function () {
    const d = readJSON(`../../data/static/${file}`);
    return d.languages.map((x) => {
      const [code, name] = Array.isArray(x) ? x : [x];
      return { code, name, tag: d.tags?.[code] };
    });
  };

export default [
  {
    id: "yandex-translate",
    name: "Yandex Translate",
    provider: "Yandex",
    category: "translation",
    docs: "https://yandex.cloud/en/docs/translate/concepts/supported-languages",
    static: "yandex-translate.json",
    load: fromStatic("yandex-translate.json"),
  },
  {
    id: "baidu-translate",
    name: "Baidu Translate",
    provider: "Baidu",
    category: "translation",
    docs: "https://ai.baidu.com/ai-doc/MT/4kqryjku9",
    static: "baidu-translate.json",
    load: fromStatic("baidu-translate.json"),
  },
  {
    id: "alibaba-translate",
    name: "Alibaba Cloud Machine Translation",
    provider: "Alibaba",
    category: "translation",
    docs: "https://help.aliyun.com/zh/machine-translation/support/supported-languages-and-codes",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.includes("语言代码"));
      if (!t) throw new Error("Alibaba table not found");
      // Rows have a varying number of leading cells (merged first-letter column); name+code are always last.
      return t.slice(1).map((r) => ({ code: r.at(-1), name: r.at(-2) })).filter((e) => /^[a-z]{2,3}(-[A-Za-z]+)?$/.test(e.code));
    },
  },
  {
    id: "papago",
    name: "Naver Papago",
    provider: "Naver",
    category: "translation",
    docs: "https://api.ncloud-docs.com/docs/en/ai-naver-papagonmt-translation",
    async load() {
      const t = tables(await getText(this.docs)).find((t) => t[0]?.[1] === "Type" && t.some((r) => r[0] === "target"));
      const cell = t.find((r) => r[0] === "target")[3];
      return [...cell.matchAll(/([a-z]{2}(?:-[A-Z]{2})?)\s*\(([^)]+?\)?)\)/g)].map(([, code, name]) => ({ code, name }));
    },
  },
  {
    id: "modernmt",
    name: "ModernMT",
    provider: "Translated",
    category: "translation",
    docs: "https://www.modernmt.com/api/#languages",
    api: "https://api.modernmt.com/translate/languages",
    async load() {
      const { data } = await getJSON(this.api);
      return data.map((code) => ({ code }));
    },
  },
  {
    id: "libretranslate",
    name: "LibreTranslate",
    provider: "LibreTranslate (open source)",
    category: "translation",
    docs: "https://libretranslate.com/docs/",
    api: "https://libretranslate.com/languages",
    async load() {
      return (await getJSON(this.api)).map((l) => ({ code: l.code, name: l.name }));
    },
  },
  {
    id: "argos-translate",
    name: "Argos Translate",
    provider: "Argos (open source, offline)",
    category: "translation",
    docs: "https://github.com/argosopentech/argos-translate",
    api: "https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json",
    async load() {
      const by = new Map();
      for (const p of await getJSON(this.api)) {
        for (const [code, name] of [[p.from_code, p.from_name], [p.to_code, p.to_name]]) {
          // Argos uses "zt" for Traditional Chinese and "pb" for Brazilian Portuguese.
          const tag = { zt: "zh-Hant", pb: "pt-BR", zh: "zh-Hans" }[code];
          if (!by.has(code)) by.set(code, { code, name, ...(tag ? { tag } : {}) });
        }
      }
      return [...by.values()];
    },
  },
  {
    id: "apertium",
    name: "Apertium",
    provider: "Apertium (open source, rule-based)",
    category: "translation",
    docs: "https://wiki.apertium.org/wiki/List_of_language_pairs",
    api: "https://apertium.org/apy/listPairs",
    async load() {
      const codes = new Set();
      for (const p of (await getJSON(this.api)).responseData) {
        for (const c of [p.sourceLanguage, p.targetLanguage]) codes.add(c);
      }
      // Codes look like "cat", "cat_valencia", "srp_cyr", "mlt_translit": keep the base language once.
      const base = new Map();
      for (const c of codes) {
        const [lang, variety] = c.split("_");
        if (!base.has(lang)) base.set(lang, { code: lang, varieties: [] });
        if (variety && !/translit|pre\d+/.test(variety)) base.get(lang).varieties.push(c);
      }
      return [...base.values()].map((e) => (e.varieties.length ? e : { code: e.code }));
    },
  },
  {
    id: "nllb-200",
    name: "Meta NLLB-200",
    provider: "Meta (open model)",
    category: "translation",
    docs: "https://huggingface.co/facebook/nllb-200-distilled-600M",
    source: "https://raw.githubusercontent.com/huggingface/transformers/main/src/transformers/models/nllb/tokenization_nllb.py",
    async load() {
      const py = await getText(this.source);
      const list = py.match(/FAIRSEQ_LANGUAGE_CODES = \[([^\]]+)\]/)[1];
      return [...list.matchAll(/'([a-z]{3})_([A-Z][a-z]{3})'/g)].map(([, lang, script]) => ({
        code: `${lang}_${script}`,
        tag: `${lang}-${script}`,
      }));
    },
  },
];
