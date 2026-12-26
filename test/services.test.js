import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import googleTranslate from "../dist/services/google-translate.js";
import deepl from "../dist/services/deepl.js";
import googleTts from "../dist/services/google-tts.js";
import papago from "../dist/services/papago.js";
import { getSupport, findServices, findCommonServices, getServices, getService } from "../dist/support.js";
import { getLocaleInfo, getPluralCategories } from "../dist/i18n.js";
import { getIso639 } from "../dist/iso639-3.js";

const require = createRequire(import.meta.url);

test("every service data file is well formed", () => {
  const dir = new URL("../data/services/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length >= 36);
  for (const f of files) {
    const s = JSON.parse(readFileSync(new URL(f, dir), "utf8"));
    assert.equal(`${s.id}.json`, f);
    assert.ok(["translation", "stt", "tts", "ocr", "llm"].includes(s.category), f);
    assert.match(s.docs, /^https:\/\//, f);
    assert.match(s.updatedAt, /^\d{4}-\d{2}-\d{2}$/, f);
    assert.ok(s.languages.length > 0, f);
    for (const l of s.languages) {
      assert.ok(l.code && l.tag, `${f}: ${JSON.stringify(l)}`);
      assert.doesNotThrow(() => Intl.getCanonicalLocales(l.tag), `${f}: ${l.tag}`);
    }
  }
});

test("getCode returns the provider's own code", () => {
  assert.equal(googleTranslate.getCode("zh"), "zh-CN");
  assert.equal(googleTranslate.getCode("zh-TW"), "zh-TW");
  assert.equal(googleTranslate.getCode("zh-Hant"), "zh-TW");
  assert.equal(googleTranslate.getCode("he"), "iw");
  assert.equal(googleTranslate.getCode("ur-PK"), "ur");
  assert.equal(deepl.getCode("zh-TW"), "ZH-HANT");
  assert.equal(deepl.getCode("de"), "DE");
  assert.equal(papago.getCode("ur"), null);
  assert.equal(papago.supports("ko"), true);
});

test("script mismatch never matches (translation, OCR, LLM)", () => {
  // Serbian Cyrillic must not resolve to a Latin-only entry and vice versa.
  for (const s of getServices()) {
    if (["stt", "tts"].includes(s.category)) continue; // speech: see the last test
    const e = s.getLanguage("zh-Hant");
    if (e) assert.notEqual(new Intl.Locale(e.tag).maximize().script, "Hans", `${s.id} -> ${e.tag}`);
  }
});

test("TTS voices", () => {
  assert.ok(googleTts.getVoices("en-US").length > 10);
  assert.ok(googleTts.getVoices("ur").length > 0);
  assert.deepEqual(googleTts.getVoices("xx"), []);
});

test("support across services", () => {
  const s = getSupport("ur", { category: "translation" });
  assert.equal(s["google-translate"], "ur");
  assert.equal(s.papago, false);
  assert.ok(findServices("en").length >= 30);
  assert.equal(getService("deepl"), deepl);
  assert.equal(getService("nope"), null);
});

test("i18n and ISO 639-3", () => {
  assert.deepEqual(getPluralCategories("ar"), ["zero", "one", "two", "few", "many", "other"]);
  assert.equal(getLocaleInfo("de-DE").decimal, ",");
  assert.equal(getLocaleInfo("xx"), null);
  assert.equal(getIso639("urd").iso639_1, "ur");
  assert.equal(getIso639("ger").iso639_3, "deu");
});

test("CommonJS service modules", () => {
  const d = require("../dist/services/deepl.cjs");
  assert.equal(d.getCode("de"), "DE");
  const { googleTranslate: g } = require("../dist/translation.cjs");
  assert.equal(g.getCode("zh"), "zh-CN");
});

test("Azure voice names carry no footnote digits", () => {
  const names = getService("azure-tts").languages.flatMap((l) => l.voices.map((v) => v.name));
  assert.ok(names.includes("af-ZA-AdriNeural"));
  assert.deepEqual(names.filter((n) => /Neural\d+$/.test(n)), []);
});

test("findCommonServices needs every language", () => {
  const ids = findCommonServices(["ko", "ur"], { category: "translation" }).map((s) => s.id);
  assert.ok(ids.includes("google-translate"));
  assert.ok(!ids.includes("papago"));
  assert.deepEqual(findCommonServices([]), []);
});

const codeOf = (id, tag) => getService(id).getCode(tag);

test("Norwegian: no and nb stand in for each other", () => {
  assert.equal(codeOf("deepl", "no"), "NB");
  assert.equal(codeOf("nllb-200", "no"), "nob_Latn");
  assert.equal(codeOf("azure-tts", "no-NO"), "nb-NO");
  assert.equal(codeOf("google-translate", "nb"), "no");
  assert.equal(codeOf("openai-whisper", "nb-NO"), "no");
  // Both listed: each keeps its own code.
  assert.equal(codeOf("baidu-translate", "no"), "nor");
  assert.equal(codeOf("baidu-translate", "nb"), "nob");
});

test("Cantonese speech: yue and zh-HK stand in for each other", () => {
  assert.equal(codeOf("azure-tts", "yue"), "zh-HK");
  assert.equal(codeOf("deepgram-stt", "yue"), "zh-HK");
  assert.equal(codeOf("aws-polly", "yue"), "yue-CN");
  assert.equal(codeOf("openai-whisper", "zh-HK"), "yue");
  assert.equal(codeOf("google-stt", "zh-HK"), "yue-Hant-HK");
  assert.equal(codeOf("aws-transcribe", "zh-HK"), "zh-HK");
  // No Cantonese: not Mandarin instead. Text is written Chinese, so it keeps its own rule.
  assert.equal(codeOf("gladia", "zh-HK"), null);
  assert.equal(codeOf("google-translate", "zh-HK"), "zh-TW");
  assert.equal(codeOf("papago", "yue"), null);
});

test("speech is matched without the script, text is not", () => {
  assert.equal(codeOf("openai-whisper", "zh-TW"), "zh");
  assert.equal(codeOf("openai-whisper", "sr-Latn"), "sr");
  assert.equal(codeOf("elevenlabs-tts", "zh-TW"), "zh");
  assert.equal(codeOf("aws-polly", "zh-TW"), null);
  assert.equal(codeOf("elevenlabs-tts", "ur-Latn"), null);
  assert.equal(codeOf("google-translate", "sr-Latn"), null);
});

test("DeepL marks codes that only work as a target", () => {
  assert.equal(deepl.getLanguage("pt-BR").targetOnly, true);
  assert.equal(deepl.getLanguage("pt").targetOnly, undefined);
  // Every target-only variant has a base language to use as the source.
  for (const l of deepl.languages.filter((x) => x.targetOnly)) {
    const source = deepl.getLanguage(l.tag.split("-")[0]);
    assert.ok(source && !source.targetOnly, l.code);
  }
});
