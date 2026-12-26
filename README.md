# languages-details

[![npm version](https://img.shields.io/npm/v/languages-details)](https://www.npmjs.com/package/languages-details)
[![npm downloads](https://img.shields.io/npm/dm/languages-details)](https://www.npmjs.com/package/languages-details)
[![tests](https://github.com/hamzaig/languages/actions/workflows/test.yml/badge.svg)](https://github.com/hamzaig/languages/actions/workflows/test.yml)
[![license](https://img.shields.io/npm/l/languages-details)](LICENSE)

**Which translation, speech, OCR and LLM services support a language, and what code does each one expect?** One package answers that for 39 services (Google, Azure, AWS, DeepL, OpenAI, ElevenLabs, Deepgram and more). It also gives you language codes (ISO 639-1, 639-2, 639-3 and BCP 47), names, native names, RTL/LTR and plural rules for 400+ languages.

**[Try it in the browser](https://hamzaig.github.io/languages/)**, or in a terminal without installing anything:

```console
$ npx languages-details ur ar --category tts
Urdu · اردو  ur  urd  Arab  RTL
Arabic · العربية  ar  ara  Arab  RTL

Text-to-speech 8 of 9
                                    ur     ar
  Amazon Polly                      -      arb
  Azure AI Speech (Text-to-Speech)  ur-PK  ar-EG
  ...
```

- **The right code for each API.** Hebrew is `iw` for Google Translate. Traditional Chinese is `zh-TW` for Google and `ZH-HANT` for DeepL. You pass a normal tag and get the code to send.
- **Small by default.** The core is about 14 KB gzipped. A service's data is bundled only when you import that service.
- **Checked against the source.** Every list is read from the provider's official API or docs, and a monthly job re-reads them.
- ESM and CommonJS, TypeScript types, no dependencies, Node 18+ and all modern browsers.

```bash
npm install languages-details
```

If this saves you a trip through 39 docs pages, a ⭐ on [GitHub](https://github.com/hamzaig/languages) helps other people find it.

## Core

```js
import {
  getLanguage, isValid, getLanguageName, getNativeName, getDisplayName,
  getDirection, isRTL, getCountries, searchLanguages, normalize, getAllLanguages,
} from "languages-details";

isValid("ur-PK");              // true
isValid("xyz");                // false
getLanguageName("es-419");     // "Spanish"
getNativeName("ur");           // "اردو"
getDisplayName("es-419");      // "Latin American Spanish"   (uses the runtime's Intl)
getDisplayName("de", "ur");    // "جرمن"
getDirection("ar-SA");         // "rtl"
getDirection("pa-Arab");       // "rtl"  (a script in the tag wins)
isRTL("he");                   // true
normalize("en_us");            // "en-US"
getCountries("ur");            // ["PK", "IN", ...]
searchLanguages("espa");       // [{ code: "es", name: "Spanish", nativeName: "español", ... }]

getLanguage("urd");            // ISO 639-2/639-3 codes work too
// {
//   code: "ur", name: "Urdu", nativeName: "اردو",
//   iso639_1: "ur", iso639_2b: "urd", iso639_2t: "urd", iso639_3: "urd",
//   script: "Arab", scripts: ["Arab"], direction: "rtl", defaultLocale: "ur-PK",
//   countries: ["PK", "IN", "MU"], regions: ["IN", "PK"]
// }
```

`getAllLanguages()` returns 400+ languages: every language at least one supported service offers, plus every real language from v1.

### Pick the language to serve

`matchLanguage()` takes an `Accept-Language` header, one tag, or a list such as `navigator.languages`:

```js
import { matchLanguage, parseAcceptLanguage } from "languages-details";

matchLanguage("ur-PK,en;q=0.8", ["en", "ur"]);        // "ur"
matchLanguage(navigator.languages, ["en", "fr"], "en"); // falls back to "en"
matchLanguage("zh-TW", ["zh-CN"]);                    // null: never the wrong script
parseAcceptLanguage("en;q=0.5, ur-PK");               // ["ur-PK", "en"]
```

## Services

Import only what you use: each service is its own module.

```js
import googleTranslate from "languages-details/services/google-translate";
import deepl from "languages-details/services/deepl";
import azureTts from "languages-details/services/azure-tts";

googleTranslate.supports("ur");      // true
googleTranslate.getCode("zh");       // "zh-CN"  (the code to send to the API)
googleTranslate.getCode("he");       // "iw"
deepl.getCode("pt");                 // "PT"
deepl.getCode("ur");                 // "UR"
azureTts.getVoices("ur-PK");         // [{ name: "ur-PK-UzmaNeural", gender: "female", ... }, ...]
googleTranslate.languages;           // [{ code: "af", tag: "af", models: ["nmt", "translation-llm"] }, ...]
googleTranslate.updatedAt;           // "2026-12-13"
```

Matching follows BCP 47. An exact match wins. Otherwise the same language **and script** is required, so `zh-TW` never resolves to Simplified Chinese. After that, the same region is preferred, then a region-less entry, then the language's most likely region. `no` and `nb` stand in for each other.

Speech is looser, because audio has no script. Speech-to-text falls back to the same language in any script, so `zh-TW` gives `zh` for Whisper (the transcript may be in Simplified Chinese). In text-to-speech, Chinese tags can use a plain `zh` entry. In both, `yue` and `zh-HK` stand in for each other.

Each service object has `id`, `name`, `provider`, `category`, `docs` (the official source), `method` (`api`, `docs` or `static`), `updatedAt`, `languages`, and the methods `supports()`, `getCode()`, `getLanguage()` and `getVoices()`.

### DeepL: source and target codes

DeepL's regional and script variants (`EN-US`, `PT-BR`, `ZH-HANT` and others) are valid only as `target_lang`. They carry `targetOnly: true`. For `source_lang`, use the base language:

```js
deepl.getCode("pt-BR");                 // "PT-BR"  (target_lang)
deepl.getLanguage("pt-BR").targetOnly;  // true
deepl.getCode("pt");                    // "PT"     (source_lang)
```

### By category

```js
import { googleTranslate, deepl, services } from "languages-details/translation";
// also: "languages-details/stt", "/tts", "/ocr", "/llm"
```

### Across all services

```js
import { getSupport, findServices, findCommonServices, getServices, getService } from "languages-details/support";

getSupport("ur", { category: "translation" });
// { "google-translate": "ur", "deepl": "UR", "papago": false, "baidu-translate": "urd", ... }

findServices("ur-PK", { category: "tts" });
// [{ id: "azure-tts", name: "Azure AI Speech (Text-to-Speech)", code: "ur-PK", ... }, ...]
```

Your product speaks several languages? Find the services that cover all of them:

```js
findCommonServices(["ur", "ar", "en"], { category: "tts" });
// [{ id: "azure-tts", name: "...", codes: { ur: "ur-PK", ar: "ar-EG", en: "en-US" } }, ...]
```

`languages-details/support` loads every service (about 53 KB gzipped). That is fine on a server. In a browser, import single services instead.

### Supported services

<!-- SERVICES:START -->
| Category | Service | Import | Languages | Checked |
|---|---|---|---|---|
| Translation | [Alibaba Cloud Machine Translation](https://help.aliyun.com/zh/machine-translation/support/supported-languages-and-codes) | `languages-details/services/alibaba-translate` | 214 | 2026-12-13 |
| Translation | [Amazon Translate](https://docs.aws.amazon.com/translate/latest/dg/what-is-languages.html) | `languages-details/services/aws-translate` | 75 | 2026-12-13 |
| Translation | [Apertium](https://wiki.apertium.org/wiki/List_of_language_pairs) | `languages-details/services/apertium` | 44 | 2026-12-13 |
| Translation | [Argos Translate](https://github.com/argosopentech/argos-translate) | `languages-details/services/argos-translate` | 50 | 2026-12-13 |
| Translation | [Azure AI Translator](https://learn.microsoft.com/en-us/azure/ai-services/translator/language-support) | `languages-details/services/microsoft-translator` | 156 | 2026-12-13 |
| Translation | [Baidu Translate](https://ai.baidu.com/ai-doc/MT/4kqryjku9) | `languages-details/services/baidu-translate` | 201 | 2026-12-13 |
| Translation | [DeepL API](https://developers.deepl.com/docs/getting-started/supported-languages) | `languages-details/services/deepl` | 126 | 2026-12-13 |
| Translation | [Google Cloud Translation](https://cloud.google.com/translate/docs/languages) | `languages-details/services/google-translate` | 194 | 2026-12-13 |
| Translation | [LibreTranslate](https://libretranslate.com/docs/) | `languages-details/services/libretranslate` | 51 | 2026-12-13 |
| Translation | [Meta NLLB-200](https://huggingface.co/facebook/nllb-200-distilled-600M) | `languages-details/services/nllb-200` | 202 | 2026-12-13 |
| Translation | [ModernMT](https://www.modernmt.com/api/#languages) | `languages-details/services/modernmt` | 202 | 2026-12-13 |
| Translation | [Naver Papago](https://api.ncloud-docs.com/docs/en/ai-naver-papagonmt-translation) | `languages-details/services/papago` | 13 | 2026-12-13 |
| Translation | [Yandex Translate](https://yandex.cloud/en/docs/translate/concepts/supported-languages) | `languages-details/services/yandex-translate` | 114 | 2026-12-13 |
| Speech-to-text | [Amazon Transcribe](https://docs.aws.amazon.com/transcribe/latest/dg/supported-languages.html) | `languages-details/services/aws-transcribe` | 113 | 2026-12-13 |
| Speech-to-text | [AssemblyAI](https://www.assemblyai.com/docs/speech-to-text/pre-recorded-audio/supported-languages) | `languages-details/services/assemblyai` | 106 | 2026-12-13 |
| Speech-to-text | [Azure AI Speech (Speech-to-Text)](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt) | `languages-details/services/azure-stt` | 180 | 2026-12-22 |
| Speech-to-text | [Deepgram Speech-to-Text](https://developers.deepgram.com/docs/models-languages-overview) | `languages-details/services/deepgram-stt` | 154 | 2026-12-13 |
| Speech-to-text | [ElevenLabs Scribe (Speech-to-Text)](https://elevenlabs.io/docs/capabilities/speech-to-text) | `languages-details/services/elevenlabs-stt` | 100 | 2026-12-13 |
| Speech-to-text | [Gladia](https://docs.gladia.io/chapters/language/supported-languages) | `languages-details/services/gladia` | 100 | 2026-12-13 |
| Speech-to-text | [Google Cloud Speech-to-Text](https://cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages) | `languages-details/services/google-stt` | 170 | 2026-12-13 |
| Speech-to-text | [Meta MMS (Speech-to-Text)](https://github.com/facebookresearch/fairseq/tree/main/examples/mms) | `languages-details/services/meta-mms-stt` | 1161 | 2026-12-13 |
| Speech-to-text | [OpenAI Whisper / Transcription API](https://platform.openai.com/docs/guides/speech-to-text#supported-languages) | `languages-details/services/openai-whisper` | 100 | 2026-12-13 |
| Speech-to-text | [Rev.ai](https://docs.rev.ai/api/asynchronous/reference/) | `languages-details/services/revai` | 59 | 2026-12-13 |
| Speech-to-text | [Soniox](https://soniox.com/docs/stt/concepts/supported-languages) | `languages-details/services/soniox` | 63 | 2026-12-13 |
| Speech-to-text | [Speechmatics](https://docs.speechmatics.com/introduction/supported-languages) | `languages-details/services/speechmatics` | 56 | 2026-12-13 |
| Text-to-speech | [Amazon Polly](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html) | `languages-details/services/aws-polly` | 42 (125 voices) | 2026-12-13 |
| Text-to-speech | [Azure AI Speech (Text-to-Speech)](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts) | `languages-details/services/azure-tts` | 154 (551 voices) | 2026-12-22 |
| Text-to-speech | [Cartesia Sonic](https://docs.cartesia.ai/build-with-cartesia/tts-models) | `languages-details/services/cartesia` | 44 | 2026-12-13 |
| Text-to-speech | [Deepgram Aura (Text-to-Speech)](https://developers.deepgram.com/docs/tts-models) | `languages-details/services/deepgram-aura` | 15 (102 voices) | 2026-12-13 |
| Text-to-speech | [ElevenLabs Text-to-Speech](https://elevenlabs.io/docs/models) | `languages-details/services/elevenlabs-tts` | 129 | 2026-12-13 |
| Text-to-speech | [Google Cloud Text-to-Speech](https://cloud.google.com/text-to-speech/docs/list-voices-and-types) | `languages-details/services/google-tts` | 61 (2032 voices) | 2026-12-13 |
| Text-to-speech | [Meta MMS (Text-to-Speech)](https://github.com/facebookresearch/fairseq/tree/main/examples/mms) | `languages-details/services/meta-mms-tts` | 1108 | 2026-12-13 |
| Text-to-speech | [OpenAI Text-to-Speech](https://platform.openai.com/docs/guides/text-to-speech#supported-languages) | `languages-details/services/openai-tts` | 100 | 2026-12-13 |
| Text-to-speech | [Piper (offline TTS)](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md) | `languages-details/services/piper` | 64 (191 voices) | 2026-12-13 |
| OCR | [Amazon Textract](https://aws.amazon.com/textract/faqs/) | `languages-details/services/aws-textract` | 41 | 2026-12-13 |
| OCR | [Azure AI Vision OCR (Read)](https://learn.microsoft.com/en-us/azure/ai-services/computer-vision/language-support) | `languages-details/services/azure-ocr` | 164 | 2026-12-13 |
| OCR | [Google Cloud Vision OCR](https://cloud.google.com/vision/docs/languages) | `languages-details/services/google-vision-ocr` | 230 | 2026-12-13 |
| OCR | [Tesseract OCR](https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html) | `languages-details/services/tesseract` | 117 | 2026-12-13 |
| LLM | [Google Gemini](https://cloud.google.com/vertex-ai/generative-ai/docs/learn/models) | `languages-details/services/gemini` | 109 | 2026-12-13 |
<!-- SERVICES:END -->

**Not included yet:** Tencent Cloud TMT, SYSTRAN and Lingvanex publish their language lists only behind an API key. The sync script already supports them (`SYSTRAN_API_KEY`, `LINGVANEX_API_KEY`, `TENCENT_LANGUAGES_JSON`), and they will appear as soon as someone runs it with a key.

## Command line

```bash
npx languages-details urdu                          # details and support, by name or code
npx languages-details ur ar en --category tts --all # only services that support all three
npx languages-details voices ur-PK azure-tts        # voice names
npx languages-details search span
npx languages-details services
```

Add `--json` to any command to use the output in a script.

## Locale info (CLDR)

```js
import { getLocaleInfo, getPluralCategories } from "languages-details/i18n";

getPluralCategories("ar");          // ["zero", "one", "two", "few", "many", "other"]
getPluralCategories("en", "ordinal"); // ["one", "two", "few", "other"]
getLocaleInfo("de");
// { plural: ["one","other"], ordinal: ["other"], decimal: ",", group: ".", numberingSystem: "latn",
//   hourCycle: "h23", firstDayOfWeek: 1, weekend: [6, 7], dateFormat: "d.M.y" }
```

## All ISO 639-3 languages

About 7,900 languages, including every language from Meta MMS. Load this only when you need it.

```js
import { getIso639, getAllIso6393 } from "languages-details/iso639-3";
getIso639("ger"); // { iso639_3: "deu", iso639_1: "de", iso639_2b: "ger", iso639_2t: "deu", name: "German", ... }
```

## Using the data without npm (CDN)

Every data file is plain JSON on jsDelivr and unpkg. There is no server to run and no API key:

```js
const res = await fetch("https://cdn.jsdelivr.net/npm/languages-details@2/data/services/google-tts.json");
const googleTts = await res.json(); // { id, name, docs, updatedAt, languages: [{ code, tag, voices }] }
```

- `data/core.json`: every language with its names, ISO codes, script, direction and countries
- `data/i18n.json`: CLDR locale info
- `data/services/<id>.json`: one file per service (the ids are in the table above)

Pin a version (`@2.0.0`) in production. `@2` always serves the latest 2.x.

## Coming from iso-639-1

[`iso-639-1`](https://www.npmjs.com/package/iso-639-1) is a good choice if you only need the names of two-letter codes: it is about a third of the size of this core. Switch when you also need regional tags such as `pt-BR`, three-letter codes, text direction, or the code a translation or speech API expects.

| `iso-639-1` | `languages-details` |
|---|---|
| `ISO6391.getName("ur")` | `getLanguageName("ur")` |
| `ISO6391.getNativeName("ur")` | `getNativeName("ur")` |
| `ISO6391.getCode("Urdu")` | `searchLanguages("Urdu")[0]?.code` (also finds partial names) |
| `ISO6391.validate("ur")` | `isValid("ur")` (also accepts `ur-PK` and `urd`) |
| `ISO6391.getLanguages(["en", "ur"])` | `["en", "ur"].map(getLanguage)` |
| `ISO6391.getAllCodes()` | `getAllLanguages().filter((l) => l.iso639_1).map((l) => l.code)` |

What differs:

- An unknown code gives `null`, not `""`.
- Some English names follow Unicode CLDR: `bn` is "Bangla", `or` is "Odia". `tl` resolves to `fil` (Filipino).
- `getNativeName()` is `null` for some smaller languages, `ae` and `pi` among them.
- All its codes are here, but `isValid()` is not limited to them: it accepts every language in the package.

## Migrating from v1

v1 keeps working: `npm install` will not move you from `^1.x` to v2.

| v1 | v2 |
|---|---|
| `isValid(code)` returned a sentence (always truthy) | returns `true` / `false` |
| `getLanguageName(code)` | same, plus ISO 639-2/3 codes are accepted |
| `getLanguageWritingStyle(code)` | same (`"LTR"` / `"RTL"`), and fixed for 500+ regional entries that returned `undefined` (e.g. `ar-SA`); also `getDirection()` / `isRTL()` |
| `checkTranslationAvailability(code)` | `getSupport(code)` from `languages-details/support`, or import single services |
| `checkTranslationAvailabilityUsingLocale(locale)` | `getSupport(locale)`: tags with regions work everywhere |
| `getAllLanguages()` (762 rows, one per locale, with duplicates) | `getAllLanguages()`: one row per language. Locales are in `regions` and in each service's `languages` |
| `getGoogleTranslateSupportedLanguages()` | `googleTranslate.languages` |
| `ibmTranslate` | removed: IBM Watson Language Translator was discontinued |

## Keeping the data fresh

```bash
npm run sync      # re-reads every provider, then rebuilds core/i18n data
npm test
```

Each provider is a small module in [`scripts/services/`](scripts/services). Adding a provider means adding one object with `id`, `name`, `category`, `docs` and a `load()` that returns `[{ code, name? }]`. Codes are normalised to BCP 47 automatically. A provider whose parser breaks keeps its previous data, and the run fails loudly instead of shipping an empty list.

A [GitHub Action](.github/workflows/sync.yml) runs the sync on the 1st of every month and opens a pull request with the changes. Nothing is published automatically.

## Contributing

Wrong code, missing language or a service you need? [Open an issue](https://github.com/hamzaig/languages/issues/new/choose) or see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in the [changelog](CHANGELOG.md).

## License

MIT © Hamza Ali Khalid (MoonSys LTD). Language data includes material derived from the [Unicode CLDR](https://cldr.unicode.org/) and the [ISO 639-3 tables by SIL International](https://iso639-3.sil.org/). Service lists come from each provider's public documentation and remain facts about those providers. This package is not affiliated with any of them.
