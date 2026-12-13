// Providers that publish their language list only behind an API key.
// Each one is skipped (keeping its last data file, if any) until its key is set.
import { getJSON } from "../lib/util.mjs";

export default [
  {
    id: "tencent-translate",
    name: "Tencent Cloud Machine Translation",
    provider: "Tencent",
    category: "translation",
    docs: "https://cloud.tencent.com/document/product/551",
    needs: "TENCENT_LANGUAGES_JSON (export of the TextTranslate Source/Target list)",
    async load() {
      const file = process.env.TENCENT_LANGUAGES_JSON;
      if (!file) return null;
      const { readFileSync } = await import("node:fs");
      return JSON.parse(readFileSync(file, "utf8"));
    },
  },
  {
    id: "systran",
    name: "SYSTRAN Translate",
    provider: "SYSTRAN",
    category: "translation",
    docs: "https://docs.systran.net/translateAPI/translation/",
    needs: "SYSTRAN_API_KEY",
    async load() {
      const key = process.env.SYSTRAN_API_KEY;
      if (!key) return null;
      const d = await getJSON("https://api-translate.systran.net/translation/supportedLanguages", {
        headers: { authorization: `Key ${key}` },
      });
      const codes = new Set();
      for (const p of d.languagePairs || []) codes.add(p.source).add(p.target);
      return [...codes].map((code) => ({ code }));
    },
  },
  {
    id: "lingvanex",
    name: "Lingvanex",
    provider: "Lingvanex",
    category: "translation",
    docs: "https://lingvanex.com/products/translationapi/",
    needs: "LINGVANEX_API_KEY",
    async load() {
      const key = process.env.LINGVANEX_API_KEY;
      if (!key) return null;
      const d = await getJSON("https://api-b2b.backenster.com/b1/api/v3/getLanguages?platform=api&code=en_GB", {
        headers: { authorization: `Bearer ${key}` },
      });
      return (d.result || []).map((l) => ({ code: l.full_code, name: l.englishName }));
    },
  },
];
