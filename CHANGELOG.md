# Changelog

## 2.2.0

- The core now has every ISO 639-1 code: added `ae`, `av`, `cu`, `ho`, `ii`, `ik` and `pi`.
- 107 more languages have a native name, such as Aragonese, Corsican, Haitian Creole, Navajo and Samoan. Names were added only when two sources agree or the provider lists the language itself.
- DeepL: `targetOnly` and `features` are now in the TypeScript types and the README explains source and target codes.
- Avestan script is right-to-left.

## 2.1.2

- `searchLanguages()` puts an exact name first: "Malay" gave Malayalam and "Norwegian" gave Norwegian Bokmål. It also knows Chichewa, Twi, Ossetian and a few more names.
- README: how to switch from `iso-639-1`. Shorter npm description and clearer keywords.

## 2.1.1

### Fixed

- **Norwegian:** `no` and `nb` now find each other. `deepl.getCode("no")` returned `null` although DeepL lists `NB`. `matchLanguage()` does the same.
- **Cantonese speech:** `yue` and `zh-HK` now find each other in speech services, whichever one the provider lists. `zh-HK` no longer returns a Mandarin code in Google Speech-to-Text and Amazon Transcribe.
- **Speech-to-text ignores the script when nothing closer fits:** `zh-TW` works with Whisper and others that only list `zh`. The transcript may come back in another script. In text-to-speech, Chinese tags can use a provider's plain `zh` entry. Translation and OCR still never cross scripts.
- **Search** ignores accents (`espanol`, `turkce`) and knows common names such as Farsi, Mandarin, Tagalog, Flemish and Bengali. The command line and demo site use it too.

## 2.1.0

### Fixed

- **147 Azure text-to-speech voice names were wrong.** A footnote number from Microsoft's docs was glued to the name (`af-ZA-AdriNeural3` instead of `af-ZA-AdriNeural`). If you use `azureTts.getVoices()`, please upgrade.
- `gom` (Goan Konkani) now resolves to `kok` on Node 18 too.
- Azure speech-to-text: real-time and batch modes updated from Microsoft's current list.

### Added

- Command line: `npx languages-details urdu`, with `voices`, `search`, `services`, `--category`, `--all` and `--json`.
- `matchLanguage()` and `parseAcceptLanguage()` to choose the language to serve from an `Accept-Language` header or `navigator.languages`.
- `findCommonServices()` in `languages-details/support`: services that support every language in a list.
- A [demo site](https://hamzaig.github.io/languages/) to look up and compare languages in the browser.

## 2.0.0

- New API with a small core and one import per service, 39 services, ESM, CommonJS and TypeScript types. See "Migrating from v1" in the README.
