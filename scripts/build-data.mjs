#!/usr/bin/env node
// Builds data/core.json, data/i18n.json and data/iso639-3.json from
// data/services/*.json, SIL's ISO 639-3 table and Unicode CLDR (via Node's ICU + CLDR JSON).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { getJSON } from "./lib/util.mjs";
import { createNormalizer } from "./lib/tags.mjs";

const dataDir = new URL("../data/", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, dataDir), "utf8"));
const write = (p, v) => writeFileSync(new URL(p, dataDir), JSON.stringify(v, null, 1) + "\n");

const iso = read("iso639-3.raw.json");
const { toTag } = createNormalizer(iso);
const isoBy = new Map();
for (const r of iso) {
  isoBy.set(r.id, r);
  if (r.part1) isoBy.set(r.part1, r);
}

const services = readdirSync(new URL("services/", dataDir))
  .filter((f) => f.endsWith(".json"))
  .map((f) => read(`services/${f}`));

// Big open-model catalogs (MMS: 1100+ languages, NLLB dialects) would triple the core.
// Their languages stay reachable through `languages-details/iso639-3`.
const CATALOG_ONLY = new Set(["meta-mms-stt", "meta-mms-tts", "nllb-200"]);

const base = (tag) => tag.split("-")[0];
const regionsOf = new Map(); // lang -> Set(region)
const scriptsOf = new Map(); // lang -> Set(script)
const coreLangs = new Set();
for (const s of services) {
  for (const { tag } of s.languages) {
    const loc = new Intl.Locale(tag);
    if (!CATALOG_ONLY.has(s.id)) coreLangs.add(loc.language);
    if (loc.region && !/^\d+$/.test(loc.region)) (regionsOf.get(loc.language) ?? regionsOf.set(loc.language, new Set()).get(loc.language)).add(loc.region);
    if (loc.script) (scriptsOf.get(loc.language) ?? scriptsOf.set(loc.language, new Set()).get(loc.language)).add(loc.script);
  }
}
// Keep every base language v1 knew about, so v1 users don't lose anything.
for (const c of read("static/v1-codes.json").codes) {
  const t = toTag(c);
  if (t) coreLangs.add(base(t));
}

// Every two-letter ISO 639-1 code, whether or not a service supports it.
for (const { part1 } of iso) {
  const t = part1 && toTag(part1);
  if (t) coreLangs.add(base(t));
}

const CLDR = "https://raw.githubusercontent.com/unicode-org/cldr-json/main/cldr-json/cldr-core/supplemental/";
const territoryInfo = (await getJSON(CLDR + "territoryInfo.json")).supplemental.territoryInfo;
const countriesOf = new Map(); // lang -> [[region, speakers]]
for (const [region, info] of Object.entries(territoryInfo)) {
  const pop = +info._population;
  for (const [code, d] of Object.entries(info.languagePopulation || {})) {
    const lang = base(code.replace(/_/g, "-"));
    const speakers = Math.round((pop * +d._populationPercent) / 100);
    const official = !!d._officialStatus;
    if (!official && +d._populationPercent < 5) continue;
    (countriesOf.get(lang) ?? countriesOf.set(lang, []).get(lang)).push([region, speakers, official]);
  }
}

const en = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
const regionNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const RTL_SCRIPTS = new Set(["Arab", "Hebr", "Thaa", "Syrc", "Nkoo", "Adlm", "Rohg", "Mand", "Samr", "Mend", "Yezi", "Avst"]);

const extraNames = read("static/native-names.json").names;
function nativeName(lang) {
  return cldrName(lang) ?? extraNames[lang];
}
function cldrName(lang) {
  try {
    const n = new Intl.DisplayNames([lang], { type: "language", fallback: "none" }).of(lang);
    // ICU falls back to the root/English locale for languages it has no data for.
    const supported = Intl.DisplayNames.supportedLocalesOf([lang]).length > 0;
    return supported && n && n !== lang ? n : undefined;
  } catch {
    return undefined;
  }
}

const core = [];
for (const lang of [...coreLangs].sort()) {
  const r = isoBy.get(lang);
  const max = new Intl.Locale(lang).maximize();
  const script = max.script && max.script !== "Zzzz" ? max.script : undefined;
  const name = en.of(lang) || r?.name;
  if (!name) continue;
  // Official status first, then by number of speakers; capped to keep the core small.
  const countries = [...new Set((countriesOf.get(lang) || [])
    .sort((a, b) => b[2] - a[2] || b[1] - a[1])
    .map(([region]) => region))].slice(0, 12);
  // Regions that at least one service has a locale for (en-GB, ar-SA, ...).
  const regions = [...(regionsOf.get(lang) || [])].filter((r) => regionNames.of(r) !== undefined).sort();
  core.push({
    code: lang,
    name,
    nativeName: nativeName(lang),
    iso639_1: r?.part1 || undefined,
    iso639_2b: r?.part2b || undefined,
    iso639_2t: r?.part2t || undefined,
    iso639_3: r?.id || (lang.length === 3 ? lang : undefined),
    script,
    scripts: scriptsOf.has(lang) ? [...scriptsOf.get(lang)].sort() : undefined,
    direction: script && RTL_SCRIPTS.has(script) ? "rtl" : "ltr",
    defaultLocale: max.region && max.region !== "ZZ" ? `${lang}-${max.region}` : lang,
    countries: countries.length ? countries : undefined,
    regions: regions.length ? regions : undefined,
  });
}
write("core.json", core);

// i18n: plural categories and number/date conventions of each language's default locale.
const i18n = {};
for (const { code, defaultLocale } of core) {
  if (!Intl.PluralRules.supportedLocalesOf([code]).length) continue;
  const loc = new Intl.Locale(defaultLocale);
  const parts = new Intl.NumberFormat(defaultLocale).formatToParts(1234567.5);
  const week = loc.getWeekInfo?.() || loc.weekInfo;
  i18n[code] = {
    plural: new Intl.PluralRules(code).resolvedOptions().pluralCategories,
    ordinal: new Intl.PluralRules(code, { type: "ordinal" }).resolvedOptions().pluralCategories,
    decimal: parts.find((p) => p.type === "decimal")?.value,
    group: parts.find((p) => p.type === "group")?.value,
    numberingSystem: new Intl.NumberFormat(defaultLocale).resolvedOptions().numberingSystem,
    hourCycle: (loc.getHourCycles?.() || loc.hourCycles)?.[0],
    firstDayOfWeek: week?.firstDay,
    weekend: week?.weekend,
    dateFormat: new Intl.DateTimeFormat(defaultLocale).formatToParts(new Date(Date.UTC(2006, 0, 2))).map((p) =>
      p.type === "year" ? "y" : p.type === "month" ? "M" : p.type === "day" ? "d" : p.value,
    ).join(""),
  };
}
write("i18n.json", i18n);

// Full ISO 639-3 catalogue (opt-in subpath).
write(
  "iso639-3.json",
  iso
    .filter((r) => r.type !== "S")
    .map((r) => ({
      iso639_3: r.id,
      iso639_1: r.part1 || undefined,
      iso639_2b: r.part2b || undefined,
      iso639_2t: r.part2t || undefined,
      name: r.name,
      scope: { I: "individual", M: "macrolanguage", S: "special" }[r.scope],
      type: { L: "living", E: "extinct", A: "ancient", H: "historical", C: "constructed" }[r.type],
    })),
);

console.log(`core: ${core.length} languages, i18n: ${Object.keys(i18n).length}, iso639-3: ${iso.length}`);
