# Changelog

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
